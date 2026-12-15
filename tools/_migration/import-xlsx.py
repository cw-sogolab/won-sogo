#!/usr/bin/env python3
"""실제 기록장(xlsx) → Supabase 표에 넣을 SQL 파일 만들기 (본판 전환·데이터 새로 맞추기용).

학생 정보는 화면에 찍지 않는다. 줄 수와 「값 모양」 검사 결과만 보여 준다. 만든 SQL 은 저장소 밖(준 폴더)에 둔다.

사용:
  python3 tools/_migration/import-xlsx.py --dir <폴더> [--keep KM482919,KQ482915] [--backup <백업 폴더>]

  <폴더> 안에 구글 시트에서 「파일 → 다운로드 → Microsoft Excel(.xlsx)」로 받은 파일을 넣는다 (이름에 아래 낱말이 들어 있으면 됨):
    · 기록장      성적노트 기록장           → 반·수강·시험·시험결과·숙제·숙제제출·평가·시험지·달력·계획서·계획서머리
    · 원생명단    帰宅クイズ 원생명단       → 원생
    · 퀴즈 / クイズ(응답)  퇴근 미션 구글 폼 응답 시트 (있을 때만) → 퀴즈기록 중 「가져옴」 줄
    · 접속기록    성적노트 기록장 접속기록   (있을 때만) → 접속기록
  --keep   지우지 않을 번호(개발 전용 QA 계정). 이 번호의 원생·수강·시험결과·숙제제출·평가·접속기록 줄은 그대로 둔다.
  --backup 값 모양을 견줄 DB 백업 폴더(supabase/backup.sh 가 만든 것). 안 주면 iCloud _보관/_백업/supabase 의 가장 최근 것.

결과: <폴더>/import.sql
  선생님이 실행:  npx supabase db query --remote=<프로젝트 ref> -f "<폴더>/import.sql"
  숙제사진은 줄만 옮김 — 사진 파일은 구글 드라이브 그대로이고, 사진 창고(photo-store)가 파일ID 로 읽음
"""
import argparse, collections, datetime, json, os, re, subprocess, sys, unicodedata

try:
    import openpyxl
except ImportError:
    sys.exit('openpyxl 이 필요해요:  pip3 install openpyxl')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NFC = lambda s: unicodedata.normalize('NFC', s)
SID_RE = re.compile(r'^[A-HJ-NP-Z]{2}\d{6}$')
sid_norm = lambda v: re.sub(r'[^A-Z0-9]', '', str(v or '').upper())

BOOK_TABS = ['반', '수강', '시험', '시험결과', '숙제', '숙제제출', '숙제사진', '평가', '시험지', '달력', '계획서', '계획서머리']   # 숙제사진: 파일ID = 옛 구글 드라이브 파일(사진 창고가 ID 로 읽음)
CODE_COL = {'원생': '일련번호', '수강': '번호', '시험결과': '번호', '숙제제출': '번호', '숙제사진': '번호', '평가': '번호', '접속기록': '번호'}
DATE_COLS = {('시험', '시험일'), ('수강', '수정일'), ('원생', '발급일'), ('달력', '개강'), ('달력', '종강'), ('달력', '휴강')}
TS_NAMES = {'등록일', '마감', '입력일', '최종제출일', '처음제출일', '올린시각', '시각'}
TS_COLS = {('평가', '수정일')}
QUIZ_HEAD = {'타임스탬프': '시각', '이름': '이름', '반': '반', '범위': '범위', '첫시도정답': '첫시도정답', '걸린시간': '걸린시간', '틀린문항': '틀린문항', '시도횟수': '시도횟수'}
QUIZ_COLS = ['시각', '번호', '이름', '반', '범위', '첫시도정답', '걸린시간', '틀린문항', '시도횟수', '판']


def tables():
    js = "const L=require('./docs/dev/assets/logic.js');console.log(JSON.stringify({T:L.TABLES,A:L.ACCESS_HEAD}))"
    d = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    return d['T'], d['A']


