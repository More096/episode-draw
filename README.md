# episode-draw

《困于继兄夜诱》三人集数抽签室。三个席位共用一个链接，其他人可以同步围观。第 1–7 集预留，第 8–18、19–29、30–40 集各一签。先暗选手势决定顺序，平局加赛。第三次抽签结束后，所有人同时看到三份分工和逐集难度评估。

## 最快启用多人房间

[通过 Cloudflare 部署完整应用](https://deploy.workers.cloudflare.com/?url=https://github.com/More096/episode-draw)

在自己的 Cloudflare 账号中授权后部署。这个入口可能会在你的 GitHub 账号下创建一个项目副本。也可在 Workers 的 Git 集成中直接选择当前仓库，名称用 `episode-draw`，根目录用仓库根目录，部署命令用 `npx wrangler deploy`。前端和 Worker 都已构建，不用手工建表。部署成功后可直接把返回的 HTTPS 网址发给团队。

## 使用 GitHub Pages 作为入口

1. 先部署上面的后台。将 [docs/config.js](docs/config.js) 中的空字符串改成 Worker 的 HTTPS 根地址，例如 `https://episode-draw.example.workers.dev`，不要带 `/api/room`。这里只填写公开网址，不要填写令牌。
2. 打开 [Pages 设置](https://github.com/More096/episode-draw/settings/pages)，选择 **Deploy from a branch**，分支选 **main**，目录选 **/docs**，保存。如果已从 **gh-pages** 分支发布，切换为 **main** 和 **/docs** 后保存，确保配置随主分支更新。
3. GitHub 完成发布后，打开 `https://more096.github.io/episode-draw/`。邀请所有成员使用同一个网址。网页资源通过相对路径加载。当前服务端允许来自 `https://more096.github.io` 的请求，更换域名时请同步更新 [wrangler.json](wrangler.json) 的 `vars.PAGES_ORIGIN` 并重新部署后台。

Pages 只提供静态文件。同步后台尚未配置时，页面会提示连接后台。仅在不同站点分别部署后端会产生独立的房间，原网站的席位及记录不会被复制。

## 使用自己的 Node.js 服务

使用 Node.js 24。仓库已带成品文件，无需安装依赖即可运行 `npm start`。默认监听 `127.0.0.1:8080`，并将 SQLite 文件存到 `.data`。部署到服务器时请使用单实例与持久磁盘，设置 `DATA_DIR`、`HOST`、`PORT` 和 `PUBLIC_ORIGIN`。后者填写浏览器访问的 HTTPS 根地址。若采用 GitHub Pages 前端，另设置 `PAGES_ORIGIN=https://more096.github.io`，并按前文配置前端。对外只提供网站静态文件和接口，不能公开数据目录。

## 验证与维护

- `npm test` 运行逻辑、并发、跨域和路径测试。修改代码后执行 `npm ci`、`npm run build`、`npm test`，提交新的 `docs/app.js` 和 `dist/worker.mjs`。
- 第一个入座者可重开本轮。房主离线超过两分钟后，其他已入座成员也可重开。昵称在房间公开，尽量使用工作昵称。清除浏览器存储、切换浏览器或域名可能会丢失席位。
- 公开仓库包含制作难度说明，不含完整剧本、旧站数据库或用户令牌。请勿提交任何密钥、运行数据或私密资料。第三方许可见 [third-party-notices.txt](docs/third-party-notices.txt)。
