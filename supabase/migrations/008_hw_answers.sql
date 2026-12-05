-- 2026-12-05 교재 숙제 답안 입력(WON STEP Final): 숙제제출에 답안·틀린번호 칸. 새 서버를 배포하기 전에 한 번 실행. 다시 실행해도 됨. 기존 데이터는 바꾸지 않음
alter table public."숙제제출" add column if not exists "답안" text not null default '';
alter table public."숙제제출" add column if not exists "틀린번호" text not null default '';
