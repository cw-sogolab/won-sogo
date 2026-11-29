-- 成績ノート 별 상점: 「별구매」 표 (gen-schema.js 가 만든 파일 — 직접 고치지 말고 logic.js 의 TABLES 를 고친 뒤 다시 만듭니다).
-- 001~003 을 이미 실행한 DB 에 이어서 한 번 실행. 다시 실행해도 됩니다(if not exists). 서버(Edge Function)를 새로 배포하기 전에 먼저!
-- (서버는 요청마다 Logic.TABLES 의 표를 한 번에 읽어서, 이 표가 없으면 모든 요청이 실패합니다.)
-- 학생이 별로 산 아이템마다 한 줄. 남은 별 = 모은 별 − 이 표의 별 합. RLS 를 켜고 정책을 두지 않음 → Edge Function(서버)만 읽고 씁니다.

create table if not exists public."별구매" (
  id bigint generated always as identity primary key,
  "번호" text not null default '',
  "종류" text not null default '',
  "아이템" text not null default '',
  "별" text not null default '',
  "시각" text not null default ''
);
alter table public."별구매" enable row level security;