def cell_text(cell, table, col):
    v = cell.value
    if v is None:
        return ''
    if isinstance(v, bool):
        return 'TRUE' if v else 'FALSE'
    if isinstance(v, datetime.datetime):
        if col == '월':
            return v.strftime('%Y-%m')
        if (table, col) in DATE_COLS:
            return v.strftime('%Y-%m-%d')
        if col in TS_NAMES or (table, col) in TS_COLS:
            return v.strftime('%Y-%m-%d %H:%M')
        return v.strftime('%Y-%m-%d') if (v.hour, v.minute, v.second) == (0, 0, 0) else v.strftime('%Y-%m-%d %H:%M')
    if isinstance(v, datetime.date):
        return v.strftime('%Y-%m-%d')
    if isinstance(v, datetime.time):
        return v.strftime('%H:%M')
    if isinstance(v, (int, float)):
        fmt = str(cell.number_format or '')
        if isinstance(v, float) and v != int(v):
            return repr(round(v, 6)).rstrip('0').rstrip('.')
        n = str(int(v))
        return n.zfill(len(fmt)) if re.fullmatch(r'0+', fmt) else n   # 「01」처럼 0 을 채워 보이게 한 칸
    return str(v).replace('\r\n', '\n').replace('\r', '\n')


def read_sheet(ws, table, cols, head_key=None):
    """머리글 줄을 찾아 표 열 이름에 맞춰 읽음 → (줄들, 빠진 열, 모르는 열)"""
    rows = ws.iter_rows()
    head = None
    for r in rows:
        names = [NFC(str(c.value).strip()) if c.value is not None else '' for c in r]
        if (head_key or cols[0]) in names:
            head = names
            break
    if head is None:
        return None, cols, []
    idx = {h: i for i, h in enumerate(head) if h}
    out = []
    for r in rows:
        o = {c: (cell_text(r[idx[c]], table, c) if c in idx and idx[c] < len(r) else '') for c in cols}
        if any(o.values()) and o[cols[0]] != '':
            out.append(o)
    return out, [c for c in cols if c not in idx], [h for h in idx if h not in cols]


def shape(v):
    s = str(v)
    if len(s) > 44:
        return 'LONG'
    s = re.sub(r'[0-9]', '9', s); s = re.sub(r'[A-Za-z]', 'a', s); s = re.sub(r'[가-힣ぁ-んァ-ヶ一-龥]', '가', s)
    s = re.sub(r'9{5,}', '9+', s); s = re.sub(r'가{2,}', '가+', s); s = re.sub(r'a{2,}', 'a+', s)
    return s


