(() => {
  const q = new URL(location.href).searchParams;
  const root = document.getElementById('app');
  const load = src => new Promise((resolve,reject) => {
    const el = document.createElement('script');
    el.src = src; el.onload = resolve; el.onerror = reject; document.head.append(el);
  });
  function fail(){
    root.innerHTML='<div class="drawfail">加载失败，请检查网络后重试。<button class="gold">刷新</button></div>';
    root.querySelector('button').onclick=()=>location.reload();
  }
  window.startRehearsal = name => {
    if (name !== 'shyhs') return;
    try {
      sessionStorage.setItem('drama:rehearsal-once',name);
      location.assign('?practice=1');
    } catch { alert('请允许浏览器保存本次测试状态。'); }
  };
  async function main(){
    if(q.has('room')||q.has('new')||(!q.has('legacy')&&q.get('practice')!=='1')) {
      await load('./portal.js?v=5');
      return;
    }
    document.title='历史项目 · 集数抽签室';
    if(q.get('practice')==='1'){
      const key='drama:rehearsal-once';
      let nick;
      try {nick=sessionStorage.getItem(key);sessionStorage.removeItem(key)} catch {}
      if(nick!=='shyhs') {location.replace('./');return}
      await load('./rehearsal.js?v=1');
      if(!window.startScriptRehearsal(nick))throw Error();
      window.inRehearsal=true;
      document.title='本机测试 · 剧本抽签';
    }
    await load('./app.js?v=20261226');
  }
  main().catch(fail);
})();
