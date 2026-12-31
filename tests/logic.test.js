// node tests/logic.test.js — 공통 로직 점검 (서버 없이 메모리 저장소로, 개발판 docs/dev/assets 기준)
process.env.TZ = 'Asia/Seoul';   // 서버(한국 시간 기준)와 같은 시간대로
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Core = require('../docs/dev/assets/core.js');
const Logic = require('../docs/dev/assets/logic.js');
const Mock = require('../docs/dev/assets/mock.js');

// 숙제 제출은 로그인 열쇠(tok)로만 → 테스트에서는 번호를 주면 로그인해서 열쇠로 바꿔 보냄
const TOKS = new WeakMap();
function auto(e, a, p) {
  if ((a === 'hwPhoto' || a === 'hwFinish') && p && p.code && !p.tok) {
    const m = TOKS.get(e) || new Map(); TOKS.set(e, m);
    if (!m.has(p.code)) { const r = Logic.handle(e, 'login', { code: p.code, dev: 'tok-' + p.code }); m.set(p.code, r.ok ? r.data.tok : 'x'); }
    p = Object.assign({}, p, { tok: m.get(p.code) }); delete p.code;
  }
  return p;
}
let passed = 0;
function t(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.error('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } }

console.log('core');
t('번호 형식: 영문 2(I·O 제외) + 숫자 6, 끝자리 확인숫자 — 퇴실퀴즈와 같은 규칙', () => {
  assert.ok(Core.isValidCode('KM482919'));
  assert.strictEqual(Core.codeProblem('KM482912'), 'check', '확인숫자 틀림');
  assert.strictEqual(Core.codeProblem('KO482919'), 'format', 'O 금지');
  assert.strictEqual(Core.codeProblem('KM4829'), 'short');
  assert.strictEqual(Core.normCode(' km-482 919 '), 'KM482919');
  // 퇴실퀴즈 index.html 의 luhnOk 와 같은 계산
  const kitaku = s => { const ds = [...s].map(c => /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)).join(''); let tt = 0; [...ds].reverse().forEach((ch, i) => { let d = +ch; if (i % 2) { d *= 2; if (d > 9) d -= 9; } tt += d; }); return tt % 10 === 0; };
  for (const c of ['KM482919', 'TR520615', 'AB123450']) assert.ok(kitaku(c), c);
});
t('번호 발급: 중복 없음, 형식·확인숫자 맞음', () => {
  const used = {}; let a = 12345;
  const rand = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return (x ^ x >>> 14) >>> 0; };
  for (let i = 0; i < 3000; i++) {
    const c = Core.genCode(rand, x => !!used[x]);
    assert.ok(Core.isValidCode(c), c); assert.ok(!used[c]); used[c] = 1;
  }
  assert.strictEqual(Core.LETTERS.length, 24);
});
t('채점: 무응답·짧은 입력', () => {
  const g = Core.grade('1234', '12');
  assert.strictEqual(g.score, 2); assert.deepStrictEqual(g.wrong.map(w => w.n), [3, 4]); assert.strictEqual(g.wrong[0].ans, '0');
  assert.strictEqual(Core.cleanAnswers('1 2-3x4 05', 10), '123405', '5지 이상 문항(EJU)도 받음');
  assert.strictEqual(Core.cleanKey('1,2 6/0'), '126', '정답에서 0은 버림');
  assert.strictEqual(Core.grade('126', '116').score, 2);
});
t('명단 파싱: 시간·종류로 반 찾기, 여러 반, 모르는 반', () => {
  const classes = [{ code: 'GN-HM', name: '개념반 화목 20:20', kind: '개념', time: '화목 20:20' }, { code: 'SJ-D', name: '실전문풀 D', kind: '실전', time: '토일 10:00' },
    { code: 'DP-SS', name: '단풀반 토일 13:00', kind: '단풀', time: '토일 13:00' }];
  const r = Core.parseRoster('홍길동(동작)\t종합과목 개념(경제)(화목20:20)\n김하나, 실전문풀D(토일10:00)/단풀 토일13:00\n박모름\t영어반\n이름만', classes);
  assert.deepStrictEqual(r.rows.map(x => [x.name, x.classes.join('+')]), [['홍길동(동작)', 'GN-HM'], ['김하나', 'SJ-D+DP-SS']]);
  assert.strictEqual(r.unknown.length, 2);
});
const CAL26 = (() => { const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/class-plan/calendar_2026.json'), 'utf8')).months, o = {};
  for (const [ym, m] of Object.entries(j)) o[ym] = { start: m.start, end: m.end, off: m.off.map(x => x[0]) }; return [j, o]; })();
t('수업 달력 계산이 연간 계획표 횟수와 같음, 미리보기 「달력」도 계획표와 같음', () => {
  const [j, cal] = CAL26;
  for (const ym of Object.keys(j)) for (const [pat, n] of Object.entries(j[ym].counts)) assert.strictEqual(Core.lessons(ym, Core.classDays(pat).days, cal).length, n, ym + ' ' + pat);
  const mt = Mock.seed(Mock.createEnv())._tables['달력'];
  assert.strictEqual(mt.length, Object.keys(j).length);
  for (const r of mt) { const c = cal[r['월']]; assert.ok(c, r['월']); assert.strictEqual(r['개강'], c.start); assert.strictEqual(r['종강'], c.end); assert.deepStrictEqual(r['휴강'] ? r['휴강'].split(', ') : [], c.off); }
});
t('2027 연간 계획표: 요일별 횟수가 맞고, 달 사이에 빈 날이 없음', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/class-plan/calendar_2027.json'), 'utf8')).months, cal = {}, yms = Object.keys(j);
  for (const ym of yms) cal[ym] = { start: j[ym].start, end: j[ym].end, off: j[ym].off.map(x => x[0]) };
  assert.strictEqual(yms.length, 12);
  for (const ym of yms) for (const [pat, n] of Object.entries(j[ym].counts)) assert.strictEqual(Core.lessons(ym, Core.classDays(pat).days, cal).length, n, ym + ' ' + pat);
  yms.slice(1).forEach((ym, i) => assert.strictEqual(new Date(j[ym].start) - new Date(j[yms[i]].end), 86400000, ym));
});
t('숙제 마감: 숙제 k = 2k+1번째 수업 시작, 넘치면 다음 달 첫 수업', () => {
  const cal = CAL26[1];
  assert.strictEqual(Core.hwDue('2026-10', '토일 15:00', 1, cal), '2026-10-10 15:00');
  assert.strictEqual(Core.hwDue('2026-10', '토일 15:00', 3, cal), '2026-10-24 15:00');
  assert.strictEqual(Core.hwDue('2026-10', '화목 20:20', 4, cal), '2026-11-03 20:20', '10월 화목은 8번 → 9번째는 11월 첫 수업');
  assert.strictEqual(Core.hwDue('2026-11', '토일 15:00', 1, cal), '2026-11-14 15:00', '11/8 EJU 휴강 빼고');
  assert.strictEqual(Core.hwDue('2027-01', '토일 15:00', 1, cal), '2027-01-09 15:00', '달력에 없는 달은 1일~말일');
  assert.strictEqual(Core.fmtDue('2026-10-24 15:00'), '10/24(토) 15:00');
});
t('같은 사진 지문 비교', () => {
  const a = 'f'.repeat(64), b = 'f'.repeat(60) + '0000', c = '0'.repeat(64);
  assert.strictEqual(Core.hashDist(a, b), 16); assert.ok(Core.sameHash(a, b)); assert.ok(!Core.sameHash(a, c)); assert.ok(!Core.sameHash(a, ''));
});
console.log('logic');
const env = Mock.createEnv({ now: () => new Date('2026-11-03T21:00:00+09:00') });
const H = (a, p) => Logic.handle(env, a, auto(env, a, p));
env._tables['반'] = [{ '반코드': 'GN-HM', '반이름': '개념반 화목 20:20', '종류': '개념', '요일시간': '화목 20:20', '활성': 'Y' },
  { '반코드': 'DP-SS', '반이름': '단풀반 토일 13:00', '종류': '단풀', '요일시간': '토일 13:00', '활성': 'Y' }];
// 원생명단에 이미 있는 학생 (퇴실퀴즈에서 쓰던 번호)
env._tables['원생'] = [{ '일련번호': 'KM482919', '이름': '가학생(동작)', '상태': '', '발급일': '2026-10-17', '메모': '' },
  { '일련번호': 'TR520615', '이름': '나학생', '상태': '', '발급일': '2026-10-17', '메모': '' },
  { '일련번호': 'AB123450', '이름': '막힌학생', '상태': '차단', '발급일': '2026-10-17', '메모': '' }];
