#!/usr/bin/env bash
# Moves the web pages of maham.solutions to the new portal on Vercel (admin/DEPLOY.md, section 8).
# Paste it as a whole into Hostinger's Web console, signed in as root.
#
# It changes one thing: the "location /" block of /etc/nginx/sites-enabled/maham.solutions.conf,
# which today sends the pages to the old portal (port 1000). /api, /socket.io, /uploads, the
# certificate lines and every other site on this server stay exactly as they are.
# - Before: it checks the file, nginx, that the new portal answers from this server and already
#   has MAHAM_PANEL_ORIGINS, and notes how /api and /socket.io answer.
# - It keeps a copy of today's file in /root/maham.solutions.conf.before-switch.
# - After: it checks nginx's settings before reloading, then that /api and /socket.io still
#   answer as before and that the pages now come from the new portal. If any check fails, it
#   puts the copy back by itself.
# Run again after a switch made with an earlier version, it only adds the Referrer-Policy line
# (sign-in hand-off fix), with the same checks. switch-back-to-old-portal.sh undoes it.
{
MAHAM_CONF=/etc/nginx/sites-enabled/maham.solutions.conf
MAHAM_BACKUP=/root/maham.solutions.conf.before-switch
MAHAM_PORTAL=maham-admin.vercel.app
MAHAM_CA=/etc/ssl/certs/ca-certificates.crt

maham_code() { # HTTP status of a request to maham.solutions on this server
    curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'lang: en' \
        --resolve maham.solutions:443:127.0.0.1 "https://maham.solutions$1"
}

maham_put_back() {
    cp -p "$MAHAM_BACKUP" "$MAHAM_CONF" && nginx -t >/dev/null 2>&1 && systemctl reload nginx
}

maham_same_origin() { # 1 if the sign-in page still gets this server's Referrer-Policy same-origin
    curl -s -D - -o /dev/null --max-time 20 --resolve maham.solutions:443:127.0.0.1 \
        https://maham.solutions/en/login | grep -ci '^referrer-policy: *same-origin'
}

# Switched with an earlier version of this script: adds the header line to the new block only.
maham_fix_headers() {
    local copy=/root/maham.solutions.conf.before-header-fix
    cp -p "$MAHAM_CONF" "$copy" || { echo "STOPPED: could not save a copy. Nothing was changed."; return 1; }
    if ! python3 - "$MAHAM_CONF" <<'PY'
import re
import sys

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
found = list(re.finditer(r"(?m)^([ \t]*)proxy_set_header X-Maham-Site welcome;[^\n]*\n", text))
if len(found) != 1:
    sys.exit(f"STOPPED: expected the new portal's block once in the file, found {len(found)}.")
indent = found[0].group(1)
lines = [
    "# Any add_header here stops this server's own page headers (Referrer-Policy same-origin and",
    "# others) being added on top of the portal's. same-origin hid where the sign-in came from,",
    "# so the panel addresses refused it.",
    'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
]
add = "".join(f"{indent}{line}\n" for line in lines)
open(path, "w", encoding="utf-8").write(text[:found[0].end()] + add + text[found[0].end():])
print("Added one line to the new portal's block: the portal's pages keep only their own headers.")
PY
    then
        cp -p "$copy" "$MAHAM_CONF"; echo "Nothing was changed."; return 1
    fi
    if ! nginx -t; then
        cp -p "$copy" "$MAHAM_CONF"; echo "STOPPED: nginx did not accept the change, so nothing was changed."; return 1
    fi
    local api
    api="$(maham_code '/api/cms/public-cms?type=1')"
    systemctl reload nginx || { cp -p "$copy" "$MAHAM_CONF"; nginx -t >/dev/null 2>&1 && systemctl reload nginx; echo "STOPPED: nginx did not reload. Nothing was changed."; return 1; }
    sleep 3
    local api2 page same
    api2="$(maham_code '/api/cms/public-cms?type=1')"
    page="$(maham_code '/en/login')"
    same="$(maham_same_origin)"
    echo "After:  /api $api2, sign-in page $page, extra referrer rule $([ "$same" = 0 ] && echo gone || echo 'still there')"
    if [ "$api2" != "$api" ] || [ "$page" != 200 ] || [ "$same" != 0 ]; then
        cp -p "$copy" "$MAHAM_CONF"; nginx -t >/dev/null 2>&1 && systemctl reload nginx
        echo "STOPPED: a check failed, so the file is as it was before this fix."; return 1
    fi
    echo
    echo "DONE: signing in on maham.solutions can now open admin, company and site."
}

maham_switch() {
    if [ "$(id -u)" != 0 ]; then echo "STOPPED: sign in as root first. Nothing was changed."; return 1; fi
    if [ ! -f "$MAHAM_CONF" ]; then echo "STOPPED: $MAHAM_CONF not found. Nothing was changed."; return 1; fi
    if grep -q "X-Maham-Site" "$MAHAM_CONF"; then
        if grep -q "add_header Referrer-Policy" "$MAHAM_CONF"; then
            echo "Already switched: maham.solutions already goes to the new portal. Nothing to do."; return 0
        fi
        maham_fix_headers; return $?
    fi
    if [ ! -f "$MAHAM_CA" ]; then echo "STOPPED: $MAHAM_CA not found. Nothing was changed."; return 1; fi
    if ! nginx -t >/dev/null 2>&1; then
        echo "STOPPED: nginx's settings already have a problem (run: nginx -t). Nothing was changed."; return 1
    fi

    local portal api socket
    portal="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://$MAHAM_PORTAL/en/login")"
    if [ "$portal" != 200 ]; then
        echo "STOPPED: the new portal at $MAHAM_PORTAL did not answer from this server (status $portal). Nothing was changed."; return 1
    fi
    # MAHAM_PANEL_ORIGINS must be set in Vercel first (and redeployed): a company page asked for on
    # the welcome address then goes to company.maham.solutions.
    local where
    where="$(curl -s -o /dev/null -w '%{redirect_url}' --max-time 20 -H 'X-Maham-Site: welcome' "https://$MAHAM_PORTAL/en/company/dashboard")"
    case "$where" in
        https://company.maham.solutions/*) ;;
        *) echo "STOPPED: Vercel does not have MAHAM_PANEL_ORIGINS yet, or its redeploy is not finished (admin/DEPLOY.md, section 8). Nothing was changed."; return 1 ;;
    esac
    # The three panel addresses must already open the new portal (Vercel domains and DNS, part 1).
    local host
    for host in admin.maham.solutions company.maham.solutions site.maham.solutions; do
        if [ "$(curl -s -D - -o /dev/null --max-time 20 "https://$host/en/login" | grep -ci '^x-vercel-id:')" -lt 1 ]; then
            echo "STOPPED: https://$host does not open the new portal yet (Vercel domain and Hostinger DNS, admin/DEPLOY.md section 8 steps 1-2). Nothing was changed."; return 1
        fi
    done
    # Photo uploads (S3 CORS, step 3) don't block the switch: only a note.
    if ! curl -s -D - -o /dev/null --max-time 20 -X OPTIONS -H 'Origin: https://company.maham.solutions' \
        -H 'Access-Control-Request-Method: PUT' 'https://maham-prod.s3.eu-west-2.amazonaws.com/cors-check' |
        grep -qi '^access-control-allow-origin:'; then
        echo "Note: photo uploads from company.maham.solutions are not allowed in AWS yet (step 3). Everything else will work."
    fi
    api="$(maham_code '/api/cms/public-cms?type=1')"
    socket="$(maham_code '/socket.io/?EIO=4&transport=polling')"
    echo "Before: new portal $portal, /api $api, /socket.io $socket"

    cp -p "$MAHAM_CONF" "$MAHAM_BACKUP" || { echo "STOPPED: could not save a copy. Nothing was changed."; return 1; }

    if ! python3 - "$MAHAM_CONF" "$MAHAM_PORTAL" <<'PY'
import re
import sys

path, portal = sys.argv[1], sys.argv[2]
text = open(path, encoding="utf-8").read()

starts = [m.start() for m in re.finditer(r"(?m)^[ \t]*location[ \t]+/[ \t]*\{", text)]
if len(starts) != 1:
    sys.exit(f"STOPPED: expected one 'location / {{' block in the file, found {len(starts)}.")
line_start = starts[0]
indent = re.match(r"[ \t]*", text[line_start:]).group(0)

# The block's closing brace (comments skipped).
depth, i = 0, text.index("{", line_start)
while i < len(text):
    ch = text[i]
    if ch == "#":
        nl = text.find("\n", i)
        i = len(text) if nl == -1 else nl
        continue
    if ch == "{":
        depth += 1
    elif ch == "}":
        depth -= 1
        if depth == 0:
            break
    i += 1
if depth != 0:
    sys.exit("STOPPED: the 'location / {' block has no closing brace.")
old = text[line_start:i + 1]
if "127.0.0.1:1000" not in old:
    sys.exit("STOPPED: the 'location / {' block does not go to the old portal (port 1000).")

new = f"""location / {{
    # The web pages are the new portal on Vercel (admin/DEPLOY.md, section 8). The old block,
    # which went to the old portal on port 1000, is in /root/maham.solutions.conf.before-switch.
    # www.maham.solutions opens the same page on maham.solutions (sign-in works on one address).
    if ($host = www.maham.solutions) {{
        return 301 https://maham.solutions$request_uri;
    }}
    resolver 1.1.1.1 8.8.8.8 valid=300s ipv6=off;
    resolver_timeout 10s;
    set $maham_portal {portal};
    proxy_pass https://$maham_portal;
    proxy_http_version 1.1;
    proxy_ssl_server_name on;
    proxy_ssl_name {portal};
    proxy_ssl_verify on;
    proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
    proxy_ssl_verify_depth 3;
    proxy_set_header Host {portal};
    # Tells the portal the request is for the welcome address (maham.solutions).
    proxy_set_header X-Maham-Site welcome;
    # Any add_header here stops this server's own page headers (Referrer-Policy same-origin and
    # others) being added on top of the portal's. same-origin hid where the sign-in came from,
    # so the panel addresses refused it.
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Connection "";
    proxy_redirect https://{portal}/ https://maham.solutions/;
    proxy_read_timeout 60s;
}}"""
new = "\n".join(indent + line if line else line for line in new.split("\n"))
open(path, "w", encoding="utf-8").write(text[:line_start] + new + text[i + 1:])
print("Replaced the 'location /' block (it went to the old portal on port 1000).")
PY
    then
        cp -p "$MAHAM_BACKUP" "$MAHAM_CONF"
        echo "Nothing was changed."; return 1
    fi

    if ! nginx -t; then
        cp -p "$MAHAM_BACKUP" "$MAHAM_CONF"
        echo "STOPPED: nginx did not accept the new file, so today's file is back. Nothing was changed."; return 1
    fi
    systemctl reload nginx || { maham_put_back; echo "STOPPED: nginx did not reload. Today's file is back."; return 1; }
    sleep 3

    local api2 socket2 page vercel same
    same="$(maham_same_origin)"
    api2="$(maham_code '/api/cms/public-cms?type=1')"
    socket2="$(maham_code '/socket.io/?EIO=4&transport=polling')"
    page="$(maham_code '/en/login')"
    vercel="$(curl -s -D - -o /dev/null --max-time 20 --resolve maham.solutions:443:127.0.0.1 https://maham.solutions/en/login | grep -ci '^x-vercel-id:')"
    echo "After:  /api $api2, /socket.io $socket2, sign-in page $page (from Vercel: $([ "$vercel" -ge 1 ] && echo yes || echo no))"
    if [ "$api2" != "$api" ] || [ "$socket2" != "$socket" ] || [ "$page" != 200 ] || [ "$vercel" -lt 1 ] || [ "$same" != 0 ]; then
        maham_put_back
        echo "STOPPED: a check after the switch failed, so today's file is back and maham.solutions is the old portal again."
        return 1
    fi
    echo
    echo "DONE: maham.solutions now shows the new portal. /api and /socket.io answer as before."
    echo "To go back: paste switch-back-to-old-portal.sh."
}

maham_switch
}
