# CC-Game 网页账号与云存档

[网页版正式入口](https://ccgame.zhuamax.com/) 和同域 `/api` 由小鸟云香港一区提供。香港是唯一写入网页账号和云存档的服务器。注册只需用户名、密码及确认密码。密码 8–64 位，修改时需要当前密码，没有密码找回渠道。

## 域名与存档

阿里云 DNS 将 `ccgame.zhuamax.com` 解析至小鸟云香港公网 IP。北京 ECS 继续提供 [小程序听力清单](https://ccgame.bykong.top/audio/listening/manifest.json) 和同目录的 MP3。安全版保持微信原生、本地保存和免费模式。微信公众平台需单独配置合法域名，网页部署不会发布微信包。

北京 `ccgame.bykong.top` 的普通网页请求跳转到香港，旧标签页访问的 `/api/` 经验证证书的 HTTPS 反向代理送到香港。更换香港 IP 时同步更新北京的 `ccgame.conf`。北京本机通过回环地址检查发布内容。北京原有的 `ccgame.service` 已停用，保留迁移时的原始数据库和独立一致性备份，不能直接启用旧写入端。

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

香港和北京各自的 `ccgame-web.timer` 在每次检查结束约 150 秒后再次检查。只有在发布分支变更时才下载指定提交的静态包。同步程序拒收过期源码、非法路径、缺少账号接口、文件缺失或校验不通过的包。它仅能写入 `/opt/cc-game/web`，不会执行发布包中的脚本，也不会重启账号服务或改写数据库。切换前后检测账号服务和未登录存档访问权限。切换后核对入口页面及脚本，失败自动切回上一版。保留上一版目录和一代旧资源供已打开的页面使用。

线上核对可以使用下面的命令。需要回退前端时，在 `main` 撤销对应更改并提交新版本。GitHub 或网络异常时保留当前可用版，下一轮自动重试。北京的检查命令在北京实例上执行。

```sh
curl -fsS https://ccgame.zhuamax.com/ccgame-release.json | python3 -c 'import json,sys; print(json.load(sys.stdin)["source"])'
curl -fsS --resolve ccgame.bykong.top:443:127.0.0.1 https://ccgame.bykong.top/ccgame-release.json | python3 -c 'import json,sys; print(json.load(sys.stdin)["source"])'
systemctl list-timers ccgame-web.timer
journalctl -u ccgame-web.service --no-pager -n 20
```

账号、存档协议和服务器代码变更需要单独审阅和部署。新增存档键应同时在服务器与前端共用的 `server/vaultKeys.mjs` 中登记，先在独立测试库验证兼容性，再让前端写入新键。不要删除旧键或更换数据库路径。

## 香港生产服务

香港 Nginx 使用 `ccgame-hk.conf`。Certbot 通过 `/var/www/ccgame-acme` 的 HTTP-01 校验续期，续期钩子平滑加载 Nginx。站点位于 `/opt/cc-game/site`，经 `/opt/cc-game/web/current` 指向数据盘 `/data/cc-game/web` 下的已校验版本。发布器只读 GitHub，校验 `gh-pages` 的静态包并忽略允许的 CNAME 元数据。

`ccgame.service` 在 `/opt/cc-game/api` 运行，只监听 `127.0.0.1:18787`。独立的 Node 24 位于 `/data/cc-game/runtime/node`。将 `hk/ccgame-override.conf` 和 `hk/ccgame-web-override.conf` 分别对应到 `/etc/systemd/system/ccgame.service.d/20-hk.conf` 和 `/etc/systemd/system/ccgame-web.service.d/20-hk.conf`。启动前必须已有经过验证的 `/var/lib/cc-game/vault.db`。静态发布器使用独立账号，无法读取存档。

SQLite 使用 WAL 模式，备份请使用 SQLite 在线备份接口。每个账号保留最近 10 个不同存档的历史版本。服务端仅保存随机会话令牌摘要。若要恢复到其他主机，先暂停写入、备份最新生产库并检查完整性、外键和记录数，再切换流量。任何时刻只允许一个写入端。切勿用旧快照覆盖新进度。