let token; const codes = { '가학생(동작)': 'KM482919', '나학생': 'TR520615' };
t('관리자 로그인 실패 5번이면 잠김', () => {
  for (let i = 0; i < 4; i++) assert.ok(!H('adminLogin', { password: 'x', dev: 'd1' }).ok);
  assert.ok(/5번/.test(H('adminLogin', { password: 'x', dev: 'd1' }).error));
  assert.ok(/잠시/.test(H('adminLogin', { password: 'demo', dev: 'd1' }).error), '잠긴 동안 맞는 비번도 거절');
  const okr = H('adminLogin', { password: 'demo', dev: 'd2' }); assert.ok(okr.ok); token = okr.data.token;
});
t('토큰 없이 관리 요청 거절', () => { const r = H('bootstrap', {}); assert.ok(!r.ok && r.needLogin); });
t('명단 붙여넣기: 원생명단의 번호를 그대로 쓰고, 없는 이름만 새 번호로 명단에 추가', () => {
  const r = H('importRoster', { token, text: '가학생(동작)\t개념 화목20:20\n나학생\t단풀 토일13:00/개념 화목 20:20\n다학생\t개념반 화목 20:20' });
  assert.ok(r.ok, r.error);
  assert.deepStrictEqual(r.data.updated.map(x => x.code), ['KM482919', 'TR520615']);
  assert.strictEqual(r.data.added.length, 1); codes['다학생'] = r.data.added[0].code;
  assert.ok(Core.isValidCode(codes['다학생']));
  assert.strictEqual(env._tables['원생'].length, 4, '원생명단에 1명 추가');
  assert.strictEqual(env._tables['수강'].length, 3);
});
t('괄호(지역)를 빼고 넣으면 자동으로 잇지 않고 확인 요청', () => {
  const r = H('importRoster', { token, text: '가학생\t개념 화목20:20' });
  assert.strictEqual(r.data.added.length, 0); assert.strictEqual(r.data.unknown.length, 1);
  assert.strictEqual(env._tables['원생'].length, 4);
});
t('괄호 붙은 새 이름: 퇴원 기록·같은 명단의 괄호 없는 이름에는 잇지 않고 새 번호', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-12-04T10:00:00+09:00') }));
  const X = (a, p) => Logic.handle(e, a, p);
  const tk = X('adminLogin', { password: 'demo', dev: 'r1' }).data.token;
  const put = (code, name, st) => e.store.append('원생', { '일련번호': code, '이름': name, '상태': st, '발급일': '2026-02-01', '메모': '' });
  const c1 = Core.genCode(e.rand32, () => false), c2 = Core.genCode(e.rand32, c => c === c1);
  put(c1, '라학생', '퇴원'); put(c2, '마학생', '재원');
  const r = X('importRoster', { token: tk, text: '라학생(광주)\t개념 화목20:20\n마학생(분당)\t개념 화목20:20' }); assert.ok(r.ok, r.error);
  assert.deepStrictEqual(r.data.added.map(x => x.name), ['라학생(광주)'], '퇴원 기록에는 잇지 않음');
  assert.deepStrictEqual(r.data.updated.map(x => x.code), [c2], '재원생의 괄호 없는 이름은 그대로 이음');
  assert.deepStrictEqual(r.data.unknown.map(x => x.line), ['라학생(광주)']); assert.ok(/퇴원/.test(r.data.unknown[0].reason));
  assert.ok(!e._tables['수강'].some(x => x['번호'] === c1), '퇴원 기록에는 반이 안 붙음');
  const again = X('importRoster', { token: tk, text: '라학생(광주)\t개념 화목20:20' });
  assert.strictEqual(again.data.added.length, 0, '다시 넣으면 새로 만든 번호를 씀'); assert.strictEqual(again.data.unknown.length, 0);
  const two = X('importRoster', { token: tk, text: '마학생\t개념 화목20:20\n마학생(동작)\t단풀 토일13:00' });
  assert.deepStrictEqual(two.data.updated.map(x => x.code), [c2]);
  assert.deepStrictEqual(two.data.added.map(x => x.name), ['마학생(동작)'], '같은 명단에 둘 다 있으면 다른 학생');
});
t('빠진 학생은 반만 비움(번호·명단은 그대로)', () => {
  const r = H('importRoster', { token, text: '가학생(동작)\t단풀 토일13:00\n나학생\t단풀 토일13:00', deactivateMissing: true });
  assert.deepStrictEqual(r.data.deactivated.map(x => x.name), ['다학생']);
  assert.strictEqual(env._tables['원생'].length, 4);
  H('importRoster', { token, text: '가학생(동작)\t개념 화목20:20/단풀 토일13:00\n나학생\t단풀 토일13:00/개념 화목 20:20\n다학생\t개념 화목20:20' });
});
t('접속기록: 로그인할 때만 한 줄(실패·학생별 보기는 안 남음), 강사 accessLog 요약', () => {
  const n0 = env._log.length;
  H('login', { code: 'KM482919', dev: 'dev-abc123xyz' });
  H('login', { code: 'KM482919', dev: 'dev-abc123xyz', auto: 1 });
  H('login', { code: 'ZZ000001', dev: 'x' });
  H('studentAs', { token, code: 'KM482919' });
  assert.strictEqual(env._log.length, n0 + 2);
  const last = env._log[env._log.length - 1];
  assert.strictEqual(last['구분'], '자동'); assert.strictEqual(env._log[env._log.length - 2]['구분'], '로그인');
  assert.strictEqual(last['번호'], 'KM482919'); assert.ok(last['이름']); assert.strictEqual(last['기기'], 'devabc12');
  assert.ok(H('accessLog', {}).needLogin, '강사만');
  const r = H('accessLog', { token, code: 'KM482919' }); assert.ok(r.ok);
  assert.ok(r.data.sum.KM482919.total >= 2 && r.data.sum.KM482919.days30 === 1 && r.data.rows.length >= 2);
});
t('강사 「학생별」: studentAs 는 강사만, 학생 화면과 같은 내용', () => {
  assert.ok(H('studentAs', { code: 'KM482919' }).needLogin, '강사 로그인 없이는 안 됨');
  const r = H('studentAs', { token, code: 'km-482-919' }); assert.ok(r.ok); assert.strictEqual(r.data.code, 'KM482919'); assert.ok(!r.data.tok, '학생 열쇠는 안 줌');
  assert.ok(!H('studentAs', { token, code: 'ZZ000000' }).ok);
});
let exam;
t('시험 등록: 정답 개수 검사', () => {
  assert.ok(!H('addExam', { token, cls: 'GN-HM', label: '1주차', total: 5, key: '1234' }).ok);
  const r = H('addExam', { token, cls: 'GN-HM', label: '1주차 소테스트', total: 5, key: '12341', kind: '소테스트', month: '2026-11', date: '2026-11-03' });
  assert.ok(r.ok, r.error); exam = r.data;
});
t('답안 입력 → 채점, 다시 입력하면 덮어씀', () => {
  let r = H('saveResult', { token, exam: exam.id, code: codes['가학생(동작)'], answers: '1234' });
  assert.strictEqual(r.data.score, 4); assert.deepStrictEqual(r.data.wrong, [5]); assert.strictEqual(r.data.answers, '12340');
  r = H('saveResult', { token, exam: exam.id, code: codes['가학생(동작)'], answers: '12341' }); assert.strictEqual(r.data.score, 5);
  H('saveResult', { token, exam: exam.id, code: codes['나학생'], answers: '21341' });
  assert.strictEqual(env._tables['시험결과'].length, 2);
});
t('학생 로그인 → 본인 점수·반 평균·틀린 번호만', () => {
  const r = H('login', { code: 'tr-520 615', dev: 's1' });
  assert.ok(r.ok, r.error);
  const tt = r.data.classes.filter(c => c.code === 'GN-HM')[0].tests[0];
  assert.strictEqual(tt.score, 3); assert.strictEqual(tt.avg, 4); assert.deepStrictEqual(tt.wrong, [1, 2]);
  assert.ok(!tt.wrongDetail, '정답은 기본으로 숨김');
  assert.ok(!JSON.stringify(r.data).includes('가학생'), '다른 학생 이름 노출 없음');
});
t('오답 채점: 틀린 문항 순서대로 저장, 점수는 그대로, 학생 화면엔 다시 맞힌 번호만', () => {
  const code = codes['나학생'];
  assert.ok(!H('saveRetry', { exam: exam.id, code, answers: '12' }).ok, '강사만');
  assert.ok(!H('saveRetry', { token, exam: exam.id, code: codes['가학생(동작)'], answers: '1' }).ok, '만점 학생은 오답 없음');
  assert.ok(!H('saveRetry', { token, exam: exam.id, code, answers: '' }).ok, '빈 답 거절');
  let r = H('saveRetry', { token, exam: exam.id, code, answers: '13' });
  assert.ok(r.ok, r.error); assert.deepStrictEqual(r.data.fixed, [1]); assert.strictEqual(r.data.retry, '13000');
  const row = env._tables['시험결과'].filter(x => x['번호'] === code)[0];
  assert.strictEqual(row['맞은개수'], 3, '원점수는 그대로'); assert.strictEqual(row['답안'], '21341');
  const tt = H('login', { code: 'tr-520 615', dev: 's1r' }).data.classes.filter(c => c.code === 'GN-HM')[0].tests[0];
  assert.deepStrictEqual(tt.wrong, [1, 2]); assert.deepStrictEqual(tt.fixed, [1]); assert.strictEqual(tt.score, 3);
  assert.ok(!JSON.stringify(tt).includes('13000'), '오답답안(정답 추측 가능)은 학생에게 안 보냄');
  // 여러 번: 아직 틀린 문항(2번)만 다시 받음, 이미 맞힌 1번은 그대로
  let r2 = H('saveRetry', { token, exam: exam.id, code, answers: '2' });
  assert.ok(r2.ok, r2.error); assert.deepStrictEqual(r2.data.fixed, [1, 2]); assert.strictEqual(r2.data.retry, '12000');
  assert.ok(!H('saveRetry', { token, exam: exam.id, code, answers: '1' }).ok, '전부 고쳤으면 더 받지 않음');
  H('saveResult', { token, exam: exam.id, code, answers: '21341' });
  assert.strictEqual(env._tables['시험결과'].filter(x => x['번호'] === code)[0]['오답답안'], '12000', '같은 답안 다시 저장해도 오답 채점 유지');
  H('saveResult', { token, exam: exam.id, code, answers: '21343' });
  assert.ok(!env._tables['시험결과'].filter(x => x['번호'] === code)[0]['오답답안'], '답안이 바뀌면 오답 채점 지움');
  H('saveResult', { token, exam: exam.id, code, answers: '21341' });
});
t('차단 학생·확인숫자 틀린 번호는 못 들어옴, 5번이면 잠김', () => {
  assert.ok(!H('login', { code: 'AB123450', dev: 's8' }).ok);
  assert.ok(/다시 확인/.test(H('login', { code: 'KM482912', dev: 's9' }).error));
  for (let i = 0; i < 4; i++) H('login', { code: 'KM482912', dev: 's9' });
  assert.ok(/잠시/.test(H('login', { code: 'KM482919', dev: 's9' }).error));
});
t('반을 비워도 기록이 있는 반은 「지난 반」으로 계속 보임', () => {
  assert.ok(H('setClasses', { token, code: 'TR520615', classes: ['DP-SS'] }).ok);
  const v = H('login', { code: 'TR520615', dev: 's2' }).data;
  const gn = v.classes.filter(c => c.code === 'GN-HM')[0];
  assert.ok(gn && gn.current === false && gn.tests[0].score === 3);
  assert.strictEqual(v.classes[0].code, 'DP-SS', '지금 듣는 반이 먼저');
  H('setClasses', { token, code: 'TR520615', classes: ['GN-HM', 'DP-SS'] });
});
t('지난 달은 본 시험만, 이번 달은 듣는 반 시험 전부 보임', () => {
  const old = H('addExam', { token, cls: 'GN-HM', label: '10월 월말', total: 2, key: '12', kind: '월말테스트', month: '2026-10', date: '2026-10-30' }).data;
  const now = H('addExam', { token, cls: 'GN-HM', label: '2주차', total: 2, key: '12', kind: '소테스트', month: '2026-11', date: '2026-11-10' }).data;
  let v = H('login', { code: 'TR520615', dev: 's3' }).data, ids = v.classes.filter(c => c.code === 'GN-HM')[0].tests.map(x => x.id);
  assert.ok(!ids.includes(old.id), '지난 달·미응시 → 안 보임'); assert.ok(ids.includes(now.id), '이번 달 → 보임');
  H('saveResult', { token, exam: old.id, code: 'TR520615', answers: '11' });
  v = H('login', { code: 'TR520615', dev: 's3' }).data; ids = v.classes.filter(c => c.code === 'GN-HM')[0].tests.map(x => x.id);
  assert.ok(ids.includes(old.id), '지난 달이라도 본 시험은 보임');
  const tOld = v.classes.filter(c => c.code === 'GN-HM')[0].tests.filter(x => x.id === old.id)[0];
  assert.strictEqual(tOld.at, '2026-11-03', '화면 날짜 = 성적 입력일(10월 수업 종강 + 7일 안)'); assert.strictEqual(tOld.date, '2026-10-30');
  env._tables['시험결과'].filter(r => r['시험ID'] === old.id).forEach(r => { r['입력일'] = '2026-12-20 10:00'; });
  assert.strictEqual(H('login', { code: 'TR520615', dev: 's3' }).data.classes.filter(c => c.code === 'GN-HM')[0].tests.filter(x => x.id === old.id)[0].at, '', '수업 기간 밖에 넣은 날짜(옮겨 온 성적)는 안 보임');
  H('deleteResult', { token, exam: old.id, code: 'TR520615' }); H('deleteExam', { token, exam: old.id }); H('deleteExam', { token, exam: now.id });
});
t('수업 기준 이번 달: 달력 11월이 12/1 에 끝나면 12/1 까지는 11월 숙제(안 낸 것)가 보이고, 12/2 부터는 안 보임', () => {
  let now = new Date('2026-12-01T19:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), X = (a, p) => Logic.handle(e, a, auto(e, a, p));
  e._tables['달력'] = [{ '월': '2026-11', '개강': '2026-11-01', '종강': '2026-12-01', '휴강': '', '메모': '' }, { '월': '2026-12', '개강': '2026-12-02', '종강': '2026-12-30', '휴강': '', '메모': '' }];
  const tk = X('adminLogin', { password: 'demo', dev: 'l' }).data.token;
  const h = X('addHomework', { token: tk, cls: 'GN-HM', label: '정치 4주차 일문일답', total: 30, month: '2026-11' });
  assert.ok(h.ok, h.error);
  const see = () => { const v = X('login', { code: 'TR520615', dev: 'cm' }).data; return [v.courseMonth, v.classes.filter(c => c.code === 'GN-HM')[0].hw.some(x => x.id === h.data.id)]; };
  assert.deepStrictEqual(see(), ['2026-11', true], '12/1 = 11월 수업 마지막 날');
  now = new Date('2026-12-02T09:00:00+09:00');
  assert.deepStrictEqual(see(), ['2026-12', false], '12/2 = 12월 수업');
  e._tables['달력'] = [];
  assert.deepStrictEqual(see(), ['2026-12', false], '달력이 없으면 달력상 이번 달');
});
t('원외생 임시 코드: 강사가 만들고 24시간만 · 반·성적·꾸미기 없이 커리큘럼·질문만 · 명단 붙여넣기에서 이름으로 안 이음', () => {
  let now = new Date('2026-12-01T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), X = (a, p) => Logic.handle(e, a, p);
  const tk = X('adminLogin', { password: 'demo', dev: 'g' }).data.token;
  assert.strictEqual(X('guestCode', { name: 'x' }).needLogin, true, '강사만');
  assert.strictEqual(X('guestCode', { token: tk, name: '  ' }).ok, false, '이름 필요');
  const g = X('guestCode', { token: tk, name: '김손님' }); assert.ok(g.ok, g.error);
  assert.ok(Core.isValidCode(g.data.code)); assert.strictEqual(g.data.until, '2026-12-02 10:00');
  const row = e._tables['원생'].find(r => r['일련번호'] === g.data.code); assert.strictEqual(row['상태'], '원외생');
  let L = X('login', { code: g.data.code, dev: 'gd' }); assert.ok(L.ok, L.error);
  assert.strictEqual(L.data.guest, true); assert.strictEqual(L.data.classes.length, 0); assert.strictEqual(L.data.until, '2026-12-02 10:00');
  const tok = L.data.tok;
  assert.ok(X('curriculum', { tok }).ok !== undefined); assert.ok(X('qnaList', { tok }).ok, '질문 목록은 됨');
  for (const a of ['charGet', 'charSet', 'charBuy', 'starRank', 'hwFinish', 'practiceList']) { const r = X(a, { tok }); assert.strictEqual(r.ok, false, a); assert.ok(/원외생/.test(r.error), a + ' 막힘'); }
  const st = X('setClasses', { token: tk, code: g.data.code, classes: ['GN-HM'] });
  L = X('login', { code: g.data.code, dev: 'gd' }); assert.strictEqual(L.data.classes.length, 0, '강사가 반을 넣어도 원외생은 반 없음');
  const before = e._tables['원생'].length;
  const im = X('importRoster', { token: tk, text: '김손님\t개념반 화목 20:20' }); assert.ok(im.ok, im.error);
  assert.strictEqual(im.data.added.length, 1, '같은 이름의 원외생 코드에 잇지 않고 새 번호'); assert.notStrictEqual(im.data.added[0].code, g.data.code);
  assert.strictEqual(e._tables['원생'].length, before + 1);
  now = new Date('2026-12-02T09:59:00+09:00'); assert.ok(X('login', { code: g.data.code, dev: 'gd' }).ok, '24시간 안');
  now = new Date('2026-12-02T10:00:00+09:00'); L = X('login', { code: g.data.code, dev: 'gd' });
  assert.strictEqual(L.ok, false); assert.ok(/기한/.test(L.error), '24시간 지나면 막힘: ' + L.error);
  assert.strictEqual(X('qnaList', { tok }).needLogin, true, '기한 지난 열쇠도 다시 로그인 요청');
});
let hw;
t('숙제 등록·사진 제출·마무리·확인', () => {
  hw = H('addHomework', { token, cls: 'GN-HM', label: '1주차 숙제', book: '문제집', p0: 20, p1: 29, total: 51, month: '2026-11' }).data;
  const c = codes['가학생(동작)'];
  assert.ok(!H('hwFinish', { code: c, hw: hw.id, count: 40 }).ok, '사진 없이 마무리 불가');
  assert.ok(H('hwPhoto', { code: c, hw: hw.id, order: 1, mime: 'image/jpeg', b64: '/9j/AAAA' }).ok);
  const p2 = H('hwPhoto', { code: c, hw: hw.id, order: 2, mime: 'image/jpeg', b64: '/9j/AAAA' }); assert.ok(p2.ok); assert.strictEqual(p2.data.check, null, '사진 확인 기능 없음');
  const noCnt = H('hwFinish', { code: c, hw: hw.id, count: '' }); assert.ok(!noCnt.ok && /맞은 개수/.test(noCnt.error), '맞은 개수 없이 마무리 불가(사진·개수 둘 다 필수)');
  const noChk = H('hwFinish', { code: c, hw: hw.id, count: 40 }); assert.ok(!noChk.ok && /확인 문제/.test(noChk.error), '개념반은 확인 문제 점수 필수');
  const fin = H('hwFinish', { code: c, hw: hw.id, count: 40, check: 8 }); assert.ok(fin.ok, fin.error);
  const mine = fin.data.classes.filter(x => x.code === 'GN-HM')[0].hw[0]; assert.ok(mine.done); assert.strictEqual(mine.photos, 2);
  // 개념반 숙제: 확인 문제 점수(10문) — 비우면 그대로, 10을 넘지 않음
  assert.strictEqual(mine.checkTotal, 10); assert.strictEqual(mine.check, 8);
  const hwOf = r => r.data.classes.filter(x => x.code === 'GN-HM')[0].hw[0];
  assert.strictEqual(hwOf(H('hwFinish', { code: c, hw: hw.id, count: 40, check: 12 })).check, 10);
  assert.strictEqual(hwOf(H('hwFinish', { code: c, hw: hw.id, count: 40, check: 7 })).check, 7);
  assert.strictEqual(hwOf(H('hwFinish', { code: c, hw: hw.id, count: 41, check: '' })).check, 7, '비우면 그대로');
  assert.ok(H('setChecked', { token, hw: hw.id, code: c, checked: true }).ok);
  assert.strictEqual(H('hwPhotos', { token, hw: hw.id, code: c }).data.length, 2);
  // 다시 내며 화면이 순서를 1부터 다시 보내도 서버가 3번째로 저장 (예전엔 1·1·2·2…로 겹침)
  assert.ok(H('hwPhoto', { code: c, hw: hw.id, order: 1, mime: 'image/jpeg', b64: '/9j/AAAB' }).ok);
  const ph = H('hwPhotos', { token, hw: hw.id, code: c }).data;
  assert.deepStrictEqual(ph.map(x => x.order), [1, 2, 3]);
  // 사진을 서버가 대신 읽어 보내기: 강사만, 「숙제사진」에 있는 파일만
  assert.ok(H('photo', { token, id: ph[0].fileId }).ok);
  assert.ok(!H('photo', { id: ph[0].fileId }).ok, '학생은 못 부름');
  assert.ok(!H('photo', { token, id: 'other-drive-file' }).ok, '숙제 사진이 아닌 파일은 못 읽음');
  assert.strictEqual(H('bootstrap', { token }).data.photoWarns.filter(x => x.hw === hw.id).length, 0);
  assert.ok(!H('hwPhoto', { code: codes['다학생'], hw: 'NOPE', b64: '/9j/A' }).ok);
});
t('정답 수정 → 다시 채점', () => {
  const r = H('updateExamKey', { token, exam: exam.id, key: '21341' }); assert.ok(r.ok, r.error);
  assert.strictEqual(r.data.results.filter(x => x.code === codes['나학생'])[0].score, 5);
});
t('숙제는 쪽 범위 없이도 등록 (교재·문항 수만)', () => {
  const r = H('addHomework', { token, cls: 'GN-HM', label: '단어 숙제', total: 30, month: '2026-11' });
  assert.ok(r.ok, r.error); assert.strictEqual(r.data.p0, 0);
  assert.ok(!H('addHomework', { token, cls: 'GN-HM', label: 'x', p0: 30, p1: 20 }).ok, '거꾸로 된 범위는 막음');
  H('deleteHomework', { token, hw: r.data.id });
});
t('결과 있는 시험·제출 있는 숙제는 삭제 불가', () => {
  assert.ok(!H('deleteExam', { token, exam: exam.id }).ok);
  assert.ok(!H('deleteHomework', { token, hw: hw.id }).ok);
});
t('평가 저장(덮어쓰기)·대리 입력', () => {
  H('saveEval', { token, month: '2026-11', code: codes['나학생'], text: '성실함' });
  H('saveEval', { token, month: '2026-11', code: codes['나학생'], text: '매우 성실함' });
  assert.strictEqual(env._tables['평가'].length, 1);
  assert.ok(H('proxyHw', { token, hw: hw.id, code: codes['다학생'], count: 30 }).ok);
});
t('시험지: 강사 bootstrap 에만 오고, 탭이 없어도 동작', () => {
  env._tables['시험지'] = [{ '시험지ID': 'GN-경제-T1', '반종류': '개념', '과목': '경제', '종류': '소테스트', '회차': '1', '이름': '경제 1주차', '문항수': '3', '정답': "'123", '출처': 'x' }];
  const b = H('bootstrap', { token });
  assert.ok(b.ok, b.error); assert.strictEqual(b.data.papers.length, 1); assert.strictEqual(b.data.papers[0].key, '123');
  const s = H('login', { code: codes['나학생'], dev: 'p' });
  assert.ok(!/123"|papers/.test(JSON.stringify(s)), '학생 응답에 시험지 없음');
  const e3 = Mock.createEnv(); delete e3._tables['시험지'];
  const orig = e3.store.all; e3.store.all = (t) => { if (t === '시험지') throw new Error('시트 「시험지」가 없어요'); return orig(t); };
  const tk = Logic.handle(e3, 'adminLogin', { password: 'demo', dev: 'q' }).data.token;
  const r = Logic.handle(e3, 'bootstrap', { token: tk }); assert.ok(r.ok, r.error); assert.deepStrictEqual(r.data.papers, []);
  env._tables['시험지'] = [];
});
t('예시 데이터로 학생 화면 만들기', () => {
  const r = Logic.handle(Mock.seed(Mock.createEnv()), 'login', { code: 'KM482919', dev: 'z' });
  assert.ok(r.ok, r.error); assert.strictEqual(r.data.classes.length, 2);
});
t('수강 기간이 지난 달의 과제는 학생이 못 냄, 강사 대신 입력은 됨', () => {
  let now = new Date('2026-10-26T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), X = (a, p) => Logic.handle(e, a, auto(e, a, p));
  let tk = X('adminLogin', { password: 'demo', dev: 'l' }).data.token;
  e._tables['숙제'].forEach(r => { r['월'] = '2026-10'; });
  const h1 = X('bootstrap', { token: tk }).data.homework.filter(h => /3주차/.test(h.label) && h.cls === 'GN-HM')[0], code = 'TR520615';
  assert.ok(X('hwPhoto', { code, hw: h1.id, order: 1, b64: '/9j/AAAA' }).ok);
  now = new Date('2026-11-05T10:00:00+09:00');
  for (const r of [X('hwPhoto', { code, hw: h1.id, order: 2, b64: '/9j/AAAB' }), X('hwFinish', { code, hw: h1.id, count: 5, check: 9 })]) {
    assert.ok(!r.ok); assert.ok(/수강 기간/.test(r.error), r.error);
  }
});
t('숙제 마감·늦음: 처음 낸 시각 기준, 대신 입력은 늦음 아님, 마감 직접 정하기', () => {
  let now = new Date('2026-10-26T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), X = (a, p) => Logic.handle(e, a, auto(e, a, p));
  const tk = X('adminLogin', { password: 'demo', dev: 'l' }).data.token;
  e._tables['숙제'].forEach(r => { r['월'] = '2026-10'; });
  const b = X('bootstrap', { token: tk }).data, h1 = b.homework.filter(h => /3주차/.test(h.label) && h.cls === 'GN-HM')[0];
  assert.strictEqual(b.homework.filter(h => /1주차/.test(h.label) && h.cls === 'GN-HM')[0].due, '2026-10-13 20:20', '화목 1주차 = 3번째 수업 10/13');
  assert.strictEqual(h1.due, '2026-10-27 20:20');
  const code = 'TR520615';
  assert.ok(X('hwPhoto', { code, hw: h1.id, order: 1, b64: '/9j/AAAA' }).ok);
  let v = X('hwFinish', { code, hw: h1.id, count: 5, check: 9 }); assert.ok(v.ok, v.error);
  let w = v.data.classes.filter(c => c.code === 'GN-HM')[0].hw.filter(x => x.id === h1.id)[0];
  assert.strictEqual(w.late, false); assert.strictEqual(w.due, '2026-10-27 20:20');
  now = new Date('2026-10-28T09:00:00+09:00');   // 마감 뒤에 사진 더 올려도 처음 낸 시각 그대로 → 늦음 아님
  assert.ok(X('hwPhoto', { code, hw: h1.id, order: 2, b64: '/9j/AAAB' }).ok);
  v = X('hwFinish', { code, hw: h1.id, count: '' }); w = v.data.classes.filter(c => c.code === 'GN-HM')[0].hw.filter(x => x.id === h1.id)[0];
  assert.strictEqual(w.late, false); assert.strictEqual(w.count, 5, '맞은 개수 비우면 그대로');
  const c2 = 'FH109318';
  let w2 = X('login', { code: c2, dev: 'l2' }).data.classes.filter(c => c.code === 'GN-HM')[0].hw.filter(x => x.id === h1.id)[0];
  assert.ok(w2.overdue && !w2.done, '마감 지났는데 안 냄');
  assert.ok(X('hwPhoto', { code: c2, hw: h1.id, order: 1, b64: '/9j/AAAC' }).ok);
  w2 = X('hwFinish', { code: c2, hw: h1.id, count: 3, check: 9 }).data.classes.filter(c => c.code === 'GN-HM')[0].hw.filter(x => x.id === h1.id)[0];
  assert.ok(w2.late && w2.done, '늦게 냄');
  assert.ok(X('bootstrap', { token: tk }).data.hwSubs.filter(s => s.hw === h1.id && s.code === c2)[0].late);
  assert.ok(X('proxyHw', { token: tk, hw: h1.id, code: 'BD774119', count: 2 }).data.late === false);
  // 마감 직접 정하기 → 늦음 다시 계산, 빈 값이면 자동으로
  const r = X('setHwDue', { token: tk, hw: h1.id, due: '2026.10.29 23:59' }); assert.ok(r.ok, r.error); assert.strictEqual(r.data.due, '2026-10-29 23:59');
  assert.ok(!X('bootstrap', { token: tk }).data.hwSubs.filter(s => s.hw === h1.id && s.code === c2)[0].late);
  assert.ok(!X('setHwDue', { token: tk, hw: h1.id, due: '언젠가' }).ok);
  assert.strictEqual(X('setHwDue', { token: tk, hw: h1.id, due: '' }).data.due, '2026-10-27 20:20');
});
t('같은 사진: 같은 숙제는 다시 저장 안 함, 내 다른 숙제는 거절, 다른 학생 것은 받고 ⚠', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-26T10:00:00+09:00') })), X = (a, p) => Logic.handle(e, a, auto(e, a, p));
  const tk = X('adminLogin', { password: 'demo', dev: 'd' }).data.token;
  const hws = X('bootstrap', { token: tk }).data.homework.filter(h => h.cls === 'GN-HM');
  const A = 'a'.repeat(64), A2 = 'a'.repeat(62) + 'bb', B = '5'.repeat(64);
  assert.ok(X('hwPhoto', { code: 'TR520615', hw: hws[0].id, order: 1, b64: '/9j/AAAA', hash: A }).ok);
  const n0 = e._tables['숙제사진'].length;
  const again = X('hwPhoto', { code: 'TR520615', hw: hws[0].id, order: 2, b64: '/9j/AAAA', hash: A2 });
  assert.ok(again.ok && again.data.dup === 'same'); assert.strictEqual(e._tables['숙제사진'].length, n0, '다시 저장 안 함');
  const other = X('hwPhoto', { code: 'TR520615', hw: hws[1].id, order: 1, b64: '/9j/AAAA', hash: A });
  assert.ok(!other.ok && /새로 찍어/.test(other.error), other.error);
  const copy = X('hwPhoto', { code: 'FH109318', hw: hws[0].id, order: 1, b64: '/9j/AAAA', hash: A2 });
  assert.ok(copy.ok && !copy.data.dup, '받음');
  const warn = X('bootstrap', { token: tk }).data.photoWarns.filter(x => x.code === 'FH109318');
  assert.strictEqual(warn.length, 1); assert.ok(/이샘플\(TR520615\)/.test(warn[0].msg), warn[0].msg);
  assert.ok(X('hwPhoto', { code: 'FH109318', hw: hws[0].id, order: 2, b64: '/9j/AAAA', hash: B }).ok, '다른 사진은 그냥');
  assert.strictEqual(X('bootstrap', { token: tk }).data.photoWarns.filter(x => x.code === 'FH109318').length, 1);
});
t('다른 학생과 비교는 10비트까지만: 같은 PDF 쪽에 각자 필기한 스크린샷(15비트 차이)은 ⚠ 없음, 내 사진끼리는 20비트 그대로', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-26T10:00:00+09:00') })), X = (a, p) => Logic.handle(e, a, auto(e, a, p));
  const tk = X('adminLogin', { password: 'demo', dev: 'd' }).data.token;
  const hw = X('bootstrap', { token: tk }).data.homework.filter(h => h.cls === 'GN-HM')[0].id;
  const A = 'f'.repeat(64), D10 = 'f'.repeat(61) + '3' + '00', D11 = 'f'.repeat(61) + '1' + '00', D15 = 'f'.repeat(60) + '1000';
  assert.deepStrictEqual([D10, D11, D15].map(h => Core.hashDist(A, h)), [10, 11, 15]);
  const warns = () => X('bootstrap', { token: tk }).data.photoWarns.filter(x => x.code === 'FH109318').length;
  const put = (code, hash) => X('hwPhoto', { code, hw, order: 1, b64: '/9j/AAAA', hash });
  assert.ok(put('TR520615', A).ok);
  assert.strictEqual(put('TR520615', D15).data.dup, 'same', '내 사진끼리는 20비트');
  const w0 = warns();
  for (const [h, n] of [[D15, 0], [D11, 0], [D10, 1]]) {
    e._tables['숙제사진'] = e._tables['숙제사진'].filter(r => r['번호'] !== 'FH109318');
    assert.ok(put('FH109318', h).ok); assert.strictEqual(warns() - w0, n, h.slice(-4));
  }
});
t('숙제 제출은 로그인 열쇠로만 (번호만으로는 안 됨), 열쇠가 없으면 다시 로그인 요청', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-26T10:00:00+09:00') })), R = (a, p) => Logic.handle(e, a, p);
  const byCode = R('hwPhoto', { code: 'TR520615', hw: 'H3', order: 1, b64: '/9j/AAAA' });
  assert.ok(!byCode.ok && byCode.needLogin, '번호만 → 거절');
  assert.ok(R('hwPhoto', { tok: 'guess', hw: 'H3', b64: '/9j/AAAA' }).needLogin, '아무 열쇠 → 거절');
  const tok = R('login', { code: 'TR520615', dev: 'k' }).data.tok; assert.ok(tok);
  assert.ok(R('hwPhoto', { tok, hw: 'H3', order: 1, b64: '/9j/AAAA' }).ok);
  assert.ok(!/TR520615/.test(JSON.stringify(R('hwPhoto', { tok: 'nope', hw: 'H3', b64: '/9j/A' }))), '틀린 열쇠 응답에 학생 정보 없음');
});
t('사진: 3MB 넘거나 사진이 아니면 거절, 숙제 하나에 24장까지', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-26T10:00:00+09:00') })), R = (a, p) => Logic.handle(e, a, p);
  const tok = R('login', { code: 'TR520615', dev: 'k' }).data.tok;
  assert.ok(/3MB/.test(R('hwPhoto', { tok, hw: 'H3', b64: '/9j/' + 'A'.repeat(4.2 * 1024 * 1024) }).error));
  assert.ok(/사진 파일만/.test(R('hwPhoto', { tok, hw: 'H3', b64: 'iVBORw0K' }).error));
  for (let i = 0; i < 24; i++) assert.ok(R('hwPhoto', { tok, hw: 'H3', order: i + 1, b64: '/9j/AAAA' }).ok);
  assert.ok(/24장까지/.test(R('hwPhoto', { tok, hw: 'H3', order: 25, b64: '/9j/AAAA' }).error));
});
t('그 달 과목만 고르면 시험·숙제 한꺼번에: 빠진 것만, 과목 바꾸기는 낸 기록이 없을 때만', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-12-24T17:00:00+09:00') })), R = (a, p) => Logic.handle(e, a, p);
  const token = R('adminLogin', { password: 'demo', dev: 'c' }).data.token, c = e._tables['반'].find(r => r['종류'] === '개념' && r['활성'] === 'Y')['반코드'];
  const go = (subj, swap) => R('setMonthSubj', { token, cls: c, month: '2027-01', subj, swap });
  const rows = tb => e._tables[tb].filter(r => r['반코드'] === c && r['월'] === '2027-01');
  const set = s => e._tables['시험지'].filter(r => r['반종류'] === '개념' && r['과목'] === s && ['소테스트', '월말테스트', '일문일답'].includes(r['종류'])), eju = r => /EJU 기출/.test(r['이름']), cnt = s => set(s).length + set(s).filter(eju).length;   // EJU 기출은 시험 + 숙제
  assert.ok(R('setMonthSubj', { cls: c, month: '2027-01', subj: '경제' }).needLogin);
  assert.ok(!go('수학').ok);
  assert.strictEqual(go('경제').added, cnt('경제')); assert.ok(set('경제').some(eju));
  assert.strictEqual(rows('숙제').length, set('경제').filter(p => p['종류'] === '일문일답' || eju(p)).length);
  const ids = e._tables['시험'].map(x => x['시험ID']).concat(e._tables['숙제'].map(x => x['숙제ID'])); assert.strictEqual(new Set(ids).size, ids.length, 'ID 안 겹침');
  assert.strictEqual(go('경제').added, 0, '두 번 눌러도 그대로');
  R('deleteExam', { token, exam: rows('시험')[0]['시험ID'] }); assert.strictEqual(go('경제').added, 1, '빠진 것만');
  assert.ok(/이미 경제/.test(go('정치').error)); assert.strictEqual(rows('시험').length + rows('숙제').length, cnt('경제'), '그대로');
  assert.strictEqual(go('정치', 1).added, cnt('정치')); assert.ok(rows('시험').concat(rows('숙제')).every(r => /^정치/.test(r['이름'])), '경제는 지워짐');
  const x = rows('시험')[0], code = R('bootstrap', { token }).data.students[0].code;
  assert.ok(R('saveResult', { token, exam: x['시험ID'], code, answers: x['정답'] }).ok);
  assert.ok(/낸 기록/.test(go('경제', 1).error)); assert.ok(rows('시험').every(r => /^정치/.test(r['이름'])));
});
t('3개월 지난 사진 지우기: 휴지통으로, 시트에는 지운 표시', () => {
  let now = new Date('2026-10-21T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), R = (a, p) => Logic.handle(e, a, p);
  const trashed = [];
  let r = Logic.cleanupPhotos(e, id => trashed.push(id)); assert.strictEqual(r.removed, 0);
  now = new Date('2027-01-20T10:00:00+09:00');
  r = Logic.cleanupPhotos(e, id => trashed.push(id)); assert.strictEqual(r.removed, 6); assert.strictEqual(trashed.length, 6);
  const tk = R('adminLogin', { password: 'demo', dev: 'c' }).data.token;
  const ph = R('hwPhotos', { token: tk, hw: 'H2', code: 'KM482919' }).data;
  assert.ok(ph[0].gone && /3개월 지나 지움/.test(ph[0].note));
  assert.strictEqual(Logic.cleanupPhotos(e, id => trashed.push(id)).removed, 0, '두 번 지우지 않음');
});
t('강사 경고: 달력에 없는 달, 요일 모르는 반, 시트에 없는 칸 / 로그인과 첫 불러오기 한 번에', () => {
  let now = new Date('2026-12-10T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => now })), R = (a, p) => Logic.handle(e, a, p);
  const lg = R('adminLogin', { password: 'demo', dev: 'w' }); assert.ok(lg.data.boot && lg.data.boot.classes.length, '로그인 응답에 기록이 같이 옴');
  let w = lg.data.boot.warnings.join('\n');
  assert.ok(/2027년 1월/.test(w) && !/2026년 12월/.test(w), w);
  e._tables['반'][0]['요일시간'] = '시간 미정';
  e.store.head = t => t === '숙제' ? ['숙제ID', '반코드'] : Logic.TABLES[t];
  w = R('bootstrap', { token: lg.data.token }).data.warnings.join('\n');
  assert.ok(/요일을 못 읽었어요/.test(w) && /「숙제」 탭 첫 줄에 「월」/.test(w), w);
});
t('모든 응답에 서버 버전(ver)이 붙고, supabase/sync-engine.sh 가 넣은 값과 같음', () => {
  assert.strictEqual(Logic.handle(Mock.createEnv(), 'ping', {}).ver, Logic.VERSION);
  const strip = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/var VERSION = '[^']*';/, "var VERSION = '';");
  const h = require('crypto').createHash('sha1').update(strip('docs/dev/assets/core.js') + strip('docs/dev/assets/plan.js') + strip('docs/dev/assets/logic.js')).digest('hex').slice(0, 10);
  assert.strictEqual(Logic.VERSION, h, 'sh supabase/sync-engine.sh 를 실행하세요');
});
t('관리자 비밀번호를 바꾸면(ADMIN_GEN) 예전 로그인은 무효', () => {
  const e = Mock.seed(Mock.createEnv()), base = e.props.get; let gen = '';
  e.props = { get: k => k === 'ADMIN_GEN' ? gen : base(k) };
  const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'g' }).data.token;
  assert.ok(Logic.handle(e, 'bootstrap', { token: tk }).ok);
  gen = '1761040000000';
  const r = Logic.handle(e, 'bootstrap', { token: tk }); assert.ok(!r.ok && r.needLogin);
  const tk2 = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'g' }).data.token;
  assert.ok(Logic.handle(e, 'bootstrap', { token: tk2 }).ok);
});

