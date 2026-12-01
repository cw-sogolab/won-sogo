# CLAUDE.md — won-sogo (성적노트 + 퇴근 미션 통합 사이트)

> ⚠ **공개 저장소**(GitHub Pages). 학생 이름·번호·성적·정답·토큰·비밀번호·키를 넣지 않는다. 이 문서도 공개된다.
> 2026-11-26 만듦 — `seiseki`(성적노트)·`kitaku`(퇴근 미션)를 하나로 통합. 작업 기록은 `MERGE.md`, 기획은 `PLAN_V2.md`.

## 구조
- `docs/` = GitHub Pages. **본판** `docs/`(2026-11-30 기준 아직 「준비 중」 안내 — `tools/promote.sh front` 로 개발판을 복사해 올림), **개발판** `docs/dev/`. 판은 주소의 `/dev/` 로 가림(서버 주소·저장 키·안내 띠).
- **본판과 개발판은 같은 DB, 코드만 따로** (2026-11-30 선생님 결정): 서버는 `supabase/functions/api-dev`(개발) → `tools/promote.sh server` → `supabase/functions/api-prod`(본판, `IS_PROD=true`). 본판 서버는 설정 `DEV_ONLY` 의 번호(QA 계정)를 없는 학생처럼 다루고 `CHAR_UNLOCK_ALL` 을 안 봄.
- 실제 기록장 → DB: `tools/import-xlsx.py --dir <xlsx 폴더> --keep <QA 번호들>` 가 SQL 파일을 만들고, 선생님이 `npx supabase db query --remote=<ref> -f …/import.sql` 로 실행. 학생 정보가 든 파일은 저장소 밖(iCloud `_보관/`)에만.
  - `docs/dev/index.html` 허브(로그인 1회 + 탭), `hub-session.js`, 탭 모듈 `home/` `grades-native/` `qz/`(퇴근 미션) `curriculum/` `qna/` `grades-admin/`, 캐릭터 `assets/mascots.js`.
  - `docs/dev/v2/` 디자인 시안(최종 `sian-final.html`), `3D_RENDER_SPEC.md`(캐릭터·아이템 렌더 규격).
  - `docs/assets/config.js` 서버 주소(본판·개발판).
- `supabase/` 서버(서울 Edge Function `api`, 스키마, 테스트). `photo-store/` 사진을 선생님 구글 드라이브에 저장하는 Apps Script.
- `tests/logic.test.js` 규칙 테스트.

## 규칙
- 개발판 먼저 → 선생님 확인 → 본판. 한꺼번에 올리지 않는다.
- 학생들이 지금 쓰는 것은 **seiseki 본판**뿐(2026-11-26 기준). 본판 전환 전까지 seiseki 본판은 건드리지 않는다.
- 테스트: `node tests/logic.test.js` · `node supabase/test/pg.test.mjs` · `node supabase/test/quiz.test.mjs` · `node supabase/test/photostore.test.mjs` (`supabase/test` 에서 `npm i` 필요).
- 서버 코드(`docs/dev/assets/logic.js`·`core.js`, 퇴근 미션 `docs/dev/qz/data.js`·`quiz.js` — 서버 채점 `qgen.js` 가 이것으로 만들어짐)를 고치면 `sh supabase/sync-engine.sh` 후 테스트, 선생님이 `npx supabase functions deploy api-dev --project-ref kzgjmpckgqfabyiphskg --no-verify-jwt`.
