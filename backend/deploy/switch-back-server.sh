#!/usr/bin/env bash
# Puts the old Maham server (the developer's, kept stopped in pm2 by update-server.sh) back on
# the live port. Paste it as a whole into Hostinger's Web console, signed in as root.
# The new version stays in pm2, stopped; paste update-server.sh to move to it again.
{
MAHAM_OLD_PM2="${MAHAM_OLD_PM2:-security-saas-backend-1002}"
MAHAM_PM2="${MAHAM_PM2:-maham-api}"

maham_running() { local pid; pid="$(pm2 pid "$1" 2>/dev/null | tail -n 1)"; [ -n "$pid" ] && [ "$pid" != 0 ]; }
maham_public() {
    if [ -n "${MAHAM_PUBLIC_BASE:-}" ]; then
        curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'lang: en' "$MAHAM_PUBLIC_BASE$1"
    else
        curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'lang: en' \
            --resolve maham.solutions:443:127.0.0.1 "https://maham.solutions$1"
    fi
}
maham_answers() { [ "$(maham_public '/api/cms/public-cms?type=1')" = 200 ] && [ "$(maham_public '/socket.io/?EIO=4&transport=polling')" = 200 ]; }
maham_wait_answers() { local tries=30; while [ "$tries" -gt 0 ]; do sleep 2; maham_answers && return 0; tries=$((tries - 1)); done; return 1; }

maham_switch_back() {
    if [ "$(id -u)" != 0 ]; then printf '\nSTOPPED: sign in as root first. Nothing was changed.\n'; return 1; fi
    if ! pm2 describe "$MAHAM_OLD_PM2" >/dev/null 2>&1; then
        printf '\nSTOPPED: the old server (%s) is not in pm2. Nothing was changed.\n' "$MAHAM_OLD_PM2"; return 1
    fi
    if maham_running "$MAHAM_OLD_PM2" && ! maham_running "$MAHAM_PM2"; then
        printf '\nDONE: the old server already runs. Nothing to do.\n'; return 0
    fi
    printf 'Switching back to the old server (a few seconds without answers)...\n'
    pm2 stop "$MAHAM_PM2" >/dev/null 2>&1
    pm2 start "$MAHAM_OLD_PM2" >/dev/null 2>&1
    if maham_wait_answers; then
        pm2 save >/dev/null 2>&1
        printf '\nDONE: the old server runs again; /api and /socket.io answer.\n'
        printf 'The new version is kept in pm2, stopped. To move to it again: paste update-server.sh.\n'
        return 0
    fi
    printf 'The old server did not answer. Starting the new version again...\n'
    pm2 stop "$MAHAM_OLD_PM2" >/dev/null 2>&1
    pm2 start "$MAHAM_PM2" >/dev/null 2>&1
    sleep 10
    pm2 save >/dev/null 2>&1
    printf 'Now: /api %s, /socket.io %s\n' "$(maham_public '/api/cms/public-cms?type=1')" "$(maham_public '/socket.io/?EIO=4&transport=polling')"
    printf '\nSTOPPED: the old server did not answer, so the new version runs again. Send these lines to Claude.\n'
    return 1
}

maham_switch_back
unset -f maham_switch_back maham_running maham_public maham_answers maham_wait_answers
}
