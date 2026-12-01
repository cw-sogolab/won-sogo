-- 2026-12-01 효율 점검: 자주 거르는 칸에 색인 (없으면 표 전체를 훑음). 여러 번 실행해도 됨. 데이터는 바꾸지 않음
create index if not exists "접속기록_번호_idx" on public."접속기록"("번호");
create index if not exists "퀴즈기록_시각_idx" on public."퀴즈기록"("시각");
create index if not exists "퀴즈기록_번호_idx" on public."퀴즈기록"("번호");
