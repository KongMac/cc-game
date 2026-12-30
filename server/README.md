# CC-Game 网页账号与云存档

正式入口为 [ccgame.zhuamax.com](https://ccgame.zhuamax.com/)，由 GitHub Pages 提供游戏页面。账号和云存档通过 HTTPS 直连 [ccgame.bykong.top](https://ccgame.bykong.top/) 的 `/api`，原 ECS 站点继续提供备用入口。注册只需用户名、密码及确认密码。密码 8–64 位，修改时需要当前密码，没有密码找回渠道。

## 域名与存档

阿里云 DNS 将 `ccgame.zhuamax.com` 通过 CNAME 指向 `kongmac.github.io`。Pages 从 `gh-pages` 根目录发布，仓库设置负责管理自定义域名与 HTTPS。发布工作流保留 Pages 的 `CNAME`，ECS 同步程序只校验这个文件，不将它部署到网站目录。ECS 继续使用原域名和证书。

浏览器按域名隔离本地数据。切换前先在旧页面完成云同步，再在新站用原账号登录。未上传的存档和本机演示档不会自动跨域迁移。家长终端支持在已登录状态下导入同账号备份。存档和备份均排除密码摘要与会话。关闭标签页后需重新登录。

## 本地验证

使用带 node:sqlite 的 Node 22.13 或更高版本，在项目根目录运行以下命令。开发和预览服务器将 /api 代理到本机服务。

```sh
npm ci
node --test server/*.test.mjs scripts/*.test.mjs
python3 -B -m unittest server.test_publish_static
npm run lint
npm run build
CORS_ORIGINS=http://127.0.0.1:4173,http://localhost:4173 DATA_DIR=./server/data node server/index.mjs
# 另一个终端
npm run preview -- --host 127.0.0.1 --strictPort
```

## 发布与回滚

推送到 `main` 后，`.github/workflows/ccgame.yml` 自动执行锁定依赖安装、测试、检查和构建。`npm run build` 生成 `dist/ccgame-release.json`，包含源码提交号和每个静态文件的 SHA-256。通过检查的最新构建由发布任务快进推送 `gh-pages`。开发者仅推送 `main`，无需手工上传构建或强推发布分支。任务不含 ECS 登录凭据。

北京 ECS 的 `ccgame-web.timer` 在每次检查结束约 150 秒后再次检查。只有在发布分支变更时才下载指定提交的静态包。同步程序拒收过期源码、非法路径、缺少账号接口、文件缺失或校验不通过的包。它仅能写入 `/opt/cc-game/web`，不会执行发布包中的脚本，也不会重启账号服务或改写数据库。切换前后检测账号服务和未登录存档访问权限。切换后核对入口页面及脚本，失败自动切回上一版。保留上一版目录和一代旧资源供已打开的页面使用。

线上核对可以使用下面的命令。需要回退前端时，在 `main` 撤销对应更改并提交新版本。GitHub 或网络异常时保留当前可用版，下一轮自动重试。

```sh
curl -fsS https://ccgame.zhuamax.com/ccgame-release.json | python3 -c 'import json,sys; print(json.load(sys.stdin)["source"])'
curl -fsS https://ccgame.bykong.top/ccgame-release.json | python3 -c 'import json,sys; print(json.load(sys.stdin)["source"])'
systemctl list-timers ccgame-web.timer
journalctl -u ccgame-web.service --no-pager -n 20
```

账号、存档协议和服务器代码变更需要单独审阅和部署。新增存档键应同时在服务器与前端共用的 `server/vaultKeys.mjs` 中登记，先在 ECS 上验证兼容性，再让前端写入新键。不要删除旧键或更换数据库路径。

## 北京 ECS 首次安装

站点使用已有的 Nginx、Certbot、systemd、/usr/bin/node。ccgame.service 只监听 127.0.0.1:18787，通过独立的 ccgame.conf 复用 80 与 443。证书使用 ccgame.bykong.top 单独签发，webroot 为 /var/www/ccgame-acme。不要在这台共用主机启动独立 Docker/Caddy 示例。

首次安装需先配置 DNS、独立 HTTP 验证路径并签发证书。以下部署脚本只用于初始化。自动更新启用后，日常发布仅需推送 main。

```sh
sudo bash server/deploy-aliyun-ecs.sh /absolute/path/to/dist
sudo bash server/install-static.sh
curl -fsS https://ccgame.bykong.top/api/health
```

部署目录位于 /opt/cc-game，api 与 site 分别指向独立目录。用户数据位于 /var/lib/cc-game/vault.db，启用 SQLite WAL。备份时用 SQLite 在线备份接口，避免运行期间仅复制主文件。每个账号保留最近 10 个不同存档的历史版本。会话保存在标签页内，服务端仅保存随机令牌摘要。客户端只在 ECS 确认认证成功后进入，存档本地缓存并自动上传，版本冲突会提示由用户确认拉取。
