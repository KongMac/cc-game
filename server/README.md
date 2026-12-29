# 阿里云 ECS 云端登录与存档同步服务（Apex Cloud Vault）

零外部依赖的 Node.js 22 + SQLite 后端，自带 Caddy 自动申请/续期免费 HTTPS 证书，内存占用约 30MB，适合任意配置的阿里云 ECS。

## 部署前 2 项准备
1. **域名解析**：在阿里云 DNS 控制台，把一个二级域名（例如 `api.你的域名.com`）添加一条 **A 记录** 指向你的 ECS 公网 IP。
2. **安全组放行**：在阿里云 ECS 安全组入方向放行 **80** 和 **443** 端口（用于 Caddy 自动签发 HTTPS 证书与 API 访问）。

## 一键部署（在阿里云 ECS 终端里执行）

```bash
git clone https://github.com/KongMac/cc-game.git /opt/cc-game
cd /opt/cc-game/server
bash deploy-aliyun-ecs.sh --domain api.你的域名.com --reset-code 2026
```

- `--reset-code` 是**家长重置孩子密码用的安全口令**（建议改成你自己的 4–12 位数字/字母）。
- 所有账号和学习档案都保存在 `/opt/cc-game/server/data/vault.db`（自动保留最近 10 次历史版本，防误覆盖）。

## 绑定到游戏前端

部署完成后，在孩子手机/平板浏览器打开一次：
```
https://kongmac.github.io/cc-game/?api=https://api.你的域名.com
```
或直接在登录页点击「云端同步设置」填入 `https://api.你的域名.com` 即可永久生效。之后换任何设备，只要输入账号和密码就会自动拉取云端最新进度。

## 如果你的 ECS 上已经有 Nginx 占用了 80/443 端口

不需要启动 Caddy，只跑 API 容器即可：
```bash
cd /opt/cc-game/server
docker compose up -d --build api
```
然后在你现有的 Nginx 站点配置里加上反向代理：
```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8787/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```
（同时在 `docker-compose.yml` 里把 `api` 的 `expose` 改成 `ports: ["127.0.0.1:8787:8787"]`。）
