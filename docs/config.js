// GitHub Pages 连接正式房间。由 Worker 直接提供页面时，使用同站接口。
window.EPISODE_API_ORIGIN = location.hostname === "more096.github.io"
  ? "https://episode-draw.shyhs666.workers.dev"
  : "";
