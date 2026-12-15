#!/bin/sh
# 옛 사이트 닫기 — 본판 전환이 끝난 뒤에만 (2026-12-02 0시). seiseki·kitaku 첫 화면을 「새 사이트로 옮겼습니다」 안내(4초 뒤 이동)로 바꿈.
#   작업 폴더(~/ilgong/seiseki, ~/ilgong/kitaku-quiz)는 건드리지 않고, 임시 폴더에 새로 받아(clone) 안내 쪽만 바꿔 올림.
#   되돌리기: 그 저장소에서 마지막 커밋을 git revert.
set -e
cd "$(dirname "$0")/../.."
PAGE="$PWD/tools/_migration/moved/index.html"
TMP=$(mktemp -d)
close_repo() {   # $1 = 저장소(owner/name)  나머지 = 안내 쪽으로 바꿀 파일들(저장소 안 경로)
  repo="$1"; shift
  git clone -q --depth 1 "https://github.com/$repo.git" "$TMP/$repo" && cd "$TMP/$repo"
  for f in "$@"; do mkdir -p "$(dirname "$f")"; cp "$PAGE" "$f"; git add "$f"; done
  git commit -q -m "사이트 닫음 — 새 사이트(cw-sogolab.github.io/won-sogo)로 옮김 안내" && git push -q && echo "$repo 닫음 ($(git log --oneline -1 | cut -c1-7))"
  cd - >/dev/null
}
close_repo cw-sogolab/seiseki docs/index.html docs/404.html docs/dev/index.html
close_repo cw-sogolab/kitaku index.html dev/index.html
rm -rf "$TMP"
echo "끝 — 1~2분 뒤 https://cw-sogolab.github.io/seiseki/ · https://cw-sogolab.github.io/kitaku/ 에서 안내가 보입니다"