console.log('plan (강의계획서)');
const Plan = require('../docs/dev/assets/plan.js');
function planBoot() { const e = Mock.seed(Mock.createEnv()); const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'p' }).data.token; return Logic.handle(e, 'bootstrap', { token: tk }).data; }
t('bootstrap 에 지난 계획서(계획서·계획서머리)와 달력이 실려 감', () => {
  const b = planBoot();
  assert.ok(b.plans.rows.length > 0 && b.plans.heads.length > 0 && b.cal['2026-11'].start === '2026-11-01');
});
t('같은 달을 다시 만들면 그 달 계획서 그대로 (날짜·내용·범위)', () => {
  const b = planBoot();
  const p = Plan.build({ ym: '2026-10', kind: '단풀', subj: '정치', time: '토일 13:00', cal: b.cal, bank: b.plans });
  const src = b.plans.rows.filter(r => r['월'] === '2026-10' && r['반종류'] === '단풀');
  assert.strictEqual(p.rows.length, src.length);
  p.rows.forEach((r, i) => { assert.strictEqual(r.date, src[i]['날짜']); assert.strictEqual(r.content, src[i]['내용']); assert.strictEqual(r.range, src[i]['범위']); });
  assert.strictEqual(p.sheet, '2610정치단풀'); assert.strictEqual(p.title, '2026년10월강의계획'); assert.deepStrictEqual(p.warn, []);
});
t('다음 달: 수업 수가 같은 지난 계획서에서 이어 쓰고, 개념반은 짝수 회차에 주간 숙제, 끝은 월말테스트', () => {
  const b = planBoot();
  const p = Plan.build({ ym: '2026-11', kind: '개념', subj: '경제', time: '화목 20:20', cal: b.cal, bank: b.plans });
  assert.strictEqual(p.rows.length, 8); assert.strictEqual(p.from, '2026-07');
  assert.deepStrictEqual(p.rows.map(r => r.date), ['11월3일', '11월5일', '11월12일', '11월17일', '11월19일', '11월24일', '11월26일', '12월1일'], '11/10 휴강 빼고');
  assert.strictEqual(p.rows[7].content, '월말테스트');
  assert.deepStrictEqual(p.rows.map(r => r.hw), ['', '주간 숙제', '', '주간 숙제', '', '주간 숙제', '', ''], '월말테스트 날은 숙제 없음');
  assert.strictEqual(p.subtitle, '< 종과개념 개념- 경제 >');
});
t('실전: 모의고사 줄, 지난달 계획서가 이번 달 수업(11/1)까지 잡았으면 그 다음부터', () => {
  const b = planBoot();
  const p = Plan.build({ ym: '2026-11', kind: '실전', ban: 'D', time: '토일 10:00', cal: b.cal, bank: b.plans });
  assert.strictEqual(p.rows[0].date, '11월7일'); assert.ok(p.rows.every(r => r.content === '모의고사 1회 실시 및 해설' && !r.range));
  assert.ok(/11월1일/.test(p.warn.join()), p.warn.join()); assert.strictEqual(p.sheet, '2611실전문제풀이D');
});
t('수업 수가 다르면 줄을 맞춤 (적으면 쪽수 적은 이웃을 합치고, 많으면 두 강이 든 줄을 나눔)', () => {
  const items = [{ content: '1강 A', range: 'p.5-9' }, { content: '2강 B', range: 'p.10-12' }, { content: '3강 C\n4강 D', range: 'p.13-20\np.21-30' }];
  const less = Plan.fit(items, 2, []); assert.strictEqual(less.length, 2); assert.strictEqual(less[0].content, '1강 A\n2강 B'); assert.strictEqual(less[0].range, 'p.5-12');
  const more = Plan.fit(items, 4, []); assert.strictEqual(more.length, 4); assert.strictEqual(more[2].content, '3강 C'); assert.strictEqual(more[3].range, 'p.21-30');
  const w = []; assert.strictEqual(Plan.fit(items, 6, w).length, 6); assert.ok(w.length);
});
t('과목 머리말이 없으면 다른 과목 것을 빌려 오고 과목 이름만 바꿈 + 확인 표시', () => {
  const b = planBoot();
  const p = Plan.build({ ym: '2026-11', kind: '단풀', subj: '지리', time: '토일 13:00', cal: b.cal, bank: b.plans });
  assert.ok(/지리/.test(p.head['부제']) && !/정치/.test(p.head['부제']), p.head['부제']);
  assert.ok(p.warn.some(x => /빌려/.test(x)) && p.warn.some(x => /지난 계획서가 없어서/.test(x)));
});

