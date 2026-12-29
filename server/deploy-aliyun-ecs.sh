#!/usr/bin/env bash
# Run on this installation only, from a verified checkout. Optional argument is the built site directory.
set -euo pipefail
cd "$(dirname "$0")"
domain=ccgame.bykong.top
base=/opt/cc-game
if [[ -L "$base/web/current" && -n "${1:-}" ]]; then
  echo "Static publishing is managed by ccgame-web.timer. Push main to update the site." >&2
  exit 2
fi
conf=/etc/nginx/conf.d/ccgame.conf
unit=/etc/systemd/system/ccgame.service
test "$(id -u)" = 0
test -s /etc/letsencrypt/live/$domain/fullchain.pem
/usr/bin/node -e "require('node:sqlite')"
nginx -t
if [[ -e "$conf" ]]; then grep -Fq "server_name $domain;" "$conf"; fi
if [[ -e "$unit" ]]; then grep -Fq "WorkingDirectory=$base/api" "$unit"; fi
if ! systemctl is-active --quiet ccgame; then test -z "$(ss -H -lnt 'sport = :18787')"; fi
if [[ -d "$base" ]]; then test -f "$base/.ccgame"; fi
install -d -m755 "$base"
touch "$base/.ccgame"
release=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$release"
install -m644 index.mjs vaultKeys.mjs "$release/"
if [[ -n "${1:-}" ]]; then
  test -f "$1/index.html" && test -d "$1/assets" || exit 2
  test -z "$(find "$1" -type l -print -quit)"
  mkdir "$release/site"
  cp -R "$1/." "$release/site/"
fi
old=$(readlink "$base/api" || true)
if [[ -e "$conf" ]]; then cp "$conf" "$release/previous.conf"; fi
if [[ -e "$unit" ]]; then cp "$unit" "$release/previous.service"; fi
rollback() {
  trap - ERR
  if [[ -e "$release/previous.conf" ]]; then cp "$release/previous.conf" "$conf"; else rm -f "$conf"; fi
  if [[ -L "$base/api" && -n "$old" ]]; then
    ln -sfnT "$old" "$base/api"
    cp "$release/previous.service" "$unit"
    systemctl daemon-reload
    systemctl restart ccgame
  else
    systemctl disable --now ccgame || true
  fi
  nginx -t && systemctl reload nginx
  exit 1
}
trap rollback ERR
ln -sfnT "$release" "$base/api"
install -m644 ccgame.service "$unit"
systemctl daemon-reload
systemctl enable ccgame
systemctl restart ccgame
curl -fsS --retry 5 --retry-delay 1 --retry-connrefused http://127.0.0.1:18787/api/health
install -m644 ccgame.conf "$conf"
nginx -t
systemctl reload nginx
sleep 1
curl -fsS --resolve "$domain:443:127.0.0.1" "https://$domain/api/health"
if [[ -d "$release/site" ]]; then ln -sfnT "$release/site" "$base/site"; fi
echo "Deployed $release"
