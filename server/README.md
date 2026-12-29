# CC-Game 网页账号与云存档

正式入口为 [ccgame.bykong.top](https://ccgame.bykong.top/)。旧 [GitHub Pages 入口](https://kongmac.github.io/cc-game/) 使用同一台 ECS 的 API。正常注册只需用户名、密码及确认密码。密码 8–64 位，修改时需要当前密码，没有密码找回渠道。test、cc 和访客是独立的本机演示档。

## 旧设备

在原 GitHub Pages 入口的原浏览器中，选择注册并填入同名旧账号。若检测到旧密码记录，验证后可将原存档带入新账号。已有云账号直接登录。家长终端可以在已登录状态下导入同账号备份。存档和备份均排除密码摘要与会话。关闭标签页后需重新登录。

## 本地验证

使用带 node:sqlite 的 Node 22.13 或更高版本，在项目根目录运行以下命令。开发和预览服务器将 /api 代理到本机服务。

```sh
npm ci
node --test server/auth.test.mjs
npm run lint
npm run build
CORS_ORIGINS=http://127.0.0.1:4173,http://localhost:4173 DATA_DIR=./server/data node server/index.mjs
# 另一个终端
npm run preview -- --host 127.0.0.1 --strictPort
```

## 北京 ECS

站点使用已有的 Nginx、Certbot、systemd、/usr/bin/node。ccgame.service 只监听 127.0.0.1:18787，通过独立的 ccgame.conf 复用 80 与 443。证书使用 ccgame.bykong.top 单独签发，webroot 为 /var/www/ccgame-acme。不要在这台共用主机启动独立 Docker/Caddy 示例。

首次安装需先配置 DNS、独立 HTTP 验证路径并签发证书。更新时在 ECS 上使用已核对的 server 目录和构建产物 dist 的绝对路径。若省略 dist 参数，则只更新 API 和本站 Nginx 配置。

```sh
sudo bash server/deploy-aliyun-ecs.sh /absolute/path/to/dist
curl -fsS https://ccgame.bykong.top/api/health
```

部署目录位于 /opt/cc-game，api 与 site 分别指向发布版本。回滚时可将对应链接切回上一版并重启 ccgame。用户数据位于 /var/lib/cc-game/vault.db，启用 SQLite WAL。备份时用 SQLite 在线备份接口，避免运行期间仅复制主文件。每个账号保留最近 10 个不同存档的历史版本。会话保存在标签页内，服务端仅保存随机令牌摘要。客户端只在 ECS 确认认证成功后进入，存档本地缓存并自动上传，版本冲突会提示由用户确认拉取。
