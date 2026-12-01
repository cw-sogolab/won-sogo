#!/bin/sh
# 관리자(선생님 화면) 비밀번호 바꾸기 — 선생님이 터미널에서 실행. 비밀번호는 화면·대화·저장소에 남지 않음.
#   사용: sh tools/admin-password.sh
#   하는 일: 새 비밀번호를 두 번 입력받아 설정 표(kv_props)의 ADMIN_PASSWORD 를 바꾸고, ADMIN_GEN 을 새로 정해
#           예전에 로그인해 둔 선생님 화면(다른 기기 포함)을 모두 로그아웃시킴. 틀린 횟수 잠금도 풂. 개발판·본판 같이 바뀜(같은 DB).
set -e
cd "$(dirname "$0")/.."
REF=kzgjmpckgqfabyiphskg
printf '새 비밀번호 (8자 이상, 화면에 안 보여요): '; stty -echo; read -r P1; stty echo; echo
printf '한 번 더: '; stty -echo; read -r P2; stty echo; echo
[ "$P1" = "$P2" ] || { echo "두 번 입력한 것이 달라요. 다시 실행해 주세요."; exit 1; }
[ ${#P1} -ge 8 ] || { echo "8자 이상으로 해 주세요."; exit 1; }
ESC=$(printf '%s' "$P1" | sed "s/'/''/g")
TMP=$(mktemp); chmod 600 "$TMP"; trap 'rm -f "$TMP"' EXIT
cat > "$TMP" <<SQL
insert into public.kv_props(k, v) values ('ADMIN_PASSWORD', '$ESC') on conflict (k) do update set v = excluded.v;
insert into public.kv_props(k, v) values ('ADMIN_GEN', '$(date +%s)') on conflict (k) do update set v = excluded.v;
delete from public.kv_cache where k like 'adm:%' or k = 'agfail' or k like 'fail:a:%' or k like 'lock:a:%';
SQL
echo "Supabase 가 물으면 y 를 눌러 주세요."
npx supabase db query --remote="$REF" -f "$TMP"   # 확인 질문이 보이게 출력은 숨기지 않음(2026-12-02: 숨겼더니 질문이 안 보여 바뀌지 않았음)
# 정말 바뀌었는지 확인 (비밀번호는 보내지 않고 md5 만 비교)
H=$(printf '%s' "$P1" | md5 -q 2>/dev/null || printf '%s' "$P1" | md5sum | cut -c1-32)
if npx supabase db query --remote="$REF" --read-only -o json "select md5(v) as h from public.kv_props where k='ADMIN_PASSWORD'" 2>/dev/null | grep -q "$H"; then
  echo "바꿨어요. 선생님 화면에서 새 비밀번호로 다시 로그인해 주세요. (전에 로그인해 둔 기기는 모두 로그아웃돼요)"
else
  echo "아직 안 바뀌었어요. 위에 나온 내용을 클코에게 붙여 넣어 주세요."; exit 1
fi
