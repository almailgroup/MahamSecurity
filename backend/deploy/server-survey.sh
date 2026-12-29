#!/usr/bin/env bash
# Read-only look at how the Hostinger server runs Maham today, for setting up deploys
# (backend/HOSTINGER.md). It changes nothing and prints no settings values or keys:
# only names, versions, folders, ports and process names. Anything long that looks like a
# key is replaced with <hidden>. Run it as root in Hostinger's browser terminal.
{
section() { printf '\n== %s\n' "$*"; }

section "System"
. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME"
echo "CPUs: $(nproc)   Memory: $(free -h | awk '/^Mem:/{print $2" total, "$7" free"}')"
df -h / | awk 'NR==2{print "Disk: "$2" total, "$4" free ("$5" used)"}'
echo "Signed in as: $(whoami)"

section "Tools"
for tool in node npm pm2 redis-server git curl ffmpeg chromium chromium-browser google-chrome mongodump; do
    if command -v "$tool" >/dev/null 2>&1; then
        printf '%-16s %s\n' "$tool" "$("$tool" --version 2>&1 | head -n 1)"
    else
        printf '%-16s not found\n' "$tool"
    fi
done
echo "nginx            $(nginx -v 2>&1)"
ls -d /home/*/.nvm/versions/node/* /root/.nvm/versions/node/* 2>/dev/null | sed 's/^/nvm node: /'

section "pm2 daemons (user and home)"
ps -eo user:20,args | grep -E "PM2 v[0-9.]+: God Daemon" | grep -v grep || echo "none found"

section "Starts by itself after a server restart?"
systemctl list-unit-files 'pm2*' 'redis*' 'nginx*' --no-legend 2>/dev/null | awk '{print $1": "$2}' || echo "systemctl not available"
for home in /root /home/*; do
    [ -f "$home/.pm2/dump.pm2" ] && echo "pm2 saved process list: $home/.pm2/dump.pm2 ($(date -r "$home/.pm2/dump.pm2" '+%Y-%m-%d'))"
done
echo "server up since: $(uptime -s 2>/dev/null)"

section "Node processes (name, port, folder)"
for pid in $(pgrep -f node | sort -un); do
    [ -r "/proc/$pid/environ" ] || continue
    case "$(basename "$(readlink "/proc/$pid/exe" 2>/dev/null)")" in node | node[0-9]*) ;; *) continue ;; esac
    grep -q "God Daemon" "/proc/$pid/cmdline" 2>/dev/null && continue
    user="$(ps -o user= -p "$pid")"
    cwd="$(readlink "/proc/$pid/cwd")"
    vars="$(tr '\0' '\n' < "/proc/$pid/environ" | grep -E '^(name|pm_id|PORT|NODE_ENV|pm_exec_path|NODE_APP_INSTANCE)=' | tr '\n' ' ')"
    echo "pid $pid  user $user  folder $cwd"
    echo "    $vars"
    echo "    command: $(tr '\0' '\n' < "/proc/$pid/cmdline" | head -n 3 | cut -c1-120 | tr '\n' ' ')"
done

section "Listening ports"
ss -ltnp 2>/dev/null | awk 'NR>1{print $4"  "$6}' | sed -E 's/users:\(\("([^"]+)",pid=([0-9]+).*/\1 (pid \2)/' | sort -u

section "nginx sites"
# Structure only, for the maham.solutions switch-over: names, ports, locations and certificate
# file paths (paths, never the certificates themselves).
nginx -T 2>/dev/null | grep -E '^# configuration file|^\s*(server_name|listen|location|proxy_pass|root|return|include|ssl_certificate|ssl_certificate_key|ssl_dhparam|client_max_body_size)\b|^\s*}' | sed 's/^\s*/    /'
ls /etc/letsencrypt/live 2>/dev/null | sed 's/^/certificate: /'

section "Redis"
redis-cli -h 127.0.0.1 ping 2>&1 | head -n 1
redis-cli -h 127.0.0.1 INFO keyspace 2>/dev/null | grep '^db' || echo "(no keyspace info, or a password is needed)"
redis-cli -h 127.0.0.1 CONFIG GET maxmemory-policy 2>/dev/null | tail -n 1 | sed 's/^/maxmemory-policy: /'

section "App folders"
for dir in /home/*/security-saas-* /home/*/*/security-saas-* /var/www/*; do
    [ -d "$dir" ] || continue
    echo "-- $dir  ($(du -sh "$dir" 2>/dev/null | cut -f1), owner $(stat -c %U "$dir"))"
    if git -C "$dir" rev-parse --git-dir >/dev/null 2>&1; then
        echo "    branch: $(git -C "$dir" branch --show-current)"
        echo "    last commit: $(git -C "$dir" log -1 --format='%h %cd %s' --date=short)"
        echo "    remote: $(git -C "$dir" remote get-url origin 2>/dev/null | sed -E 's#://[^/@]+@#://<hidden>@#')"
        echo "    changed files not committed: $(git -C "$dir" status --porcelain 2>/dev/null | wc -l)"
    fi
    echo "    settings and key files: $(cd "$dir" && find . -maxdepth 5 -path ./node_modules -prune -o \( -name '.env*' -o -name 'ecosystem*' -o -name 'firebaseToken*.json' \) -print 2>/dev/null | tr '\n' ' ')"
done

section "Scheduled tasks (crontab)"
for user in root $(ls /home); do
    # The schedule and the program only, not its arguments (they could hold a password).
    lines="$(crontab -l -u "$user" 2>/dev/null | grep -vE '^\s*(#|$)' | awk '{print $1, $2, $3, $4, $5, $6}')"
    [ -n "$lines" ] && { echo "-- $user"; echo "$lines" | sed 's/^/    /'; }
done
true

section "Sign-in keys on this server (fingerprint and name, no keys)"
for file in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys; do
    [ -f "$file" ] || continue
    echo "-- $file"
    ssh-keygen -lf "$file" 2>/dev/null | awk '{ $2="(fingerprint)"; print "    "$0 }'
done
echo
echo "Survey finished."
} 2>&1 | sed -E 's/[A-Za-z0-9+_=-]{32,}/<hidden>/g'
