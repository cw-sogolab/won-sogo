-- 2026-12-04 개념반 숙제: 확인 문제 점수 칸. 서버(Edge Function)를 새로 배포하기 전에 SQL Editor 에서 한 번 실행. 다시 실행해도 됨. 기존 데이터는 바꾸지 않음
alter table public."숙제제출" add column if not exists "확인문제" text not null default '';
