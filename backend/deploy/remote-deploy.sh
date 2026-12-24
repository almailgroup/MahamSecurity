#!/usr/bin/env bash
# Runs on the Hostinger server; .github/workflows/backend-deploy.yml copies it there and runs it.
# backend/HOSTINGER.md explains the folders and the one-time setup.
#
#   ACTION=deploy   (default) unpack RELEASE_TGZ as a new release, install, switch, check health.
#                   If the health check fails, it goes back to the previous release by itself.
#   ACTION=rollback go back to the release before the current one.
#
# Settings (environment variables):
#   APP_DIR       e.g. /srv/maham/api — holds releases/, shared/ and the "current" link
#   PM2_NAME      the pm2 process name, e.g. maham-api
#   APP_PORT      the PORT in shared/.env; used for the health check on 127.0.0.1
#   RELEASE_TGZ   the packaged backend folder (deploy only)
#   RELEASE_ID    the new release's folder name (deploy only)
#   REPLACE_PM2   optional: an older pm2 process to stop first (the one-time switch-over).
#                 It is started again if the new release fails, and left stopped otherwise.
#   KEEP_RELEASES how many releases to keep (default 5)
set -euo pipefail
# Release folders sort by name (date and time first), the same way everywhere.
export LC_COLLATE=C

ACTION="${ACTION:-deploy}"
: "${APP_DIR:?APP_DIR is not set}" "${PM2_NAME:?PM2_NAME is not set}" "${APP_PORT:?APP_PORT is not set}"
REPLACE_PM2="${REPLACE_PM2:-}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"

say() { printf '==> %s\n' "$*"; }
fail() { printf '\nDEPLOY FAILED: %s\n' "$*" >&2; exit 1; }

# Node installed with nvm is set up in ~/.bashrc, which a non-interactive shell skips.
if ! command -v node >/dev/null && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
    set +u
    # shellcheck disable=SC1091
    . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    set -u
fi

command -v node >/dev/null || fail "node is not installed on the server."
command -v npm >/dev/null || fail "npm is not installed on the server."
command -v pm2 >/dev/null || fail "pm2 is not installed on the server."
command -v curl >/dev/null || fail "curl is not installed on the server."
node_major="$(node -p 'process.versions.node.split(".")[0]')"
[ "$node_major" -ge 20 ] || fail "The server has Node $node_major. The backend needs Node 20 or newer."

shared="$APP_DIR/shared"
releases="$APP_DIR/releases"
current="$APP_DIR/current"
[ -f "$shared/.env" ] || fail "$shared/.env is missing. Put the settings file there first (backend/HOSTINGER.md)."
mkdir -p "$releases" "$shared/logs" "$shared/uploads"

export MAHAM_APP_DIR="$APP_DIR" MAHAM_PM2_NAME="$PM2_NAME"

pm2_exists() { pm2 describe "$1" >/dev/null 2>&1; }
# Healthy = /health answers 200 *from the expected release* (the X-Maham-Release header), so an
# older process still holding the port can't pass the check.
healthy() {
    local headers
    headers="$(curl -fsS --max-time 5 -o /dev/null -D - "http://127.0.0.1:$APP_PORT/health" 2>/dev/null)" || return 1
    grep -qix "x-maham-release: $MAHAM_RELEASE_ID" <<<"${headers//$'\r'/}"
}
current_release() { if [ -L "$current" ]; then readlink -f "$current"; fi; }

# Points "current" at a release in one step, so it is never missing.
point_current_at() {
    ln -sfn "$1" "$current.next"
    mv -Tf "$current.next" "$current"
}

# Starts or restarts the process on whatever "current" points at, telling it its release name.
run_current() {
    MAHAM_RELEASE_ID="$(basename "$(current_release)")"
    export MAHAM_RELEASE_ID
    if pm2_exists "$PM2_NAME"; then
        pm2 restart "$PM2_NAME" --update-env >/dev/null
    else
        pm2 start "$(current_release)/deploy/ecosystem.config.cjs" >/dev/null
    fi
}

wait_until_healthy() {
    local tries=45
    while [ "$tries" -gt 0 ]; do
        sleep 2
        if healthy; then return 0; fi
        tries=$((tries - 1))
    done
    return 1
}

show_recent_errors() {
    local log="$shared/logs/pm2-error.log"
    if [ -f "$log" ]; then
        say "Last lines of the error log:"
        tail -n 25 "$log" || true
    fi
}

