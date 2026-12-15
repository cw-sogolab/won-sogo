# CLAUDE.md — won-sogo (성적노트 + 퇴근 미션 통합 사이트)

> ⚠ **공개 저장소**(GitHub Pages). 학생 이름·번호·성적·정답·토큰·비밀번호·키를 넣지 않는다. 이 문서도 공개된다.
> 2026-11-26 만듦 — `seiseki`(성적노트)·`kitaku`(퇴근 미션)를 하나로 통합. 작업 기록은 `notes/MERGE.md`, 기획은 `notes/PLAN_V2.md`. 옛 seiseki·kitaku 저장소는 안내 쪽만 — GitHub 보관(아카이브) 대상.

## 구조
- `docs/` = GitHub Pages. **본판** `docs/`, **개발판** `docs/dev/`. 판은 주소의 `/dev/` 로 가림(서버 주소·저장 키·안내 띠). 본판 전환 = 2026-12-02 0시(`tools/_migration/launch.sh` → `tools/promote.sh front`).
- **본판과 개발판은 같은 DB, 코드만 따로** (2026-11-30 선생님 결정): 서버는 `supabase/functions/api-dev`(개발) → `tools/promote.sh server` → `supabase/functions/api-prod`(본판, `IS_PROD=true`). 본판 서버는 설정 `DEV_ONLY` 의 번호(개발 전용 QA 계정)를 없는 학생처럼 다루고 `CHAR_UNLOCK_ALL` 을 안 봄.
- 화면: `docs/dev/index.html` 허브(로그인 1회 + 탭), `hub-session.js`, 모듈 `home/` `closet/` `settings/` `grades-native/` `qz/`(퇴근 미션) `curriculum/` `course/` `qna/` `grades-admin/`, 캐릭터·배경·아이템 `assets/mongle.js`, 사용 방법 `guide/`(본판 `docs/guide/` 에도 같은 것). 휴대폰은 위쪽 머리띠가 숨으므로 설정 톱니가 홈 머리에 있음.
- 서버(`supabase/`, 서울): 규칙 `engine.js`(= `docs/dev/assets/core.js`+`logic.js`), 퇴근 미션 `quiz.js`+서버 채점 `qgen.js`(= `qz/data.js`+`quiz.js`), 저장 `pgstore.js`, 사진 `photostore.js`(선생님 드라이브, `photo-store/`). 마이그레이션 `supabase/migrations/001~006`.
- 원외생 임시 코드: 강사 화면에서 발급(24시간) · 퇴근 미션 연습·커리큘럼·질문만.
- 성적 화면의 「이번 달」 = 달력 개강~종강, 시험 날짜 = 점수 입력일. 성적 탭 갱신은 `DATA_VER` 가 같으면 서버가 표를 안 읽음.
- 정기 작업 `.github/workflows/cron.yml`(매일 03:00): 서버 깨우기 · 옛 사진 정리 · DB 백업(선생님 드라이브 `일공_사진/db-backup`, 30일). Secrets `SUPABASE_FN_URL`(api-prod) · `CRON_KEY`.
- 전환 때 쓴 도구(한 번 쓰고 끝, 2026-12-15 `tools/_migration/` 으로): `import-xlsx.py`(옛 시트 xlsx → SQL, 학생 정보 파일은 저장소 밖에만) · `launch.sh` · `close-old.sh` · `moved/`(옛 사이트 안내 쪽).

## 규칙
- 개발판 먼저 → 선생님 확인 → 본판. 한꺼번에 올리지 않는다.
- 학생이 쓰는 것은 **won-sogo 본판**(2026-12-02 0시 전환). 옛 사이트(seiseki·kitaku)는 「옮겼습니다」 안내 쪽만 남김, 옛 Apps Script 서버 배포는 2026-12-15 보관처리(주소 끊김).
- 학생에게 보이는 안내 말투: 「~해 주세요 / ~합니다」 (「~십시오」 쓰지 않음, 2026-12-01 선생님).
- 테스트: `node tests/logic.test.js` · `node supabase/test/pg.test.mjs` · `node supabase/test/quiz.test.mjs` · `node supabase/test/photostore.test.mjs` (`supabase/test` 에서 `npm i` 필요).
- 서버 코드 버전(`Logic.VERSION`)은 `sync-engine.sh` 가 core.js+logic.js 해시로 찍음. 시안·디자인 원본은 저장소 밖 iCloud `일공/_보관/won-sogo_시안/`, 3D 렌더 규격은 `notes/3D_RENDER_SPEC.md`.
- 서버 코드(`docs/dev/assets/logic.js`·`core.js`, 퇴근 미션 `docs/dev/qz/data.js`·`quiz.js` — 서버 채점 `qgen.js` 가 이것으로 만들어짐)를 고치면 `sh supabase/sync-engine.sh` 후 테스트, 선생님이 `npx supabase functions deploy api-dev --project-ref kzgjmpckgqfabyiphskg --no-verify-jwt` (본판은 `sh tools/promote.sh server` 뒤 `api-prod`). Supabase 쓰기·배포는 선생님이 실행.
