#!/usr/bin/env bash
# Puts together what GitHub Pages serves: the committed files, without the workflows, the scripts and the READMEs.
#
#   bash scripts/assemble_site.sh [folder]        (default: site, which git ignores; it must not exist yet)
#
# A browser keeps every file for some minutes.  So that it never mixes the files of two publications (a new page with an old
# gate.js would not ask for the key), each stylesheet and script that a page names carries the commit as its version.
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:-site}
version=$(git rev-parse --short=8 HEAD)

mkdir "$out"
git archive HEAD | tar -x -C "$out"
rm -rf "$out/.github" "$out/scripts"
find "$out" -name README.md -delete
find "$out" -name '*.html' -exec sed -i -E "s#(href|src)=\"([^\":?]+\.(css|js))\"#\1=\"\2?v=$version\"#g" {} +

# A page must not name a file that is not there.
lost=0
while IFS=: read -r page file; do
  [ -f "$(dirname "$page")/$file" ] || { echo "$page names $file, which does not exist" >&2; lost=1; }
done < <(grep -roE '(href|src)="[^":?]+\.(css|js)\?v=' --include='*.html' "$out" | sed -E 's/(href|src)="//; s/\?v=$//')
[ "$lost" = 0 ] || exit 1
echo "$out: $(find "$out" -type f | wc -l) files, version $version"