console.log('득점등화 (실전반 환산점수)');
function rasch(seed) {   // 가짜 응답: 학생 20명 × 쉬운 회차 A(20문)·어려운 회차 B(20문)
  let x = seed; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
  const th = Array.from({ length: 20 }, (_, i) => -1.5 + i * 0.16), bA = Array.from({ length: 20 }, (_, j) => -1 + j * 0.05), bB = bA.map(b => b + 0.8);
  const rows = [];
  th.forEach((t, i) => { [['A', bA], ['B', bB]].forEach(([e, bs]) => rows.push({ p: 'S' + i, exam: e, x: bs.map(b => rnd() < 1 / (1 + Math.exp(b - t)) ? 1 : 0) })); });
  return rows;
}
t('같은 정답 수면 어려운 회차가 환산점수가 더 높고, 정답 수가 늘면 환산점수도 늘어남 (0~200)', () => {
  const q = Core.equate(rasch(7));
  for (let r = 0; r <= 20; r++) { const a = q.score('A', r), b = q.score('B', r); assert.ok(b >= a, r + ': ' + a + ' ' + b); assert.ok(a >= 0 && b <= 200); if (r) assert.ok(a >= q.score('A', r - 1)); }
  assert.ok(q.score('B', 10) - q.score('A', 10) >= 5, '난이도 차이가 반영됨');
  assert.strictEqual(Core.equate([{ p: 'a', exam: 'A', x: [1, 0] }]), null, '학생 한 명이면 계산 안 함');
});
t('logic: 환산점수 칸이 빈 실전 시험은 득점등화 값, 칸에 값이 있으면 그 값', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '1234123412341234';
  T['시험'].push({ '시험ID': 'MX', '반코드': 'SJ-D', '월': '2026-10', '종류': '모의고사', '이름': 'EJU 2019-2', '문항수': '16', '정답': key, '시험일': '2026-10-03', '등록일': '' });
  const studs = ['BD774119', 'CZ297510', 'JS603412'];
  [['1234123412341234', ''], ['1234123412340000', ''], ['1234000000000000', '150']].forEach(([a, cv], i) => {
    const g = Core.grade(key, a);
    T['시험결과'].push({ '시험ID': 'MX', '번호': studs[i], '답안': a, '맞은개수': String(g.score), '틀린번호': g.wrong.map(w => w.n).join(','), '환산점수': cv, '입력일': '' });
  });
  const v = c => Logic.handle(e, 'login', { code: c }).data.classes.find(c => c.code === 'SJ-D').tests.find(t => t.id === 'MX');
  const a = v('BD774119'), b = v('CZ297510'), c = v('JS603412');
  assert.ok(a.conv > b.conv && b.conv > 0, a.conv + ' ' + b.conv);
  assert.strictEqual(c.conv, 150, '칸에 있던 값 그대로');
  // 칸에 단순 비례 값(정답 수/문항 수×200, 6월에 옮겨 온 값)이 있으면 득점등화로 다시 계산
  T['시험결과'].find(r => r['번호'] === 'BD774119')['환산점수'] = '200';
  assert.strictEqual(v('BD774119').conv, a.conv);
});
console.log('실전반 과목별 정답률·취약 과목');
t('문항과목으로 과목별 내 정답률·반 평균, 달별·종합, 취약 = 반 평균보다 가장 낮은 과목', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '1234123412341234';
  T['시험지'].push({ '시험지ID': 'X', '반종류': '실전', '과목': '종합과목', '종류': '모의고사', '회차': '2', '이름': 'EJU 2018-2', '문항수': '16', '정답': key, '출처': '', '문항과목': '경경경경정정정정지지지지역역역역' });
  T['시험'].push({ '시험ID': 'MY', '반코드': 'SJ-D', '월': '2026-08', '종류': '모의고사', '이름': 'EJU 2018(2)', '문항수': '16', '정답': key, '시험일': '2026-08-03', '등록일': '' });
  // 옮겨 온 성적(답안 없음, 틀린 번호만)도 씀
  T['시험결과'].push({ '시험ID': 'MY', '번호': 'BD774119', '답안': '', '맞은개수': '12', '틀린번호': '5,6,7,8', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'MY', '번호': 'CZ297510', '답안': '', '맞은개수': '16', '틀린번호': '', '환산점수': '', '입력일': '' });
  const v = Logic.handle(e, 'login', { code: 'BD774119' }).data.subj;
  const aug = v.months.find(m => m.m === '2026-08');
  assert.ok(aug, '8월 묶음');
  const pol = aug.subs.find(o => o.s === '정치');
  assert.deepStrictEqual([pol.c, pol.t, pol.me, pol.avg], [0, 4, 0, 50]);
  assert.strictEqual(aug.subs.find(o => o.s === '경제').me, 100);
  assert.strictEqual(aug.weak, '정치');
  assert.strictEqual(aug.n, 1);
  assert.ok(v.all.n >= 3 && v.all.subs.length === 5, '종합에 10월·9월 모의고사도 (예시 문항과목)');
  assert.strictEqual(Logic.handle(e, 'login', { code: 'KM482919' }).data.subj, null, '실전반 기록이 없으면 null');
});
t('문항 과목 고르기(setExamSubjs): 같은 이름 시험지 줄을 고치고, 없으면 새로 만들고, 형식이 틀리면 거절', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '1234123412341234';
  const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 's' }).data.token, R = (a, p) => Logic.handle(e, a, Object.assign({ token: tk }, p));
  T['시험'].push({ '시험ID': 'MZ', '반코드': 'SJ-D', '월': '2026-11', '종류': '모의고사', '이름': 'EJU 2017(1)', '문항수': '16', '정답': key, '시험일': '2026-11-03', '등록일': '' });
  const sj = '경경경경정정정정지지지지역역현현';
  // 시험지 줄이 없으면 새로 만듦 (반종류는 시험의 반에서, 정답은 시험에서)
  let r = R('setExamSubjs', { exam: 'MZ', subjs: sj }); assert.ok(r.ok, r.error);
  let rows = T['시험지'].filter(x => x['이름'] === 'EJU 2017(1)');
  assert.strictEqual(rows.length, 1); assert.deepStrictEqual([rows[0]['반종류'], rows[0]['문항과목'], rows[0]['정답'], rows[0]['출처']], ['실전', sj, key, '강사 화면']);
  assert.ok(r.data.papers.some(p => p.label === 'EJU 2017(1)' && p.subjs === sj), '응답(bootstrap)에 바로 반영');
  // 이름 표기가 달라도(EJU 2017-1) 같은 시험지 줄을 고침, 새 줄을 또 만들지 않음
  T['시험'].push(Object.assign({}, T['시험'].find(x => x['시험ID'] === 'MZ'), { '시험ID': 'MZ2', '이름': 'EJU 2017-1', '월': '2026-12' }));
  r = R('setExamSubjs', { exam: 'MZ2', subjs: '정'.repeat(16) }); assert.ok(r.ok, r.error);
  rows = T['시험지'].filter(x => x['이름'] === 'EJU 2017(1)');
  assert.strictEqual(rows.length, 1); assert.strictEqual(rows[0]['문항과목'], '정'.repeat(16));
  // 과목별 정답률이 고친 분류를 씀
  T['시험결과'].push({ '시험ID': 'MZ', '번호': 'BD774119', '답안': key, '맞은개수': '16', '틀린번호': '', '환산점수': '', '입력일': '' });
  const nov = Logic.handle(e, 'login', { code: 'BD774119' }).data.subj.months.find(m => m.m === '2026-11');
  assert.deepStrictEqual(nov.subs.map(o => o.s), ['정치']);
  // 거절: 글자 수·글자 종류, 관리자 아님
  assert.ok(!R('setExamSubjs', { exam: 'MZ', subjs: '정정' }).ok);
  assert.ok(!R('setExamSubjs', { exam: 'MZ', subjs: '사'.repeat(16) }).ok);
  assert.ok(!Logic.handle(e, 'setExamSubjs', { exam: 'MZ', subjs: sj }).ok);
  // 빈 값이면 지움
  assert.ok(R('setExamSubjs', { exam: 'MZ', subjs: '' }).ok); assert.strictEqual(rows[0]['문항과목'], '');
  assert.ok(Logic.WRITES.includes('setExamSubjs'));
});
console.log('단원별 정답률 (문항단원)');
t('문항 단원 저장(setExamUnits): 쉼표·띄어쓰기 입력, 빈칸 문항, 같은 이름 시험지 줄 고침, 형식이 틀리면 거절, 지우기', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '1234123412341234';
  const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 's' }).data.token, R = (a, p) => Logic.handle(e, a, Object.assign({ token: tk }, p));
  T['시험'].push({ '시험ID': 'MU', '반코드': 'SJ-D', '월': '2026-11', '종류': '모의고사', '이름': 'EJU 2016(1)', '문항수': '16', '정답': key, '시험일': '2026-11-03', '등록일': '' });
  const u = ['ECO-003', 'ECO-003', 'ECO-016', 'ECO-016', 'POL-002', 'POL-002', 'POL-009', 'POL-009', 'GEO-013', 'GEO-013', 'GEO-001', 'GEO-001', 'HIS-006', 'HIS-006', 'SOC-009', 'SOC-009'];
  // 시험지 줄이 없으면 새로 만듦. 띄어쓰기·줄바꿈으로 적어도 됨, 소문자도 받음
  let r = R('setExamUnits', { exam: 'MU', units: u.join('\n').toLowerCase() }); assert.ok(r.ok, r.error);
  let rows = T['시험지'].filter(x => x['이름'] === 'EJU 2016(1)');
  assert.strictEqual(rows.length, 1); assert.deepStrictEqual([rows[0]['반종류'], rows[0]['문항단원'], rows[0]['문항과목'], rows[0]['출처']], ['실전', u.join(','), '', '강사 화면']);
  assert.ok(r.data.papers.some(p => p.label === 'EJU 2016(1)' && p.units === u.join(',')), '응답(bootstrap)에 바로 반영');
  // 쉼표로 적으면 모르는 문항을 비워 둘 수 있음. 이름 표기가 달라도(EJU 2016-1) 같은 줄을 고침. 문항 과목은 그대로
  rows[0]['문항과목'] = '경경경경정정정정지지지지역역현현';
  T['시험'].push(Object.assign({}, T['시험'].find(x => x['시험ID'] === 'MU'), { '시험ID': 'MU2', '이름': 'EJU 2016-1', '월': '2026-12' }));
  const u2 = u.slice(); u2[3] = '';
  r = R('setExamUnits', { exam: 'MU2', units: u2.join(', ') }); assert.ok(r.ok, r.error);
  rows = T['시험지'].filter(x => x['이름'] === 'EJU 2016(1)');
  assert.strictEqual(rows.length, 1); assert.deepStrictEqual([rows[0]['문항단원'], rows[0]['문항과목']], [u2.join(','), '경경경경정정정정지지지지역역현현']);
  // 거절: 개수·꼴, 관리자 아님
  assert.ok(!R('setExamUnits', { exam: 'MU', units: 'ECO-003,ECO-004' }).ok, '개수');
  assert.ok(!R('setExamUnits', { exam: 'MU', units: u.map(() => '경제').join(',') }).ok, '꼴');
  assert.ok(!Logic.handle(e, 'setExamUnits', { exam: 'MU', units: u.join(',') }).ok, '관리자 아님');
  // 문항 과목을 저장해도 단원은 그대로
  assert.ok(R('setExamSubjs', { exam: 'MU', subjs: '정'.repeat(16) }).ok); assert.strictEqual(rows[0]['문항단원'], u2.join(','));
  // 빈 값이면 지움
  assert.ok(R('setExamUnits', { exam: 'MU', units: '' }).ok); assert.strictEqual(rows[0]['문항단원'], '');
  assert.ok(Logic.WRITES.includes('setExamUnits'));
});
t('이름·문항 수가 같은 개념·단풀 시험지(「경제 월말」): 반 종류·정답으로 골라 단원을 섞지 않음', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, k1 = '11111111', k2 = '22222222';
  T['시험지'].forEach(x => { x['문항단원'] = ''; });
  const kindOf = {}; T['반'].forEach(c => { kindOf[c['반코드']] = c['종류']; });
  const gn = T['반'].find(c => c['종류'] === '개념')['반코드'], dp = T['반'].find(c => c['종류'] === '단풀')['반코드'];
  const paper = (id, ban, key, unit) => ({ '시험지ID': id, '반종류': ban, '과목': '경제', '종류': '월말테스트', '회차': '', '이름': '경제 월말', '문항수': '8', '정답': key, '출처': '', '문항과목': '', '문항단원': Array(8).fill(unit).join(',') });
  T['시험지'].push(paper('X1', '개념', k1, 'ECO-003'), paper('X2', '단풀', k2, 'ECO-016'));
  const exam = (id, cls, key) => ({ '시험ID': id, '반코드': cls, '월': '2026-11', '종류': '월말테스트', '이름': '경제 월말', '문항수': '8', '정답': key, '시험일': '2026-11-03', '등록일': '' });
  T['시험'].push(exam('XG', gn, k1), exam('XD', dp, k2));
  T['시험결과'].push({ '시험ID': 'XG', '번호': 'BD774119', '답안': '33333333', '맞은개수': '0', '틀린번호': '', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'XD', '번호': 'CZ297510', '답안': '33333333', '맞은개수': '0', '틀린번호': '', '환산점수': '', '입력일': '' });
  assert.deepStrictEqual(Logic.weakUnits(e, 'BD774119'), ['ECO-003']);
  assert.deepStrictEqual(Logic.weakUnits(e, 'CZ297510'), ['ECO-016']);
  // 강사 화면에서 개념 시험의 단원을 고쳐도 단풀 시험지는 그대로
  const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 's' }).data.token;
  assert.ok(Logic.handle(e, 'setExamUnits', { token: tk, exam: 'XG', units: Array(8).fill('ECO-005').join(',') }).ok);
  assert.deepStrictEqual(['X1', 'X2'].map(id => T['시험지'].find(x => x['시험지ID'] === id)['문항단원'].split(',')[0]), ['ECO-005', 'ECO-016']);
});
t('단원 집계: 고른 달·반 시험에 나온 문항 수(now)를 따로 셈', () => {
  const D = { classes: [{ code: 'A', kind: '개념' }, { code: 'B', kind: '개념' }], students: [], qa: [],
    papers: [{ label: '지리 월말', total: 2, key: '11', ban: '개념', units: 'GEO-001,GEO-002' }, { label: '정치 월말', total: 2, key: '22', ban: '개념', units: 'POL-001,GEO-001' }],
    exams: [{ id: 'g', cls: 'A', month: '2026-11', label: '지리 월말', total: 2, key: '11' }, { id: 'p', cls: 'B', month: '2026-11', label: '정치 월말', total: 2, key: '22' }, { id: 'o', cls: 'A', month: '2026-08', label: '지리 월말', total: 2, key: '11' }],
    results: [] };
  const now = (month, ban) => Logic.unitStats(D, '개념', month, ban).units.filter(u => u.now).map(u => u.id + ':' + u.now);
  assert.deepStrictEqual(now('2026-11', 'A'), ['GEO-001:1', 'GEO-002:1']);
  assert.deepStrictEqual(now('2026-11', 'B'), ['GEO-001:1', 'POL-001:1']);
  assert.deepStrictEqual(now('2026-12', 'A'), []);
});
t('약한 단원(weakUnits): 4문항 이상 풀고 60% 미만인 단원만 낮은 순, 반 종류 상관없이, 다른 학생·단원 없는 시험은 안 봄', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '1234123412341234';
  T['시험지'].forEach(x => { x['문항단원'] = ''; });
  const u = ['ECO-003', 'ECO-003', 'ECO-003', 'ECO-003', 'POL-002', 'POL-002', 'POL-002', 'POL-002', 'GEO-013', 'GEO-013', 'GEO-013', 'GEO-013', 'HIS-006', 'HIS-006', 'HIS-006', ''];
  T['시험지'].push({ '시험지ID': 'WA', '반종류': '실전', '과목': '종합과목', '종류': '모의고사', '회차': '1', '이름': 'EJU 2014-1', '문항수': '16', '정답': key, '출처': '', '문항과목': '', '문항단원': u.join(',') });
  T['시험'].push({ '시험ID': 'W1', '반코드': 'SJ-D', '월': '2026-11', '종류': '모의고사', '이름': 'EJU 2014(1)', '문항수': '16', '정답': key, '시험일': '2026-11-03', '등록일': '' });
  T['시험'].push({ '시험ID': 'W2', '반코드': 'SJ-D', '월': '2026-11', '종류': '모의고사', '이름': '단원 없는 시험', '문항수': '16', '정답': key, '시험일': '2026-11-04', '등록일': '' });
  // ECO-003 0/4 · POL-002 2/4(50%) · GEO-013 3/4(75%) · HIS-006 0/3(3문항뿐) · 16번은 단원 없음
  T['시험결과'].push({ '시험ID': 'W1', '번호': 'BD774119', '답안': '4321' + '1200' + '1230' + '4321', '맞은개수': '5', '틀린번호': '', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'W2', '번호': 'BD774119', '답안': '4321432143214321', '맞은개수': '0', '틀린번호': '', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'W1', '번호': 'CZ297510', '답안': key, '맞은개수': '16', '틀린번호': '', '환산점수': '', '입력일': '' });
  // 답안 없이 틀린 번호만 있는 성적도 셈
  T['시험결과'].push({ '시험ID': 'W1', '번호': 'JS603412', '답안': '', '맞은개수': '13', '틀린번호': '9,10,11', '환산점수': '', '입력일': '' });
  assert.deepStrictEqual(Logic.weakUnits(e, 'BD774119'), ['ECO-003', 'POL-002']);
  assert.deepStrictEqual(Logic.weakUnits(e, 'bd-774119'), ['ECO-003', 'POL-002'], '번호 표기가 달라도 같은 학생');
  assert.deepStrictEqual(Logic.weakUnits(e, 'CZ297510'), [], '다 맞힌 학생은 없음');
  assert.deepStrictEqual(Logic.weakUnits(e, ''), []);
  assert.deepStrictEqual(Logic.weakUnits(e, 'JS603412'), ['GEO-013']);
});
t('단원별 정답률(unitStats)·문항 분석의 단원: 이 달·누적, 답안 없는 성적은 틀린 번호로, 빈칸은 틀림, QA·단원 없는 시험 제외', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables, key = '12341234';
  const tk = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 's' }).data.token, R = (a, p) => Logic.handle(e, a, Object.assign({ token: tk }, p));
  // 가짜 시험지의 단원은 지우고(계산을 손으로 맞추기 쉽게) 새 시험 둘만 단원을 붙임
  T['시험지'].forEach(x => { x['문항단원'] = ''; });
  T['시험지'].push({ '시험지ID': 'UA', '반종류': '실전', '과목': '종합과목', '종류': '모의고사', '회차': '1', '이름': 'EJU 2015-1', '문항수': '8', '정답': key, '출처': '', '문항과목': '경경경경정정정정', '문항단원': 'ECO-003,ECO-003,ECO-016,ECO-016,POL-002,POL-002,,POL-009' });
  T['시험'].push({ '시험ID': 'U1', '반코드': 'SJ-D', '월': '2026-11', '종류': '모의고사', '이름': 'EJU 2015(1)', '문항수': '8', '정답': key, '시험일': '2026-11-03', '등록일': '' });
  T['시험'].push({ '시험ID': 'U0', '반코드': 'SJ-D', '월': '2026-09', '종류': '모의고사', '이름': 'EJU 2015-1', '문항수': '8', '정답': key, '시험일': '2026-09-03', '등록일': '' });
  // 11월: 답안 2명 (한 명은 1번 틀림 + 3번 빈칸, 한 명은 만점) · 9월: 답안 없이 틀린 번호만(1·2번)
  T['시험결과'].push({ '시험ID': 'U1', '번호': 'BD774119', '답안': '22041234', '맞은개수': '6', '틀린번호': '1,3', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'U1', '번호': 'CZ297510', '답안': key, '맞은개수': '8', '틀린번호': '', '환산점수': '', '입력일': '' });
  T['시험결과'].push({ '시험ID': 'U0', '번호': 'JS603412', '답안': '', '맞은개수': '6', '틀린번호': '1,2', '환산점수': '', '입력일': '' });
  const D = R('bootstrap', {}).data;
  assert.strictEqual(D.units['ECO-001'], '경제 예시 단원 1', '단원 이름은 설정 UNIT_NAMES 에서');
  const A = Logic.unitStats(D, '실전', '2026-11');
  assert.deepStrictEqual([A.tagged, A.min], [1, 20]); assert.ok(A.untagged >= 1, '단원 없는 시험 수도 알려 줌');
  const U = id => A.units.find(x => x.id === id);
  assert.deepStrictEqual(A.units.map(x => x.id), ['ECO-003', 'ECO-016', 'POL-002', 'POL-009'], '빈칸 문항(7번)은 어느 단원에도 안 들어감');
  // ECO-003 = 1·2번: 11월 4칸 중 3칸 맞음(1번 한 명 틀림) · 누적은 9월 2칸(둘 다 틀림)을 더해 6칸 중 3
  assert.deepStrictEqual([U('ECO-003').here, U('ECO-003').cum], [{ c: 3, t: 4, rate: 75 }, { c: 3, t: 6, rate: 50 }]);
  // ECO-016 = 3·4번: 3번 빈칸은 틀린 것으로 → 11월 4칸 중 3
  assert.deepStrictEqual([U('ECO-016').here, U('ECO-016').cum], [{ c: 3, t: 4, rate: 75 }, { c: 5, t: 6, rate: 83.3 }]);
  assert.deepStrictEqual([U('POL-009').items, U('POL-009').exams, U('POL-009').subj, U('ECO-003').items, U('ECO-003').subj], [1, 1, '정치', 2, '경제']);
  assert.deepStrictEqual(U('ECO-003').flags, [], '응답이 적으면 표시 안 함');
  // 다른 달을 고르면 이 달 칸만 달라짐
  assert.deepStrictEqual(Logic.unitStats(D, '실전', '2026-09').units.find(x => x.id === 'ECO-003').here, { c: 0, t: 2, rate: 0 });
  // QA 계정은 뺌
  assert.deepStrictEqual(Logic.unitStats(Object.assign({}, D, { qa: ['CZ297510'] }), '실전', '2026-11').units.find(x => x.id === 'ECO-003').here, { c: 1, t: 2, rate: 50 });
  // 문항 분석: 문항마다 단원 번호
  const I = Logic.itemStats(D, 'U1');
  assert.strictEqual(I.hasUnits, true); assert.deepStrictEqual(I.items.map(x => x.unit), ['ECO-003', 'ECO-003', 'ECO-016', 'ECO-016', 'POL-002', 'POL-002', '', 'POL-009']);
  // 개수가 문항 수와 다르면 안 씀
  T['시험지'].find(x => x['시험지ID'] === 'UA')['문항단원'] = 'ECO-003,ECO-003';
  const D2 = R('bootstrap', {}).data;
  assert.strictEqual(Logic.itemStats(D2, 'U1').hasUnits, false); assert.strictEqual(Logic.unitStats(D2, '실전', '2026-11').units.length, 0);
});
console.log('학생 화면 등수');
t('시험마다 내 등수(같은 점수는 같은 등수)·인원, 다른 학생 점수는 안 보냄', () => {
  const e = Mock.seed(Mock.createEnv());
  const tt = c => Logic.handle(e, 'login', { code: c }).data.classes.find(x => x.code === 'SJ-D').tests.find(x => x.id === 'E5');
  assert.deepStrictEqual([tt('BD774119').rank, tt('CZ297510').rank, tt('JS603412').rank, tt('JS603412').n], [1, 2, 3, 3]);
  e._tables['시험결과'].find(r => r['시험ID'] === 'E5' && r['번호'] === 'CZ297510')['맞은개수'] = String(tt('BD774119').score);
  assert.deepStrictEqual([tt('BD774119').rank, tt('CZ297510').rank, tt('JS603412').rank], [1, 1, 3], '동점');
  assert.ok(!('scores' in tt('BD774119')) && !JSON.stringify(tt('BD774119')).includes('CZ297510'));
});
t('실전반 D·E 는 하나로: 같은 달 같은 이름 시험이면 반 평균·등수·인원을 합쳐서', () => {
  const e = Mock.seed(Mock.createEnv()), T = e._tables;
  const d = T['시험'].find(x => x['시험ID'] === 'E5');
  T['시험'].push(Object.assign({}, d, { '시험ID': 'E5E', '반코드': 'SJ-E' }));
  const g = Core.grade(d['정답'], d['정답']);
  T['시험결과'].push({ '시험ID': 'E5E', '번호': 'XA000009', '답안': d['정답'], '맞은개수': String(g.score), '틀린번호': '', '환산점수': '', '입력일': '' });
  const t = Logic.handle(e, 'login', { code: 'BD774119' }).data.classes.find(x => x.code === 'SJ-D').tests.find(x => x.id === 'E5');
  assert.deepStrictEqual([t.n, t.rank], [4, 2], 'E반 만점 학생까지 4명, 박테스트는 2등');
  const B = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'g' }).data.boot;
  assert.strictEqual(Logic.itemStats(B, 'E5').here.n, 4, '문항 분석도 D·E 합쳐서');
  assert.strictEqual(Logic.itemStats(B, 'E5', 'SJ-E').here.n, 1, '반을 지정하면 그 반만');
  assert.strictEqual(Logic.itemStats(B, 'E5', 'SJ-D').here.n, 3, 'D반만');
});
t('실전반 달마다 환산점수 평균·등수 (D·E 합쳐서, 그 달 시험을 본 학생 중)', () => {
  const e = Mock.seed(Mock.createEnv()), v = Logic.handle(e, 'login', { code: 'BD774119' }).data;
  const ms = Object.keys(v.realMonth); assert.ok(ms.length >= 1);
  ms.forEach(m => { const o = v.realMonth[m]; assert.ok(o.rank >= 1 && o.rank <= o.n && o.tests >= 1 && o.avg > 0 && o.classAvg > 0, m); });
  const k = Logic.handle(e, 'login', { code: 'TR520615' }).data;   // 실전반이 아닌 학생은 없음
  assert.deepStrictEqual(k.realMonth, {});
});
console.log('문항 분석 (강사 화면)');
t('이 반 정답률·누적 정답률(같은 이름·같은 정답의 다른 달·반 포함)·고른 답 분포·많이 고른 오답', () => {
  const e = Mock.seed(Mock.createEnv());
  const B = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'item' }).data.boot;
  assert.ok(B && B.exams, '강사 데이터');
  const A = Logic.itemStats(B, 'E5');
  assert.strictEqual(A.here.n, 3); assert.strictEqual(A.cum.n, 6, '9월 실전E 같은 시험(E8)까지 누적');
  assert.deepStrictEqual(A.cum.months, ['2026-09', '2026-10']);
  const q12 = A.items[11];   // E5: 박테스트만 12번 틀림, E8: 셋 다 12번 틀림 → 이 반 2/3, 누적 2/6
  assert.strictEqual(q12.here.rate, 66.7); assert.strictEqual(q12.cum.rate, 33.3);
  assert.ok(q12.flags.includes('cumLow') && q12.flags.includes('trap'), q12.flags.join());
  const wrongCh = String((+q12.key) % 4 + 1);
  assert.strictEqual(q12.cum.trap.ch, wrongCh); assert.strictEqual(q12.cum.trap.cnt, 4);
  assert.strictEqual(q12.subj, '현대사회', '시험지 문항과목(예시)');
  assert.strictEqual(Logic.itemStats(B, 'E6').cum.n, 2, '다른 시험은 따로');
  assert.strictEqual(Logic.itemStats(B, 'nope'), null);
});
t('이번 달 문항 분석: 지금 반에 없는 학생은 「이 반」에서 빠지고 누적에는 남음 · 지난달은 그대로', () => {
  const e = Mock.seed(Mock.createEnv()), B = Logic.handle(e, 'adminLogin', { password: 'demo', dev: 'left' }).data.boot;
  const ex = B.exams.find(x => x.id === 'E5'), who = B.results.filter(r => r.exam === 'E5').map(r => r.code);
  const run = (today, classes, only, active) => Logic.itemStats(Object.assign({}, B, { today,
    students: B.students.map(s => who.includes(s.code) ? Object.assign({}, s, s.code === who[0] ? { classes, active: active !== false } : { classes: ['SJ-D'] }) : s) }), 'E5', only);
  const now = ex.month + '-28', n = who.length, cum = run(now, ['SJ-D']).cum.n;
  assert.strictEqual(run(now, ['SJ-D']).here.n, n, '모두 반에 있음');
  const out = run(now, []); assert.strictEqual(out.here.n, n - 1); assert.strictEqual(out.items[0].here.t, n - 1); assert.strictEqual(out.cum.n, cum, '누적은 그대로');
  assert.strictEqual(run(now, ['SJ-D'], '', false).here.n, n - 1, '차단된 학생도 빠짐');
  assert.strictEqual(run(now, ['GN-HM']).here.n, n - 1, '다른 종류 반으로 옮김');
  assert.strictEqual(run(now, ['SJ-E']).here.n, n, '실전반끼리 옮기면 통합에는 남음');
  assert.strictEqual(run(now, ['SJ-E'], 'SJ-D').here.n, n - 1, '한 반만 볼 때는 빠짐');
  assert.strictEqual(run('2099-01-05', []).here.n, n, '지난달은 그때 기록 그대로');
  const H = Object.assign({}, B, { today: now, homework: [{ id: 'HL', cls: 'SJ-D', month: ex.month, label: '숙제', total: 10 }],
    hwSubs: who.map(c => ({ hw: 'HL', code: c, count: 8, wrong: [], answers: '' })), students: B.students.map(s => who.includes(s.code) ? Object.assign({}, s, { classes: s.code === who[0] ? [] : ['SJ-D'] }) : s) });
  const h = Logic.itemStats(H, 'hw:HL'); assert.deepStrictEqual([h.here.n, h.cum.n], [n - 1, n], '숙제도 같은 기준');
});
console.log('단풀반 EJU 기출 입력');
t('단풀반 학생만, 정답은 안 보냄, 선생님 입력과 같은 시험결과에 저장, 시험 자동 등록, 한 번만 냄(두 번째는 막힘), 사진·개수로는 못 냄', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-26T10:00:00+09:00') })), T = e._tables, R = (a, p) => Logic.handle(e, a, p);
  const key = T['시험지'].find(r => r['시험지ID'] === 'DP-경제-G')['정답']; assert.strictEqual(key.length, 12);
  const tokOf = c => R('login', { code: c, dev: 'd' + c }).data.tok;
  const dp = tokOf('NP882013'), gn = tokOf('TR520615');
  assert.ok(R('login', { code: 'NP882013', dev: 'q' }).data.danpul, '단풀반 표시');
  assert.ok(R('login', { code: 'TR520615', dev: 'q2' }).data.danpul.length, '개념반 학생도 기출 입력 가능');
  assert.ok(R('practiceList', { tok: gn }).ok, '개념반 학생도 씀');
  { const nEx0 = T['시험'].length, n0 = T['숙제'].length, gk = T['시험지'].find(r => r['시험지ID'] === 'GN-경제-G')['정답'], g = R('practiceSubmit', { tok: gn, paper: 'GN-경제-G', answers: gk });
    assert.ok(g.ok, g.error); assert.strictEqual(g.data.last.score, 16);
    assert.ok(!R('practiceSubmit', { tok: gn, paper: 'DP-경제-G', answers: key }).ok, '개념반 학생은 단풀 시험지로 못 냄');
    assert.strictEqual(T['시험'][T['시험'].length - 1]['반코드'], 'GN-HM', '개념반으로 등록'); assert.strictEqual(T['시험'].length, nEx0 + 1);
    assert.strictEqual(T['숙제'].length, n0 + 1, '개념반 기출도 숙제로 만듦 (2026-12-17 선생님: 개념반 숙제 = EJU 기출)');
    assert.strictEqual(T['숙제'][T['숙제'].length - 1]['반코드'], 'GN-HM'); }
  const list = R('practiceList', { tok: dp }); assert.ok(list.ok);
  assert.deepStrictEqual(list.data.map(x => [x.id, x.subj, x.n]), [['DP-경제-G', '경제', 12]]);
  assert.ok(!JSON.stringify(list.data).includes(key), '정답은 안 보냄');
  const nEx = T['시험'].length;
  let bad = key.split(''); bad[2] = String(bad[2] % 4 + 1); bad[5] = '0';
  const r1 = R('practiceSubmit', { tok: dp, paper: 'DP-경제-G', answers: bad.join('') });
  assert.ok(r1.ok, r1.error); assert.deepStrictEqual(r1.data.last, { label: '경제 EJU 기출', subj: '경제', score: 10, total: 12, wrong: [3, 6] });
  assert.strictEqual(T['시험'].length, nEx + 1, '이번 달 시험이 없으면 시험지로 자동 등록');
  const ex = T['시험'][T['시험'].length - 1]; assert.strictEqual(ex['반코드'], 'DP-SS'); assert.strictEqual(ex['이름'], '경제 EJU 기출');
  const mine = r1.data.classes.find(c => c.code === 'DP-SS').tests.find(t => t.label === '경제 EJU 기출'); assert.strictEqual(mine.score, 10, '단풀반 테스트 목록에 같이 나옴');
  assert.ok(!R('practiceSubmit', { tok: dp, paper: 'DP-경제-G', answers: '000000000000' }).ok, '빈 답안');
  assert.ok(!R('practiceSubmit', { tok: dp, paper: 'DP-경제-G', answers: key + '1' }).ok, '문항 수보다 많음');
  assert.ok(!R('practiceSubmit', { tok: dp, paper: 'DP-경제-M', answers: key }).ok, '월말은 못 냄');
  const r2 = R('practiceSubmit', { tok: dp, paper: 'DP-경제-G', answers: key });
  assert.ok(!r2.ok && /한 번만/.test(r2.error), '두 번째 제출은 막음: ' + JSON.stringify(r2));
  assert.strictEqual(T['시험'].length, nEx + 1, '시험은 하나'); assert.strictEqual(T['시험결과'].filter(r => r['시험ID'] === ex['시험ID'] && r['번호'] === 'NP882013').length, 1);
  assert.strictEqual(String(T['시험결과'].find(r => r['시험ID'] === ex['시험ID'] && r['번호'] === 'NP882013')['맞은개수']), '10', '맞은 개수는 그대로');
  assert.ok(!R('practiceSubmit', { paper: 'DP-경제-G', answers: key }).ok, '열쇠 없이는 못 냄');
  const hw0 = T['숙제'].length;
  const atok = R('adminLogin', { password: 'demo', dev: 'ht' }).data.token;
  const tr = R('saveResult', { token: atok, exam: ex['시험ID'], code: 'NP882013', answers: key });
  assert.ok(tr.ok, JSON.stringify(tr)); { const hs = T['숙제제출'].filter(r => r['번호'] === 'NP882013' && T['숙제'].some(h => h['숙제ID'] === r['숙제ID'] && h['이름'] === '경제 EJU 기출')); assert.strictEqual(hs.length, 1, '선생님이 넣어도 숙제 제출로 기록'); assert.strictEqual(T['숙제'].length, hw0, '숙제는 하나'); }
  const pe = Object.assign({}, T['시험지'].find(r => r['시험지ID'] === 'DP-경제-G'), { '시험지ID': 'DP-정치-G', '과목': '정치', '이름': '정치 EJU 기출' }); T['시험지'].push(pe);
  const rx = R('practiceSubmit', { tok: dp, paper: 'DP-정치-G', answers: key }); assert.ok(!rx.ok && /내 단풀반/.test(rx.error), '자기 반 과목만: ' + JSON.stringify(rx));
  assert.deepStrictEqual(R('practiceList', { tok: dp }).data.map(x => x.subj), ['경제'], '목록도 자기 반 과목만');
  assert.deepStrictEqual(R('login', { code: 'NP882013', dev: 'q9' }).data.danpul, ['경제']);
  const hwr = T['숙제'].filter(r => r['반코드'] === 'DP-SS' && r['이름'] === '경제 EJU 기출'); assert.strictEqual(hwr.length, 1, '단풀 EJU 기출은 숙제로도 등록');
  assert.ok(!R('hwFinish', { tok: dp, hw: hwr[0]['숙제ID'], count: 12 }).ok, '기출 숙제는 맞은 개수를 직접 못 냄');
  assert.ok(!R('hwPhoto', { tok: dp, hw: hwr[0]['숙제ID'], b64: '/9j/AAAA', hash: '' }).ok, '기출 숙제는 사진으로 못 냄');
  { const v = R('login', { code: 'NP882013', dev: 'q10' }).data, dc = v.classes.find(c => c.code === 'DP-SS');
    assert.ok(dc.hw.find(w => w.id === hwr[0]['숙제ID']).practice, '기출 숙제 표시(practice)');
    assert.ok(dc.tests.filter(t => t.score === null).every(t => t.cum === null), '안 본 시험에는 누적 평균을 안 보냄'); }
  const sub = T['숙제제출'].filter(r => r['숙제ID'] === hwr[0]['숙제ID'] && r['번호'] === 'NP882013'); assert.strictEqual(sub.length, 1); assert.strictEqual(String(sub[0]['맞은개수']), '12');
  const adm = R('adminLogin', { password: 'demo', dev: 'itx' });
  const bs = adm.data.boot;
  if (bs && bs.exams) { const A = Logic.itemStats(bs, ex['시험ID']); assert.ok(A && A.items.length === 12, '문항 분석에 단풀 EJU 기출'); assert.ok(A.items.some(i => i.here.t > 0)); }
});

