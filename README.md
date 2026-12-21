# episode-draw

《困于继兄夜诱》三人集数抽签室。三个席位共用一个链接，其他人可以同步围观。第 1–7 集预留，第 8–18、19–29、30–40 集各一签。先暗选手势决定顺序，平局加赛。第三次抽签结束后，所有人同时看到三份分工和逐集难度评估。

## 团队入口

统一使用 [GitHub Pages 抽签室](https://more096.github.io/episode-draw/)。三位参与者分别在自己的设备上输入昵称并加入，其他人点击「围观」。即使关闭 ChatGPT，抽签也能继续。第一次加入的人可以管理本轮。入座后请一直用同一浏览器和网址，以便刷新时识别自己的席位。

## 当前部署

- GitHub Pages 从 `gh-pages` 分支根目录发布。浏览器优先连接 Pages 的房间接口，遇到网络错误时自动切换到 Worker。保留原席位键，同步请求可以重试，出拳和抽签不会重发。静态文件发布时，将 `main` 的 `docs/` 目录内容同步到该分支根目录，保留 `.nojekyll`。
- Cloudflare Workers 已通过 GitHub 集成连接 `More096/episode-draw`，使用 `main` 分支、根目录 `/`、Node.js 24、空构建命令与 `npx wrangler deploy`。部署使用仓库内已构建的文件。修改前端和服务端后，先按下方流程构建并提交成品，再发布静态文件。
- 同站入口为 [Cloudflare Pages 抽签室](https://episode-draw-more096.pages.dev/)，从 `main` 的 `cf-pages/` 目录执行 `node build.mjs`，输出到 `dist`。在 Pages 生产环境中将服务绑定 `ROOM` 指向 `episode-draw`，保存后重新部署。构建器若只识别根目录的 Worker 配置，以控制台中的 Pages 绑定为准。两个入口使用同一个房间，跨域不会共享浏览器身份，入座后请留在原来的网址。
- `docs/config.js` 只在项目的 GitHub Pages 主机上指定后台地址。Worker 自身的页面会通过同站接口连接同一个房间。跨站来源由 `wrangler.json` 的 `vars.PAGES_ORIGIN` 限定。更换域名时请同步更新这两处。
- 重新连接 Cloudflare 时，选择「创建应用 → Continue with GitHub」，直接选择已有仓库，项目名使用 `episode-draw`。不要把部署凭据写进仓库。保留房间绑定和实例名称，避免意外创建空房间。
- 本次部署使用独立的房间，旧站的席位和记录不会自动复制。

## 使用自己的 Node.js 服务

使用 Node.js 24。仓库已带成品文件，无需安装依赖即可运行 `npm start`。默认监听 `127.0.0.1:8080`，并将 SQLite 文件存到 `.data`。部署到服务器时请使用单实例与持久磁盘，设置 `DATA_DIR`、`HOST`、`PORT` 和 `PUBLIC_ORIGIN`。后者填写浏览器访问的 HTTPS 根地址。若采用 GitHub Pages 前端，另设置 `PAGES_ORIGIN=https://more096.github.io`，并按前文配置前端。对外只提供网站静态文件和接口，不能公开数据目录。

## 验证与维护

- `npm test` 运行逻辑、并发、跨域、路径和线路切换测试。修改代码后执行 `npm ci`、`npm run build`、`npm test`，提交新的 `docs/app.js` 和 `dist/worker.mjs`。
- 第一个入座者可重开本轮。房主离线超过两分钟后，其他已入座成员也可重开。昵称在房间公开，尽量使用工作昵称。清除浏览器存储、切换浏览器或域名可能会丢失席位。
- 公开仓库包含制作难度说明，不含完整剧本、旧站数据库或用户令牌。请勿提交任何密钥、运行数据或私密资料。第三方许可见 [third-party-notices.txt](docs/third-party-notices.txt)。
