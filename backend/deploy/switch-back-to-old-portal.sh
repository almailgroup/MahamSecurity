#!/usr/bin/env bash
# Undoes switch-to-new-portal.sh: maham.solutions shows the old portal again (port 1000), within
# seconds. Paste it as a whole into Hostinger's Web console, signed in as root. It puts back the
# copy of the nginx file saved before the switch and checks it before reloading.
# The old portal must still be running (pm2), and in Vercel delete MAHAM_PANEL_ORIGINS and
# redeploy (admin/DEPLOY.md, section 8, "How to go back").
{
MAHAM_CONF=/etc/nginx/sites-enabled/maham.solutions.conf
MAHAM_BACKUP=/root/maham.solutions.conf.before-switch

maham_switch_back() {
    if [ "$(id -u)" != 0 ]; then echo "STOPPED: sign in as root first. Nothing was changed."; return 1; fi
    if ! grep -q "X-Maham-Site" "$MAHAM_CONF" 2>/dev/null; then
        echo "Nothing to do: maham.solutions is not switched to the new portal."; return 0
    fi
    if [ ! -f "$MAHAM_BACKUP" ]; then echo "STOPPED: the saved copy $MAHAM_BACKUP is missing. Nothing was changed."; return 1; fi
    local old
    old="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 http://127.0.0.1:1000/)"
    if [ "$old" = 000 ]; then
        echo "Note: the old portal (port 1000) is not answering. Start it again with pm2 (pm2 list), then run this."
        return 1
    fi
    local now="/root/maham.solutions.conf.new-portal"
    cp -p "$MAHAM_CONF" "$now"
    cp -p "$MAHAM_BACKUP" "$MAHAM_CONF"
    if ! nginx -t; then
        cp -p "$now" "$MAHAM_CONF"
        echo "STOPPED: nginx did not accept the saved copy, so nothing was changed."; return 1
    fi
    systemctl reload nginx && echo "DONE: maham.solutions shows the old portal again (the new-portal file is kept in $now)."
}

maham_switch_back
}