console.log('커리큘럼 (월별 수업계획서)');
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]).toString('base64');
function qEnv() {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-20T12:00:00+09:00') })), R = (a, p) => Logic.handle(e, a, p);
  const tokOf = c => R('login', { code: c, dev: 'd' + c }).data.tok;
  const adm = R('adminLogin', { password: 'demo', dev: 'qa' }).data.token;
  return { e, T: e._tables, R, tokOf, adm };
}
t('curriculum: 내가 듣는 반만, 최근 달 먼저, 계획서 줄·머리말·달력, 강사 연락처는 안 보냄', () => {
  const { R, tokOf } = qEnv();
  const r = R('curriculum', { tok: tokOf('KM482919') });   // GN-HM(개념) + DP-SS(단풀)
  assert.ok(r.ok, r.error);
  assert.deepStrictEqual(r.data.classes.map(c => c.code), ['GN-HM', 'DP-SS']);
  const gn = r.data.classes[0]; assert.strictEqual(gn.kind, '개념'); assert.strictEqual(gn.time, '화목 20:20'); assert.ok(gn.name);
  assert.deepStrictEqual(gn.months.map(m => m.month), ['2026-10', '2026-09', '2026-07'], '최근 달 먼저, 과목을 알 수 있는 달만');
  const oct = gn.months[0];
  assert.strictEqual(oct.subj, '경제'); assert.strictEqual(oct.rows.length, 5);
  const { sub, ...row1 } = oct.rows[1]; assert.deepStrictEqual(row1, { round: '02', date: '10월8일', content: '10강 국제 수지', range: 'p.89-95', homework: '주간 숙제' });   // 개념반은 퇴근 미션(출석) 없음
  assert.strictEqual(oct.head['강의목표'].slice(0, 5), '경제체제와'); assert.strictEqual(oct.head['담당강사'], '예시 선생님');
  assert.ok(!('연락처' in oct.head) && !JSON.stringify(r.data).includes('sample-teacher-id'), '강사 연락처는 학생에게 안 보냄');
  assert.deepStrictEqual(Object.keys(oct.head), ['강의명', '부제', '강의목표', '담당강사', '강의기간', '강의시간', '강의실', '교재', '질문시간', '질문방법', '평가방법']);
  assert.deepStrictEqual(oct.cal, { start: '2026-10-02', end: '2026-10-31', off: [] });
  assert.strictEqual(gn.months[1].head && gn.months[1].rows.length, 0, '머리말만 있는 달(9월)'); assert.strictEqual(gn.months[2].head, null, '머리말 없는 달은 null');
  assert.strictEqual(gn.months[2].rows.length, 8);
  const dp = r.data.classes[1]; assert.strictEqual(dp.kind, '단풀');
  assert.deepStrictEqual(dp.months.map(m => m.month), ['2026-10', '2026-08'], '이번 달은 달력으로 만든 날짜 + 8월 단풀 경제'); assert.strictEqual(dp.months[0].subj, '경제'); assert.strictEqual(dp.months[0].rows[dp.months[0].rows.length - 1].content, '월말테스트'); assert.ok(dp.months[0].rows.every(r => r.content && !r.range), '이번 달 내용은 지난 계획서에서');
  assert.ok(!JSON.stringify(r.data).includes('정치'), '다른 과목 계획서는 안 섞임');
});
t('curriculum: 이번 달 계획서가 없으면 달력과 요일로 회차를 만들고, 개념반은 낸 것 표시', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');   // 오늘 = 2026-10-20
  T['계획서'] = []; T['계획서머리'] = [];
  const drop = t => { T[t] = T[t].filter(r => !(r['반코드'] === 'GN-HM' && r['월'] === '2026-10')); };
  drop('시험'); drop('숙제');
  const get = () => R('curriculum', { tok }).data.classes[0].months[0];
  const want = Core.lessons('2026-10', Core.classDays('화목 20:20').days, CAL26[1]);
  let m = get();
  assert.strictEqual(m.month, '2026-10'); assert.deepStrictEqual(m.rows.map(r => r.date), want); assert.ok(m.rows.every(r => !r.content));
  assert.ok(m.rows.every(r => !r.sub), '숙제·시험이 없으면 판정 안 함'); assert.deepStrictEqual(m.miss, { hw: 0, test: 0 });
  // 1주차 숙제(마감 지남) + 1주차 소테스트, 2주차 숙제(마감 전)
  T['숙제'].push({ '숙제ID': 'MAP-H1', '반코드': 'GN-HM', '월': '2026-10', '이름': '경제 1주차 일문일답', '마감': '2026-10-08 20:20' }, { '숙제ID': 'MAP-H2', '반코드': 'GN-HM', '월': '2026-10', '이름': '경제 2주차 일문일답', '마감': '2026-10-30 20:20' });
  T['시험'].push({ '시험ID': 'MAP-E1', '반코드': 'GN-HM', '월': '2026-10', '종류': '소테스트', '이름': '경제 1주차', '문항수': '10' });
  m = get(); assert.strictEqual(m.rows[0].sub, 'no'); assert.strictEqual(m.rows[1].sub, 'no'); assert.ok(!m.rows[2].sub, '마감 전 숙제는 안 냄이 아님');
  assert.deepStrictEqual(m.miss, { hw: 1, test: 0 }, '아무도 점수가 없는 시험은 안 셈');
  T['시험결과'].push({ '시험ID': 'MAP-E1', '번호': 'ZZ000000', '맞은개수': '5' });
  assert.deepStrictEqual(get().miss, { hw: 1, test: 1 });
  T['숙제제출'].push({ '숙제ID': 'MAP-H1', '번호': 'KM482919' }); T['시험결과'].push({ '시험ID': 'MAP-E1', '번호': 'KM482919', '맞은개수': '7' });
  m = get(); assert.deepStrictEqual(m.miss, { hw: 0, test: 0 }); assert.strictEqual(m.rows[0].sub, 'yes'); assert.strictEqual(m.rows[1].sub, 'yes');
});

t('curriculum: 계획서가 없는 달(11월~)은 지난 계획서를 횟수에 맞춰 매달 자동으로 채움', () => {
  let now = '2026-12-23T12:00:00+09:00';
  const e = Mock.seed(Mock.createEnv({ now: () => new Date(now) })), T = e._tables, R = (a, p) => Logic.handle(e, a, p);
  const tok = R('login', { code: 'KM482919', dev: 'dA' }).data.tok;
  const row = (kind, m, i, txt) => ({ '월': m, '반종류': kind, '과목': kind === '개념' ? '세계사' : '현사', '반': '', '회차': String(i + 1), '날짜': '5월' + (i + 1) + '일', '내용': txt, '범위': 'p.1-9', '과제': '' });
  T['계획서'] = [].concat(['1강', '2강', '3강', '4강', '5강', '6강', '7강', '월말테스트'].map((x, i) => row('개념', '2026-05', i, x + ' 가')), ['1강 가', '2강 나\n3강 다', '월말테스트'].map((x, i) => row('단풀', '2026-06', i, x)));
  T['계획서'].forEach(r => { r['내용'] = r['내용'].replace('월말테스트 가', '월말테스트'); });
  ['시험', '숙제', '계획서머리'].forEach(t => { T[t] = []; });
  T['시험'].push({ '시험ID': 'A1', '반코드': 'GN-HM', '월': '2026-12', '종류': '소테스트', '이름': '역사 1주차', '문항수': '10' }, { '시험ID': 'A2', '반코드': 'DP-SS', '월': '2026-11', '종류': '소테스트', '이름': '현사 1회', '문항수': '10' });
  const cls = () => R('curriculum', { tok }).data.classes, [gn, dp] = cls();
  const dec = gn.months[0]; assert.strictEqual(dec.subj, '역사'); assert.strictEqual(dec.rows.length, 8);
  assert.deepStrictEqual(dec.rows.map(r => r.content), ['1강 가', '2강 가', '3강 가', '4강 가', '5강 가', '6강 가', '7강 가', '월말테스트']);
  assert.deepStrictEqual(dec.rows.map(r => r.homework), ['', '주간 숙제', '', '주간 숙제', '', '주간 숙제', '', '']); assert.ok(dec.rows.every(r => !r.range), '옛 쪽수는 안 씀');
  const nov = dp.months.find(m => m.month === '2026-11'); assert.strictEqual(nov.subj, '현대사회'); assert.deepStrictEqual(nov.rows.map(r => r.date), Core.lessons('2026-11', [6, 0], CAL26[1]));
  assert.strictEqual(nov.rows[nov.rows.length - 1].content, '월말테스트'); assert.strictEqual(nov.rows[1].content, '2강 나', '줄 수에 맞춰 나눔');
  assert.ok(dp.months.find(m => m.month === '2026-12').rows.every(r => !r.content), '과목을 모르는 이번 달은 날짜만');
  assert.ok(!gn.months.some(m => m.month === '2026-11'), '과목을 모르는 지난 달은 안 만듦');
});
t('curriculum: 실전반은 반(D/E)으로 연결, 안 듣는 반·비활성 반은 안 나옴, 열쇠 없으면 거절', () => {
  const { R, T, tokOf } = qEnv();
  const r = R('curriculum', { tok: tokOf('CZ297510') });   // SJ-D
  assert.deepStrictEqual(r.data.classes.map(c => c.code), ['SJ-D']);
  const m = r.data.classes[0].months; assert.deepStrictEqual(m.map(x => x.month), ['2026-10']); assert.strictEqual(m[0].rows.length, 10); assert.strictEqual(m[0].subj, '');
  // 실전E 학생: D 계획서는 안 보임
  const env2 = qEnv(); env2.R('setClasses', { token: env2.adm, code: 'JS603412', classes: ['SJ-E'] });
  assert.ok(env2.R('curriculum', { tok: env2.tokOf('JS603412') }).data.classes[0].months.every(m => !m.head && m.rows.every(r => r.content === '실전 문제 풀이 및 해설' && !r.range)), 'E 반에는 D 계획서가 안 붙음 (달력으로 만든 날짜만)');
  // 반이 비활성이면 빠짐
  T['반'].find(c => c['반코드'] === 'SJ-D')['활성'] = 'N';
  assert.deepStrictEqual(R('curriculum', { tok: tokOf('BD774119') }).data.classes.map(c => c.code), ['GN-HM']);
  assert.ok(!R('curriculum', {}).ok && R('curriculum', {}).needLogin, '열쇠 없이는 못 봄');
  assert.ok(!R('curriculum', { tok: 'nope' }).ok);
});

