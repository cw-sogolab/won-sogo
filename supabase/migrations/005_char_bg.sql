-- 成績ノート 몽글이 꾸미기: 「캐릭터」 표에 배경·소지품 열 추가 (gen-schema.js 가 만든 파일).
-- 001~004 를 이미 실행한 DB 에 이어서 한 번 실행. 다시 실행해도 됩니다(if not exists). 서버(Edge Function)를 새로 배포하기 전에 먼저!
-- (새 서버는 꾸미기를 저장할 때 이 열에 쓰므로, 열이 없으면 꾸미기 저장이 실패합니다.)

alter table public."캐릭터" add column if not exists "배경" text not null default '';
alter table public."캐릭터" add column if not exists "소지품" text not null default '';
