-- 옛 퇴근 미션 기록(번호 없이 이름만)에 학생 번호를 채움 — 별·출석·아이템 계산에 들어가게 (2026-12-01 선생님: 지금까지 푼 것도 모두 계산)
-- 대상: 번호가 빈 줄 · 원외생 아님 · 12/2 0시 전 기록만 (그 뒤는 번호가 있는 기록만 인정 — 남의 이름을 적어 별을 넣지 못하게)
-- 잇는 순서: 이름 칸이 번호 모양이면 그 번호 → 이름 그대로 명단에 한 명 → 괄호를 뺀 이름이 한 명 → 그중 수강 반이 있는 학생이 한 명. 그래도 여럿이면 비워 둠
-- 여러 번 돌려도 됨(이미 채운 줄은 그대로). tools/_migration/launch.sh 가 데이터를 넣은 뒤 자동으로 실행
with r as (
  select upper(regexp_replace(w."일련번호", '[^A-Za-z0-9]', '', 'g')) as id,
         regexp_replace(w."이름", '\s+', '', 'g') as full_nm,
         regexp_replace(regexp_replace(w."이름", '\(.*?\)', '', 'g'), '\s+', '', 'g') as base_nm,
         exists (select 1 from public."수강" s where s."번호" = w."일련번호" and trim(coalesce(s."반코드", '')) <> '') as enrolled
  from public."원생" w where coalesce(w."상태", '') <> '원외생' and trim(coalesce(w."이름", '')) <> ''
), q as (
  select id as qid, regexp_replace("이름", '\s+', '', 'g') as full_nm,
         regexp_replace(regexp_replace("이름", '\(.*?\)', '', 'g'), '\s+', '', 'g') as base_nm,
         upper(regexp_replace("이름", '[^A-Za-z0-9]', '', 'g')) as sid, "이름" ~ '^\s*[A-Za-z]{2}[ -]*[0-9]{6}\s*$' as is_sid
  from public."퀴즈기록"
  where coalesce("번호", '') = '' and coalesce("반", '') <> '원외생' and "시각" < timestamptz '2026-12-02 00:00+09'
), m as (
  select q.qid,
    coalesce(
      (select r.id from r where q.is_sid and r.id = q.sid),
      (select min(r.id) from r where r.full_nm = q.full_nm having count(*) = 1),
      (select min(r.id) from r where r.base_nm = q.base_nm having count(*) = 1),
      (select min(r.id) from r where r.base_nm = q.base_nm and r.enrolled having count(*) = 1)
    ) as no
  from q
)
update public."퀴즈기록" t set "번호" = m.no from m where t.id = m.qid and m.no is not null;