console.log('QnA');
const Qf = (R, tok, o) => R('qnaAsk', Object.assign({ tok, subject: '경제', title: '질문 제목', body: '질문 내용', public: true }, o));
t('qnaList: mine = 내 질문 전부(최신순), pub = 다른 학생의 공개+답변만, 작성자는 가림 이름으로(번호·이름 없음)', () => {
  const { R, tokOf } = qEnv();
  const a = R('qnaList', { tok: tokOf('KM482919') }); assert.ok(a.ok, a.error);
  assert.deepStrictEqual(a.data.mine.map(q => q.id), ['QDEMO3', 'QDEMO2', 'QDEMO1'], '최신순');
  assert.ok(a.data.mine.every(q => q.mine && q.who === '나'));
  assert.deepStrictEqual(a.data.pub.map(q => q.id), ['QDEMO4'], '이샘플의 공개+답변만 (대기 공개·비공개 답변·내 것은 빠짐)');
  const p = a.data.pub[0]; assert.strictEqual(p.who, '이○플'); assert.strictEqual(p.mine, false); assert.strictEqual(p.status, '답변');
  assert.ok(p.answer && p.answerAt && p.public === true);
  const j = JSON.stringify(a.data.pub); assert.ok(!j.includes('TR520615') && !j.includes('이샘플'), '작성자 번호·이름은 응답에 없음');
  assert.deepStrictEqual(Object.keys(a.data.mine[0]).sort(), ['answer', 'answerAt', 'answerPhotos', 'at', 'body', 'id', 'mine', 'photos', 'public', 'status', 'subject', 'title', 'who']);
  const q1 = a.data.mine[2]; assert.strictEqual(q1.photos.length, 1); assert.strictEqual(q1.answerPhotos.length, 1); assert.strictEqual(q1.status, '답변');
  // 다른 학생 화면에서는 내 비공개 질문이 안 보임
  const b = R('qnaList', { tok: tokOf('TR520615') });
  assert.deepStrictEqual(b.data.mine.map(q => q.id), ['QDEMO4']); assert.deepStrictEqual(b.data.pub.map(q => q.id), ['QDEMO1'], 'KM 의 공개+답변만; QDEMO2·3(대기)·QDEMO5(비공개) 안 보임');
  assert.strictEqual(b.data.pub[0].who, '김○시');
  assert.ok(!R('qnaList', {}).ok && !R('qnaList', { tok: 'x' }).ok);
});
t('qnaPost: 강사만. 선생님 글은 공개·답변 상태로 모든 학생의 모두의 질문에 「선생님」으로', () => {
  const { R, T, tokOf } = qEnv(), tk = R('adminLogin', { password: 'demo', dev: 'qp' }).data.token;
  const body = { subject: '경제', title: '환율이 헷갈려요', body: '엔고가 뭔가요?', answer: '엔의 가치가 오르는 것입니다.' };
  assert.strictEqual(R('qnaPost', body).needLogin, true, '학생은 못 올림');
  assert.ok(!R('qnaPost', Object.assign({ token: tk }, body, { answer: ' ' })).ok, '답변 없이는 안 됨');
  const r = R('qnaPost', Object.assign({ token: tk }, body)); assert.ok(r.ok, r.error);
  const row = T['질문'].find(x => x['질문ID'] === r.data.id);
  assert.strictEqual(row['번호'], ''); assert.strictEqual(row['공개'], 'Y'); assert.strictEqual(row['상태'], '답변');
  const got = R('qnaList', { tok: tokOf('NP882013') }).data.pub.find(q => q.id === r.data.id);
  assert.ok(got, '학생에게 보임'); assert.strictEqual(got.who, '선생님'); assert.strictEqual(got.mine, false);
  assert.strictEqual(R('qnaAdminList', { token: tk }).data.find(q => q.id === r.data.id).name, '선생님');
});
t('docWho: 원생의 반만 돌려줌, 원외생·열쇠 없음은 거절', () => {
  const { R, tokOf } = qEnv();
  assert.ok(R('docWho', { tok: tokOf('KM482919') }).data.classes.length > 0);
  assert.strictEqual(R('docWho', { tok: 'x' }).needLogin, true);
  const tk = R('adminLogin', { password: 'demo', dev: 'dw' }).data.token, g = R('guestCode', { token: tk, name: '김손님' }).data;
  assert.ok(!R('docWho', { tok: tokOf(g.code) }).ok);
});
t('가림 이름: 2자·3자·4자·괄호(지역) 이름', () => {
  const { R, T, tokOf } = qEnv();
  T['원생'].find(s => s['일련번호'] === 'TR520615')['이름'] = '배성'; T['질문'][3]['번호'] = 'TR520615';
  assert.strictEqual(R('qnaList', { tok: tokOf('KM482919') }).data.pub[0].who, '배○');
  T['원생'].find(s => s['일련번호'] === 'TR520615')['이름'] = '남궁 민수(서울)';
  assert.strictEqual(R('qnaList', { tok: tokOf('KM482919') }).data.pub[0].who, '남○○수');
  T['원생'].find(s => s['일련번호'] === 'TR520615')['이름'] = '홍길동';
  assert.strictEqual(R('qnaList', { tok: tokOf('KM482919') }).data.pub[0].who, '홍○동');
});
t('qnaAsk: 저장·공개 선택·사진(최대 3장, JPEG만, 3MB)·길이 제한·빈 값 거절', () => {
  const { R, T, tokOf } = qEnv(), tok = tokOf('NP882013'), n0 = T['질문'].length;
  const r = Qf(R, tok, { public: false, photos: [{ b64: JPG }, { b64: JPG }] }); assert.ok(r.ok, r.error); assert.ok(r.data.id);
  const row = T['질문'].find(x => x['질문ID'] === r.data.id);
  assert.strictEqual(T['질문'].length, n0 + 1); assert.strictEqual(row['번호'], 'NP882013'); assert.strictEqual(row['공개'], 'N'); assert.strictEqual(row['상태'], '대기');
  assert.strictEqual(row['작성일'], '2026-10-20 12:00'); assert.strictEqual(row['사진'].split(',').length, 2); assert.strictEqual(row['답변'], '');
  assert.ok(!/NP882013/.test(row['사진']) && Object.keys(R('qnaList', { tok }).data.mine[0]).length, '파일ID 에 학생 번호가 안 들어감');
  assert.strictEqual(Qf(R, tok).ok && T['질문'].pop()['공개'], 'Y', '공개로 올림');
  assert.ok(!R('qnaAsk', { tok, subject: '경제', title: '', body: 'x', public: true }).ok, '빈 제목');
  assert.ok(!R('qnaAsk', { tok, subject: '경제', title: 'x', body: '  ', public: true }).ok, '빈 내용');
  assert.ok(!R('qnaAsk', { tok, subject: '수학', title: 'x', body: 'x' }).ok, '과목');
  assert.ok(!Qf(R, tok, { title: 'a'.repeat(81) }).ok); assert.ok(Qf(R, tok, { title: 'a'.repeat(80) }).ok);
  assert.ok(!Qf(R, tok, { body: 'a'.repeat(2001) }).ok); assert.ok(Qf(R, tok, { body: 'a'.repeat(2000) }).ok);
  assert.ok(!Qf(R, tok, { photos: [{ b64: JPG }, { b64: JPG }, { b64: JPG }, { b64: JPG }] }).ok, '4장');
  assert.ok(!Qf(R, tok, { photos: [{ b64: 'iVBORw0KGgo=' }] }).ok, 'PNG 거절');
  assert.ok(!Qf(R, tok, { photos: [{ b64: '/9j/' + 'A'.repeat(4 * 1024 * 1024) }] }).ok, '3MB 넘는 사진');
  assert.ok(!Qf(R, tok, { photos: [{}] }).ok, '빈 사진');
  assert.ok(!R('qnaAsk', { subject: '경제', title: 'x', body: 'x' }).ok, '열쇠 없이는 못 올림');
  assert.ok(Qf(R, tok, { public: undefined }).ok && T['질문'].pop()['공개'] === 'N', '공개를 안 정하면 비공개');
});
t('qnaAsk: 1분에 5건 넘으면 거절, 1분이 지나면 다시 올릴 수 있음', () => {
  let clock = new Date('2026-10-20T12:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => clock })), R = (a, p) => Logic.handle(e, a, p);
  const tok = R('login', { code: 'NP882013', dev: 'rl' }).data.tok, tok2 = R('login', { code: 'WX446818', dev: 'rl2' }).data.tok;
  for (let i = 0; i < 5; i++) assert.ok(Qf(R, tok).ok, i + '번째');
  const x = Qf(R, tok); assert.ok(!x.ok && /1분/.test(x.error), JSON.stringify(x));
  assert.ok(Qf(R, tok2).ok, '다른 학생은 따로 셈');
  assert.strictEqual(e._tables['질문'].filter(q => q['번호'] === 'NP882013').length, 5, '거절된 것은 저장 안 됨');
  const k = 'qna:rate:NP882013'; e.cache.remove(k);   // 1분 지남(캐시 만료와 같음)
  assert.ok(Qf(R, tok).ok);
});
t('qnaPhoto: 내 질문 사진·내 질문 답변 사진·공개+답변된 질문 사진만, 남의 비공개·대기 질문 사진은 거절', () => {
  const { R, T, e, tokOf } = qEnv();
  const km = tokOf('KM482919'), tr = tokOf('TR520615'), np = tokOf('NP882013');
  const q1 = T['질문'].find(q => q['질문ID'] === 'QDEMO1'), qp = q1['사진'], ap = q1['답변사진'];
  const mine = R('qnaPhoto', { tok: km, id: qp }); assert.ok(mine.ok, mine.error); assert.strictEqual(mine.data.mime, 'image/svg+xml'); assert.ok(mine.data.b64);
  assert.ok(R('qnaPhoto', { tok: km, id: ap }).ok, '내 질문의 답변 사진');
  assert.ok(R('qnaPhoto', { tok: tr, id: qp }).ok && R('qnaPhoto', { tok: np, id: ap }).ok, '공개+답변된 질문 사진(질문·답변)은 다른 학생도');
  // 비공개로 바뀌면 다른 학생은 못 읽음
  q1['공개'] = 'N'; assert.ok(!R('qnaPhoto', { tok: tr, id: qp }).ok, '비공개');
  q1['공개'] = 'Y'; q1['상태'] = '대기'; assert.ok(!R('qnaPhoto', { tok: tr, id: qp }).ok, '공개여도 답변 전');
  assert.ok(R('qnaPhoto', { tok: km, id: qp }).ok, '그래도 내 것은 읽음');
  // 질문 줄에 없는 파일(숙제 사진)은 못 읽음
  const hwId = T['숙제사진'][0]['파일ID']; assert.ok(e._images[hwId]); assert.ok(!R('qnaPhoto', { tok: km, id: hwId }).ok, '숙제 사진은 이 길로 못 읽음');
  assert.ok(!R('qnaPhoto', { tok: km, id: '' }).ok && !R('qnaPhoto', { id: qp }).ok);
});
t('qnaDelete: 내가 쓴 답 없는 질문만 (사진 파일도 지움), 남의 질문·답변 달린 질문은 거절', () => {
  const { R, T, e, tokOf } = qEnv(), km = tokOf('KM482919'), tr = tokOf('TR520615');
  const mk = Qf(R, km, { photos: [{ b64: JPG }] }).data.id, f = T['질문'].find(q => q['질문ID'] === mk)['사진'];
  assert.ok(e._images[f]);
  assert.ok(!R('qnaDelete', { tok: tr, id: mk }).ok, '남의 질문');
  assert.ok(!R('qnaDelete', { tok: km, id: 'QDEMO1' }).ok, '답변 달린 질문');
  assert.ok(!R('qnaDelete', { tok: km, id: 'nope' }).ok);
  const d = R('qnaDelete', { tok: km, id: mk }); assert.ok(d.ok && d.data.removed === mk);
  assert.ok(!T['질문'].some(q => q['질문ID'] === mk)); assert.ok(!e._images[f], '사진 파일도 지워짐');
  assert.ok(R('qnaDelete', { tok: km, id: 'QDEMO2' }).ok, '대기 질문은 지울 수 있음');
  assert.ok(!R('qnaDelete', { id: 'QDEMO3' }).ok, '열쇠 없이는 못 지움');
  assert.ok(!R('qnaEdit', { tok: km, id: 'QDEMO3', title: 'x' }).ok, 'qnaEdit 는 없음');
});
t('강사: 목록(대기 먼저·오래된 순, 번호·이름·반 포함)·답변·수정·공개 바꾸기·사진·삭제, 학생 열쇠로는 못 씀', () => {
  const { R, T, e, tokOf, adm } = qEnv(), km = tokOf('KM482919');
  const l = R('qnaAdminList', { token: adm }); assert.ok(l.ok, l.error);
  assert.deepStrictEqual(l.data.map(q => q.status), ['대기', '대기', '대기', '답변', '답변', '답변'], '대기 먼저');
  assert.deepStrictEqual(l.data.slice(0, 3).map(q => q.id), ['QDEMO2', 'QDEMO3', 'QDEMO6'], '대기는 오래된 순');
  const q2 = l.data[0]; assert.strictEqual(q2.code, 'KM482919'); assert.strictEqual(q2.name, '김예시'); assert.deepStrictEqual(q2.classes, ['개념반 화목 20:20', '단풀반 토일 13:00']); assert.strictEqual(q2.public, false);
  assert.deepStrictEqual(R('qnaAdminList', { token: adm, status: '답변' }).data.map(q => q.id), ['QDEMO1', 'QDEMO4', 'QDEMO5'], '답변은 최근 답변 먼저')
  assert.ok(R('qnaAdminList', { token: adm, status: '답변' }).data.every(q => q.status === '답변'));
  assert.strictEqual(R('qnaAdminList', { token: adm, status: '대기' }).data.length, 3);
  assert.ok(!R('qnaAdminList', { token: km }).ok && R('qnaAdminList', { token: km }).needLogin, '학생 열쇠로는 못 씀');
  assert.ok(!R('qnaAdminList', {}).ok && !R('qnaAnswer', { token: 'x', id: 'QDEMO2', answer: 'a' }).ok);
  // 답변: 학생이 고른 공개 값 유지
  const a = R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: '의원내각제는 권력 융합형이라 삼권분립과 구별해서 설명해요.', photos: [{ b64: JPG }] });
  assert.ok(a.ok, a.error); assert.strictEqual(a.data.status, '답변'); assert.strictEqual(a.data.answerAt, '2026-10-20 12:00'); assert.strictEqual(a.data.public, true); assert.strictEqual(a.data.answerPhotos.length, 1); assert.strictEqual(a.data.name, '김예시');
  assert.ok(R('qnaList', { tok: tokOf('TR520615') }).data.pub.some(q => q.id === 'QDEMO3'), '답변이 달린 공개 질문은 이제 모두에게');
  const f1 = a.data.answerPhotos[0];
  // 수정: 사진 하나 더, 공개 → 비공개
  const b = R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: '고친 답변', public: false, photos: [{ b64: JPG }] });
  assert.ok(b.ok && b.data.answer === '고친 답변' && b.data.public === false && b.data.answerPhotos.length === 2 && b.data.answerPhotos[0] === f1);
  assert.ok(!R('qnaList', { tok: tokOf('TR520615') }).data.pub.some(q => q.id === 'QDEMO3'), '비공개로 바꾸면 빠짐');
  const c = R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: '고친 답변', removePhotos: [f1, 'not-mine'] });
  assert.deepStrictEqual(c.data.answerPhotos, [b.data.answerPhotos[1]]); assert.ok(!e._images[f1], '지운 답변 사진 파일도 지워짐'); assert.strictEqual(c.data.public, false, 'public 생략하면 유지');
  assert.ok(!R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: 'x', photos: [{ b64: JPG }, { b64: JPG }, { b64: JPG }] }).ok, '답변 사진 합쳐서 3장까지');
  assert.ok(!R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: '  ' }).ok && !R('qnaAnswer', { token: adm, id: 'none', answer: 'x' }).ok);
  assert.ok(!R('qnaAnswer', { token: adm, id: 'QDEMO3', answer: 'x', photos: [{ b64: 'iVBOR' }] }).ok, '답변 사진도 JPEG 만');
  // 사진 읽기(강사): 질문·답변 사진 모두, 비공개여도
  const ph = R('qnaAdminPhoto', { token: adm, id: T['질문'].find(q => q['질문ID'] === 'QDEMO1')['사진'] }); assert.ok(ph.ok && ph.data.b64);
  assert.ok(!R('qnaAdminPhoto', { token: adm, id: T['숙제사진'][0]['파일ID'] }).ok, '숙제 사진은 이 길로 못 읽음');
  assert.ok(!R('qnaAdminPhoto', { token: km, id: T['질문'][0]['사진'] }).ok, '학생 열쇠로는 못 읽음');
  // 삭제
  const sp = T['질문'].find(q => q['질문ID'] === 'QDEMO1')['사진'];
  const d = R('qnaAdminDelete', { token: adm, id: 'QDEMO1' }); assert.ok(d.ok && d.data.removed === 'QDEMO1'); assert.ok(!e._images[sp]); assert.ok(!T['질문'].some(q => q['질문ID'] === 'QDEMO1'));
  assert.ok(!R('qnaAdminDelete', { token: adm, id: 'QDEMO1' }).ok && !R('qnaAdminDelete', { token: km, id: 'QDEMO2' }).ok);
});
t('QnA·커리큘럼 쓰기 요청은 WRITES(서버 잠금) 목록에 있음, 읽기는 없음', () => {
  ['qnaAsk', 'qnaDelete', 'qnaAnswer', 'qnaAdminDelete'].forEach(a => assert.ok(Logic.WRITES.includes(a), a));
  ['curriculum', 'qnaList', 'qnaPhoto', 'qnaAdminList', 'qnaAdminPhoto'].forEach(a => assert.ok(!Logic.WRITES.includes(a), a));
  assert.deepStrictEqual(Logic.TABLES['질문'], ['질문ID', '번호', '과목', '제목', '내용', '공개', '작성일', '상태', '답변', '답변일', '사진', '답변사진']);
});

