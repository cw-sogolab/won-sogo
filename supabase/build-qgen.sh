#!/bin/sh
# 퇴근 미션 서버 채점용 (2026-12-01): docs/dev/qz/data.js + quiz.js → functions/api-dev/qgen.js
# 서버가 화면 없이 quiz.js 의 「문제 만들기」 부분만 돌려(KQ_SERVER) 같은 시드로 같은 문제를 다시 만들어 첫 시도 답을 채점함.
# sync-engine.sh 가 같이 부름 — data.js·quiz.js 를 고치면 sync-engine.sh 를 돌리고 서버를 다시 배포.
cd "$(dirname "$0")/.." || exit 1
Q=docs/dev/qz OUT=supabase/functions/api-dev/qgen.js
{ echo "// 자동 생성 (supabase/build-qgen.sh) — 직접 고치지 말 것. 원본: docs/dev/qz/data.js · quiz.js"
  echo "let G = null;"
  echo "/** 문제 만들기 함수들 { setById, planSet, buildQ, QSEED } — 처음 부를 때 한 번만 읽음(그 전에는 문자만 들고 있음) */"
  echo "export function gen() {"
  echo "  if (G) return G;"
  echo "  const window = { KQ_SERVER: true, HUB: true, HUB_ENV: 'prod', addEventListener() {}, removeEventListener() {} };"
  echo "  const document = { querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {} }), addEventListener() {} };"
  echo "  const location = { pathname: '/', search: '', hash: '' }, localStorage = { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage = localStorage;"
  echo "  (function () {"
  cat $Q/data.js; echo
  cat $Q/quiz.js; echo
  echo "  })();"
  echo "  if (!window.KQ_GEN) throw new Error('qgen: quiz.js 의 KQ_SERVER 멈춤 줄을 못 찾음');"
  echo "  G = window.KQ_GEN;"
  echo "  return G;"
  echo "}"; } > $OUT
echo "qgen.js $(wc -c < $OUT)자"
