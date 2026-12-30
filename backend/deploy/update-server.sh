#!/usr/bin/env bash
# Updates the Maham server on the Hostinger server to the newest version on GitHub (main).
# Paste it as a whole into Hostinger's Web console, signed in as root. backend/HOSTINGER.md
# explains it; switch-back-server.sh undoes it.
#
# Only Maham changes. The other sites on this server keep their own folders, Node and processes.
# - The first time, it makes a read-only key for GitHub, prints it, and stops: add the key to
#   GitHub (the message says where), then paste this again.
# - It gives Maham its own Node 22 in /opt/maham-node (checked against nodejs.org's checksum).
# - It makes a new release folder in /home/maham-security/maham-api/releases from GitHub, installs
#   it, and checks the settings file. The settings, the Firebase key and uploaded files are copied
#   once from the old folder and kept between updates; the old folder is never changed.
# - It saves a copy of the database in /root/maham-backups (the last 5 are kept).
# - It starts the new release on a spare port first, with scheduled jobs off, to see it answer.
# - Then it moves the live port (1002) to the new release. If the new release does not answer,
#   it puts back whatever ran before by itself. The old server stays in pm2, stopped, so
#   switch-back-server.sh can start it again in seconds.
# Run it again for every later update; it does nothing when the server already runs the newest.
{
MAHAM_REPO_URL="${MAHAM_REPO_URL:-git@github.com:almailgroup/MahamSecurity.git}"
MAHAM_KEYS_PAGE="https://github.com/almailgroup/MahamSecurity/settings/keys/new"
MAHAM_OLD_DIR="${MAHAM_OLD_DIR:-/home/maham-security/security-saas-backend}"
MAHAM_OLD_PM2="${MAHAM_OLD_PM2:-security-saas-backend-1002}"
MAHAM_APP_DIR="${MAHAM_APP_DIR:-/home/maham-security/maham-api}"
MAHAM_PM2="${MAHAM_PM2:-maham-api}"
MAHAM_LIVE_PORT="${MAHAM_LIVE_PORT:-1002}"
MAHAM_TRIAL_PORT="${MAHAM_TRIAL_PORT:-1012}"
MAHAM_NODE_VERSION=v22.24.0
MAHAM_NODE_SHA256=041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463
MAHAM_NODE_ROOT="${MAHAM_NODE_ROOT:-/opt/maham-node}"
MAHAM_GITHUB_KEY="${MAHAM_GITHUB_KEY:-/root/.ssh/maham_github}"
MAHAM_BACKUPS="${MAHAM_BACKUPS:-/root/maham-backups}"

maham_say() { printf '%s\n' "$*"; }
maham_stop() { printf '\nSTOPPED: %s\n' "$*"; }
# Long runs of letters and digits (keys, tokens) never reach the screen.
maham_hide() { sed -E 's/[A-Za-z0-9+_=\/-]{32,}/<hidden>/g'; }
maham_running() { local pid; pid="$(pm2 pid "$1" 2>/dev/null | tail -n 1)"; [ -n "$pid" ] && [ "$pid" != 0 ]; }
maham_exists() { pm2 describe "$1" >/dev/null 2>&1; }

# Status code of a request through this server's web server, as a visitor would make it.
maham_public() {
    if [ -n "${MAHAM_PUBLIC_BASE:-}" ]; then
        curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'lang: en' "$MAHAM_PUBLIC_BASE$1"
    else
        curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'lang: en' \
            --resolve maham.solutions:443:127.0.0.1 "https://maham.solutions$1"
    fi
}

# Healthy = /health on the port answers 200 from the expected release (X-Maham-Release).
maham_healthy() {
    local headers
    headers="$(curl -fsS --max-time 5 -o /dev/null -D - "http://127.0.0.1:$1/health" 2>/dev/null)" || return 1
    printf '%s' "$headers" | tr -d '\r' | grep -qix "x-maham-release: $2"
}
maham_wait_healthy() { # port release-id
    local tries=45
    while [ "$tries" -gt 0 ]; do
        sleep 2
        maham_healthy "$1" "$2" && return 0
        tries=$((tries - 1))
    done
    return 1
}

# Starts a release under pm2 with Maham's own Node. Arguments: pm2 name, port, release id,
# release folder ("" = the "current" link), scheduled jobs ("" = as the settings say), log prefix.
maham_start() {
    env -u RUN_SCHEDULED_JOBS \
        MAHAM_APP_DIR="$MAHAM_APP_DIR" MAHAM_PM2_NAME="$1" MAHAM_PORT="$2" MAHAM_RELEASE_ID="$3" \
        MAHAM_RELEASE_DIR="$4" MAHAM_LOG_PREFIX="$6" MAHAM_NODE="$MAHAM_NODE_HOME/bin/node" \
        ${5:+RUN_SCHEDULED_JOBS="$5"} \
        pm2 start "${4:-$MAHAM_APP_DIR/current}/deploy/ecosystem.config.cjs" >/dev/null 2>&1
}

maham_point_current() { ln -sfn "$1" "$MAHAM_APP_DIR/current.next" && mv -Tf "$MAHAM_APP_DIR/current.next" "$MAHAM_APP_DIR/current"; }

# Uploaded files of the old server (it runs from build/, so they are in build/uploads).
maham_copy_uploads() {
    local from
    for from in "$MAHAM_OLD_DIR/build/uploads" "$MAHAM_OLD_DIR/uploads"; do
        [ -d "$from" ] && cp -an "$from/." "$MAHAM_APP_DIR/shared/uploads/" 2>/dev/null
    done
    return 0
}

maham_update() {
    if [ "$(id -u)" != 0 ]; then maham_stop "sign in as root first. Nothing was changed."; return 1; fi
    local tool
    for tool in git curl pm2 tar sha256sum ${MAHAM_SKIP_BACKUP:-mongodump}; do
        command -v "$tool" >/dev/null 2>&1 || { maham_stop "$tool is not installed on this server. Nothing was changed."; return 1; }
    done

    local mode
    if maham_exists "$MAHAM_PM2"; then mode=update
    elif maham_exists "$MAHAM_OLD_PM2"; then mode=first
    else maham_stop "neither $MAHAM_PM2 nor $MAHAM_OLD_PM2 is in pm2. Nothing was changed."; return 1
    fi
    if [ "$mode" = first ] && [ ! -f "$MAHAM_OLD_DIR/.env" ]; then
        maham_stop "$MAHAM_OLD_DIR/.env not found. Nothing was changed."; return 1
    fi
    mkdir -p "$MAHAM_APP_DIR/releases" "$MAHAM_APP_DIR/shared/logs" "$MAHAM_APP_DIR/shared/uploads"
    chmod 700 "$MAHAM_APP_DIR/shared"

    # 1. Maham's own Node 22 (the other sites keep the server's Node).
    local MAHAM_NODE_HOME="$MAHAM_NODE_ROOT/node-$MAHAM_NODE_VERSION-linux-x64"
    if [ ! -x "$MAHAM_NODE_HOME/bin/node" ]; then
        if [ "$(uname -m)" != x86_64 ]; then maham_stop "this server is not x86_64. Nothing was changed."; return 1; fi
        maham_say "Getting Node $MAHAM_NODE_VERSION for Maham..."
        local tmp; tmp="$(mktemp -d)"
        if ! curl -fsSL --max-time 600 -o "$tmp/node.tar.gz" "https://nodejs.org/dist/$MAHAM_NODE_VERSION/node-$MAHAM_NODE_VERSION-linux-x64.tar.gz" ||
            ! printf '%s  %s\n' "$MAHAM_NODE_SHA256" "$tmp/node.tar.gz" | sha256sum -c --status; then
            rm -rf "$tmp"; maham_stop "Node could not be downloaded, or its checksum did not match. Nothing was changed."; return 1
        fi
        mkdir -p "$MAHAM_NODE_ROOT" && tar -xzf "$tmp/node.tar.gz" -C "$MAHAM_NODE_ROOT"; rm -rf "$tmp"
    fi
    if [ "$("$MAHAM_NODE_HOME/bin/node" -v 2>/dev/null)" != "$MAHAM_NODE_VERSION" ]; then
        maham_stop "Maham's Node in $MAHAM_NODE_HOME does not start. Nothing was changed."; return 1
    fi
    local node="$MAHAM_NODE_HOME/bin/node" npath="$MAHAM_NODE_HOME/bin:$PATH"

    # 2. Read access to the code on GitHub (a deploy key: read-only, this repository only).
    case "$MAHAM_REPO_URL" in git@github.com:*)
        for tool in ssh ssh-keygen; do
            command -v "$tool" >/dev/null 2>&1 || { maham_stop "$tool is not installed on this server. Nothing was changed."; return 1; }
        done
        mkdir -p /root/.ssh && chmod 700 /root/.ssh
        [ -f "$MAHAM_GITHUB_KEY" ] || ssh-keygen -q -t ed25519 -N "" -C "maham-server-read-only" -f "$MAHAM_GITHUB_KEY"
        local hosts="$MAHAM_APP_DIR/github_known_hosts"
        if [ ! -s "$hosts" ]; then
            # GitHub publishes its server keys on its API, over a checked (HTTPS) connection.
            curl -fsS --max-time 20 https://api.github.com/meta | "$node" -e '
                let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
                    for (const k of JSON.parse(s).ssh_keys || []) console.log("github.com " + k);
                });' 2>/dev/null > "$hosts.tmp"
            if [ -s "$hosts.tmp" ]; then mv "$hosts.tmp" "$hosts"; else rm -f "$hosts.tmp"; maham_stop "GitHub's server keys could not be read. Nothing was changed."; return 1; fi
        fi
        # Every git step below uses this key (only inside this script). If port 22 is closed,
        # GitHub also answers on port 443 (ssh.github.com, the same server keys).
        local ssh_base="ssh -i $MAHAM_GITHUB_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$hosts -o ConnectTimeout=15"
        local -x GIT_SSH_COMMAND="$ssh_base"
        local probe
        if ! probe="$(git ls-remote "$MAHAM_REPO_URL" refs/heads/main 2>&1 >/dev/null)" &&
            printf '%s' "$probe" | grep -qiE "timed out|refused|unreachable|resolve"; then
            GIT_SSH_COMMAND="$ssh_base -o HostName=ssh.github.com -o Port=443 -o HostKeyAlias=github.com"
            probe=""
        fi
        if ! probe="$(git ls-remote "$MAHAM_REPO_URL" refs/heads/main 2>&1 >/dev/null)"; then
            # Not reachable (or not the real GitHub) is a different problem from a missing key.
            if printf '%s' "$probe" | grep -qiE "timed out|refused|unreachable|resolve|host key" ||
                ! printf '%s' "$probe" | grep -qiE "permission denied|not found"; then
                printf '%s\n' "$probe" | tail -n 3 | maham_hide
                maham_stop "this server could not reach GitHub (above). Nothing was changed."; return 1
            fi
            maham_say ""
            maham_say "ONE-TIME STEP: give this server read access to the code on GitHub."
            maham_say "  1. Open $MAHAM_KEYS_PAGE"
            maham_say "  2. Title: Hostinger server"
            maham_say "  3. Key: copy the whole line below, starting with ssh-ed25519"
            maham_say "  4. Leave \"Allow write access\" unticked, and click Add key."
            maham_say "  5. Paste this script here again."
            maham_say ""
            cat "$MAHAM_GITHUB_KEY.pub"
            maham_stop "waiting for the key to be added on GitHub. Nothing was changed."
            return 1
        fi
        ;;
    esac

    # 3. The newest code from GitHub (only the backend folder is downloaded).
    local code="$MAHAM_APP_DIR/code"
    maham_say "Getting the newest version from GitHub..."
    if [ ! -d "$code/.git" ]; then
        rm -rf "$code"
        git clone -q --depth 1 --filter=blob:none --sparse --branch main "$MAHAM_REPO_URL" "$code" > "$MAHAM_APP_DIR/shared/logs/git.log" 2>&1 &&
            git -C "$code" sparse-checkout set backend >> "$MAHAM_APP_DIR/shared/logs/git.log" 2>&1
    else
        git -C "$code" fetch -q --depth 1 origin main > "$MAHAM_APP_DIR/shared/logs/git.log" 2>&1 &&
            git -C "$code" reset -q --hard FETCH_HEAD >> "$MAHAM_APP_DIR/shared/logs/git.log" 2>&1
    fi
    if [ ! -f "$code/backend/package.json" ] || [ -n "$(git -C "$code" status --porcelain 2>/dev/null)" ]; then
        tail -n 5 "$MAHAM_APP_DIR/shared/logs/git.log" | maham_hide
        maham_stop "the code could not be downloaded from GitHub (above). Nothing was changed."; return 1
    fi
    local sha when; sha="$(git -C "$code" rev-parse --short=8 HEAD)"; when="$(git -C "$code" log -1 --format=%cs)"
    local before_release=""; [ -L "$MAHAM_APP_DIR/current" ] && before_release="$(readlink -f "$MAHAM_APP_DIR/current")"
    if [ "$mode" = update ] && [ "${before_release##*-}" = "$sha" ] && maham_running "$MAHAM_PM2" && [ -z "${MAHAM_FORCE:-}" ]; then
        maham_say ""; maham_say "DONE: the server already runs the newest version ($sha, $when). Nothing to do."; return 0
    fi

    # 4. The new release, with the kept settings, key, logs and uploads.
    local id; id="$(date -u +%Y%m%d-%H%M%S)-$sha"
    local rel="$MAHAM_APP_DIR/releases/$id" shared="$MAHAM_APP_DIR/shared"
    mkdir -p "$rel" && cp -a "$code/backend/." "$rel/"
    if [ ! -f "$shared/.env" ]; then cp "$MAHAM_OLD_DIR/.env" "$shared/.env"; fi
    chmod 600 "$shared/.env"
    if [ ! -f "$shared/firebaseToken.json" ]; then
        local key
        for key in "$MAHAM_OLD_DIR/src/utils/firebase/firebaseToken.json" "$MAHAM_OLD_DIR/build/src/utils/firebase/firebaseToken.json"; do
            if [ -f "$key" ]; then cp "$key" "$shared/firebaseToken.json"; chmod 600 "$shared/firebaseToken.json"; break; fi
        done
    fi
    if [ ! -f "$shared/firebaseToken.json" ] && ! grep -q '^FIREBASE_SERVICE_ACCOUNT=' "$shared/.env"; then
        rm -rf "$rel"; maham_stop "no Firebase key found in $MAHAM_OLD_DIR. Nothing was changed."; return 1
    fi
    [ -f "$shared/.uploads-copied" ] || { maham_copy_uploads; touch "$shared/.uploads-copied"; }
    ln -sfn "$shared/.env" "$rel/.env"
    rm -rf "$rel/logs" "$rel/uploads"
    ln -sfn "$shared/logs" "$rel/logs"
    ln -sfn "$shared/uploads" "$rel/uploads"
    if [ -f "$shared/firebaseToken.json" ]; then
        mkdir -p "$rel/src/utils/firebase" && ln -sfn "$shared/firebaseToken.json" "$rel/src/utils/firebase/firebaseToken.json"
    fi

    maham_say "Installing version $sha ($when) with Node $MAHAM_NODE_VERSION..."
    if ! (cd "$rel" && PATH="$npath" npm ci --omit=dev --no-audit --no-fund --loglevel=error) > "$shared/logs/install-$id.log" 2>&1; then
        tail -n 15 "$shared/logs/install-$id.log" | maham_hide
        rm -rf "$rel"; maham_stop "installing the packages failed (above). Nothing was changed."; return 1
    fi

    # 5. The settings file has everything this version needs (names only are shown).
    local check
    check="$(cd "$rel" && PORT="$MAHAM_LIVE_PORT" PATH="$npath" "$node" -r dotenv/config --import tsx --input-type=module \
        -e 'const m = await import("./src/utils/config/envValidator.ts"); await m.verifyEnv(); console.log("SETTINGS_OK");' 2>&1)"
    if ! printf '%s' "$check" | grep -q SETTINGS_OK; then
        printf '%s\n' "$check" | grep -i "missing or invalid" | maham_hide
        rm -rf "$rel"; maham_stop "the settings file is missing settings this version needs (above). Nothing was changed."; return 1
    fi

    # 6. A copy of the database, before anything changes.
    if [ -z "${MAHAM_SKIP_BACKUP:-}" ]; then
        mkdir -p "$MAHAM_BACKUPS" && chmod 700 "$MAHAM_BACKUPS"
        local cfg dump where uri
        uri="$(cd "$rel" && "$node" -e 'const d=require("dotenv").parse(require("fs").readFileSync(".env"));process.stdout.write(d.DATABASE_URL||"")')"
        case "$uri" in *mongodb.net*) where="MongoDB Atlas" ;; *127.0.0.1* | *localhost*) where="this server" ;; *) where="another server" ;; esac
        cfg="$(mktemp /root/.maham-dump-XXXXXX)"; chmod 600 "$cfg"
        printf "uri: '%s'\n" "${uri//\'/\'\'}" > "$cfg"; uri=""
        dump="$MAHAM_BACKUPS/maham-$(date -u +%Y%m%d-%H%M%S).archive.gz"
        maham_say "Saving a copy of the database (on $where)..."
        if ! mongodump --config="$cfg" --archive="$dump" --gzip --quiet > "$shared/logs/backup-$id.log" 2>&1; then
            rm -f "$cfg" "$dump"; tail -n 5 "$shared/logs/backup-$id.log" | maham_hide
            rm -rf "$rel"; maham_stop "the database copy failed (above), so nothing was changed."; return 1
        fi
        rm -f "$cfg"
        maham_say "Database copy: $dump ($(du -h "$dump" | cut -f1))"
        ls -1t "$MAHAM_BACKUPS"/maham-*.archive.gz 2>/dev/null | tail -n +6 | xargs -r rm -f
    fi

    # 7. A trial start on a spare port, with scheduled jobs off, so users get nothing twice.
    if curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$MAHAM_TRIAL_PORT/"; then
        rm -rf "$rel"; maham_stop "port $MAHAM_TRIAL_PORT is in use, so the trial start can't run. Nothing was changed."; return 1
    fi
    maham_say "Trial start of the new version on port $MAHAM_TRIAL_PORT..."
    pm2 delete "$MAHAM_PM2-trial" >/dev/null 2>&1
    : > "$shared/logs/trial-error.log"
    maham_start "$MAHAM_PM2-trial" "$MAHAM_TRIAL_PORT" "$id" "$rel" false trial
    if ! maham_wait_healthy "$MAHAM_TRIAL_PORT" "$id"; then
        maham_say "Its health check answered: $(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:$MAHAM_TRIAL_PORT/health") (200 = ready, 503 = no database or Redis, 000 = not running)"
        tail -n 20 "$shared/logs/trial-error.log" | maham_hide
        pm2 delete "$MAHAM_PM2-trial" >/dev/null 2>&1; rm -rf "$rel"
        maham_stop "the new version did not get ready within 90 seconds (details above). Nothing was changed."; return 1
    fi
    pm2 delete "$MAHAM_PM2-trial" >/dev/null 2>&1

    # 8. The switch: the live port moves to the new release; on any failure, back as it was.
    local api_before socket_before old_was_on=false new_was_on=false
    api_before="$(maham_public '/api/cms/public-cms?type=1')"
    socket_before="$(maham_public '/socket.io/?EIO=4&transport=polling')"
    maham_say "Before: /api $api_before, /socket.io $socket_before"
    maham_running "$MAHAM_OLD_PM2" && old_was_on=true
    maham_running "$MAHAM_PM2" && new_was_on=true
    maham_say "Switching the live server to version $sha (a few seconds without answers)..."
    [ "$old_was_on" = true ] && pm2 stop "$MAHAM_OLD_PM2" >/dev/null 2>&1
    pm2 delete "$MAHAM_PM2" >/dev/null 2>&1
    [ "$old_was_on" = true ] && maham_copy_uploads
    maham_point_current "$rel"
    maham_start "$MAHAM_PM2" "$MAHAM_LIVE_PORT" "$id" "" "" pm2

    local ok=false api_after socket_after
    if maham_wait_healthy "$MAHAM_LIVE_PORT" "$id"; then
        api_after="$(maham_public '/api/cms/public-cms?type=1')"
        socket_after="$(maham_public '/socket.io/?EIO=4&transport=polling')"
        maham_say "After:  /api $api_after, /socket.io $socket_after, health 200 from the new version"
        if [ "$api_after" = 200 ] && [ "$socket_after" = 200 ]; then ok=true; fi
    else
        tail -n 20 "$shared/logs/pm2-error.log" 2>/dev/null | maham_hide
    fi

    if [ "$ok" != true ]; then
        maham_say "The new version did not answer as it should. Putting back what ran before..."
        pm2 delete "$MAHAM_PM2" >/dev/null 2>&1
        if [ -n "$before_release" ]; then maham_point_current "$before_release"; else rm -f "$MAHAM_APP_DIR/current"; fi
        if [ "$new_was_on" = true ] && [ -n "$before_release" ]; then
            maham_start "$MAHAM_PM2" "$MAHAM_LIVE_PORT" "$(basename "$before_release")" "" "" pm2
        fi
        [ "$old_was_on" = true ] && pm2 start "$MAHAM_OLD_PM2" >/dev/null 2>&1
        sleep 8
        pm2 save >/dev/null 2>&1
        rm -rf "$rel"
        maham_say "Now: /api $(maham_public '/api/cms/public-cms?type=1'), /socket.io $(maham_public '/socket.io/?EIO=4&transport=polling')"
        maham_stop "the server is back on what ran before. Send the lines above to Claude."
        return 1
    fi

    pm2 save >/dev/null 2>&1
    # Keep the newest 3 releases, and always the one that ran before.
    local old_rel
    for old_rel in $(ls -1d "$MAHAM_APP_DIR"/releases/*/ 2>/dev/null | sed 's:/$::' | sort -r | tail -n +4); do
        [ "$old_rel" != "$rel" ] && [ "$old_rel" != "$before_release" ] && rm -rf "$old_rel"
    done
    maham_say ""
    maham_say "DONE: the Maham server now runs version $sha ($when) from GitHub."
    [ "$old_was_on" = true ] && maham_say "The old server ($MAHAM_OLD_PM2) is kept in pm2, stopped."
    maham_say "To go back: paste switch-back-server.sh."
    return 0
}

maham_update
unset -f maham_update maham_say maham_stop maham_hide maham_running maham_exists maham_public maham_healthy \
    maham_wait_healthy maham_start maham_point_current maham_copy_uploads
}