console.log('몽글이 꾸미기 (charGet·charSet)');
const DESIGN_ITEMS = (() => {   // docs/dev/DESIGN.md 2번 아이템 표 → [kind, id, grade]
  const out = [];
  fs.readFileSync(path.join(__dirname, '../docs/dev/DESIGN.md'), 'utf8').split('\n').forEach(l => {
    const m = /^\|\s*(body|hat|glasses|charm|bg|hand)\s*\|([^|]+)\|([^|]+)\|\s*(basic|hip|rare|shop)\s*\|/.exec(l); if (!m) return;
    const ids = m[2].split('·').map(x => x.trim()), names = m[3].split('·').map(x => x.trim());
    ids.forEach((id, i) => out.push([m[1], id, m[4], names[i]]));
  });
  return out;
})();
const pick = (items, kind, id) => items.find(x => x.kind === kind && x.id === id);
t('아이템 목록이 DESIGN.md 표와 id·kind·grade·이름까지 같음, 캐릭터 표 열', () => {
  assert.strictEqual(DESIGN_ITEMS.length, 90);
  assert.deepStrictEqual(Logic.CHAR_ITEMS.map(x => [x.kind, x.id, x.grade, x.name]), DESIGN_ITEMS);
  assert.ok(Logic.CHAR_ITEMS.filter(x => x.grade === 'hip' || x.grade === 'rare').every(x => x.cond && x.stat && x.goal > 0), 'hip·rare 는 조건이 하나씩');
  assert.ok(Logic.CHAR_ITEMS.filter(x => x.grade === 'shop').every(x => x.price > 0), '상점은 값이 있음');
  assert.deepStrictEqual(Logic.TABLES['별구매'], ['번호', '종류', '아이템', '별', '시각']);
  assert.ok(Logic.WRITES.includes('charBuy') && !Logic.WRITES.includes('starRank'));
  assert.deepStrictEqual(Logic.TABLES['캐릭터'], ['번호', '몸', '모자', '안경', '키링', '표시', '수정일', '배경', '소지품']);
  assert.ok(Logic.WRITES.includes('charSet') && !Logic.WRITES.includes('charGet'));
  assert.ok(!Logic.TABLES['퀴즈기록'] && Logic.READONLY['퀴즈기록'], '퀴즈기록은 읽기 전용 표');
});
t('charGet: 기록으로 계산한 얻은 아이템·진행·별 (출석 = 접속기록 ∪ 퇴근 미션 날, 연습·원외생·남의 기록 제외)', () => {
  const { R, tokOf } = qEnv(), tok = tokOf('KM482919');   // 로그인(10/20)도 접속기록에 한 줄 → 10/6~10/20 15일 연속
  const r = R('charGet', { tok }); assert.ok(r.ok, r.error);
  const d = r.data;
  assert.deepStrictEqual(d.state, { body: 'mint', hat: 'cap', glasses: 'round', charm: 'star', bg: 'none', hand: 'none' }); assert.strictEqual(d.show, true);
  assert.strictEqual(d.items.length, 90);
  const own = d.items.filter(x => x.owned && x.grade !== 'basic').map(x => x.kind + ':' + x.id);
  assert.deepStrictEqual(own, ['body:mint', 'body:sky', 'hat:beanie', 'glasses:sun', 'charm:heart', 'bg:desk']);   // 공부방 배경 = 출석 14일
  assert.ok(d.items.filter(x => x.grade === 'basic').every(x => x.owned && x.progress === null && x.cond === '처음부터'));
  assert.deepStrictEqual(pick(d.items, 'body', 'sky').progress, { now: 7, goal: 7 }, '연속 출석은 목표에서 멈춤');
  assert.deepStrictEqual(pick(d.items, 'hat', 'headphone').progress, { now: 12, goal: 30 }, '수업 퇴근 미션 12번(연습 4번은 빼고)');
  assert.deepStrictEqual(pick(d.items, 'glasses', 'square').progress, { now: 6, goal: 20 }, '첫 도전 만점 6번');
  assert.deepStrictEqual(pick(d.items, 'charm', 'bolt').progress, { now: 40, goal: 100 }, '연습 문제 수');
  assert.deepStrictEqual(pick(d.items, 'charm', 'chain').progress, { now: 15, goal: 30 }, '출석한 날 수');
  assert.deepStrictEqual(pick(d.items, 'hat', 'hood').progress, { now: 2, goal: 10 }, '숙제 기한 내 2번(H1·H2)');
  assert.deepStrictEqual(pick(d.items, 'glasses', 'star').progress, { now: 0, goal: 1 }, '희귀는 성적 달성 횟수');
  assert.strictEqual(pick(d.items, 'glasses', 'star').cond, '월말테스트 반 3등 안 1번', '개념·단풀만 듣는 학생은 월말 조건으로 풀어 씀');
  assert.strictEqual(d.star, 6 * 10 + 6 * 2 + 6 * 1, '별 = 얻은 아이템 6 × 10 + 첫 시도 20개 6번 × 2 + 16개 6번 × 1');
  const b = R('charGet', { tok: tokOf('BD774119') }).data;   // 퇴근 미션 3번(만점 2번) + 늦게 낸 숙제 2개
  assert.deepStrictEqual(pick(b.items, 'hat', 'beanie').progress, { now: 3, goal: 10 }); assert.deepStrictEqual(pick(b.items, 'hat', 'hood').progress, { now: 0, goal: 10 }, '늦게 낸 숙제는 안 셈');
  assert.deepStrictEqual(b.state, { body: 'lavender', hat: 'cap', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' });
  const n = R('charGet', { tok: tokOf('NP882013') }).data;   // 캐릭터 줄 없음 → 기본 모습, 켜짐
  assert.deepStrictEqual(n.state, Logic.CHAR_DEFAULT); assert.strictEqual(n.show, true);
  assert.strictEqual(R('charGet', { tok: tokOf('TR520615') }).data.show, false, '끈 학생');
  assert.ok(R('charGet', {}).needLogin && R('charSet', { tok: 'nope', body: 'peach' }).needLogin, '열쇠 없으면 다시 로그인');
});
t('charGet: 희귀 = 성적 달성 횟수마다 하나씩 — 개념·단풀 월말 반 3등 안 · 4명 이상 응시한 시험만 (소테스트·오타 제외)', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  T['시험'] = []; T['시험결과'] = [];
  const ex = (id, cls, kind, name) => T['시험'].push({ '시험ID': id, '반코드': cls, '월': '2026-10', '종류': kind, '이름': name, '문항수': 40, '정답': '1'.repeat(40), '시험일': '2026-10-15', '등록일': '' });
  const res = (id, no, sc) => T['시험결과'].push({ '시험ID': id, '번호': no, '답안': '', '맞은개수': sc, '틀린번호': '', '환산점수': '', '입력일': '2026-10-15 22:00' });
  const others = ['TR520615', 'BD774119', 'NP882013'];
  const add = (id, mine, theirs) => { res(id, 'KM482919', mine); theirs.forEach((sc, i) => res(id, others[i], sc)); };
  ex('A', 'GN-HM', '월말테스트', '정치 월말'); add('A', 30, [38, 35, 10]);        // 3등 → 인정
  ex('B', 'GN-HM', '월말테스트', '경제 월말'); add('B', 20, [38, 35, 30]);        // 4등 → 아님
  ex('C', 'GN-HM', '월말테스트', '역사 월말'); add('C', 39, [38, 35]);            // 3명만 → 아님
  ex('D', 'GN-HM', '소테스트', '경제 1주차'); add('D', 40, [1, 2, 3]);           // 소테스트 → 아님
  ex('E', 'DP-SS', '월말테스트', '지리 월말'); add('E', 41, [38, 35, 30]);        // 내 점수가 문항 수보다 큼 → 아님
  let d = R('charGet', { tok }).data;
  assert.ok(pick(d.items, 'glasses', 'star').owned, '1번 달성 → 첫 희귀'); assert.deepStrictEqual(pick(d.items, 'body', 'butter').progress, { now: 1, goal: 2 });
  assert.ok(!pick(d.items, 'hat', 'crown').owned);
  ex('F', 'DP-SS', '월말테스트', '현사 월말'); add('F', 38, [38, 35, 30]);        // 공동 1등 → 2번
  d = R('charGet', { tok }).data;
  assert.ok(pick(d.items, 'body', 'butter').owned && !pick(d.items, 'charm', 'fuji').owned);
  assert.deepStrictEqual(Logic.CHAR_ITEMS.filter(x => x.grade === 'rare').map(x => x.goal).sort(), [1, 2, 3, 4, 5, 6, 7, 8], '희귀 8개 = 1~8번');
});
t('charSet: 얻은 것만 입기·없는 아이템 거절·빠진 칸 유지·끄기/켜기 저장·입고 있던 것은 그대로 둘 수 있음', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const row = () => T['캐릭터'].find(r => r['번호'] === 'KM482919');
  let r = R('charSet', { tok, body: 'sky', hat: 'beanie', glasses: 'sun', charm: 'heart' });
  assert.ok(r.ok, r.error); assert.deepStrictEqual(r.data, { state: { body: 'sky', hat: 'beanie', glasses: 'sun', charm: 'heart', bg: 'none', hand: 'none' }, show: true });
  assert.deepStrictEqual([row()['몸'], row()['모자'], row()['안경'], row()['키링'], row()['표시'], row()['수정일']], ['sky', 'beanie', 'sun', 'heart', 'Y', '2026-10-20 12:00']);
  r = R('charSet', { tok, hat: 'crown' }); assert.ok(!r.ok); assert.strictEqual(r.error, '아직 얻지 못한 아이템이에요');
  assert.strictEqual(row()['모자'], 'beanie', '거절되면 저장 안 함');
  assert.ok(!R('charSet', { tok, hat: 'tophat' }).ok && !R('charSet', { tok, body: 'none' }).ok, '없는 아이템·종류에 없는 id');
  assert.ok(!R('charSet', { tok, glasses: 'star' }).ok, '별 키링(basic)이 있어도 별 안경(rare)은 따로');
  r = R('charSet', { tok, show: false }); assert.ok(r.ok); assert.strictEqual(r.data.show, false); assert.strictEqual(r.data.state.hat, 'beanie', '빠진 칸은 그대로');
  assert.strictEqual(row()['표시'], 'N'); assert.strictEqual(R('charGet', { tok }).data.show, false);
  assert.strictEqual(R('charSet', { tok, body: 'peach' }).data.show, false, 'show 를 안 보내면 그대로');
  assert.strictEqual(R('charSet', { tok, show: true }).data.show, true);
  row()['모자'] = 'crown';   // (예: 시험용 전부 열기 때 입은 것)
  r = R('charSet', { tok, show: false }); assert.ok(r.ok, '지금 입고 있는 것은 얻지 못했어도 그대로 둘 수 있음'); assert.strictEqual(r.data.state.hat, 'crown');
  assert.ok(R('charSet', { tok, hat: 'cap' }).ok); assert.ok(!R('charSet', { tok, hat: 'crown' }).ok, '한 번 벗으면 다시 못 입음');
  const nt = tokOf('NP882013'), n0 = T['캐릭터'].length;
  assert.ok(R('charSet', { tok: nt, body: 'peach' }).ok); assert.strictEqual(T['캐릭터'].length, n0 + 1, '줄이 없으면 새로 만듦');
  assert.deepStrictEqual(R('charGet', { tok: nt }).data.state, { body: 'peach', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' });
});
t('charSet: 바뀐 게 없으면 저장 안 함, 1분에 30번까지', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const before = JSON.stringify(T['캐릭터']);
  assert.ok(R('charSet', { tok, body: 'mint' }).ok); assert.strictEqual(JSON.stringify(T['캐릭터']), before, '같은 모습이면 수정일도 그대로');
  let last; for (let i = 0; i < 31; i++) last = R('charSet', { tok, body: i % 2 ? 'mint' : 'peach' });
  assert.ok(!last.ok && /1분/.test(last.error));
});
t('CHAR_UNLOCK_ALL=Y: 모든 아이템 owned, 조건·진행·별은 규칙대로, 입기도 됨', () => {
  const { e, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const a = R('charGet', { tok }).data;
  e._props.CHAR_UNLOCK_ALL = 'Y';
  const b = R('charGet', { tok }).data;
  assert.ok(b.items.every(x => x.owned || x.grade === 'shop')); assert.ok(b.items.filter(x => x.grade === 'shop').every(x => !x.owned), '상점 아이템은 산 것만');
  assert.strictEqual(b.star, a.star, '별은 그대로');
  assert.deepStrictEqual(b.items.map(x => [x.cond, x.progress]), a.items.map(x => [x.cond, x.progress]));
  assert.ok(R('charSet', { tok, hat: 'crown', glasses: 'star', charm: 'sakura', body: 'butter' }).ok);
  e._props.CHAR_UNLOCK_ALL = 'N';
  assert.ok(!R('charGet', { tok }).data.items.every(x => x.owned));
});
t('별 상점: 산 것만 가짐 · 남은 별 = 모은 별 − 쓴 별 · 모자라면 거절 · 두 번 못 삼 · 산 것은 입을 수 있음', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const a = R('charGet', { tok }).data, shop = a.items.filter(x => x.grade === 'shop');
  assert.strictEqual(shop.length, 58); assert.ok(shop.every(x => !x.owned && x.price > 0 && /별 \d+개/.test(x.cond)));
  assert.strictEqual(a.star, a.starTotal, '아직 쓴 별 없음');
  assert.ok(!R('charSet', { tok, body: 'coral' }).ok, '안 산 상점 아이템은 못 입음');
  const need = 200 - a.star;   // 퇴근 미션 첫 도전 통과(2개씩)로 별을 채움
  for (let i = 0; i < Math.ceil(need / 2) + 1; i++) T['퀴즈기록'].push({ '시각': '2026-10-15 18:00', '번호': 'KM482919', '이름': '', '반': 'GN-HM', '범위': '보충 ' + i, '첫시도정답': '20/20', '시도횟수': '1' });
  const b = R('charGet', { tok }).data; assert.ok(b.star >= 200, String(b.star));
  const r = R('charBuy', { tok, kind: 'body', id: 'night' }); assert.ok(r.ok, r.error);
  assert.strictEqual(r.data.star, b.star - 40); assert.strictEqual(r.data.starTotal, b.starTotal, '모은 별은 그대로');
  assert.ok(pick(r.data.items, 'body', 'night').owned);
  assert.deepStrictEqual(T['별구매'].map(x => [x['번호'], x['종류'], x['아이템'], x['별']]), [['KM482919', 'body', 'night', '40']]);
  assert.ok(/이미/.test(R('charBuy', { tok, kind: 'body', id: 'night' }).error), '두 번 못 삼');
  assert.ok(/상점/.test(R('charBuy', { tok, kind: 'hat', id: 'crown' }).error), '조건 아이템은 못 삼');
  assert.ok(R('charSet', { tok, body: 'night' }).ok, '산 것은 입음');
  let left = r.data.star; while (left >= 30) { const x = R('charBuy', { tok, kind: 'charm', id: left >= 30 && !pick(R('charGet', { tok }).data.items, 'charm', 'clover').owned ? 'clover' : 'onigiri' }); if (!x.ok) break; left = x.data.star; }
  const last = R('charGet', { tok }).data;
  if (last.star < 150) assert.ok(/모자라요/.test(R('charBuy', { tok, kind: 'body', id: 'aurora' }).error), '모자라면 거절');
});
t('별 랭킹: 반 구분 없이 전체 한 줄 · 이번 달 별 순서 (지난달 기록은 안 셈) · 나 표시 · 같은 별은 같은 등수 · RANK_EXCLUDE 빼기', () => {
  const { e, T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const r0 = R('starRank', { tok }); assert.ok(r0.ok, r0.error);
  assert.strictEqual(r0.data.month, '2026-10'); assert.strictEqual(r0.data.lists.length, 1); assert.strictEqual(r0.data.lists[0].code, 'all');
  const me0 = r0.data.lists[0].rows.find(x => x.me);
  T['퀴즈기록'].push({ '시각': '2026-09-20 18:00', '번호': 'KM482919', '이름': '', '반': 'GN-HM', '범위': '지난달', '첫시도정답': '20/20', '시도횟수': '1' });
  assert.strictEqual(R('starRank', { tok }).data.lists[0].rows.find(x => x.me).star, me0.star, '지난달 통과는 이번 달 별에 안 들어감');
  T['퀴즈기록'].push({ '시각': '2026-10-19 18:00', '번호': 'KM482919', '이름': '', '반': 'GN-HM', '범위': '이번 달', '첫시도정답': '20/20', '시도횟수': '1' });
  const r = R('starRank', { tok }).data, l = r.lists[0];
  assert.ok(r.total >= l.rows.length - 1 && l.rows.some(x => x.me), '내 줄이 있음');
  assert.ok(l.rows.length > 2, '여러 반 학생이 한 줄에');
  for (let i = 1; i < l.rows.length; i++) assert.ok(l.rows[i - 1].star >= l.rows[i].star || l.rows[i].me, '별 많은 순');
  l.rows.forEach(x => { assert.ok(x.rank >= 1 && x.ini && 'char' in x && !('code' in x)); });
  assert.strictEqual(l.rows.find(x => x.me).star, me0.star + 2, '이번 달 통과 +2');
  const other = l.rows.find(x => !x.me);
  assert.ok(l.rows.every(x => /○/.test(x.name)), '이름은 가려서');
  assert.ok(Array.isArray(l.around) && l.around.length >= 1 && l.around.length <= 6 && l.around.filter(x => x.me).length === 1, '내 주변: 나를 낀 6명까지');
  for (let i = 1; i < l.around.length; i++) assert.ok(l.around[i - 1].star >= l.around[i].star, '내 주변도 별 많은 순');
  assert.ok(l.around.every(x => /○/.test(x.name) && !('code' in x) && !('sortName' in x)), '내 주변도 이름을 가리고 번호는 안 나감');
  const full = T['원생'].map(x => x['이름']).find(n => n && n !== T['원생'].find(y => y['일련번호'] === 'KM482919')['이름'] && R('starRank', { tok }).data.total > 1);
  const before = R('starRank', { tok }).data.total;
  e._props.RANK_EXCLUDE = T['원생'].filter(y => y['일련번호'] !== 'KM482919').map(y => y['이름']).join(',');
  const after = R('starRank', { tok }).data; assert.ok(after.total < before && after.total === 1, 'RANK_EXCLUDE 는 빠짐'); assert.ok(full);
});
t('강사 별 랭킹(starRankAll): 관리자만 · 실명·반 · 학생 별 랭킹과 같은 별·순위 · RANK_EXCLUDE 빼기', () => {
  const { e, T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  assert.strictEqual(R('starRankAll', { tok }).needLogin, true, '학생 열쇠로는 안 됨');
  const tk = R('adminLogin', { password: 'demo', dev: 'sr' }).data.token;
  const stu = R('starRank', { tok }).data, all = R('starRankAll', { token: tk }); assert.ok(all.ok, all.error);
  assert.strictEqual(all.data.total, stu.total); assert.strictEqual(all.data.rows.length, all.data.total);
  const meName = T['원생'].find(y => y['일련번호'] === 'KM482919')['이름'], mine = all.data.rows.find(x => x.name === meName), me = stu.lists[0].rows.find(x => x.me);
  assert.deepStrictEqual([mine.star, mine.rank], [me.star, me.rank]);
  assert.ok(all.data.rows.every(x => !/○/.test(x.name) && x.classes.length && !('code' in x)));
  assert.ok(!Logic.WRITES.includes('starRankAll'));
  e._props.RANK_EXCLUDE = meName;
  assert.ok(!R('starRankAll', { token: tk }).data.rows.some(x => x.name === meName));
});
t('출석·완강(단풀·실전): 미션 날(같은 반 3명 이상)만 결석 · 미션 날 전부 출석하면 별 20', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  T['반'].find(r => r['반코드'] === 'GN-HM')['종류'] = '단풀';
  const rows = T['계획서'].filter(r => r['월'] === '2026-10' && r['반종류'] === '개념' && r['과목'] === '경제').slice(0, 3);
  ['10월6일', '10월8일', '10월13일'].forEach((d, i) => { rows[i]['날짜'] = d; });
  T['계획서'] = T['계획서'].filter(r => !(r['월'] === '2026-10' && r['반종류'] === '개념') || rows.includes(r));
  rows.forEach(r => { r['반종류'] = '단풀'; });
  const mates = ['TR520615', 'FH109318', 'QA000001'];
  mates.forEach(no => { const x = T['수강'].find(r => r['번호'] === no); if (x) { if (!/GN-HM/.test(x['반코드'])) x['반코드'] += ',GN-HM'; } else T['수강'].push({ '번호': no, '반코드': 'GN-HM', '수정일': '' }); if (!T['원생'].some(r => r['일련번호'] === no)) T['원생'].push({ '일련번호': no, '이름': '학우' + no.slice(-1), '상태': '', '발급일': '', '메모': '' }); });
  const rec = (no, d, extra) => Object.assign({ '시각': d + ' 21:00', '번호': no, '이름': '', '반': '단풀반', '범위': '완강 시험', '첫시도정답': '4/5', '시도횟수': '1' }, extra || {});
  T['퀴즈기록'] = [rec('KM482919', '2026-10-06'), rec('KM482919', '2026-10-08', { '반': '연습', '범위': '연습 · 지리' }), ...mates.map(no => rec(no, '2026-10-08')), rec('TR520615', '2026-10-13'), rec('FH109318', '2026-10-13')];
  const cur = () => R('curriculum', { tok }).data.classes.find(c => c.code === 'GN-HM').months.find(m => m.month === '2026-10');
  assert.deepStrictEqual(cur().rows.map(r => r.att), ['yes', 'no', 'free'], '10/8 은 3명 → 미션 날(결석) · 10/13 은 2명뿐 → free'); assert.strictEqual(cur().full, false);
  const own = d => d.items.filter(x => x.owned && x.grade !== 'basic' && x.grade !== 'shop').length;
  const a = R('charGet', { tok }).data; assert.strictEqual(a.fullMonths, 0);
  T['퀴즈기록'].push(rec('KM482919', '2026-10-08'));
  assert.deepStrictEqual(cur().rows.map(r => r.att), ['yes', 'yes', 'free']); assert.strictEqual(cur().full, true);
  const b = R('charGet', { tok }).data; assert.strictEqual(b.fullMonths, 1);
  assert.strictEqual(b.starTotal - a.starTotal, 20 + (own(b) - own(a)) * 10, '완강 별 20');
  assert.strictEqual(b.starMonth - a.starMonth, b.starTotal - a.starTotal, '이번 달 완강은 이번 달 별');
  const L = R('starLog', { tok }); assert.ok(L.ok, L.error);
  assert.strictEqual(L.data.total, b.starTotal); assert.strictEqual(L.data.left, b.star); assert.ok(L.data.rows.some(x => x.t === '완강' && x.n === 20 && x.d === '2026-10-13'));
  assert.strictEqual(L.data.rows.reduce((s, x) => s + x.n, 0), L.data.total - L.data.spent, '내역 합 = 모은 별 − 쓴 별');
  T['퀴즈기록'] = []; assert.strictEqual(R('charGet', { tok }).data.fullMonths, 0, '내 기록이 없으면 완강 아님(미션 없는 달이어도)');
});
t('혼자 연습 별: 첫 시도 10문제마다 1개 · 같은 날 같은 범위는 첫 기록만 · 하루 5개까지 · 원외생 기록은 0', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  T['퀴즈기록'] = [];
  const base = R('charGet', { tok }).data;
  const rec = (d, range, first, cls) => ({ '시각': d + ' 21:00', '번호': 'KM482919', '이름': '', '반': cls || '연습', '범위': '연습 · ' + range, '첫시도정답': first, '시도횟수': '1' });
  T['퀴즈기록'] = [rec('2026-10-06', '지리 1', '20/20'), rec('2026-10-06', '지리 1', '20/20'), rec('2026-10-06', '지리 2', '9/10'), rec('2026-10-06', '지리 3', '30/30'), rec('2026-10-06', '지리 4', '30/30'), rec('2026-10-07', '지리 1', '15/20'), rec('2026-10-07', '지리 5', '30/30', '원외생')];
  const L = R('starLog', { tok }); assert.ok(L.ok, L.error);
  const mine = L.data.rows.filter(x => x.t === '혼자 연습');
  assert.strictEqual(mine.filter(x => x.d === '2026-10-06').reduce((a, x) => a + x.n, 0), 5, '2 + 3 = 5 (중복·9점 제외, 상한)');
  assert.strictEqual(mine.filter(x => x.d === '2026-10-07').reduce((a, x) => a + x.n, 0), 1);
  assert.ok(mine.every(x => !/^연습 · /.test(x.s)));
  const now = R('charGet', { tok }).data;
  assert.strictEqual(L.data.total, now.starTotal);
  assert.strictEqual(L.data.rows.reduce((a, x) => a + x.n, 0), L.data.total - L.data.spent, '내역 합 = 모은 별 − 쓴 별');
  assert.ok(now.starTotal >= 6 && base.starTotal !== undefined);
});
t('완강(개념반): 그 달 숙제·주차 소테스트·월말테스트를 전부 내면 별 20 (EJU 기출은 조건 아님)', () => {
  const { T, R, tokOf, adm } = qEnv(), tok = tokOf('KM482919'), me = 'KM482919';
  T['시험'] = []; T['시험결과'] = []; T['숙제'] = []; T['숙제제출'] = []; T['퀴즈기록'] = [];
  const ex = (label, kind) => { const r = R('addExam', { token: adm, cls: 'GN-HM', label, total: 2, key: '12', kind, month: '2026-09', date: '2026-09-10' }); assert.ok(r.ok, r.error); return r.data.id; };
  const w1 = ex('경제 1주차', '소테스트'), w2 = ex('경제 2주차', '소테스트'), fin = ex('경제 월말', '월말테스트'); ex('경제 EJU 기출', '소테스트');
  const hw = R('addHomework', { token: adm, cls: 'GN-HM', label: '경제 1주차 일문일답', total: 10, month: '2026-09' }); assert.ok(hw.ok, hw.error);
  const full = () => R('charGet', { tok }).data.fullMonths;
  [w1, w2].forEach(id => assert.ok(R('saveResult', { token: adm, exam: id, code: me, answers: '12' }).ok));
  assert.strictEqual(full(), 0, '월말·숙제가 남음');
  assert.ok(R('saveResult', { token: adm, exam: fin, code: me, answers: '12' }).ok); assert.strictEqual(full(), 0, '숙제가 남음');
  const before = R('charGet', { tok }).data.starTotal;
  T['숙제제출'].push({ '숙제ID': hw.data.id, '번호': me, '맞은개수': '9', '사진수': '1', '확인': 'N', '대리입력': 'N', '최종제출일': '2026-09-28 20:00', '처음제출일': '2026-09-28 20:00' });
  assert.strictEqual(full(), 1, '전부 냄 → 완강 (지난 달도 인정, EJU 기출은 안 봐도 됨)');
  const L = R('starLog', { tok }).data; assert.ok(L.rows.some(x => x.t === '완강' && x.n === 20)); assert.ok(L.total - before >= 20);
  assert.strictEqual(R('curriculum', { tok }).data.classes.find(c => c.code === 'GN-HM').months.every(m => m.rows.every(r => !r.att)), true, '개념반 수업 맵에는 출석 표시 없음');
});
t('로그인: 오늘 수업이 있는 날만 classToday', () => {
  const { T, R } = qEnv();
  T['계획서'].filter(r => r['월'] === '2026-10' && r['반종류'] === '개념').forEach(r => { r['날짜'] = '10월6일'; });
  const v = () => R('login', { code: 'KM482919', dev: 'ct' + Math.random() }).data.classToday;
  assert.strictEqual(typeof v(), 'boolean');
  T['반'].forEach(c => { c['요일시간'] = '월 10:00'; }); T['계획서'] = [];   // 계획서가 없으면 반 요일로 — 2026-10-20 은 화요일
  assert.strictEqual(v(), false);
  T['반'].forEach(c => { c['요일시간'] = '화목 20:20'; });
  assert.strictEqual(v(), true);
});
t('명단: 이름과 반을 한 칸만 띄워도 읽음 · 띄어 쓴 이름·괄호 이름 · 반을 모르면 안 넣음', () => {
  const cls = [{ code: 'GN-SS', name: '개념반 토일 15:00', kind: '개념', time: '토일 15:00' }, { code: 'GN-HM', name: '개념반 화목 20:20', kind: '개념', time: '화목 20:20' }, { code: 'SJ-D', name: '실전문풀 D', kind: '실전', time: '토일 10:00' }];
  const p = x => Core.parseRoster(x, cls);
  assert.deepStrictEqual(p('홍길동 개념반 화목 20:20').rows, [{ name: '홍길동', classes: ['GN-HM'] }]);
  assert.deepStrictEqual(p('홍길동(동작) 개념반 토일 15:00 / 실전문풀 D').rows, [{ name: '홍길동(동작)', classes: ['GN-SS', 'SJ-D'] }]);
  assert.deepStrictEqual(p('홍길동 (동작) GN-SS').rows, [{ name: '홍길동(동작)', classes: ['GN-SS'] }]);
  assert.deepStrictEqual(p('다나카 유키 실전문풀 D').rows, [{ name: '다나카 유키', classes: ['SJ-D'] }]);
  assert.deepStrictEqual(p('홍길동, 개념반 화목 20:20').rows, [{ name: '홍길동', classes: ['GN-HM'] }]);
  const bad = p('홍길동 개념반\n김하나\n다나카 유키'); assert.deepStrictEqual(bad.rows, []); assert.strictEqual(bad.unknown.length, 3);
});
t('보안 점검(2026-11-30): 같은 날 같은 범위는 첫 기록만 별 · 자동 갱신은 열쇠를 다시 씀 · adminLogin 은 쓰기 잠금 · 없는 요청 이름', () => {
  const { e, T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  const s0 = R('charGet', { tok }).data.starTotal;
  const row = (t, f) => ({ '시각': t, '번호': 'KM482919', '이름': '', '반': 'GN-HM', '범위': '보안 점검 세트', '첫시도정답': f, '시도횟수': '1' });
  T['퀴즈기록'].push(row('2026-10-18 18:00', '20/20'));
  assert.strictEqual(R('charGet', { tok }).data.starTotal, s0 + 2, '첫 시도에 20문제 = 별 2');
  T['퀴즈기록'].push(row('2026-10-18 18:05', '20/20')); T['퀴즈기록'].push(row('2026-10-18 18:09', '30/30'));
  assert.strictEqual(R('charGet', { tok }).data.starTotal, s0 + 2, '같은 날 같은 범위를 또 풀어도 그대로');
  T['퀴즈기록'].push(row('2026-10-19 18:00', '13/20')); T['퀴즈기록'].push(row('2026-10-19 18:10', '20/20'));
  assert.strictEqual(R('charGet', { tok }).data.starTotal, s0 + 3, '그날 첫 기록(13개 = 1)만 — 다시 풀어 20개 맞혀도 그대로');
  const row2 = (t, set, f) => Object.assign(row(t, f), { '범위': set });
  T['퀴즈기록'].push(row2('2026-10-17 18:00', '30문제 세트', '30/30'));
  assert.strictEqual(R('charGet', { tok }).data.starTotal, s0 + 6, '30문제 = 별 3');
  T['퀴즈기록'].push(row2('2026-10-16 18:00', '30문제 세트', '25/30')); T['퀴즈기록'].push(row2('2026-10-15 18:00', '20문제 세트', '19/20')); T['퀴즈기록'].push(row2('2026-10-14 18:00', '10문제 세트', '10/10')); T['퀴즈기록'].push(row2('2026-10-13 18:00', '15문제 세트', '9/15'));
  assert.strictEqual(R('charGet', { tok }).data.starTotal, s0 + 10, '25개 = 2 · 19개 = 1 · 10개 = 1 · 9개 = 0');
  const a = R('login', { code: 'KM482919', dev: 'dp' }).data.tok;
  assert.strictEqual(R('login', { code: 'KM482919', dev: 'dp', auto: 1, poll: 1, tok: a }).data.tok, a, '자동 갱신은 같은 열쇠');
  assert.notStrictEqual(R('login', { code: 'KM482919', dev: 'dp', auto: 1, poll: 1, tok: 'no-such' }).data.tok, 'no-such', '모르는 열쇠면 새로 발급');
  const other = tokOf('TR520615');
  assert.notStrictEqual(R('login', { code: 'KM482919', dev: 'dp', poll: 1, tok: other }).data.tok, other, '남의 열쇠는 안 받음');
  assert.ok(Logic.WRITES.includes('adminLogin'));
  ['constructor', 'toString', '__proto__', 'hasOwnProperty'].forEach(n => { const r = R(n, {}); assert.strictEqual(r.ok, false); assert.ok(/알 수 없는 요청/.test(r.error), n); });
});
t('한 번호 = 브라우저 3개까지(ONE_DEVICE): 먼저 들어온 3개에 묶이고 4번째는 막힘 · 선생님이 풀면 새 브라우저에 다시 묶임 · DEV_ONLY 는 안 묶음 · 설정이 없으면 그대로', () => {
  const { e, R, adm } = qEnv();
  assert.ok(R('login', { code: 'KM482919', dev: 'A' }).ok && R('login', { code: 'KM482919', dev: 'B' }).ok, '설정이 없으면 어디서나');
  e._props.ONE_DEVICE = 'Y';
  assert.ok(R('login', { code: 'TR520615', dev: 'A' }).ok, '처음 브라우저');
  assert.ok(R('login', { code: 'TR520615', dev: 'A2' }).ok && R('login', { code: 'TR520615', dev: 'A3' }).ok, '3개까지 들어옴');
  assert.strictEqual(e.cache.get('bind:TR520615'), 'A', '첫 칸은 옛 서버 코드가 읽는 꼴 그대로');
  const b = R('login', { code: 'TR520615', dev: 'B' }); assert.ok(!b.ok && /3개/.test(b.error), '4번째 브라우저는 막힘');
  assert.ok(R('login', { code: 'TR520615', dev: 'A2' }).ok && R('login', { code: 'TR520615', dev: 'A3' }).ok, '묶인 브라우저는 계속');
  assert.ok(R('login', { code: 'TR520615', dev: 'A', auto: 1, poll: 1 }).ok, '같은 브라우저는 계속');
  assert.ok(!R('login', { code: 'TR520615', dev: 'nostore' }).ok, '기기 ID 없는 브라우저도 막힘');
  assert.ok(!R('unbindDevice', { token: 'nope', code: 'TR520615' }).ok, '선생님만 풀 수 있음');
  assert.ok(R('unbindDevice', { token: adm, code: 'TR520615' }).ok);
  assert.ok(R('login', { code: 'TR520615', dev: 'B' }).ok, '풀면 새 브라우저');
  assert.ok(R('login', { code: 'TR520615', dev: 'C' }).ok && R('login', { code: 'TR520615', dev: 'D' }).ok && !R('login', { code: 'TR520615', dev: 'A' }).ok, '풀면 처음부터 다시 3개');
  e._props.DEV_ONLY = 'KM482919';
  assert.ok(R('login', { code: 'KM482919', dev: 'C' }).ok && R('login', { code: 'KM482919', dev: 'D' }).ok, 'QA 계정은 안 묶음');
  e._props.ONE_DEVICE_SKIP = ' TR520615 ';
  assert.ok(R('login', { code: 'TR520615', dev: 'E' }).ok && R('login', { code: 'TR520615', dev: 'F' }).ok, '예외 번호는 계속 풀려 있음');
});
t('브라우저 3칸이 다 차도 7일 넘게 안 쓴 칸은 새 브라우저로 자동 교체 · 시각이 없는 옛 묶음은 바로 교체', () => {
  let at = new Date('2026-12-01T10:00:00+09:00');
  const e = Mock.seed(Mock.createEnv({ now: () => at })), R = (a, p) => Logic.handle(e, a, p), go = d => R('login', { code: 'TR520615', dev: d }).ok, day = n => { at = new Date(Date.parse('2026-12-01T10:00:00+09:00') + n * 86400000); };
  e._props.ONE_DEVICE = 'Y';
  assert.ok(go('A')); day(1); assert.ok(go('B')); day(2); assert.ok(go('C'));
  day(6); assert.ok(!go('D'), '셋 다 7일 안에 씀');
  assert.ok(go('A'), 'A 는 계속 씀');
  day(8); assert.ok(go('D'), '7일 된 B 자리에 D'); assert.ok(!go('B'), 'B 는 빠졌고 나머지는 최근에 씀');
  assert.ok(go('A') && go('C') && go('D'));
  day(20); assert.ok(go('E') && go('F') && go('G'), '모두 오래되면 차례로 교체');
  assert.ok(!go('H'), '방금 쓴 3개는 지킴');
  e.cache.put('bind:TR520615', 'X', 999999); e.cache.put('bind+:TR520615', 'Y,Z', 999999); e.cache.remove('bind@:TR520615');
  assert.ok(go('NEW'), '시각 없는 옛 묶음');
});
t('QA 계정(DEV_ONLY)은 평균·등수·인원·문항 분석·별 랭킹에서 빠짐 · 본인 점수는 보임 · 1~5등은 이름을 가려 보냄', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-20T10:00:00+09:00') })), X = (a, p) => Logic.handle(e, a, p), T = e._tables;
  const view = c => X('login', { code: c, dev: 'qa-' + c }).data, tk = X('adminLogin', { password: 'demo', dev: 'qa' }).data.token;
  const before = view('KM482919'), pick = before.classes.flatMap(c => c.tests).filter(x => x.score !== null && x.n >= 3)[0];
  assert.ok(pick, '비교할 시험');
  const other = T['시험결과'].filter(r => r['시험ID'] === pick.id && r['번호'] !== 'KM482919')[0]['번호'];
  e._props.DEV_ONLY = other; e.cache.remove && Object.keys(T).length;
  const after = view('KM482919'), now = after.classes.flatMap(c => c.tests).filter(x => x.id === pick.id)[0];
  assert.strictEqual(now.n, pick.n - 1, '인원에서 빠짐');
  assert.ok(now.top.length && now.top.length <= 5 && now.top[0].rank === 1);
  const names = T['원생'].map(r => String(r['이름']));
  assert.ok(now.top.every(x => !names.includes(x.name) && /^.○○$/.test(x.name) && !('code' in x)), '이름은 성만 보내고 번호는 안 보냄');
  assert.ok(now.top.filter(x => x.me).length <= 1);
  const mine = view(other).classes.flatMap(c => c.tests).filter(x => x.id === pick.id)[0];
  assert.ok(mine.score !== null && mine.n === pick.n - 1 && mine.rank <= mine.n && mine.top.every(x => !x.me), 'QA 본인 화면: 점수는 보이고 집계에는 안 들어감');
  const D = X('bootstrap', { token: tk }).data;
  assert.deepStrictEqual(D.qa, [other]);
  const all = Logic.itemStats(Object.assign({}, D, { qa: [] }), pick.id).here.n;
  assert.strictEqual(Logic.itemStats(D, pick.id).here.n, all - 1);
  const stars = X('starRankAll', { token: tk }).data.rows, nm = T['원생'].filter(r => Logic && String(r['일련번호']).replace(/\W/g, '').toUpperCase() === other)[0];
  assert.ok(!nm || !stars.some(r => r.name === nm['이름']), '별 랭킹(강사)에서 빠짐');
});
t('교재 숙제(WON STEP Final): 답안 입력 → 자동 채점 · 한 번만 · 시험·성적에는 안 들어감 · 정답은 학생에게 안 감', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-20T10:00:00+09:00') })), X = (a, p) => Logic.handle(e, a, p), T = e._tables;
  const key = '4321'.repeat(10), label = 'WON STEP Final 현대사회';
  T['시험지'].push({ '시험지ID': 'BK-T', '반종류': '교재', '과목': '현사', '종류': '교재', '회차': '', '이름': label, '문항수': 40, '정답': key, '출처': '시험용 가짜', '문항과목': '' });
  const stu = T['수강'].find(r => r['번호'] === 'KM482919'); stu['반코드'] = 'SJ-D,GN-HM';
  const tk = X('adminLogin', { password: 'demo', dev: 'bk' }).data.token;
  const hw = X('addHomework', { token: tk, cls: 'SJ-D', month: '2026-10', label, book: 'WON STEP', p0: 181, p1: 191, total: 40 }).data;
  assert.strictEqual(hw.auto, true, '실전반 + 교재 정답이 있으면 자동 채점');
  assert.strictEqual(X('addHomework', { token: tk, cls: 'GN-HM', month: '2026-10', label, total: 40 }).data.auto, false, '실전반이 아니면 사진 숙제');
  assert.strictEqual(X('addHomework', { token: tk, cls: 'SJ-D', month: '2026-10', label: 'WON STEP Final 없음', total: 40 }).data.auto, false, '정답이 없으면 사진 숙제');
  const tok = X('login', { code: 'KM482919', dev: 'bk' }).data.tok;
  const of = v => v.classes.filter(c => c.code === 'SJ-D')[0].hw.filter(x => x.id === hw.id)[0];
  const v0 = X('login', { code: 'KM482919', dev: 'bk' }).data;
  assert.deepStrictEqual(of(v0).choices, { 26: 6, 31: 6 }); assert.strictEqual(of(v0).practice, false);
  assert.ok(!JSON.stringify(v0).includes(key), '정답은 학생에게 안 감');
  assert.ok(!X('hwFinish', { tok, hw: hw.id, count: 40 }).ok, '사진 제출 불가');
  assert.ok(!X('hwAnswers', { tok, hw: hw.id, answers: '0'.repeat(40) }).ok, '빈 답 불가');
  const exams = T['시험'].length, res = T['시험결과'].length;
  const ans = key.slice(0, 25) + '6' + '0' + key.slice(27);   // 26번 = ⑥(틀림), 27번 비움
  const r = X('hwAnswers', { tok, hw: hw.id, answers: ans }); assert.ok(r.ok, r.error);
  const w = of(r.data);
  assert.strictEqual(w.done, true); assert.strictEqual(w.count, 38); assert.deepStrictEqual(w.wrong, [26, 27]);
  assert.strictEqual(T['시험'].length, exams); assert.strictEqual(T['시험결과'].length, res);
  const row = T['숙제제출'].filter(x => x['숙제ID'] === hw.id)[0]; assert.strictEqual(row['답안'], ans); assert.strictEqual(row['틀린번호'], '26,27');
  const again = X('hwAnswers', { tok, hw: hw.id, answers: key }); assert.ok(!again.ok && /이미 낸/.test(again.error), '한 번만');
  const b = X('bootstrap', { token: tk }).data; assert.deepStrictEqual(b.hwSubs.filter(x => x.hw === hw.id)[0].wrong, [26, 27]);
  assert.ok(Logic.WRITES.includes('hwAnswers'));
  // 문항 분석에 실전반 교재 숙제 (2026-12-17): 'hw:' + 숙제ID
  assert.strictEqual(b.hwSubs.filter(x => x.hw === hw.id)[0].answers, ans, '강사 화면엔 답안이 감');
  const A = Logic.itemStats(b, 'hw:' + hw.id);
  assert.ok(A && A.total === 40 && A.kind === '실전', '숙제도 문항 분석');
  assert.strictEqual(A.here.n, 1); assert.strictEqual(A.items[25].here.rate, 0); assert.strictEqual(A.items[25].here.dist['6'], 100, '26번 ⑥ 고름');
  assert.strictEqual(A.items[26].here.blank, 100, '27번 빈칸'); assert.strictEqual(A.items[0].here.rate, 100);
  assert.strictEqual(Logic.itemStats(b, 'hw:없음'), null);
  assert.ok(Logic.hwExams(b).exams.some(x => x.id === 'hw:' + hw.id && x.hw), '목록용');
  // 정답 없는 숙제(사진·맞은 개수만)도 평균은 나옴, 문항별은 없음
  assert.ok(!Logic.hwExams(b).exams.some(x => x.id === 'hw:H1'), '개념반 일문일답 숙제는 문항 분석에 안 나옴');
});
t('개념·단풀 EJU 기출 시험을 등록하면 숙제 줄도 같이 생김 (제출 없어도 강사 숙제 탭에 보임)', () => {
  const e = Mock.seed(Mock.createEnv({ now: () => new Date('2026-10-20T10:00:00+09:00') })), X = (a, p) => Logic.handle(e, a, p), T = e._tables;
  const tk = X('adminLogin', { password: 'demo', dev: 'ej' }).data.token, n0 = T['숙제'].length;
  assert.ok(X('addExam', { token: tk, cls: 'GN-HM', month: '2026-10', kind: '소테스트', label: '정치 EJU 기출', total: 4, key: '1234' }).ok);
  assert.strictEqual(T['숙제'].length, n0 + 1); const r = T['숙제'][T['숙제'].length - 1]; assert.strictEqual(r['이름'], '정치 EJU 기출'); assert.strictEqual(String(r['문항수']), '4');
  assert.ok(X('addExam', { token: tk, cls: 'GN-HM', month: '2026-10', kind: '소테스트', label: '정치 3주차', total: 4, key: '1234' }).ok);
  assert.strictEqual(T['숙제'].length, n0 + 1, '일반 시험은 숙제를 안 만듦');
});
console.log(`\n${passed} passed` + (process.exitCode ? ', 실패 있음' : ''));

