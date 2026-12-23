-- 퇴근 미션 기록에 문제 언어(ko|ja)와 오답 복습에서 낸 문항 번호를 남김 (2026-12-23). 칸을 더하기만 함 — 기존 줄·본판 코드에는 영향 없음
alter table public."퀴즈기록" add column if not exists "언어" text not null default '';
alter table public."퀴즈기록" add column if not exists "복습문항" text not null default '';
