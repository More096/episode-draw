// Both HTTPS endpoints reach the same DrawRoom. Keep the original key for previously seated browsers.
(() => {
  if (location.hostname !== 'more096.github.io') {
    window.EPISODE_API_ORIGIN = '';
    return;
  }
  const worker = 'https://episode-draw.shyhs666.workers.dev';
  const pages = 'https://episode-draw-more096.pages.dev';
  window.EPISODE_API_ORIGIN = worker;
  const paths = [pages + '/api/room', worker + '/api/room'];
  window.DRAW_ENDPOINTS = paths.slice();
  let preferred = 0;
  async function send(index, init, timeout, action) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (init.signal.aborted) throw new Error('Cancelled');
    init.signal.addEventListener('abort', cancel, {once:true});
    const timer = setTimeout(cancel, timeout);
    try {
      const res = await fetch(paths[index], {
        ...init, signal:controller.signal, redirect:'error', credentials:'omit'
      });
      if (![200, 401, 409].includes(res.status)) throw new Error('Room endpoint unavailable');
      const body = await res.json();
      if (res.status === 401 ? body?.expired !== true :
          action === 'enter' ? !body?.ticket : !body?.phase) throw new Error('Invalid room response');
      return {status:res.status, json:async () => body};
    } finally {
      clearTimeout(timer);
      init.signal.removeEventListener('abort', cancel);
    }
  }
  window.episodeRoomFetch = async (url, init) => {
    if (url !== worker + '/api/room') throw new Error('Unknown room');
    const action = JSON.parse(init.body).action;
    const first = preferred;
    // Read-only sync is safe to retry. Never replay a join, move, draw, leave or reset.
    const canRepeat = action === 'sync';
    try {
      return await send(first, init, canRepeat || action === 'enter' ? 3100 : 7400, action);
    } catch (err) {
      if (init.signal.aborted) throw err;
      const next = 1 - first;
      if (preferred === first) preferred = next;
      if (!canRepeat) throw err;
      return send(next, init, 4900, action);
    }
  };
})();
