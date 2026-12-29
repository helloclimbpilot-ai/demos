#!/bin/bash
set -u
cd ~/workspace/round7-staging/anns-restaurant
REPO=helloclimbpilot-ai/demos
SLUG=anns-restaurant
put() {
  local file="$1"
  local path="demos/$SLUG/$file"
  local sha=""
  sha=$(gh api "repos/$REPO/contents/$path" --jq .sha 2>/dev/null || true)
  if [ -n "$sha" ] && [ "$sha" != "null" ]; then
    gh api "repos/$REPO/contents/$path" -X PUT -f message="Round 7 Wave 3: $SLUG $file" -f content="$(base64 -w0 "$file")" -f sha="$sha" --jq .commit.sha >/dev/null && echo "PUT(update) $file" || echo "FAIL $file"
  else
    gh api "repos/$REPO/contents/$path" -X PUT -f message="Round 7 Wave 3: $SLUG $file" -f content="$(base64 -w0 "$file")" --jq .commit.sha >/dev/null && echo "PUT $file" || echo "FAIL $file"
  fi
}
for f in index.html menu.html breakfast.html lunch.html sweets.html about.html gallery.html reviews.html contact.html order.html social-pitch.html style.css tiktok-anns.mp4 tiktok-anns-poster.jpg; do put "$f"; done
for f in assets/img/*; do put "$f"; done
echo "ALL DONE"
