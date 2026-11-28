#!/bin/sh
# check_public.sh: fails (exit 1) if the versioned tree or the branch's commit log is not safe to publish.
# Checks: secrets and Wi-Fi credentials, data files, firmware binaries, private-repo mentions, tool attribution.
# Usage: sh scripts/check_public.sh        (run from anywhere inside the repo; also used by CI)
# Env:   CHECK_LOG_RANGE=<rev-range>  commit-log scope. Default: origin/main..HEAD when the branch has new commits,
#                                     otherwise all history. Use CHECK_LOG_RANGE=HEAD to audit the full history.
#        STRICT_TOOL=1                also fail on tool-name mentions in files (otherwise only a warning)
# Note:  this file is excluded from the content scan because it holds the search patterns as literals.

set -u
cd "$(git rev-parse --show-toplevel)" || exit 2

SELF='scripts/check_public.sh'
FAILS=0
if [ -z "${CHECK_LOG_RANGE:-}" ]; then
  if git rev-parse -q --verify origin/main >/dev/null 2>&1 && [ -n "$(git log --format=%h origin/main..HEAD 2>/dev/null | head -n 1)" ]; then CHECK_LOG_RANGE=origin/main..HEAD; else CHECK_LOG_RANGE=HEAD; fi
fi
fail() { printf 'FAIL  %s\n' "$1"; FAILS=$((FAILS + 1)); }
ok()   { printf 'ok    %s\n' "$1"; }

# Tracked paths (index), NUL-safe enough for repo paths without newlines.
FILES=$(git ls-files)

# 1. Data files, firmware binaries, env files, oversized blobs.
BAD_FILES=$(printf '%s\n' "$FILES" | grep -i -E '(^data/|\.(csv|tsv|sqlite3?|db|zip|7z|rar|tar|tgz|gz|bin|elf|uf2)$|(^|/)\.env($|\.)|(^|/)secrets\.h$)' || true)
if [ -n "$BAD_FILES" ]; then fail "forbidden files tracked (data, firmware, env):"; printf '%s\n' "$BAD_FILES" | sed 's/^/        /'; else ok "no data/firmware/env files tracked"; fi

BIG=""
for f in $FILES; do
  [ -f "$f" ] || continue
  sz=$(wc -c < "$f" | tr -d ' ')
  [ "$sz" -gt 5242880 ] && BIG="$BIG $f($sz)"
done
if [ -n "$BIG" ]; then fail "files over 5 MB (possible corpus copy):$BIG"; else ok "no file over 5 MB"; fi

# 2. Secrets: gitleaks when installed, plus a git grep fallback that always runs.
if command -v gitleaks >/dev/null 2>&1; then
  if gitleaks git --no-banner --redact --log-opts="$CHECK_LOG_RANGE" . >/dev/null 2>&1; then ok "gitleaks: no leaks in history"; else fail "gitleaks reported leaks (run: gitleaks git --redact .)"; fi
else
  printf 'note  gitleaks not installed, using git grep fallback only\n'
fi

SECRET_RE='AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(api[_-]?key|secret|token|passwd|password)[A-Za-z_]*[[:space:]]*[:=][[:space:]]*["'"'"'][A-Za-z0-9/+_.=-]{12,}["'"'"']'
WIFI_RE='(wifi|wlan)?_?(ssid|psk|pass(word)?)[A-Za-z_]*[[:space:]]*(\[\])?[[:space:]]*(=|\()[[:space:]]*"[^"]+"|WiFi\.begin[[:space:]]*\([[:space:]]*"[^"]+"'
HITS=$(git grep -I -n -i -E -e "$SECRET_RE" -- . ":(exclude)$SELF" || true)
if [ -n "$HITS" ]; then fail "secret-like strings:"; printf '%s\n' "$HITS" | sed 's/^/        /'; else ok "no secret-like strings"; fi
WH=$(git grep -I -n -i -E -e "$WIFI_RE" -- . ":(exclude)$SELF" | grep -v -i -E 'YOUR_|CHANGE_?ME|<[a-z_ ]+>|example|placeholder' || true)
if [ -n "$WH" ]; then fail "hard-coded Wi-Fi SSID/password:"; printf '%s\n' "$WH" | sed 's/^/        /'; else ok "no hard-coded Wi-Fi credentials"; fi

# 3. Private-repo mentions and tool attribution, in files and in the commit log.
PRIV_RE='lend4i[u]|knowledge-bas[e]|procedur[e]s|quipu-knowledg[e]'   # bracketed so this file does not match its own patterns
ATTR_RE='Generated with|Co-Authored-By|noreply@anthropic'
TOOL_RE='Claude Code|claude\.ai'
PH=$(git grep -I -n -i -E -e "$PRIV_RE" -e "$ATTR_RE" -- . ":(exclude)$SELF" || true)
if [ -n "$PH" ]; then fail "private-repo or tool-attribution mentions in files:"; printf '%s\n' "$PH" | sed 's/^/        /'; else ok "no private/attribution mentions in files"; fi
TH=$(git grep -I -n -i -E -e "$TOOL_RE" -- . ":(exclude)$SELF" || true)
if [ -n "$TH" ]; then
  if [ "${STRICT_TOOL:-0}" = 1 ]; then fail "tool-name mentions in files:"; else printf 'warn  tool-name mentions in files (AI-use declaration?); STRICT_TOOL=1 makes this fail:
'; fi
  printf '%s
' "$TH" | sed 's/^/        /'
fi
PN=$(printf '%s\n' "$FILES" | grep -i -E "$PRIV_RE" || true)
if [ -n "$PN" ]; then fail "private-repo mentions in file names:"; printf '%s\n' "$PN" | sed 's/^/        /'; fi

LOG=$(git log --format='%an <%ae>%n%B' "$CHECK_LOG_RANGE" 2>/dev/null | grep -i -E "$PRIV_RE|$ATTR_RE" || true)
if [ -n "$LOG" ]; then fail "private/attribution mentions in commit log:"; printf '%s\n' "$LOG" | sed 's/^/        /'; else ok "commit log clean"; fi

if [ "$FAILS" -ne 0 ]; then printf '\nRESULT: FAIL (%s check(s))\n' "$FAILS"; exit 1; fi
printf '\nRESULT: PASS\n'
