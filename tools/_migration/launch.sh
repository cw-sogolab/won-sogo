#!/bin/sh
# 본판 전환 — 선생님이 한 번 실행 (2026-12-02 0시 예정 — 12/1 23:30 시작). 클코가 실제 기록장을 받아 import.sql 을 만든 뒤에.
#   사용: sh tools/_migration/launch.sh "<import.sql 경로>" ["<settings.sql 경로>" …]   (SQL 파일을 적은 순서대로 실행)
#   하는 일: 0) 지금 DB 백업(읽기만)  1) 서버 둘(개발 api-dev · 본판 api-prod) 배포  2) 실제 기록장 데이터 넣기  3) 본판 화면 올리기(푸시)  4) 확인
set -e
cd "$(dirname "$0")/../.."
REF=kzgjmpckgqfabyiphskg
[ $# -ge 1 ] || { echo "import.sql 경로를 적어 주세요"; exit 1; }
for f in "$@"; do [ -f "$f" ] || { echo "파일이 없어요: $f"; exit 1; }; done
echo "── 0/4 지금 DB 백업 (읽기만)"; sh supabase/backup.sh "$REF" >/dev/null && echo "백업 끝"
echo "── 1/4 서버 배포"
sh tools/promote.sh server >/dev/null
npx supabase functions deploy api-dev --project-ref "$REF" --no-verify-jwt
npx supabase functions deploy api-prod --project-ref "$REF" --no-verify-jwt
echo "── 2/4 실제 기록장 데이터 · 설정 넣기"
for f in "$@"; do echo "  $(basename "$f")"; npx supabase db query --remote="$REF" -f "$f"; done
echo "  link-quiz-names.sql (옛 퇴근 미션 기록에 번호 채우기)"; npx supabase db query --remote="$REF" -f supabase/link-quiz-names.sql
echo "── 3/4 본판 화면 올리기"
sh tools/promote.sh front
git add -A docs supabase/functions/api-prod
git diff --cached --quiet || git commit -q -m "본판 전환 $(date +%Y-%m-%d)"   # 본판 화면을 미리 올려 바뀐 것이 없을 수 있음
git push -q && echo "푸시 끝 (1~2분 뒤 반영)"
echo "── 4/4 확인"
for f in api-dev api-prod; do printf "%s: " "$f"; curl -s -m 20 "https://$REF.supabase.co/functions/v1/$f" | sed -n 's/.*"ver":"\([^"]*\)".*"env":"\([^"]*\)".*/\1 \2/p'; done
echo "끝 — 본판: https://cw-sogolab.github.io/won-sogo/"