t('희귀: 실전반은 EJU 기출 회차 1등(실전반 합친 등수), 4명 이상 — 3명이면 인정 안 됨', () => {
  const { T, R, tokOf } = qEnv(), tok = tokOf('KM482919');
  T['시험'] = []; T['시험결과'] = [];
  const stu = T['수강'].find(r => r['번호'] === 'KM482919'); stu['반코드'] = 'SJ-D';
  ['SJ-D', 'SJ-E'].forEach((c, i) => { if (!T['반'].some(b => b['반코드'] === c)) T['반'].push({ '반코드': c, '반이름': '실전 ' + c, '종류': '실전', '요일시간': '토일 10:00', '활성': '' });
    T['시험'].push({ '시험ID': 'S' + i, '반코드': c, '월': '2026-10', '종류': '모의고사', '이름': 'EJU 2024-2', '문항수': 38, '정답': '1'.repeat(38), '시험일': '2026-10-10', '등록일': '' }); });
  const res = (id, no, sc) => T['시험결과'].push({ '시험ID': id, '번호': no, '답안': '', '맞은개수': sc, '틀린번호': '', '환산점수': '', '입력일': '2026-10-10 22:00' });
  res('S0', 'KM482919', 35); res('S0', 'TR520615', 30); res('S1', 'BD774119', 20);
  assert.ok(!pick(R('charGet', { tok }).data.items, 'glasses', 'star').owned, '3명');
  res('S1', 'NP882013', 36);   // 다른 반 학생이 더 높음 → 2등
  assert.ok(!pick(R('charGet', { tok }).data.items, 'glasses', 'star').owned, '합친 등수 2등');
  T['시험결과'].find(r => r['번호'] === 'NP882013' && r['시험ID'] === 'S1')['맞은개수'] = 35;   // 공동 1등
  assert.ok(pick(R('charGet', { tok }).data.items, 'glasses', 'star').owned, '1등');
});
