#!/bin/sh
# Optional Linux integration test. Run with sh tests/terminal.sh from the checkout.
set -eu
root=$(mktemp -d)
mux() { tmux -S "$root/socket" "$@"; }
cleanup() {
	mux kill-server 2>/dev/null || true
	rm -rf -- "$root"
}
trap cleanup EXIT
mkdir "$root/work" "$root/bin" "$root/state"
printf '"%s/work": work\n' "$root" > "$root/state/profiles.yaml"
cat > "$root/bin/claude" <<'EOF'
#!/bin/sh
set -eu
test -t 0 && test -t 1 && test -t 2 || exit 70
test -s "$2"
trap 'exit 130' INT
/usr/bin/stty size > initial
read -r message
echo "$message" > input
/usr/bin/stty size > resized
read -r ignored
EOF
chmod 700 "$root/bin/claude"
export CLI="$PWD/src/cli.ts" NODE_BIN="$(command -v node)" ROOT="$root"
cat > "$root/start" <<'EOF'
#!/bin/sh
cd "$ROOT/work" || exit 1
# Keep the observing shell alive when the entire foreground group gets Ctrl+C.
trap ':' INT
PATH="$ROOT/bin" SWEKIT_HOME="$ROOT/state" "$NODE_BIN" "$CLI" start
echo "$?" > result
EOF
wait_for() {
	for i in $(seq 1 100); do
		if test -s "$root/work/$1"; then return; fi
		sleep 0.1
	done
	echo "Timed out waiting for $1" >&2
	exit 1
}
mux -f /dev/null new-session -d -x 80 -y 24 'sh "$ROOT/start"'
wait_for initial
test "$(cat "$root/work/initial")" = '24 80'
mux resize-window -x 110 -y 32
mux send-keys probe Enter
wait_for resized
test "$(cat "$root/work/input")" = probe
test "$(cat "$root/work/resized")" = '32 110'
mux send-keys C-c
wait_for result
test "$(cat "$root/work/result")" = 130
test -z "$(ls -A "$root/state/sessions")"
echo 'PASS tmux input, resize, Ctrl+C, exit 130 and prompt cleanup'