def q(v):
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows, chunk=200):
    out = []
    head = 'insert into public."%s"(%s) values\n' % (table, ','.join('"%s"' % c for c in cols))
    for i in range(0, len(rows), chunk):
        out.append(head + ',\n'.join('(' + ','.join(q(r[c]) for c in cols) + ')' for r in rows[i:i + chunk]) + ';')
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--dir', required=True)
    ap.add_argument('--keep', default='')
    ap.add_argument('--backup', default='')
    a = ap.parse_args()
    keep = [k for k in (sid_norm(x) for x in a.keep.split(',')) if k]
    T, ACCESS = tables()
    files = {'book': None, 'roster': None, 'quiz': None, 'access': None}
    for f in sorted(os.listdir(a.dir)):
        n = NFC(f)
        if not n.lower().endswith('.xlsx') or n.startswith('~$'):
            continue
        p = os.path.join(a.dir, f)
        if '접속기록' in n: files['access'] = p
        elif '원생명단' in n: files['roster'] = p
        elif '기록장' in n: files['book'] = p
        elif '퀴즈' in n or 'クイズ' in n or '응답' in n: files['quiz'] = p
    for k, lab in (('book', '기록장'), ('roster', '원생명단')):
        if not files[k]:
            sys.exit('「%s」 xlsx 파일이 폴더에 없어요.' % lab)

    # 견줄 값 모양(지금 DB 백업)
    bdir = a.backup
    if not bdir:
        base = os.path.expanduser('~/Library/Mobile Documents/com~apple~CloudDocs/일공/_보관/_백업/supabase')
        if os.path.isdir(base) and os.listdir(base):
            bdir = os.path.join(base, sorted(os.listdir(base))[-1])
    known = {}
    if bdir and os.path.isdir(bdir):
        for f in os.listdir(bdir):
            if f.endswith('.json'):
                t = NFC(f[:-5])
                try:
                    for r in json.load(open(os.path.join(bdir, f))):
                        for c, v in r.items():
                            known.setdefault((t, c), set()).add(shape(v if v is not None else ''))
                except Exception:
                    pass

    data, warn = {}, []
    wb = openpyxl.load_workbook(files['book'], data_only=True)
    names = {NFC(n): n for n in wb.sheetnames}
    for t in BOOK_TABS:
        if t not in names:
            warn.append('기록장에 「%s」 탭이 없어요 — 이 표는 건드리지 않음' % t); continue
        rows, miss, extra = read_sheet(wb[names[t]], t, T[t])
        if rows is None:
            warn.append('「%s」 탭에서 머리글(%s)을 못 찾았어요 — 건드리지 않음' % (t, T[t][0])); continue
        if miss: warn.append('「%s」 탭에 없는 열(빈 값으로 넣음): %s' % (t, ', '.join(miss)))
        data[t] = rows
    wr = openpyxl.load_workbook(files['roster'], data_only=True)
    rows, miss, extra = read_sheet(wr[wr.sheetnames[0]], '원생', T['원생'])
    if rows is None:
        sys.exit('원생명단에서 「일련번호」 머리글을 못 찾았어요.')
    if miss: warn.append('원생명단에 없는 열: %s' % ', '.join(miss))
    for r in rows: r['일련번호'] = sid_norm(r['일련번호'])
    bad = [r for r in rows if not SID_RE.match(r['일련번호'])]
    rows = [r for r in rows if SID_RE.match(r['일련번호'])]
    if bad: warn.append('원생명단에서 번호 모양이 아닌 줄 %d개는 뺌' % len(bad))
    data['원생'] = rows
    name_of = {r['일련번호']: r['이름'] for r in rows}

    quiz = None
    if files['quiz']:
        wq = openpyxl.load_workbook(files['quiz'], data_only=True)
        ws = wq[wq.sheetnames[0]]
        it = ws.iter_rows()
        head = [re.sub(r'\(.*?\)|\s+', '', NFC(str(c.value))) if c.value is not None else '' for c in next(it)]
        idx = {QUIZ_HEAD[h]: i for i, h in enumerate(head) if h in QUIZ_HEAD}
        lack = [v for v in QUIZ_HEAD.values() if v not in idx]
        if lack:
            warn.append('퀴즈 응답 시트에 없는 열: %s — 퀴즈기록은 건드리지 않음' % ', '.join(lack))
        else:
            quiz = []
            for r in it:
                ts = r[idx['시각']].value
                if not isinstance(ts, datetime.datetime):
                    continue
                g = lambda k: r[idx[k]]
                who = cell_text(g('이름'), '퀴즈', '이름').strip()
                sid = sid_norm(who)
                fv = g('첫시도정답').value
                first = '%d/%d' % (fv.month, fv.day) if isinstance(fv, (datetime.datetime, datetime.date)) else cell_text(g('첫시도정답'), '퀴즈', '첫시도정답').strip()
                isid = bool(SID_RE.match(sid))
                quiz.append({'시각': ts.strftime('%Y-%m-%d %H:%M:%S') + '+09', '번호': sid if isid else '', '이름': name_of.get(sid, '') if isid else who,
                             '반': cell_text(g('반'), '퀴즈', '반').strip(), '범위': cell_text(g('범위'), '퀴즈', '범위'), '첫시도정답': first,
                             '걸린시간': cell_text(g('걸린시간'), '퀴즈', '걸린시간'), '틀린문항': cell_text(g('틀린문항'), '퀴즈', '틀린문항'),
                             '시도횟수': cell_text(g('시도횟수'), '퀴즈', '시도횟수'), '판': '가져옴'})
    access = None
    if files['access']:
        wa = openpyxl.load_workbook(files['access'], data_only=True)
        access = []
        for ws in wa.worksheets:
            rows, miss, extra = read_sheet(ws, '접속기록', ACCESS, head_key='시각')
            if rows: access += rows
        access.sort(key=lambda r: r['시각'])

    # 값 모양 검사 (지금 DB 에서 못 보던 모양이 얼마나 있는지 — 값 자체는 안 찍음)
    print('표 · 줄 수 (지금 DB 백업 → 새로 넣을 것)')
    def old_n(t):
        try:
            f = [x for x in os.listdir(bdir) if NFC(x) == t + '.json'][0]
            return len(json.load(open(os.path.join(bdir, f))))
        except Exception:
            return '?'
    odd = []
    for t in ['원생'] + BOOK_TABS:
        if t not in data: continue
        print('  %-6s %6s → %d' % (t, old_n(t), len(data[t])))
        for c in T[t]:
            if (t, c) not in known: continue
            cnt = collections.Counter(shape(r[c]) for r in data[t])
            new = {k: n for k, n in cnt.items() if k not in known[(t, c)] and k != 'LONG'}
            if new and sum(new.values()) > 0:
                odd.append('  %s.%s — 처음 보는 모양 %d줄: %s' % (t, c, sum(new.values()), ' | '.join('%s×%d' % kv for kv in sorted(new.items(), key=lambda x: -x[1])[:4])))
    if quiz is not None:
        cnt = collections.Counter(shape(r['첫시도정답']) for r in quiz)
        print('  퀴즈기록(가져옴) %6s → %d   첫시도정답 모양: %s' % ('?', len(quiz), ' | '.join('%s×%d' % kv for kv in cnt.most_common(4))))
        if quiz: print('     기간 %s ~ %s' % (min(r['시각'] for r in quiz)[:10], max(r['시각'] for r in quiz)[:10]))
    if access is not None:
        print('  접속기록 %6s → %d' % (old_n('접속기록'), len(access)))
    if odd:
        print('\n값 모양이 지금 DB 와 다른 곳 (숫자=9, 글자=a, 한글=가 로 바꿔 본 모양):'); print('\n'.join(odd))
    if warn:
        print('\n알림:'); print('\n'.join('  ' + w for w in warn))

    keep_sql = 'array[%s]::text[]' % ','.join(q(k) for k in keep)
    out = ['-- tools/_migration/import-xlsx.py 가 만든 파일 (%s). 학생 정보가 들어 있으니 저장소·공개 장소에 두지 말 것.' % datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), 'begin;']
    for t in ['원생'] + BOOK_TABS:
        if t not in data: continue
        cc = CODE_COL.get(t)
        out.append('delete from public."%s"%s;' % (t, (' where not ("%s" = any(%s))' % (cc, keep_sql)) if cc and keep else ''))
        rows = [r for r in data[t] if not (cc and sid_norm(r[cc]) in keep)]
        out += inserts(t, T[t], rows)
    if quiz is not None:
        out.append("delete from public.\"퀴즈기록\" where \"판\" = '가져옴';")
        out += inserts('퀴즈기록', QUIZ_COLS, quiz)
    if access is not None:
        out.append('delete from public."접속기록"%s;' % ((' where not ("번호" = any(%s))' % keep_sql) if keep else ''))
        out += inserts('접속기록', ACCESS, [r for r in access if sid_norm(r['번호']) not in keep])
    out += ['delete from public.kv_cache;   -- 로그인 열쇠·계산 캐시 비움(모두 다시 로그인)', 'commit;', '']
    dst = os.path.join(a.dir, 'import.sql')
    open(dst, 'w').write('\n'.join(out))
    print('\n만든 파일: %s (%.0f KB)' % (dst, os.path.getsize(dst) / 1024))
    print('지우지 않는 번호: %s' % (', '.join(keep) if keep else '(없음)'))


if __name__ == '__main__':
    main()
