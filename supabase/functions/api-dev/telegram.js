// 질문 알림 (2026-12-23 선생님): 학생 질문이 올라오면 선생님 텔레그램으로 「새 질문 · 과목」. 학생 이름·번호·질문 내용은 보내지 않음.
// 봇 토큰은 서버 비밀값 TELEGRAM_BOT_TOKEN (선생님이 직접 넣음). 받을 대화 = kv_props 'TG_CHAT'. 개발판·본판이 같이 씀.
export const ACTIONS = ['tgStatus', 'tgLink', 'tgConfirm', 'tgTest', 'tgUnlink'];
const fail = (error, more) => Object.assign({ ok: false, error }, more);
const ok = (data) => ({ ok: true, data });
const S = (v) => String(v == null ? '' : v);

async function prop(q, k) {
  const r = await q('select v from public.kv_props where k=$1', [k]);
  try { return r.length ? JSON.parse(r[0].v) : null; } catch { return null; }
}
const setProp = (q, k, v) => q('insert into public.kv_props(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, JSON.stringify(v)]);
const delProp = (q, k) => q('delete from public.kv_props where k=$1', [k]);

/** 실패해도 던지지 않음. 오류 글에는 토큰이 든 주소가 섞일 수 있어 남기지 않음 */
async function api(fetchFn, token, method, body) {
  try {
    const r = await fetchFn('https://api.telegram.org/bot' + token + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json();
    return j && j.ok ? j.result : null;
  } catch { return null; }
}

/** 질문이 저장된 뒤 부름. 연결 전이면 아무 일도 안 함 */
export async function notifyAsk({ q, token, fetchFn }, subject, dev) {
  if (!token) return false;
  const chat = await prop(q, 'TG_CHAT');
  if (!chat || !chat.id) return false;
  const text = (dev ? '[개발판] ' : '') + '새 질문 · ' + S(subject).slice(0, 10) + '\nhttps://cw-sogolab.github.io/won-sogo/' + (dev ? 'dev/' : '') + '?t=1';
  return !!(await api(fetchFn, token, 'sendMessage', { chat_id: chat.id, text, disable_web_page_preview: true }));
}

/** deps: q · isAdmin(token) · token(봇) · fetchFn · uuid() */
export async function handle(action, p, deps) {
  const { q, isAdmin, token, fetchFn, uuid } = deps;
  p = p || {};
  if (!S(p.token) || !(await isAdmin(S(p.token)))) return fail('관리자 로그인이 필요해요.', { needLogin: true });
  const chat = await prop(q, 'TG_CHAT');
  if (action === 'tgStatus') return ok({ hasToken: !!token, name: chat ? chat.name : '' });
  if (action === 'tgUnlink') { await delProp(q, 'TG_CHAT'); await delProp(q, 'TG_CODE'); return ok({}); }
  if (!token) return fail('서버에 봇 토큰이 아직 없어요.');
  if (action === 'tgLink') {
    const me = await api(fetchFn, token, 'getMe');
    if (!me || !me.username) return fail('봇 토큰이 맞지 않아요. 다시 넣어 주세요.');
    const code = S(uuid()).replace(/-/g, '').slice(0, 16);   // 이 코드를 보낸 대화만 연결 (남이 봇에 말을 걸어도 연결 안 됨)
    await setProp(q, 'TG_CODE', { code });
    return ok({ url: 'https://t.me/' + me.username + '?start=' + code, bot: me.username });
  }
  if (action === 'tgConfirm') {
    const want = await prop(q, 'TG_CODE');
    if (!want) return fail('「연결하기」를 먼저 눌러 주세요.');
    const ups = (await api(fetchFn, token, 'getUpdates', { allowed_updates: ['message'] })) || [];
    const hit = ups.map((u) => u.message).find((m) => m && m.chat && m.chat.type === 'private' && S(m.text).trim() === '/start ' + want.code);
    if (!hit) return fail('아직 못 받았어요. 텔레그램에서 「시작」을 누른 뒤 다시 눌러 주세요.');
    const name = [hit.chat.first_name, hit.chat.last_name].filter(Boolean).join(' ') || hit.chat.username || '연결된 대화';
    await setProp(q, 'TG_CHAT', { id: hit.chat.id, name });
    await delProp(q, 'TG_CODE');
    await api(fetchFn, token, 'sendMessage', { chat_id: hit.chat.id, text: '연결됐어요. 질문이 올라오면 여기로 알려 드려요.' });
    return ok({ name });
  }
  if (action === 'tgTest') {
    if (!chat || !chat.id) return fail('아직 연결되지 않았어요.');
    const sent = await api(fetchFn, token, 'sendMessage', { chat_id: chat.id, text: '시험 알림이에요.' });
    return sent ? ok({}) : fail('보내지 못했어요. 다시 연결해 주세요.');
  }
  return fail('알 수 없는 요청이에요: ' + action);
}
