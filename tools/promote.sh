#!/bin/sh
# 개발판 → 본판 승격 (선생님이 개발판을 확인한 뒤에만). 사용: sh tools/promote.sh server | front | all
#   server : supabase/functions/api-dev → supabase/functions/api-prod (IS_PROD 만 true 로). 그 뒤 선생님이 api-prod 를 배포.
#   front  : docs/dev → docs (시안 v2·옛 단독 퀴즈 quiz·test.html 은 빼고, docs/assets/config.js 는 그대로). 그 뒤 푸시하면 본판 화면이 바뀜.
# 데이터(DB)는 두 판이 같이 씀. 코드만 따로.
cd "$(dirname "$0")/.." || exit 1
WHAT="${1:?server | front | all 중 하나를 적어 주세요}"
if [ "$WHAT" = server ] || [ "$WHAT" = all ]; then
  sh supabase/sync-engine.sh >/dev/null || exit 1
  mkdir -p supabase/functions/api-prod
  rsync -a --delete supabase/functions/api-dev/ supabase/functions/api-prod/ || exit 1
  sed -i '' 's/^const IS_PROD = false;/const IS_PROD = true;/' supabase/functions/api-prod/index.ts
  grep -q '^const IS_PROD = true;' supabase/functions/api-prod/index.ts || { echo "IS_PROD 줄을 못 바꿨어요"; exit 1; }
  echo "server ok — 배포: npx supabase functions deploy api-prod --project-ref <ref> --no-verify-jwt"
fi
if [ "$WHAT" = front ] || [ "$WHAT" = all ]; then
  DEST="${PROMOTE_DEST:-docs}"   # 미리 보기용으로 다른 폴더에 만들 때만 PROMOTE_DEST 를 줌
  mkdir -p "$DEST"
  rsync -a --delete --exclude '/dev/' --exclude '/assets/config.js' --exclude '/v2/' --exclude '/quiz/' --exclude 'test.html' --exclude '_tmp_*' --exclude '.DS_Store' --exclude '/DESIGN.md' --exclude '/mascots-preview.html' docs/dev/ "$DEST/" || exit 1
  for f in "$DEST/index.html" "$DEST/grades.html"; do [ -f "$f" ] && sed -i '' 's#\.\./assets/config\.js#assets/config.js#g' "$f"; done
  # 카톡 링크 미리보기는 스크립트를 안 돌리므로 본판 파일 제목에서 「[개발판]」을 직접 뺌
  sed -i '' 's#<title>\[개발판\] *#<title>#' "$DEST/index.html"
  grep -q '<title>\[개발판\]' "$DEST/index.html" && { echo "제목의 [개발판]을 못 뺐어요"; exit 1; }
  grep -q 'src="assets/config.js"' "$DEST/index.html" || { echo "config.js 경로를 못 바꿨어요"; exit 1; }
  echo "front ok — 푸시하면 본판(https://cw-sogolab.github.io/won-sogo/)이 바뀝니다"
fi
