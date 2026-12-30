#!/bin/bash
# Run once from the reviewed repository on the existing CC-Game host.
set -euo pipefail
cd "$(dirname "$0")"
base=/opt/cc-game
# This installer is for the existing Beijing static mirror.
test ! -e /etc/systemd/system/ccgame-web.service.d/20-hk.conf || exit 2
test -L "$base/site" && test -s "$base/site/index.html" || exit 1
old=$(readlink -f "$base/site")
install -d -m 755 /usr/local/lib/ccgame-publish
install -m 644 publish_static.py /usr/local/lib/ccgame-publish/
install -m 644 ccgame-web.service ccgame-web.timer /etc/systemd/system/
install -d -o www-data -g www-data -m 755 "$base/web"
if ! test -L "$base/web/current"; then
  ln -s "$old" "$base/web/current"
fi
if [[ "$(readlink "$base/site")" != "$base/web/current" ]]; then
  test "$old" = "$(readlink -f "$base/web/current")"
  ln -s "$base/web/current" "$base/.web-site"
  mv -T "$base/.web-site" "$base/site"
fi
systemctl daemon-reload
systemctl enable --now ccgame-web.timer
systemctl start ccgame-web.service || { journalctl -u ccgame-web.service --no-pager -n 16; exit 1; }
systemctl is-active ccgame-web.timer
readlink -f "$base/site"
curl -fsS --resolve ccgame.bykong.top:443:127.0.0.1 https://ccgame.bykong.top/api/health
