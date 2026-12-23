#!/bin/sh
# core.js + plan.js + logic.js → functions/api-dev/engine.js (Edge Function 이 읽는 한 파일). 두 파일을 고친 뒤 실행.
cd "$(dirname "$0")/.." || exit 1
SRC=docs/dev/assets
# 버전 도장: core.js + logic.js 내용의 해시를 logic.js 의 VERSION 에 넣음 → 서버(ping·응답 ver)와 화면이 다르면 강사 화면이 경고 (2026-12-15 tools/sync-gas.sh 에서 옮김)
V=$(node -e "
const fs=require('fs'),c=require('crypto');
const s=f=>fs.readFileSync(f,'utf8').replace(/var VERSION = '[^']*';/,\"var VERSION = '';\");
process.stdout.write(c.createHash('sha1').update(s('$SRC/core.js')+s('$SRC/plan.js')+s('$SRC/logic.js')).digest('hex').slice(0,10));") || exit 1
sed -i.bak -E "s/var VERSION = '[^']*';/var VERSION = '$V';/" $SRC/logic.js && rm -f $SRC/logic.js.bak
echo "버전 $V"
{ echo "// 자동 생성 (supabase/sync-engine.sh) — 직접 고치지 말 것. 원본: docs/dev/assets/core.js · plan.js · logic.js"
  cat $SRC/core.js; echo; cat $SRC/plan.js; echo; cat $SRC/logic.js; echo; echo "export { Core, Logic };"; } > supabase/functions/api-dev/engine.js
echo "engine.js $(wc -c < supabase/functions/api-dev/engine.js)자"
sh supabase/build-qgen.sh
