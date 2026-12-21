// Forward only the draw API to our existing Worker. Retain origin checks and the original room.
export function onRequest({request, env}) {
  if (new URL(request.url).pathname !== "/api/room") {
    return new Response("Not found", {status: 404});
  }
  return env.ROOM.fetch(request);
}
