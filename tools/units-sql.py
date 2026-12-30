#!/usr/bin/env python3
"""EJU 기출 시험지에 문항별 단원(문항단원)을 채우는 SQL 을 만든다 (2026-12-30).

  python3 tools/units-sql.py            → ~/ilgong/_import/units.sql (저장소 밖 — 단원 이름은 공개 저장소에 두지 않는다)

읽는 것 (일공 폴더, 읽기만):
  3_문제/1_EJU기출/EJU_문항과목_2009-2026.xlsx 「문항별」  시험·번호·절ID  → 시험지."문항단원" (쉼표로 이은 단원 번호, 빈 절ID 는 빈칸)
  3_문제/0_문제DB/문제DB.xlsx 「EJU기출DB」               절ID·절        → kv_props UNIT_NAMES (단원 번호 → 이름, 강사 화면에만 나감)

만든 SQL 은 이름(띄어쓰기·(1)/-1 차이 무시)과 문항 수가 모두 같은 시험지 줄만 고친다. 여러 번 실행해도 같다.
DB 에 010_paper_units.sql(칸 추가)을 먼저 실행해야 한다.
"""
import collections, glob, json, os, re, sys, unicodedata

import openpyxl

ROOT = os.path.expanduser('~/Library/Mobile Documents/com~apple~CloudDocs/일공')
OUT = os.path.expanduser('~/ilgong/_import/units.sql')
NFC = lambda s: unicodedata.normalize('NFC', str(s))
UNIT = re.compile(r'^[A-Z]{2,4}-\d{1,3}$')


def find(folder, name):
    hit = [p for p in glob.glob(os.path.join(ROOT, folder, '*.xlsx')) if NFC(os.path.basename(p)) == name]
    if not hit:
        sys.exit('파일을 찾지 못했어요: ' + folder + '/' + name)
    return hit[0]


def sheet(wb, name):
    return wb[[n for n in wb.sheetnames if NFC(n) == name][0]]


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


def main():
    wb = openpyxl.load_workbook(find('3_문제/1_EJU기출', 'EJU_문항과목_2009-2026.xlsx'), read_only=True, data_only=True)
    rows = list(sheet(wb, '문항별').iter_rows(values_only=True))
    head = [NFC(x) for x in rows[0]]
    c_ex, c_no, c_id = head.index('시험'), head.index('번호'), head.index('절ID')
    by = collections.OrderedDict()
    for r in rows[1:]:
        if r[c_ex]:
            by.setdefault(NFC(r[c_ex]).strip(), []).append((int(r[c_no]), NFC(r[c_id]).strip() if r[c_id] else ''))
    total = {NFC(r[0]).strip(): int(r[1]) for r in list(sheet(wb, '회차별').iter_rows(values_only=True))[1:] if r[0]}

    wb2 = openpyxl.load_workbook(find('3_문제/0_문제DB', '문제DB.xlsx'), read_only=True, data_only=True)
    it = sheet(wb2, 'EJU기출DB').iter_rows(values_only=True)
    h2 = [NFC(x) if x else '' for x in next(it)]
    i_id, i_nm = h2.index('절ID'), h2.index('절')
    names = {}
    for r in it:
        if r[i_id] and r[i_nm]:
            names.setdefault(NFC(r[i_id]).strip(), re.sub(r'^\d+절\s*', '', NFC(r[i_nm]).strip()))

    out, used, problems, blanks = [], set(), [], 0
    for ex, items in by.items():
        items.sort()
        nums = [n for n, _ in items]
        if nums != list(range(1, len(items) + 1)) or total.get(ex) != len(items):
            problems.append(ex + ': 번호가 이어지지 않거나 문항 수가 회차별 표와 달라 뺌')
            continue
        bad = [u for _, u in items if u and not UNIT.match(u)]
        if bad:
            problems.append(ex + ': 단원 번호 꼴이 아님 ' + ', '.join(bad[:3]))
            continue
        blanks += sum(1 for _, u in items if not u)
        used.update(u for _, u in items if u)
        key = re.sub(r'\((\d)\)$', r'-\1', re.sub(r'\s+', '', ex))   # logic.js labelKey 와 같게
        out.append('update public."시험지" set "문항단원" = %s\n  where regexp_replace(regexp_replace("이름", \'\\s+\', \'\', \'g\'), \'\\((\\d)\\)$\', \'-\\1\') = %s and trim("문항수"::text) = %s;'
                   % (q(','.join(u for _, u in items)), q(key), q(len(items))))
    noname = sorted(u for u in used if u not in names)
    unit_names = {u: names[u] for u in sorted(names) if UNIT.match(u)}
    sql = ['-- tools/units-sql.py 가 만든 파일. 010_paper_units.sql(칸 추가) 뒤에 실행. 여러 번 실행해도 같음.',
           '-- EJU 기출 %d회 · 단원 이름 %d개' % (len(out), len(unit_names)), 'begin;'] + out + [
           "insert into public.kv_props(k, v) values('UNIT_NAMES', %s) on conflict (k) do update set v = excluded.v;" % q(json.dumps(unit_names, ensure_ascii=False, separators=(',', ':'))),
           'commit;',
           '-- 확인: 단원이 붙은 시험지 수',
           'select count(*) as "단원 붙은 시험지" from public."시험지" where "문항단원" <> \'\';']
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(sql) + '\n')
    print('시험 %d회 · 문항 %d개 (단원 빈칸 %d개) · 쓰인 단원 %d종 · 단원 이름 %d개' % (len(out), sum(len(v) for v in by.values()), blanks, len(used), len(unit_names)))
    if noname:
        print('이름을 못 찾은 단원:', ', '.join(noname))
    for p in problems:
        print('뺀 시험 —', p)
    print('→', OUT)


if __name__ == '__main__':
    main()
