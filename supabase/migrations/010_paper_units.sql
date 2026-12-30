-- 2026-12-30 단원별 정답률: 시험지에 문항마다 단원 번호(ECO-003 꼴)를 쉼표로 이어 적는 칸. 새 서버를 배포하기 전에 한 번 실행. 다시 실행해도 됨.
-- 칸을 더하기만 함 — 기존 줄·본판 코드에는 영향 없음. 단원 이름은 kv_props 의 UNIT_NAMES(JSON)에 따로 둠(공개 저장소에 넣지 않음).
alter table public."시험지" add column if not exists "문항단원" text not null default '';
