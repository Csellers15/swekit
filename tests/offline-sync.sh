#!/bin/sh
# Linux, inside an offline container. Exercise real Git with a local-only transport.
set -eu
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
cli="$PWD/src/cli.ts"
export HOME="$root" SWEKIT_HOME="$root/state" GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid
export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid
cd "$root"
mkdir state helpers
git init -qb main upstream
git -C upstream commit -qm base --allow-empty
git clone -q --no-local upstream notes
url=https://github.com/example/notes.git
git -C notes remote set-url origin "$url"
git init -qb main app
git -C app commit -qm base --allow-empty
git -C app worktree add -qb linked "$root/linked"
printf '"%s": personal\n' "$root" > state/profiles.yaml
printf '%s\n%s\n' "$root/notes" "$url" > state/notebook.txt
cat > helpers/git-remote-https <<'EOF'
#!/bin/sh
set -eu
test "$2" = https://github.com/example/notes.git
echo fetch >> "$HOME/events"
while read -r cmd; do
	case "$cmd" in
		capabilities) printf 'connect\n\n' ;;
		'connect git-upload-pack') printf '\n'; exec git upload-pack "$HOME/upstream" ;;
		*) exit 1 ;;
	esac
done
EOF
chmod 700 helpers/git-remote-https
export GIT_EXEC_PATH="$root/helpers"
cd linked
sync_notes() { node "$cli" notebook sync; }
deny() { if sync_notes >/dev/null 2>&1; then exit 1; fi; }
git -C ../upstream commit -qm next --allow-empty
sync_notes
test "$(git -C ../notes rev-parse HEAD)" = "$(git -C ../upstream rev-parse HEAD)"
export SWEKIT_SESSION_PROFILE=work
deny
unset SWEKIT_SESSION_PROFILE
echo private > ../notes/local
deny
test "$(cat ../notes/local)" = private
test "$(wc -l < ../events)" -eq 1
git -C ../notes add local
git -C ../notes commit -qm local
before=$(git -C ../notes rev-parse HEAD)
git -C ../upstream commit -qm divergent --allow-empty
deny
test "$(wc -l < ../events)" -eq 2
test "$(git -C ../notes rev-parse HEAD)" = "$before"
test "$(cat ../notes/local)" = private
echo 'PASS linked checkout fast-forward, cross-profile, dirty and divergent refusal'