# The release just before the given one, by folder name (names start with the date and time).
release_before() {
    local target="$1" previous="" dir
    for dir in "$releases"/*/; do
        dir="${dir%/}"
        [ -d "$dir" ] || continue
        if [ "$dir" = "$target" ]; then break; fi
        previous="$dir"
    done
    printf '%s' "$previous"
}

if [ "$ACTION" = "rollback" ]; then
    now="$(current_release)"
    [ -n "$now" ] || fail "There is no current release to go back from."
    previous="$(release_before "$now")"
    [ -n "$previous" ] || fail "There is no earlier release to go back to."
    say "Going back from $(basename "$now") to $(basename "$previous")"
    point_current_at "$previous"
    run_current
    if wait_until_healthy; then
        pm2 save >/dev/null
        say "Back on $(basename "$previous"). It answers its health check."
        exit 0
    fi
    show_recent_errors
    say "The earlier release did not answer either. Switching forward again to $(basename "$now")."
    point_current_at "$now"
    run_current
    fail "Rollback did not work; the server is on $(basename "$now") again."
fi

[ "$ACTION" = "deploy" ] || fail "Unknown ACTION \"$ACTION\" (use deploy or rollback)."
: "${RELEASE_TGZ:?RELEASE_TGZ is not set}" "${RELEASE_ID:?RELEASE_ID is not set}"
[ -f "$RELEASE_TGZ" ] || fail "The package $RELEASE_TGZ was not found."

release="$releases/$RELEASE_ID"
[ ! -e "$release" ] || fail "$release already exists."

say "Unpacking release $RELEASE_ID"
mkdir -p "$release"
tar -xzf "$RELEASE_TGZ" -C "$release"

# Settings, keys, logs and uploaded files live in shared/ and carry over between releases.
ln -sfn "$shared/.env" "$release/.env"
rm -rf "$release/logs" "$release/uploads"
ln -sfn "$shared/logs" "$release/logs"
ln -sfn "$shared/uploads" "$release/uploads"
if [ -f "$shared/firebaseToken.json" ]; then
    ln -sfn "$shared/firebaseToken.json" "$release/src/utils/firebase/firebaseToken.json"
fi

say "Installing packages (Node $(node -v))"
if ! (cd "$release" && npm ci --omit=dev --no-audit --no-fund --loglevel=error); then
    rm -rf "$release"
    fail "Installing packages failed. Nothing was changed on the running server."
fi

previous="$(current_release)"
replaced_was_running=false
if [ -n "$REPLACE_PM2" ] && [ "$REPLACE_PM2" != "$PM2_NAME" ] && pm2_exists "$REPLACE_PM2"; then
    say "Stopping the old process \"$REPLACE_PM2\" (kept, not deleted)"
    pm2 stop "$REPLACE_PM2" >/dev/null
    replaced_was_running=true
fi

say "Switching to $RELEASE_ID"
point_current_at "$release"
run_current

if wait_until_healthy; then
    pm2 save >/dev/null
    # Keep the newest releases; never remove the current one or the one before it.
    keep_previous="$(release_before "$release")"
    mapfile -t newest_first < <(printf '%s\n' "$releases"/*/ | sed 's:/$::' | sort -r)
    for old in "${newest_first[@]:KEEP_RELEASES}"; do
        if [ -d "$old" ] && [ "$old" != "$release" ] && [ "$old" != "$keep_previous" ]; then rm -rf "$old"; fi
    done
    rm -f "$RELEASE_TGZ"
    say "Done. $PM2_NAME runs $RELEASE_ID and answers its health check."
    exit 0
fi

show_recent_errors
say "The new release did not answer its health check within 90 seconds. Undoing."
if [ -n "$previous" ]; then
    point_current_at "$previous"
    run_current
    wait_until_healthy && say "Back on $(basename "$previous")." || say "The previous release is not answering either. Check the server."
else
    pm2 delete "$PM2_NAME" >/dev/null 2>&1 || true
    rm -f "$current"
fi
if [ "$replaced_was_running" = true ]; then
    say "Starting the old process \"$REPLACE_PM2\" again"
    pm2 start "$REPLACE_PM2" >/dev/null
fi
pm2 save >/dev/null || true
rm -rf "$release"
fail "The new release was not healthy, so the deploy was undone."
