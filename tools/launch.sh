#!/bin/sh
# 본판 전환 — 선생님이 한 번 실행 (2026-12-01 21:00 예정). 클코가 실제 기록장을 받아 import.sql 을 만든 뒤에.
#   사용: sh tools/launch.sh "<import.sql 경로>"
#   하는 일: 0) 지금 DB 백업(읽기만)  1) 서버 둘(개발 api · 본판 api-prod) 배포  2) 실제 기록장 데이터 넣기  3) 본판 화면 올리기(푸시)  4) 확인
set -e
cd "$(dirname "$0")/.."
REF=kzgjmpckgqfabyiphskg
SQL="${1:?import.sql 경로를 적어 주세요}"
[ -f "$SQL" ] || { echo "파일이 없어요: $SQL"; exit 1; }
echo "── 0/4 지금 DB 백업 (읽기만)"; sh supabase/backup.sh "$REF" >/dev/null && echo "백업 끝"
echo "── 1/4 서버 배포"
sh tools/promote.sh server >/dev/null
npx supabase functions deploy api --project-ref "$REF" --no-verify-jwt
npx supabase functions deploy api-prod --project-ref "$REF" --no-verify-jwt
echo "── 2/4 실제 기록장 데이터 넣기"
npx supabase db query --remote="$REF" -f "$SQL"
echo "── 3/4 본판 화면 올리기"
sh tools/promote.sh front
git add -A docs supabase/functions/api-prod && git commit -q -m "본판 전환 $(date +%Y-%m-%d)" && git push -q && echo "푸시 끝 (1~2분 뒤 반영)"
echo "── 4/4 확인"
for f in api api-prod; do printf "%s: " "$f"; curl -s -m 20 "https://$REF.supabase.co/functions/v1/$f" | sed -n 's/.*"ver":"\([^"]*\)".*"env":"\([^"]*\)".*/\1 \2/p'; done
echo "끝 — 본판: https://cw-sogolab.github.io/won-sogo/"
