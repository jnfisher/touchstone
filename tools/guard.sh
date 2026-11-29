#!/usr/bin/env bash
# Fails if a tracked file has an extension that would carry MME source or data (CLAUDE.md rule 1).
# Nothing is allowed under art/ but the generated item art, art/items/<number>.webp (a manifest or a
# contact sheet there would carry item text), and no .webp anywhere else but the four painted poses
# of the mascot, web/src/lib/assets/basil/<pose>.webp.
set -u
cd "$(git rev-parse --show-toplevel)"
# -z: git quotes a name with unusual characters, and a quoted name would end in a double quote.
files=$(git ls-files -z | tr '\0' '\n')
bad=$(printf '%s\n' "$files" | grep -iE '\.(bas|frm|cls|frx|ctl|ctx|vbp|mdb|accdb|sqlite|db|c|h)$' || true)
art=$(printf '%s\n' "$files" | grep -iE '(^art/|\.webp$)' | grep -vE '^(art/items/[0-9]+|web/src/lib/assets/basil/(assaying|dozing|stumped|working))\.webp$' || true)
bad=$(printf '%s\n%s\n' "$bad" "$art" | sed '/^$/d')
if [ -n "$bad" ]; then
    echo "guard: forbidden file types are tracked:" >&2
    echo "$bad" >&2
    exit 1
fi
