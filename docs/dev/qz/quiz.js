(function(){
"use strict";
const D = window.KITAKU_DATA;
/* ───────── 몽글이 · J 도형 (2026-11-26 최종 디자인) ─────────
   몽글이 = window.HubMongle (assets/mongle.js, 늦게 올 수 있음). 내 캐릭터 상태 = HubSession.char() · hub:char 이벤트.
   J(보상 순간) 도형: 핑크 톱니 배지 · 왕관 · 집 아이콘 — 색은 전부 quiz.css 의 클래스(ds.css 변수)로 칠함. */
const HM = () => window.HubMongle || null;
let MYCH = { state:null, show:true };
function mg(state, size, o={}){
  const M=HM(), fb = o.fb!=null ? o.fb : "";
  if(!M) return o.show===false ? `<span class="ini">${esc(o.initial||"")}</span>` : fb;
  try{
    if(o.show===false) return M.avatar ? M.avatar(state||null, size, {show:false, initial:o.initial||""}) : `<span class="ini">${esc(o.initial||"")}</span>`;
    return M.svg(state||null, size, {expr:o.expr||"base", anim:o.anim!==false, shadow:!!o.shadow});
  }catch(e){ return fb; }
}
function myIni(){ return String((typeof S!=="undefined" && S && S.name) || (typeof me!=="undefined" && me && me.nm) || "").trim().charAt(0); }
function myMgInner(size, expr, fbId){ return MYCH.show===false ? mg(null, size, {show:false, initial:myIni()}) : mg(MYCH.state, size, {expr}); }
function myMg(size, expr="base", fbId=""){ return `<span class="mg" data-mych="${size}|${expr}|${fbId}">${myMgInner(size, expr, fbId)}</span>`; }
function reCh(){ document.querySelectorAll("#app [data-mych]").forEach(el=>{ const [s,e,f]=el.dataset.mych.split("|"); el.innerHTML=myMgInner(+s, e, f); }); }
function loadMyChar(){
  const H=window.HubSession; if(!H || typeof H.char!=="function" || (H.isAdmin && H.isAdmin())) return;
  try{ Promise.resolve(H.char()).then(r=>{ const d = r && r.data ? r.data : r; if(d && (d.state || d.show!=null)){ MYCH={state:d.state||null, show:d.show!==false}; reCh(); } }, ()=>{}); }catch(e){}
}
window.addEventListener("hub:char", e=>{ const d=(e && e.detail)||{}; MYCH={state:d.state||MYCH.state, show:d.show!==false}; reCh(); });
const GEAR_D = "M50 8A11.5 11.5 0 0 1 71 13.6A11.5 11.5 0 0 1 86.4 29A11.5 11.5 0 0 1 92 50A11.5 11.5 0 0 1 86.4 71A11.5 11.5 0 0 1 71 86.4A11.5 11.5 0 0 1 50 92A11.5 11.5 0 0 1 29 86.4A11.5 11.5 0 0 1 13.6 71A11.5 11.5 0 0 1 8 50A11.5 11.5 0 0 1 13.6 29A11.5 11.5 0 0 1 29 13.6A11.5 11.5 0 0 1 50 8Z";   // 시안 #scal (viewBox 100)
const okSVG = () => `<svg class="okmark" viewBox="0 0 48 48" role="img" aria-label="정답"><circle class="ok-bg" cx="24" cy="24" r="21"/><circle class="ok-ring" cx="24" cy="24" r="21" transform="rotate(-90 24 24)"/><path class="ok-tick" d="M15.5 24.5l6 6L33 19"/></svg>`;
const CROWN_SVG = `<svg class="crown" viewBox="0 0 40 30" aria-hidden="true"><path class="cw" d="M5 27L3 9l9.5 7.5L20 3l7.5 13.5L37 9l-2 18z"/><circle class="cd" cx="20" cy="19" r="3.4"/></svg>`;
const HOUSE_SVG = `<svg class="ichouse" viewBox="0 0 24 24" aria-hidden="true"><rect class="base" x="5.5" y="11.4" width="13" height="10.6" rx="3"/><rect class="wall" x="5.5" y="10" width="13" height="10.8" rx="3"/><path class="roof" d="M4 11.2L12 4.2L20 11.2Z" style="stroke:var(--peach);stroke-width:2.6;stroke-linejoin:round"/><rect class="door" x="10.2" y="14.2" width="3.6" height="6.6" rx="1.5"/></svg>`;
const J_AST = (x, y, s, cls="") => `<g transform="translate(${x} ${y}) scale(${(s/24).toFixed(4)})"><path class="ast ${cls}" d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke-width="4" stroke-linecap="round" fill="none"/></g>`;
const J_GEAR = (x, y, rot, s, inner) => `<g transform="translate(${x} ${y}) rotate(${rot})"><g class="wob"><path class="fill-p" transform="translate(${-s/2} ${-s/2}) scale(${s/100})" d="${GEAR_D}"/>${inner}</g></g>`;
/* ───────── 개발판 ─────────
   허브가 판(window.HUB_ENV = dev|prod)을 알려 줌. 개발판은 폰 저장 공간을 본판과 따로 씀(kitaku-dev.*). (옛 /kitaku/dev 주소 판별은 2026-12-15 뺌) */
const DEV = window.HUB_ENV==="dev";
const SK = DEV ? "kitaku-dev." : "kitaku.";
if(DEV && !window.HUB){ document.title = "[개발판] " + document.title;
  const bar=document.createElement("div"); bar.id="devbar"; bar.textContent="개발판 · 학생 공유 금지 · 기록은 개발용 표(판=dev)에만 저장";
  bar.style.cssText="position:sticky;top:0;z-index:999;background:#d93025;color:#fff;font:600 12px/1.4 system-ui,sans-serif;text-align:center;padding:5px 8px";
  document.body.insertBefore(bar, document.body.firstChild);
  const m=document.createElement("meta"); m.name="robots"; m.content="noindex"; document.head.appendChild(m); }

/* ───────── 설정 (배포 때 여기만 고치면 됨) ───────── */
const CONFIG = {
  defaultN: 20,
  contactUrl: "https://open.kakao.com/o/sFh5or9h",   // 원외생 「수업 문의하기」 → 선생님 오픈채팅 프로필
  memberN: [10, 15, 20, 30],                          // 원생 혼자 연습 문항 수 (2026-10-17: 연습은 30까지)
  guestN: 10,                                         // 원외생은 10문항 고정
  guestSets: ["jp-region","jp-pref","jp-capital","g-country","g-climate","w-pol","w-geo","c-pol","c-geo"],   // 원외생이 풀 수 있는 범위 (사용자 지정)
  worldChrono: true,               // 세계 연표 범위 공개 (2026-10-09: 마스터DB v2, S·A·B·C* 등급만)
  statsUrl: "https://kzgjmpckgqfabyiphskg.supabase.co/functions/v1/api-dev",   // 2026-11-22 Supabase(서울) — 번호 확인·랭킹·학생 분석·결과 기록 한 주소. 예전 Apps Script 주소는 kitaku-quiz 저장소에 있음
                     // 학생 분석: Apps Script 웹 앱 URL (비워 두면 강사 화면에서 입력). 비밀 키는 여기 넣지 말 것
  secret: "kitaku-2026",
  teacherPinHash: 189797738,       // 강사 화면 PIN의 hashStr 값. 바꾸려면 콘솔에서 hashStr("새PIN") 실행 후 여기 붙여넣기
  classes: { "토일반": [], "화목반": [], "개념반": [], "단풀반": [] },   // 반 이름 (학생 이름은 본인이 입력) — 시트·랭킹에 이 이름 그대로 찍힘
  classKind: { "토일반":"실전반", "화목반":"실전반", "개념반":"개념반", "단풀반":"단풀반" }   // 반 버튼 위 작은 글씨
};

/* ───────── 유틸 ───────── */
// 허브에서는 서버 주소를 config.js 의 판별 주소로 (본판 = api-prod, 개발판 = api)
if(window.HUB && window.SEISEKI_CONFIG && SEISEKI_CONFIG.API_URL){ const u=SEISEKI_CONFIG.API_URL[DEV?"dev":"prod"]; if(u) CONFIG.statsUrl=u; }
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function hashStr(s){ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
function rngFrom(seed){ let a=seed>>>0; return function(){ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const pick = (arr, r) => arr[Math.floor(r()*arr.length)];
function shuffle(arr, r){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function weightedSample(items, wfn, n, r){
  const pool = items.map(it => ({it, w: wfn(it)})).filter(x => x.w>0);
  const out=[];
  while(out.length<n && pool.length){
    const tot=pool.reduce((s,x)=>s+x.w,0); let t=r()*tot, i=0;
    for(;i<pool.length;i++){ t-=pool[i].w; if(t<=0) break; }
    i=Math.min(i,pool.length-1); out.push(pool[i].it); pool.splice(i,1);
  }
  return out;
}
const today = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const fmtTime = d => [d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,"0")).join(":");
const fmtDur = ms => { const s=Math.round(ms/1000); return Math.floor(s/60)+"분 "+String(s%60).padStart(2,"0")+"초"; };
const dailyCode = (date, setId) => String(hashStr(CONFIG.secret+"|"+date+"|"+setId) % 10000).padStart(4,"0");
const store = {
  get(k, d){ try{ let v=localStorage.getItem(SK+k); if(v==null && DEV && /^an\./.test(k)) v=localStorage.getItem("kitaku."+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },   // 개발판: 학생 분석 연결 설정은 본판 것을 빌려 씀
  set(k, v){ try{ localStorage.setItem(SK+k, JSON.stringify(v)); }catch(e){} }
};

/* ───────── 데이터 ───────── */
const PREFS = D.prefs, REG = D.regions, JPH = D.jphis.map((e,i)=>({...e, id:"J"+String(i+1).padStart(3,"0")})), WORLD = D.world;
const LAND = D.landforms.map((x,i)=>({...x, id:"L"+String(i+1).padStart(3,"0")}));
const CON = D.concept.map(x=>({...x, id:"K"+x.src}));
const LANDC = LAND.filter(x=>x.core), LANDM = LANDC.filter(x=>x.xy);   // core = 자료집 03~06 요약표에 실린 지형
const CTRY = D.countries || [], CLIM = (D.climate || []).filter(x=>x.fam||x.k==="EF");   // 이름을 들어 본 도시만 (2026-11-22 사용자). EF 는 쇼와기지뿐이라 유형 문항에만
// 「나라의 특징」: 나라마다 힌트가 여러 개 → 힌트 하나가 문항 하나 (id: GF156-2). 한 판에 같은 나라는 한 번만 (uniq)
const CFEAT = CTRY.flatMap(c => (c.feats || (c.hint? [c.hint] : [])).map((h,k)=>({id:"GF"+c.iso+"-"+(k+1), ko:c.ko, ja:c.ja, iso:c.iso, core:c.core, fh:h, base:c})));
const WLAND = (D.wland || []).filter(x=>x.t!=="산"), WBELT = D.wbelts || {};
const WLL = D.wll || [];   // 위경도 문항용 지점 (build/geo/llpoints.py)
const WSTAT = (D.wstat || []).map(x=>({...x, ko: x.kind==="most" ? x.q+" 나라" : x.item+(x.meas?" "+x.meas:"")}));
const WM = D.wmap, WPATH = Object.fromEntries((WM?WM.paths:[]).map(p=>[p.id,p]));
const GW = {S:6, A:4, B:2.5, "C*":1.5, C:1.2, N:1};   // C* = C 등급 중 장기반복도≥4 (세계 연표는 일반 C·N 제외)
const SW = {3:4, 2:2.5, 1:1.2, 0:1};
/* ── 문제 언어 (2026-12-23): 문제·보기·해설만 한국어/일본어. 출제 순서·정답 위치를 정하는 계산은 늘 한국어 데이터로 하고
   화면에 쓸 글자만 바꿈 → 서버 채점(한국어로 다시 만듦)과 정답 번호가 같음. 일본어 글은 data_ja.js(window.KITAKU_JA) */
let QL = "ko";
const isJa = () => QL==="ja";
const JA = () => window.KITAKU_JA || {s:{}, c:{}};
const T = v => isJa() && v!=null && JA().s[v]!==undefined ? JA().s[v] : v;
const LX = (ko, ja) => isJa()? ja : ko;
const LANGS = [["ko","한국어"],["ja","日本語"]];
const okLang = v => v==="ja" ? "ja" : v==="ko" ? "ko" : "";
const evName = e => isJa()? (e.ja || T(e.ko)) : e.ko;
const koJa = (ko, ja) => isJa()? {main:ja, ja:true} : {main:ko, sub:ja};   // 일본어 이름이 따로 있는 항목의 보기
const SUBJ = { geo:["지리","var(--c-geo)"], his:["역사","var(--c-his)"], pol:["정치","var(--c-pol)"], eco:["경제","var(--c-eco)"], soc:["현대사회","var(--c-soc)"], all:["통합","var(--ink)"], con:["개념","var(--pt-d)"] };
const FIELD2SUBJ = {"정치":"pol","경제":"eco","현대사회":"soc","역사":"his","지리":"geo"};
const conW = x => 1;

// 통합본 안 「일본 지리」 세부 비중 — 2026-10-04 사용자 요청: 8지방 구분↓, 토도부현 특징·일본 지형↑ (숫자는 서로의 비율)
const JPGEO_W = {"jp-region":1, "jp-pref":2, "jp-feature":3, "jp-capital":1, "jp-land":3};
const SETS = [
  {id:"all", group:"통합본", subj:"all", name:"전 범위 통합", composite:[
      {label:"일본 지리", share:.20, sets:["jp-region","jp-pref","jp-feature","jp-capital","jp-land"], wts:JPGEO_W},
      {label:"세계 지리", share:.15, sets:["g-country","g-capital","g-feature","g-land","g-climate","g-stat"]},
      {label:"일본 연표", share:.15, sets:["jp-his"]},
      {label:"세계 연표", share:.20, sets:["w-pol","w-eco","w-soc","w-his","w-geo"]},
      {label:"개념", share:.30, sets:["c-pol","c-eco","c-soc","c-his","c-geo"]}
    ], pool:()=>[...PREFS, ...JPH, ...(CONFIG.worldChrono? WORLD : []), ...LAND, ...CON, ...CTRY, ...CLIM, ...WLAND, ...WSTAT]},
  // 일본·세계 전체 통합 — 퇴근 미션용, 강사 화면에서만 보임
  {id:"mix-jp", group:"통합본", subj:"geo", name:"일본 전체 통합", teacherOnly:true, composite:[
      {label:"일본 지리", share:.6, sets:["jp-region","jp-pref","jp-feature","jp-capital","jp-land"], wts:JPGEO_W},
      {label:"일본 연표", share:.4, sets:["jp-his"]} ], pool:()=>[...PREFS, ...LAND, ...JPH]},
  {id:"mix-w",  group:"통합본", subj:"geo", name:"세계 전체 통합", teacherOnly:true, composite:[
      {label:"세계 지리", share:.5, sets:["g-country","g-capital","g-feature","g-land","g-climate","g-stat"]},
      {label:"세계 연표", share:.5, sets:["w-pol","w-eco","w-soc","w-his","w-geo"]} ], pool:()=>[...CTRY, ...WLAND, ...CLIM, ...WSTAT, ...(CONFIG.worldChrono? WORLD : [])]},
  {id:"jp-region",  group:"일본 지리", subj:"geo", name:"8지방 구분",     pool:()=>PREFS, w:p=>SW[p.star], kinds:["prefRegion","prefRegion","regionMap"]},
  {id:"jp-pref",    group:"일본 지리", subj:"geo", name:"토도부현",       pool:()=>PREFS, w:p=>SW[p.star], kinds:["mapPref"]},
  {id:"jp-feature", group:"일본 지리", subj:"geo", name:"토도부현 특징",   pool:()=>PREFS.filter(p=>prefClues(p).length), w:p=>SW[p.star], kinds:["prefHint"]},
  {id:"jp-capital", group:"일본 지리", subj:"geo", name:"현청소재지",     pool:()=>PREFS.filter(p=>p.diff), w:p=>1, kinds:["prefCapital","capitalPref","mapCapital"]},   // 현 이름과 현청소재지 이름이 다른 18곳만 (2026-09-30)
  {id:"jp-land",    group:"일본 지리", subj:"geo", name:"일본 지형",           pool:()=>LANDC, w:x=>1, kinds:x=>x.t==="해류" ? ["jpCurrent"] : x.xy ? ["landMap","landMap","landPref","prefLand"] : ["landPref","landPref","prefLand"]},   // 출제 대상 = build/landforms_pick.txt (사용자 지정)
  {id:"g-country",  group:"세계 지리", subj:"geo", name:"나라 위치", pool:()=>CTRY.filter(c=>WPATH[c.iso]), w:c=>c.core?3:1, kinds:["countryMap"]},
  {id:"g-capital",  group:"세계 지리", subj:"geo", name:"수도", pool:()=>CTRY.filter(c=>c.cap && WPATH[c.iso]), w:c=>c.core?3:1, kinds:["countryCapital","capitalCountry"]},
  {id:"g-feature",  group:"세계 지리", subj:"geo", name:"나라의 특징", pool:()=>CFEAT, w:f=>(f.base.core?2:1)/Math.sqrt(f.base.feats?f.base.feats.length:1), uniq:f=>f.iso, size:()=>new Set(CFEAT.map(f=>f.iso)).size, kinds:["countryHint"]},   // 통합본 비중은 나라 수 기준
  {id:"g-land",     group:"세계 지리", subj:"geo", name:"세계 지형", pool:()=>[...WLAND, ...WLL], w:x=>x.t==="해류"||x.t==="해협·운하"?1.5:1, kinds:wlKinds},
  {id:"g-climate",  group:"세계 지리", subj:"geo", name:"기후 그래프", pool:()=>CLIM, w:x=>1, kinds:["climOndo","climHyther","climCity"]},
  {id:"g-stat",     group:"세계 지리", subj:"geo", name:"주요 통계", pool:()=>WSTAT, w:x=>x.kind==="most"?3:(x.cat==="농산물"||x.cat==="에너지 자원"?1.2:1), kinds:wsKinds},
  {id:"jp-his",     group:"일본 연표", subj:"his", name:"일본 관련 연표", pool:()=>JPH, w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-pol", group:"세계 연표", subj:"pol", name:"정치",     pool:()=>WORLD.filter(e=>e.f==="정치"),     w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-eco", group:"세계 연표", subj:"eco", name:"경제",     pool:()=>WORLD.filter(e=>e.f==="경제"),     w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-soc", group:"세계 연표", subj:"soc", name:"현대사회", pool:()=>WORLD.filter(e=>e.f==="현대사회"), w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-his", group:"세계 연표", subj:"his", name:"역사",     pool:()=>WORLD.filter(e=>e.f==="역사"),     w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-geo", group:"세계 연표", subj:"geo", name:"지리",     pool:()=>WORLD.filter(e=>e.f==="지리"),     w:e=>GW[e.g]||1, kinds:"chrono"},
  {id:"w-top", group:"세계 연표", subj:"his", name:"전 과목 S·A 등급", pool:()=>WORLD.filter(e=>e.g==="S"||e.g==="A"), w:e=>GW[e.g], kinds:"chrono"},
  {id:"c-pol", group:"개념", subj:"pol", name:"정치",     pool:()=>CON.filter(x=>x.subj==="정치"),     w:conW, kinds:["concept"]},
  {id:"c-eco", group:"개념", subj:"eco", name:"경제",     pool:()=>CON.filter(x=>x.subj==="경제"),     w:conW, kinds:["concept"]},
  {id:"c-soc", group:"개념", subj:"soc", name:"현대사회", pool:()=>CON.filter(x=>x.subj==="현대사회"), w:conW, kinds:["concept"]},
  {id:"c-his", group:"개념", subj:"his", name:"역사",     pool:()=>CON.filter(x=>x.subj==="역사"),     w:conW, kinds:["concept"]},
  {id:"c-geo", group:"개념", subj:"geo", name:"지리",     pool:()=>CON.filter(x=>x.subj==="지리"),     w:conW, kinds:["concept"]},
  {id:"c-all", group:"개념", subj:"con", name:"전 과목",  pool:()=>CON, w:conW, kinds:["concept"]},
];
if(!CONFIG.worldChrono){   // 세계 연표: 준비 중 — 범위 선택에서 막고 통합본에서도 뺌(나머지 비율로 다시 나눔)
  SETS.forEach(s=>{ if(s.group==="세계 연표") s.soon="준비 중"; });
  SETS.filter(x=>x.composite).forEach(c=>{ c.composite=c.composite.filter(p=>p.label!=="세계 연표");
    const t=c.composite.reduce((a,p)=>a+p.share,0); c.composite.forEach(p=>p.share=p.share/t); });
}
// 맞춤 범위 (2026-10-06): 강사가 여러 범위를 고르면 id를 쉼표로 이어 붙임 (예: "g-country,c-soc") → 같은 비율로 섞는 통합 세트를 그때그때 만든다
const CUSTOM = {};
// 선지가 일본 지명(지방·도시·강·해류·공업지대·구조선 등)인 개념 문항
const JP_PLACE_Q = new Set("2017-1-Q01 2017-2-Q20 2018-1-Q02 2019-1-Q22 2020-2-Q22 2021-1-Q15 2021-2-Q03 2023-1-Q36 2023-2-Q37 2024-1-Q03 2024-2-Q05 2025-1-Q02 2025-1-Q21 2026-1-Q03 2026-2-Q23".split(" "));
function customSet(ids){
  const subs = SETS.filter(x=>ids.includes(x.id) && !x.soon);   // 순서는 목록 순서로 고정 (암호·기록이 같은 세트로 묶이게)
  if(subs.length<=1) return subs[0] || SETS[0];
  const key = subs.map(x=>x.id).join(",");
  if(CUSTOM[key]) return CUSTOM[key];
  const k = subs.length, parts = [];
  subs.forEach(x=>{ if(x.composite) x.composite.forEach(pt=>parts.push({...pt, share:pt.share/k}));
                    else parts.push({label:x.group, chip:mname(x), share:1/k, sets:[x.id]}); });
  const subj = subs.every(x=>x.subj===subs[0].subj) ? subs[0].subj : "all";
  return CUSTOM[key] = {id:key, group:"맞춤", subj, custom:true, name:subs.map(x=>x.composite? x.name : mname(x)).join(" + "),
    full:subs.map(x=>setLabel(x)).join(" + "), composite:parts, pool:()=>subs.flatMap(x=>x.pool())};
}
const RV_MAX = 20;
function rvOwner(id){   // 문항 번호 → { it, sid }  (퀴즈기록 「틀린문항」의 번호)
  const byId = (list) => list.find(x=>x.id===id);
  let it;
  if(/^P\d{2}$/.test(id)){ it=PREFS[+id.slice(1)-1]; return it? {it, sid:"jp-pref"} : null; }
  if((it=byId(CON))) return {it, sid:"c-all"};
  if((it=byId(LAND))) return LANDC.includes(it)? {it, sid:"jp-land"} : null;
  if((it=byId(JPH))) return {it, sid:"jp-his"};
  if((it=byId(WORLD))) return {it, sid:{"정치":"w-pol","경제":"w-eco","현대사회":"w-soc","역사":"w-his","지리":"w-geo"}[it.f]||"w-his"};
  if((it=byId(CFEAT))) return {it, sid:"g-feature"};
  if((it=byId(CTRY))) return WPATH[it.iso]? {it, sid:"g-country"} : null;
  if((it=byId(CLIM))) return {it, sid:"g-climate"};
  if((it=byId(WLAND))||(it=byId(WLL))) return {it, sid:"g-land"};
  if((it=byId(WSTAT))) return {it, sid:"g-stat"};
  return null;
}
function rvSet(id){
  const list = String(id).slice(3).split("~").map(rvOwner).filter(Boolean).slice(0, RV_MAX);
  const key = "rv:"+list.map(x=>itemId("",x.it)).join("~");
  return {id:key, group:"복습", subj:"all", name:"내 오답 복습", review:list, pool:()=>list.map(x=>x.it)};
}
const setById = id => String(id||"").startsWith("rv:") ? rvSet(id) : String(id||"").includes(",") ? customSet(String(id).split(",")) : (SETS.find(s=>s.id===id) || SETS[0]);
// 범위 목록 묶음 (화면 표시용). group 은 영역(분석·출제 비율용) 그대로 둠
const MENU = [
  {menu:"통합본", ids:["all"]},
  {menu:"일본", ids:["mix-jp","jp-region","jp-pref","jp-feature","jp-capital","jp-land"]},
  {menu:"세계", ids:["mix-w","g-country","g-capital","g-feature","g-land","g-climate","g-stat"]},
  {menu:"연표", ids:["jp-his","w-pol","w-eco","w-soc","w-his","w-geo","w-top"]},
  {menu:"개념", ids:["c-pol","c-eco","c-soc","c-his","c-geo","c-all"]},
];
const MNAME = {"jp-his":"일본 연표", "w-pol":"세계 연표 · 정치", "w-eco":"세계 연표 · 경제", "w-soc":"세계 연표 · 현대사회", "w-his":"세계 연표 · 역사", "w-geo":"세계 연표 · 지리", "w-top":"세계 연표 · S·A 등급"};
const mname = s => MNAME[s.id] || s.name;
const menuList = pred => MENU.map(m=>({menu:m.menu, sets:m.ids.map(id=>SETS.find(x=>x.id===id)).filter(x=>x && pred(x))})).filter(m=>m.sets.length);
// 이름: 완성된 한글(또는 영문) 2~20자만 — 「.」 「기ㅁ현수」처럼 잘못 친 이름은 시작 버튼이 안 눌림
// 이름: 한글 2~5글자, 실제 성씨로 시작 (2026-10-01 — 「깅이이」「.」 같은 이름 막기)
const SUR1 = "김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부봉승호태빈곡계견간",
      SUR2 = ["남궁","황보","제갈","선우","독고","사공","서문","동방"];
const okName = v => { v = String(v||""); if(!/^[가-힣]{2,5}$/.test(v)) return false; return SUR2.some(x=>v.startsWith(x) && v.length>=3) || SUR1.includes(v[0]); };
const nameMsg = v => !v ? "이름을 먼저 입력하세요" : /\s/.test(v) ? "띄어쓰기 없이 써 주세요 (예: 김하늘)" : !/^[가-힣]+$/.test(v) ? "한글로 써 주세요 (예: 김하늘)" : "성과 이름을 정확히 써 주세요 (예: 김하늘)";
const okSet = id => { const ok = String(id||"").split(",").filter(x=>{ const s=SETS.find(y=>y.id===x); return s && !s.soon; }); return ok.length? ok.join(",") : "all"; };
const PRAC_SETS = () => SETS.filter(x=>!x.soon && !x.teacherOnly);   // 학생 혼자 연습 목록
const okPrac = id => { const s=SETS.find(x=>x.id===id); return s && !s.soon && !s.teacherOnly ? id : PRAC_SETS()[0].id; };
const setLabel = s => s.review ? "복습 · 내 오답" : s.custom ? "맞춤 · "+s.full : s.composite ? (s.id==="all" ? "통합본" : "통합본 · "+s.name) : s.group+" · "+s.name;

/* ───────── 지도 ───────── */
const M = D.jpmap;
function mapSVG(hl, opts={}){
  const set = new Set(hl);
  let paths = "";
  M.paths.forEach((p,i)=>{ paths += `<path d="${p.d}"${set.has(i+1)?' class="hl"':''}/>`; });
  let rings = "";
  if(opts.ring !== false && hl.length===1){ const p=M.paths[hl[0]-1]; rings = `<circle class="ring" cx="${p.cx}" cy="${p.cy}" r="16"/>`; }
  const b=M.inset;
  return `<svg viewBox="${M.vb}" role="img" aria-label="일본 지도"><rect class="inset" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="4"/>${paths}${rings}</svg>`;
}

/* ───────── 세계지도 · 지형 지도 · 기후 그래프 (직접 그림) ───────── */
/* worldSVG → 아래 gmap 으로 옮김 (위선·경선 격자 지도) */
function landSVG(x){
  const xs=x.xy.map(p=>p[0]), ys=x.xy.map(p=>p[1]);
  const bx0=Math.min(...xs), bx1=Math.max(...xs), by0=Math.min(...ys), by1=Math.max(...ys);
  let w=Math.max(bx1-bx0+90, 170), h=Math.max(by1-by0+90, 150); if(w<h*1.15) w=h*1.15; else h=w/1.15;
  const [,,VW,VH]=M.vb.split(" ").map(Number);
  let vx=Math.max(0,Math.min(VW-w,(bx0+bx1)/2-w/2)), vy=Math.max(0,Math.min(VH-h,(by0+by1)/2-h/2));
  if(w>VW){ vx=0; } if(h>VH){ vy=0; }
  const u=w/170;
  let paths=""; M.paths.forEach((p,i)=>{ if(i<46) paths+=`<path d="${p.d}"/>`; });
  const feat = x.xy.length>1
    ? `<polyline class="feat-line" points="${x.xy.map(p=>p.join(",")).join(" ")}" stroke-width="${(3.2*u).toFixed(1)}"/>`
    : `<circle class="ring" cx="${x.xy[0][0]}" cy="${x.xy[0][1]}" r="${(9*u).toFixed(1)}"/><circle class="feat-pt" cx="${x.xy[0][0]}" cy="${x.xy[0][1]}" r="${(4*u).toFixed(1)}" stroke-width="${(1.2*u).toFixed(1)}"/>`;
  return `<svg class="jzoom" viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" role="img" aria-label="일본 지도 확대"><rect class="sea" x="${vx-5}" y="${vy-5}" width="${w+10}" height="${h+10}"/><g stroke-width="${(0.9*u).toFixed(2)}">${paths}</g>${feat}</svg>`;
}
const T_MIN=-30, T_MAX=40, P_MAX=600;
const LOCK_SEC=10;   // 세 번 연속 틀렸을 때 「확인했어요」가 잠기는 시간(초)
function climSVG(st, mode){
  const L=38, R=282, T=20, B=188, H=B-T;   // 눈금 글자를 키워서 여백을 조금 넓힘 (2026-11-30 QA 32)
  const ty = t => B - (t-T_MIN)/(T_MAX-T_MIN)*H;
  let g = "";
  for(let t=T_MIN; t<=T_MAX; t+=10){ g += `<line class="${t===0?'zero':'grid'}" x1="${L}" x2="${R}" y1="${ty(t)}" y2="${ty(t)}"/><text x="${L-5}" y="${ty(t)+4}" text-anchor="end">${t}</text>`; }
  if(mode==="ondo"){
    const mw=(R-L)/12, py = p => B - p/P_MAX*H;
    for(let p=0; p<=P_MAX; p+=100) g += `<text x="${R+5}" y="${py(p)+4}">${p}</text>`;
    let bars="", pts=[];
    for(let m=0;m<12;m++){
      const x=L+mw*m+mw/2;
      if(st.p){ const v=Math.min(st.p[m],P_MAX); bars += `<rect class="pbar" x="${(x-mw*0.32).toFixed(1)}" y="${py(v).toFixed(1)}" width="${(mw*0.64).toFixed(1)}" height="${(B-py(v)).toFixed(1)}"/>`; }
      pts.push([x, ty(st.t[m])]);
      g += `<text x="${x}" y="${B+14}" text-anchor="middle">${m+1}</text>`;
    }
    const line = `<polyline class="tline" points="${pts.map(p=>p.map(v=>v.toFixed(1)).join(",")).join(" ")}"/>` + pts.map(p=>`<circle class="tdot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.8"/>`).join("");
    return `<svg class="clim" viewBox="0 0 320 222" role="img" aria-label="기후 그래프"><text x="${L-4}" y="${T-8}" text-anchor="end">℃</text><text x="${R+4}" y="${T-8}">mm</text><text x="${(L+R)/2}" y="${B+29}" text-anchor="middle">${LX("월","月")}</text>${g}<line class="ax" x1="${L}" x2="${R}" y1="${B}" y2="${B}"/>${bars}${line}${st.p?"":`<text x="${(L+R)/2}" y="${T+14}" text-anchor="middle">${LX("강수량 관측 없음","降水量の観測なし")}</text>`}</svg>`;
  }
  // 하이더그래프: 가로 강수량, 세로 기온
  const px = p => L + Math.min(p,P_MAX)/P_MAX*(R-L);
  for(let p=0; p<=P_MAX; p+=100) g += `<line class="grid" x1="${px(p)}" x2="${px(p)}" y1="${T}" y2="${B}"/><text x="${px(p)}" y="${B+14}" text-anchor="middle">${p}</text>`;
  const pts = st.t.map((t,m)=>[px(st.p[m]), ty(t)]);
  const lab = [0,6].map(m=>`<text class="mlab" x="${(pts[m][0]+5).toFixed(1)}" y="${(pts[m][1]-4).toFixed(1)}">${m+1}${LX("월","月")}</text>`).join("");
  return `<svg class="clim" viewBox="0 0 320 222" role="img" aria-label="하이더그래프"><text x="${L-4}" y="${T-8}" text-anchor="end">℃</text><text x="${(L+R)/2}" y="${B+29}" text-anchor="middle">${LX("강수량(mm)","降水量(mm)")}</text>${g}<line class="ax" x1="${L}" x2="${R}" y1="${B}" y2="${B}"/><polygon class="hline" points="${pts.map(p=>p.map(v=>v.toFixed(1)).join(",")).join(" ")}"/>${pts.map(p=>`<circle class="hdot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3"/>`).join("")}${lab}</svg>`;
}
const CLIM_CONF = {Af:["Am","Aw","Cfa"], Am:["Af","Aw","Cw"], Aw:["Am","Cw","BS","Af"], BW:["BS","Cs","Aw"], BS:["BW","Cs","Aw","Dw"],
  Cs:["Cfb","BS","Cfa","Cw"], Cfb:["Cfa","Cs","Df"], Cfa:["Cfb","Cw","Df","Cs"], Cw:["Cfa","Aw","Dw"], Df:["Dw","Cfb","ET"], Dw:["Df","Cw","BS"], ET:["EF","Df","Dw"], EF:["ET","Df","Dw"]};
const CLIM_NAME = Object.fromEntries(CLIM.map(c=>[c.k,[c.kn,c.kj]]));
function climWrong(k, r, n=3){ const pref=shuffle(CLIM_CONF[k]||[], r); const rest=shuffle(Object.keys(CLIM_NAME).filter(x=>x!==k && !pref.includes(x)), r); return [...pref,...rest].filter(x=>CLIM_NAME[x]).slice(0,n); }
const climExplain = st => `<b>${esc(st.k)} ${esc(LX(st.kn,st.kj))}</b>${isJa()?"":` <span class="ja muted">${esc(st.kj)}</span>`}<br>${esc(T(st.why))}<br><span class="muted">${esc(T(st.ko))}${st.cn&&st.cn!==st.ko?LX("(","（")+esc(T(st.cn))+LX(")","）"):""} · ${LX("기상청 세계 평년값(1991–2020)","気象庁 世界の平年値（1991～2020年）")}${st.st?` · ${esc(T(st.st))}${LX(" 관측소","観測所")}`:""}</span>`;
function nearCountries(c, n, pred=()=>true, r=Math.random){   // r: 문항 시드 (서버 채점에서 같은 문제가 나오게)
  const t=WPATH[c.iso]; if(!t) return shuffle(CTRY.filter(x=>x!==c && pred(x)), r).slice(0,n);
  return CTRY.filter(x=>x!==c && WPATH[x.iso] && pred(x)).map(x=>[x, Math.hypot(WPATH[x.iso].c[0]-t.c[0], WPATH[x.iso].c[1]-t.c[1])]).sort((a,b)=>a[1]-b[1]).slice(0,n).map(a=>a[0]);
}
const ctryLabel = c => koJa(c.ko, c.ja);
const josa = (w, a, b) => { const ch=w.charCodeAt(w.length-1); return (ch>=0xAC00 && ch<=0xD7A3 && (ch-0xAC00)%28) ? b : a; };   // 받침 없으면 a, 있으면 b
const ctryExplain = c => `<b>${esc(LX(c.ko,c.ja))}</b>${isJa()?"":` <span class="ja muted">${esc(c.ja)}</span>`}<br>${c.cap?`${LX("수도","首都")} ${esc(T(c.cap))} · `:""}${esc(T(c.reg))}${c.hint?`<br><span class="muted">${esc(T(c.hint))}</span>`:""}`;

/* 단서(지문)와 문제를 나눠 보여 줌 — 시안 C(2026-11-30): 번호 단서 → 점선 → Q 배지 + 문제. 단서가 하나면 번호 없이 */
const passageHTML = q => `<div class="psg${q.pass.length>1?"":" one"}">${q.pass.map((t,i)=>`<div>${q.pass.length>1?`<i>${i+1}</i>`:""}<span>${t}</span></div>`).join("")}</div><div class="qw"><i aria-hidden="true">Q</i><span>${q.subPrompt}</span></div>`;

/* ───────── 문항 생성 ───────── */
const prefLabel = p => isJa()? {main:p.ja, ja:true} : {main:p.ja, sub:p.ko, ja:true};
const capLabel  = p => isJa()? {main:p.cja, ja:true} : {main:p.cja, sub:p.cko, ja:true};
const landLabel = y => isJa()? {main:y.ja, ja:true} : {main:y.ja, sub:y.ko, ja:true};
const regLabel = i => isJa()? {main:REG[i].ja, ja:true} : {main:REG[i].ja, sub:REG[i].ko, ja:true};
const prefExplain = p => isJa()
  ? `<b class="ja">${esc(p.ja)}</b> · 県庁所在地 <b class="ja">${esc(p.cja)}</b> · ${esc(REG[p.r].ja)}<br><span class="muted">${esc(T(p.kw))}</span>`
  : `<b class="ja">${esc(p.ja)}</b>(${esc(p.ko)}) · 현청소재지 <b class="ja">${esc(p.cja)}</b>(${esc(p.cko)}) · ${esc(REG[p.r].ko)}<br><span class="muted">${esc(p.kw)}</span>`;
function prefDistractors(p, r, n=3, pred=()=>true, exclude=[]){
  const ex=new Set([p.n, ...exclude]);
  const same = shuffle(PREFS.filter(q=>!ex.has(q.n) && q.r===p.r && pred(q)), r);
  const near = shuffle(PREFS.filter(q=>!ex.has(q.n) && Math.abs(q.r-p.r)===1 && pred(q)), r);
  const rest = shuffle(PREFS.filter(q=>!ex.has(q.n) && pred(q)), r);
  const out=[]; for(const q of [...same,...near,...rest]){ if(out.length>=n) break; if(!out.includes(q)) out.push(q); }
  return out;
}
function mk(correct, wrongs, r, labelFn){
  const all = shuffle([correct, ...wrongs], r);
  return { choices: all.map(labelFn), answer: all.indexOf(correct) };
}
const yr = y => `<span style="font-family:var(--f-mono)">${y}</span>`;
const prefByN = n => PREFS[n-1];
// 도도부현 특징: 자료집 키워드 중 그 현 이름이 들어 있지 않은 항목만 단서로 씀
function prefStem(p){ return [p.ja.replace(/[都道府県]$/,""), p.ko.replace(/(현|부|도)$/,"")]; }
function prefClues(p){   // 현 이름이 들어간 부분은 ○○로 가림 (예: 「교토 의정서」 → 「○○ 의정서」)
  const [sj, sk] = prefStem(p);
  return p.kw.split(" / ").map(c=>c.trim()).filter(Boolean).map(c=>c.split(sj).join("○○").split(sk).join("○○"));
}
const prefCluesShow = p => { if(!isJa()) return prefClues(p); const st=p.ja.replace(/[都道府県]$/,""); return T(p.kw).split(" / ").map(c=>c.trim()).filter(Boolean).map(c=>c.split(st).join("○○")); };
const CLUE_AVOID = {8:[11,12], 11:[8,12,14], 29:[25,26,28], 30:[22,38], 38:[22,30], 45:[46]};   // 근교농업·베드타운·귤·축산처럼 이웃 현에도 해당되는 단서
function clueConflict(p, q){   // 단서가 다른 현 키워드에도 있으면 오답 후보에서 뺌
  if((CLUE_AVOID[p.n]||[]).includes(q.n)) return true;
  return prefClues(p).some(c=>{ const key=c.replace(/\(.*?\)/g,"").replace(/○○/g,"").trim().slice(0,6); return key.length>=1 && q.kw.includes(key); });
}


/* ── 세계 자연지리 · 통계 ── */
function wlKinds(x){
  if(x.t==="위경도") return ["llRead","llPick","llName"];
  const k=[]; if(x.xy) k.push("wlMap","wlMap");
  if(x.t==="산맥"){ if(x.belt) k.push("wlBelt"); k.push("wlCont"); }
  else if(x.t==="고원·평원") k.push("wlCont");
  else if(x.t==="하천") k.push("wlMouth","wlClue");
  else if(x.t==="해협·운하") k.push("wlLink","wlClue");
  else if(x.t==="해류") k.push("wlCurClue","wlWarm");
  else k.push("wlClue");
  return k.filter(kd=>kd!=="wlClue" || wlClues(x).length);
}
function wsKinds(x){
  if(x.kind==="most") return ["stMost"];
  const k=["stTop","stTop","stNotIn"];
  if(WSTAT.filter(y=>y.kind==="rank" && y.cat===x.cat && y.meas===x.meas).length>=4) k.push("stWhich","stWhich");
  return k;
}
const WL_SUFFIX = /(강|반도|섬|제도|해협|운하|해류|산맥|고원|고지|만|해)$/;
function wlStems(x){ const names=[x.ko.replace(/\(.*?\)/g,""), ...(x.ko.match(/\((.*?)\)/)||[]).slice(1), ...(x.stem||[])];
  return names.flatMap(n=>n.split("·")).map(n=>n.trim().replace(WL_SUFFIX,"").trim()).filter(n=>n.length>=2); }
function wlClues(x){
  const parts=[...(x.where? x.where.split(" · "):[]), ...(x.note? x.note.split(" · "):[])].map(t=>t.trim()).filter(Boolean);
  const st=wlStems(x); return parts.filter(t=>!st.some(z=>t.includes(z)));
}
function wlConflict(x, y){
  const cx=wlClues(x).join(" "), cy=[y.where||"", y.note||""].join(" ");
  if(wlStems(y).some(z=>cx.includes(z))) return true;
  return wlClues(x).some(t=>{ const k=t.replace(/[「」()·\s]/g,"").slice(0,4); return k.length>=3 && cy.replace(/[「」()·\s]/g,"").includes(k); });
}
function wlPick(x, r, pred, n=3){
  const same=shuffle(WLAND.filter(y=>y!==x && y.t===x.t && pred(y)), r);
  return same.slice(0,n);
}
const wlLabel = y => ({main:T(y.ko), ja:isJa()});
/** 화면에 보일 단서: 어떤 조각을 쓸지는 한국어로 고르고(wlClues 와 같은 기준) 같은 자리의 일본어 조각을 냄 */
function wlCluesShow(x){
  if(!isJa()) return wlClues(x);
  const split=f=>[...(x.where? f(x.where).split(" · "):[]), ...(x.note? f(x.note).split(" · "):[])].map(t=>t.trim()).filter(Boolean);
  const ko=split(v=>v), ja=split(T), st=wlStems(x);
  if(ko.length!==ja.length) return ja;
  return ja.filter((t,i)=>!st.some(z=>ko[i].includes(z)));
}
function wlExplain(x){
  const bits=[];
  if(x.cont) bits.push(T(x.cont)); if(x.belt) bits.push(T(x.belt)); if(x.where) bits.push(T(x.where));
  if(x.mouth) bits.push(LX("하구: ","河口：")+T(x.mouth)); if(x.link) bits.push(T(x.link)); if(x.t==="해류") bits.push(x.warm?LX("난류","暖流"):LX("한류","寒流"));
  return `<b>${esc(T(x.ko))}</b> — ${esc(T(x.t))}${bits.length?" · "+bits.map(esc).join(" · "):""}${x.note?`<br><span class="muted">${esc(T(x.note))}</span>`:""}`;
}
/* 위경도 문항: 세계지도와 같은 Equal Earth 도법(build/geo/make_world.py)으로 위선·경선을 그림 */
const EE = (()=>{ const A1=1.340264, A2=-0.081106, A3=0.000893, A4=0.003796, M=Math.sqrt(3)/2;
  const f=(lon,lat)=>{ const l=lon*Math.PI/180, th=Math.asin(M*Math.sin(lat*Math.PI/180)), t2=th*th, t6=t2*t2*t2;
    return [2*Math.sqrt(3)*l*Math.cos(th)/(3*(9*A4*t6*t2+7*A3*t6+3*A2*t2+A1)), th*(A1+A2*t2+t6*(A3+A4*t2))]; };
  const S=500/f(180,0)[0]; return (lon,lat)=>{ const [x,y]=f(lon,lat); return [x*S, -y*S]; }; })();
const llLat = v => v===0 ? LX("적도(0°)","赤道（0°）") : `${v>0?LX("북위","北緯"):LX("남위","南緯")} ${Math.abs(v)}°`;
const llLon = v => v===0 ? LX("경도 0°","経度0°") : Math.abs(v)===180 ? LX("경도 180°","経度180°") : `${v>0?LX("동경","東経"):LX("서경","西経")} ${Math.abs(v)}°`;
const llTxt = (la,lo) => `${llLat(la)} · ${llLon(lo)}`;
const llTag = (v,ns) => v===0 ? "0°" : Math.abs(v)===180 ? "180°" : `${Math.abs(v)}°${ns? (v>0?"N":"S") : (v>0?"E":"W")}`;
// 세계지도 path(Equal Earth 좌표)를 위경도로 되돌려 둠 → 위경도 문항은 경선이 수직인 직교 격자 지도로 그림
function llNeighbors(x, r){   // 오답 후보: 한 칸씩 어긋난 교점 + 남북·동서 반구 바꾸기
  const st=x.step, c=[];
  const add=(la,lo)=>{ if(la<-85||la>85||lo<-180||lo>180) return; if(la===x.lat&&lo===x.lon) return; if(!c.some(p=>p[0]===la&&p[1]===lo)) c.push([la,lo]); };
  const flip=[]; if(x.lat!==0) flip.push([-x.lat,x.lon]); if(x.lon!==0 && Math.abs(x.lon)!==180) flip.push([x.lat,-x.lon]);
  const near=shuffle([[x.lat+st,x.lon],[x.lat-st,x.lon],[x.lat,x.lon+st],[x.lat,x.lon-st],[x.lat+st,x.lon+st],[x.lat-st,x.lon-st],[x.lat+st,x.lon-st],[x.lat-st,x.lon+st]], r);
  shuffle(flip, r).slice(0,1).forEach(p=>add(...p)); near.forEach(p=>add(...p));
  return c;
}
// ── 위선·경선 격자 지도 (2026-10-06) ──
// 세계지도 path는 Equal Earth 좌표라 위경도로 되돌린 뒤(invEE) 경선이 수직인 직교 격자(정거 원통, 경도 축척 cos(중앙 위도))로 다시 그림.
// 나라 위치·수도·세계 지형·위경도 문항이 모두 이 지도를 씀 → 어떤 지도 문제든 위도·경도를 같이 읽을 수 있게.
const invEE = (()=>{ const A1=1.340264, A2=-0.081106, A3=0.000893, A4=0.003796, M=Math.sqrt(3)/2;
  const fy=t=>{ const t2=t*t, t6=t2*t2*t2; return t*(A1+A2*t2+t6*(A3+A4*t2)); };
  const k = -EE(0,10)[1] / fy(Math.asin(M*Math.sin(10*Math.PI/180)));
  return (X,Y)=>{ const y=-Y; let th=0;
    for(let n=0;n<12;n++){ const t2=th*th, t6=t2*t2*t2; th -= (k*th*(A1+A2*t2+t6*(A3+A4*t2))-y)/(k*(A1+3*A2*t2+t6*(7*A3+9*A4*t2))); }
    const t2=th*th, t6=t2*t2*t2;
    return [X/k*3*(9*A4*t6*t2+7*A3*t6+3*A2*t2+A1)/(2*Math.sqrt(3)*Math.cos(th))*180/Math.PI, Math.asin(Math.sin(th)/M)*180/Math.PI]; }; })();
let WGEO = null;
function llGeo(){   // 나라별 위경도 링 + 경계 상자 (처음 한 번만 계산, 약 50ms)
  if(WGEO) return WGEO;
  WGEO = WM.paths.map(p=>{
    const rings=[]; let b=[999,999,-999,-999], big=null, bigA=-1;
    for(const seg of p.d.split("M").filter(Boolean)){
      const nums=(seg.replace(/z/g,"").match(/-?\d*\.?\d+/g)||[]).map(Number); if(nums.length<4) continue;
      let X=nums[0], Y=nums[1]; const ring=[invEE(X,Y)];
      for(let q=2;q+1<nums.length;q+=2){ X+=nums[q]; Y+=nums[q+1]; ring.push(invEE(X,Y)); }
      const rb=[999,999,-999,-999]; ring.forEach(([lo,la])=>{ rb[0]=Math.min(rb[0],lo); rb[1]=Math.min(rb[1],la); rb[2]=Math.max(rb[2],lo); rb[3]=Math.max(rb[3],la); });
      b=[Math.min(b[0],rb[0]),Math.min(b[1],rb[1]),Math.max(b[2],rb[2]),Math.max(b[3],rb[3])];
      const ar=(rb[2]-rb[0])*(rb[3]-rb[1]); if(ar>bigA){ bigA=ar; big=rb; }
      rings.push(ring);
    }
    return {id:p.id, rings, b, big};
  });
  return WGEO;
}
const autoStep = span => [15,30,45].find(s=>span/s<=5) || 90;   // 학생은 15° 간격만 알면 됨 → 격자는 15°의 배수만
// o: {view:[남,북,서,동], step?, hl:iso, lines:[[[lon,lat]...]], arrows, pts:[{lat,lon,lab,ring}], small:[lon,lat]}
function gmap(o){
  let [s0,n0,w0,e0]=o.view;
  s0=Math.max(-80,s0); n0=Math.min(84,n0); w0=Math.max(-180,w0); e0=Math.min(180,e0);
  const lat0=(s0+n0)/2, lon0=(w0+e0)/2, cs=Math.max(0.2, Math.cos(lat0*Math.PI/180));
  const st=o.step || autoStep(n0-s0);
  const P=(lo,la)=>[(lo-lon0)*cs, -la];
  let x0=(w0-lon0)*cs, y0=-n0, w=(e0-w0)*cs, h=n0-s0;
  if(w<h*1.3){ x0-=(h*1.3-w)/2; w=h*1.3; } else { y0-=(w/1.3-h)/2; h=w/1.3; }
  const vx=x0, vy=y0, u=w/300;
  const lonL=lon0+vx/cs, lonR=lon0+(vx+w)/cs, latT=-vy, latB=-(vy+h);
  let paths="";
  for(const g of llGeo()){ const b=g.b; if(b[2] < lonL-2 || b[0] > lonR+2 || b[3] < latB-2 || b[1] > latT+2) continue;
    let d=""; for(const r of g.rings){ d += r.map((pt,k)=>{ const [X,Y]=P(pt[0],pt[1]); return (k?"L":"M")+X.toFixed(2)+" "+Y.toFixed(2); }).join("")+"Z"; }
    paths+=`<path d="${d}"${o.hl&&g.id===o.hl?' class="hl"':''}/>`; }
  let grid="", labs="";
  const fs=w/24;
  // 경도 간격: 지정이 없으면 라벨(w/30 크기)이 겹치지 않는 가장 촘촘한 값
  const stL = o.step || [15,30,45,90].find(z=>z*cs >= (w/30)*4.2 && (lonR-lonL)/z <= 9) || 90;
  const fsLon=Math.max(w/48, Math.min(w/30, stL*cs/4.0));
  const lonEvery=Math.max(1, Math.ceil(fsLon*4.0/(stL*cs))), latEvery=Math.max(1, Math.ceil(fs*1.6/st));
  const sw=`style="stroke-width:${(w/150).toFixed(2)}"`;
  for(let la=Math.ceil(latB/st)*st; la<=latT; la+=st){
    const yy=-la; grid+=`<line class="llg${la===0&&!o.bare?" eq":""}" x1="${vx}" x2="${vx+w}" y1="${yy}" y2="${yy}"/>`;
    if(!o.bare && Math.round(la/st)%latEvery===0 && yy>vy+h*0.06 && yy<vy+h*0.92) labs+=`<text class="lll" ${sw} x="${(vx+w*0.012).toFixed(2)}" y="${(yy-w*0.008).toFixed(2)}" font-size="${fs.toFixed(2)}">${llTag(la,true)}</text>`;
  }
  const nlon = v => v>180 ? v-360 : v<-180 ? v+360 : v;   // 날짜변경선 너머 표기
  for(let lo=Math.ceil(lonL/stL)*stL; lo<=lonR; lo+=stL){
    const xx=(lo-lon0)*cs; grid+=`<line class="llg${lo===0&&!o.bare?" eq":""}" x1="${xx}" x2="${xx}" y1="${vy}" y2="${vy+h}"/>`;
    if(!o.bare && Math.round(lo/stL)%lonEvery===0 && xx>vx+w*0.08 && xx<vx+w*0.95) labs+=`<text class="lll" ${sw} text-anchor="middle" x="${xx.toFixed(2)}" y="${(vy+h-w*0.012).toFixed(2)}" font-size="${fsLon.toFixed(2)}">${llTag(nlon(lo),false)}</text>`;
  }
  let feat="";
  (o.lines||[]).forEach(l=>{ const q=l.map(([lo,la])=>P(lo,la));
    if(q.length>1){ feat+=`<polyline class="feat-line" points="${q.map(p=>p.map(v=>v.toFixed(2)).join(",")).join(" ")}" style="stroke-width:${(3*u).toFixed(2)}"/>`;
      if(o.arrows){ const [ax,ay]=q[q.length-2], [bx,by]=q[q.length-1]; const a=Math.atan2(by-ay,bx-ax), L=16*u, W=8*u;
        const p1=[bx+Math.cos(a)*L*0.4, by+Math.sin(a)*L*0.4], p2=[bx-Math.cos(a)*L*0.6+Math.cos(a+Math.PI/2)*W, by-Math.sin(a)*L*0.6+Math.sin(a+Math.PI/2)*W], p3=[bx-Math.cos(a)*L*0.6-Math.cos(a+Math.PI/2)*W, by-Math.sin(a)*L*0.6-Math.sin(a+Math.PI/2)*W];
        feat+=`<path class="feat-head" style="stroke:none" d="M${p1.map(v=>v.toFixed(2)).join(" ")}L${p2.map(v=>v.toFixed(2)).join(" ")}L${p3.map(v=>v.toFixed(2)).join(" ")}Z"/>`; } }
    else { const [px,py]=q[0]; feat+=`<circle class="ring" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${(11*u).toFixed(2)}" style="stroke-width:${(2*u).toFixed(2)}"/><circle class="feat-pt" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${(4.5*u).toFixed(2)}" style="stroke-width:${(1.3*u).toFixed(2)}"/>`; } });
  if(o.small){ const [px,py]=P(...o.small); feat+=`<circle class="ring" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${(w*0.045).toFixed(2)}" style="stroke-width:${(w/160).toFixed(2)}"/>`; }
  (o.pts||[]).forEach(q=>{ const [px,py]=P(q.lon,q.lat);
    feat += `${q.ring?`<circle class="ring" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${(9*u).toFixed(2)}" style="stroke-width:${(2*u).toFixed(2)}"/>`:""}<circle class="feat-pt" cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${(4.5*u).toFixed(2)}" style="stroke-width:${(1.3*u).toFixed(2)}"/>`
      + (q.lab? `<g class="llab"><rect style="stroke-width:${(0.8*u).toFixed(2)}" x="${(px+6*u).toFixed(2)}" y="${(py-19*u).toFixed(2)}" width="${(17*u).toFixed(2)}" height="${(17*u).toFixed(2)}" rx="${(4*u).toFixed(2)}"/><text x="${(px+14.5*u).toFixed(2)}" y="${(py-6.3*u).toFixed(2)}" text-anchor="middle" font-size="${(12.5*u).toFixed(2)}">${q.lab}</text></g>` : ""); });
  return `<svg class="wmap wfeat llmap" data-every="${lonEvery},${latEvery}" viewBox="${vx.toFixed(2)} ${vy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" role="img" aria-label="위선·경선이 그려진 세계 지도"><rect class="sea" x="${vx-1}" y="${vy-1}" width="${w+2}" height="${h+2}"/><g class="lland" style="stroke-width:${(w/320).toFixed(3)}">${paths}</g><g style="stroke-width:${(w/420).toFixed(3)}">${grid}</g>${feat}${labs}</svg>`;   // 눈금 글자는 맨 위
}
const llSVG = (x, pts, bare) => gmap({view:x.view, step:x.step, pts, bare});   // bare: 문제 화면용 — 눈금 숫자 없이 선만
// 위경도를 묻는 개념(기출) 문항 — 답한 뒤 격자 지도로 확인 (글로도·지도로도 알도록)
const CMAP = {
  "2018-1-Q21": {view:[50,72,0,45], hl:"246"},                                                        // 핀란드: 북위·동경
  "2019-2-Q20": {view:[30,48,125,150], step:15, pts:[{lat:43.06, lon:141.35, ring:true}]},              // 삿포로 북위 약 43°
  "2021-2-Q20": {view:[10,35,30,65], step:15, lines:[[[45,10],[45,35]],[[30,25],[65,25]]]},             // 동경 45°·북위 25° → 아라비아 반도
  "2023-2-Q03": {view:[50,70,0,30], step:15, pts:[{lat:59.33, lon:18.07, ring:true}]},                 // 스톡홀름 북위 약 60°
  "2024-1-Q20": {view:[-40,40,-25,60], step:15, hl:"450"},                                             // 본초 자오선 동쪽·적도 남쪽 → 마다가스카르
  "2024-2-Q01": {view:[40,60,-10,25], step:15, hl:"056", lines:[[[-10,50],[25,50]]]},                    // 북위 50°선 → 벨기에
  "2025-1-Q06": {view:[25,50,-135,-105], step:15, pts:[{lat:37.77, lon:-122.42, ring:true}]},           // 샌프란시스코 서경 약 122°·북위 약 38°
  "2017-2-Q20": {view:[27,47,122,150], step:15, lines:[[[135,30],[135,42]]], pts:[{lat:34.65, lon:135.0}]},   // 동경 135° → 아카시
  "2025-2-Q21": {view:[27,47,122,150], step:15, lines:[[[135,30],[135,42]]], pts:[{lat:34.65, lon:135.0}]},
  "2024-1-Q22": {view:[27,47,122,150], step:15, lines:[[[135,30],[135,42]]], pts:[{lat:34.65, lon:135.0}]},
  "2021-2-Q22": {view:[25,62,-90,15], step:15, pts:[{lat:51.5, lon:0, ring:true},{lat:40.7, lon:-74.0, ring:true}]},   // 런던(0°)·뉴욕(서경 75° 표준시)
};
function worldSVG(iso){   // 나라 위치·수도: 그 나라를 빨갛게 + 주변 + 격자
  const g = llGeo().find(z=>z.id===iso); if(!g) return "";
  const [lo0,la0,lo1,la1]=g.big, cx=(lo0+lo1)/2, cy=(la0+la1)/2;
  const half=Math.max((lo1-lo0)*1.3, (la1-la0)*1.3*1.3, 14);
  const hw=half, hh=half/1.3;
  const small = (lo1-lo0) < 3 && (la1-la0) < 3;
  return gmap({view:[cy-hh, cy+hh, cx-hw, cx+hw], hl:iso, small: small? [cx,cy] : null});
}
function wfeatSVG(x){   // 세계 지형: 산맥·하천·해류 선 / 점 + 격자
  const lines = x.xy.map(l=>l.map(([X,Y])=>invEE(X,Y)));
  const pts=lines.flat(), los=pts.map(p=>p[0]), las=pts.map(p=>p[1]);
  const lo0=Math.min(...los), lo1=Math.max(...los), la0=Math.min(...las), la1=Math.max(...las);
  const cx=(lo0+lo1)/2, cy=(la0+la1)/2, half=Math.max((lo1-lo0)*0.85, (la1-la0)*0.85*1.3, 14), hh=half/1.3;
  return gmap({view:[cy-hh, cy+hh, cx-half, cx+half], lines, arrows:x.t==="해류"});
}
const WS_ALL = () => [...new Set(WSTAT.flatMap(x=>x.ranks||[]))];
function wsOutsiders(x, r, n){
  const inCat=[...new Set(WSTAT.filter(y=>y.cat===x.cat && y.ranks).flatMap(y=>y.ranks))];
  const pool=shuffle(inCat.filter(c=>!x.ranks.includes(c)), r), rest=shuffle(WS_ALL().filter(c=>!x.ranks.includes(c) && !pool.includes(c)), r);
  return [...pool, ...rest].slice(0,n);
}
const circ = i => "①②③④⑤⑥⑦⑧⑨⑩"[i];
function wsExplain(x){
  const tl = l => l.length>1? l.map((c,i)=>`${circ(i)} ${esc(T(c))}`).join(" ") : esc(T(l[0]));
  let h = `<b>${esc(T(x.item))} ${esc(T(x.meas||""))}</b> ${x.ranks.map((c,i)=>`${circ(i)} ${esc(T(c))}`).join(" ")}`;
  for(const [m,l] of Object.entries(x.other||{})) h += `<br><span class="muted">${esc(T(x.item))} ${esc(T(m))}: ${tl(l)}</span>`;
  if(x.note) h += `<br><span class="muted">${esc(T(x.note))}</span>`;
  return h;
}
const wsName = x => !isJa()? x.ko : x.kind==="most" ? T(x.q) : T(x.item)+(x.meas?" "+T(x.meas):"");

const climLabel = x => isJa()? {main:`${x} ${CLIM_NAME[x][1]}`, ja:true} : {main:`${x} ${CLIM_NAME[x][0]}`, sub:CLIM_NAME[x][1]};
const BUILD = {
  /* ── 일본 지리 ── */
  mapPref(p, r){ const c=mk(p, prefDistractors(p,r), r, prefLabel);
    return {...c, tag:LX("지도","地図"), prompt:LX(`지도에 <span style="color:var(--map-hl)">빨간색</span>으로 표시된 곳은?`, `地図中の<span style="color:var(--map-hl)">赤色</span>で示された場所はどこか。`), map:[p.n], explain:prefExplain(p)}; },
  prefRegion(p, r){ const others=shuffle(REG.map((_,i)=>i).filter(i=>i!==p.r), r).sort((a,b)=>Math.abs(a-p.r)-Math.abs(b-p.r)).slice(0,3);
    const c=mk(p.r, others, r, regLabel);
    return {...c, tag:LX("지방 구분","地方区分"), prompt:`<span class="big ja">${esc(p.ja)}</span>${LX("어느 지방에 속할까요?","が属する地方はどれか。")}`, explain:prefExplain(p), mapAfter:[p.n]}; },
  regionMap(p, r){ const ids=PREFS.filter(q=>q.r===p.r).map(q=>q.n);
    const others=shuffle(REG.map((_,i)=>i).filter(i=>i!==p.r), r).slice(0,3);
    const c=mk(p.r, others, r, regLabel);
    return {...c, tag:LX("지방 구분","地方区分"), prompt:LX(`<span style="color:var(--map-hl)">빨간색</span>으로 칠해진 지방은?`, `<span style="color:var(--map-hl)">赤色</span>で塗られた地方はどれか。`), map:ids, ring:false, explain:`<b class="ja">${esc(REG[p.r].ja)}</b> — ${PREFS.filter(q=>q.r===p.r).map(q=>`<span class="ja">${esc(q.ja)}</span>`).join(" · ")}`}; },
  prefCapital(p, r){ const w=prefDistractors(p, r, 3, q=>q.n!==13 && (q.diff||r()<.3)); const c=mk(p, w, r, capLabel);
    return {...c, tag:LX("현청소재지","県庁所在地"), prompt:`<span class="big ja">${esc(p.ja)}</span>${LX("현청소재지는?","の県庁所在地はどれか。")}`, explain:prefExplain(p), mapAfter:[p.n]}; },
  capitalPref(p, r){ const c=mk(p, prefDistractors(p,r), r, prefLabel);
    return {...c, tag:LX("현청소재지","県庁所在地"), prompt:LX(`현청소재지가 <span class="big ja">${esc(p.cja)}</span>인 곳은?`, `県庁所在地が<span class="big ja">${esc(p.cja)}</span>である都道府県はどれか。`), explain:prefExplain(p), mapAfter:[p.n]}; },
  mapCapital(p, r){ const w=prefDistractors(p, r, 3, q=>q.n!==13 && (q.diff||r()<.3)); const c=mk(p, w, r, capLabel);
    return {...c, tag:LX("현청소재지","県庁所在地"), prompt:LX(`<span style="color:var(--map-hl)">빨간색</span>으로 표시된 곳의 현청소재지는?`, `<span style="color:var(--map-hl)">赤色</span>で示された都道府県の県庁所在地はどれか。`), map:[p.n], explain:prefExplain(p)}; },
  prefHint(p, r){
    const clues = prefCluesShow(p);
    const w = prefDistractors(p, r, 3, q=>!clueConflict(p, q));
    const c = mk(p, w, r, prefLabel);
    return {...c, tag:LX("토도부현 특징","都道府県の特徴"), pass:clues.map(esc), prompt:`<span class="qtext">${clues.map(esc).join("<br>")}</span>`, subPrompt:LX("이 설명에 해당하는 토도부현은?","この説明に当てはまる都道府県はどれか。"), explain:prefExplain(p), mapAfter:[p.n]};
  },
  landPref(x, r){
    const p = prefByN(pick(x.p, r));
    const w = prefDistractors(p, r, 3, ()=>true, x.p);
    const c = mk(p, w, r, prefLabel);
    const where = x.p.length>1 ? `<br><span class="muted">${LX("걸쳐 있는 곳","またがる都道府県")}: ${x.p.map(n=>`<span class="ja">${esc(prefByN(n).ja)}</span>`).join(" · ")}</span>` : "";
    return {...c, tag:T(x.t), prompt:`<span class="big ja">${esc(x.ja)}</span>${isJa()?"":`<span class="jaline">${esc(x.ko)}</span>`}${x.p.length>1?LX("이 지나는(걸쳐 있는) 현은?","が通る（またがる）県はどれか。"):LX("이 있는 현은?","がある県はどれか。")}`,
      explain:`<b class="ja">${esc(x.ja)}</b>${isJa()?"":`(${esc(x.ko)})`} — ${esc(T(x.t))} · <span class="ja">${esc(p.ja)}</span>${where}<br><span class="muted">${esc(T(x.note))}</span>`, mapAfter:x.p};
  },
  prefLand(x, r){
    const p = prefByN(pick(x.p, r));
    const others = shuffle(LANDC.filter(y=>y!==x && y.p.length && !y.p.includes(p.n) && y.t===x.t), r);
    const rest = shuffle(LANDC.filter(y=>y!==x && y.p.length && !y.p.includes(p.n)), r);
    const w=[]; for(const y of [...others,...rest]){ if(w.length>=3) break; if(!w.includes(y)) w.push(y); }
    const c = mk(x, w, r, landLabel);
    return {...c, tag:T(x.t), prompt:LX(`다음 중 <span class="big ja">${esc(p.ja)}</span>에 있는 것은?`, `次のうち<span class="big ja">${esc(p.ja)}</span>にあるものはどれか。`),
      explain:`<b class="ja">${esc(x.ja)}</b>${isJa()?"":`(${esc(x.ko)})`} — ${esc(T(x.t))} · <span class="ja">${esc(p.ja)}</span><br><span class="muted">${esc(T(x.note))}</span><br><span class="muted">${w.map(y=>`${esc(y.ja)} → ${y.p.map(n=>esc(prefByN(n).ja)).join("·")}`).join(" / ")}</span>`, mapAfter:[p.n]};
  },

  jpCurrent(x, r){   // 일본 주변 해류 4개 — 설명을 보고 해류 고르기
    const Q = { "黒潮":["일본 열도의 태평양 쪽을 따라 북상하는 난류는?","일본 남쪽 바다를 흐르며 태평양 쪽 연안을 따뜻하게 하는 큰 난류는?"],
                "対馬海流":["동해(일본해) 쪽을 따라 북상하는 난류는?","겨울 계절풍에 수증기를 공급해 동해 쪽 지역에 많은 눈을 내리게 하는 난류는?"],
                "親潮":["일본 열도의 태평양 쪽을 따라 남하하는 한류는?","산리쿠 앞바다에서 구로시오와 만나 좋은 어장(조경)을 만드는 한류는?"],
                "リマン海流":["동해(일본해) 쪽을 따라 남하하는 한류는?","연해주 연안을 따라 남하하는 한류는?"] };
    const QJ = { "黒潮":["日本列島の太平洋側を北上する暖流はどれか。","日本の南の海を流れ、太平洋側の沿岸を暖める大きな暖流はどれか。"],
                 "対馬海流":["日本海側を北上する暖流はどれか。","冬の季節風に水蒸気を供給し、日本海側に多くの雪を降らせる暖流はどれか。"],
                 "親潮":["日本列島の太平洋側を南下する寒流はどれか。","三陸沖で黒潮とぶつかり、好漁場（潮目）をつくる寒流はどれか。"],
                 "リマン海流":["日本海側を南下する寒流はどれか。","沿海州の沿岸を南下する寒流はどれか。"] };
    const all = LAND.filter(y=>y.t==="해류");
    const c = mk(x, all.filter(y=>y!==x), r, landLabel);
    return {...c, tag:LX("해류","海流"), prompt:pick((isJa()?QJ:Q)[x.ja]||[T(x.note)], r),
      explain:`<b class="ja">${esc(x.ja)}</b>${isJa()?"":`(${esc(x.ko)})`} — ${esc(T(x.note))}<br><span class="muted">${LX("난류","暖流")}: 黒潮·対馬海流 / ${LX("한류","寒流")}: 親潮·リマン海流</span>`};
  },
  landMap(x, r){
    const line = x.xy.length>1;
    const fill = shuffle(LANDM.filter(y=>y!==x && y.t!==x.t && (y.xy.length>1)===line), r).sort((a,b)=>(b.t==="산맥")-(a.t==="산맥"));   // 구조선 오답은 산맥부터
    const same = [...shuffle(LANDM.filter(y=>y!==x && y.t===x.t), r), ...fill].slice(0,3);
    const c = mk(x, same, r, landLabel);
    const what = x.xy.length>1 ? `<span style="color:var(--map-hl)">빨간 선</span>으로 표시된 ${esc(x.t)}` : `<span style="color:var(--map-hl)">빨간 점</span>으로 표시된 ${esc(x.t)}`;
    const whatJa = `地図中の<span style="color:var(--map-hl)">${x.xy.length>1?"赤い線":"赤い点"}</span>で示された${esc(T(x.t))}はどれか。`;
    return {...c, tag:T(x.t)+LX(" · 지도"," · 地図"), prompt:LX(`지도에 ${what}${josa(x.t,"는","은")}?`, whatJa), svg:landSVG(x),
      explain:`<b class="ja">${esc(x.ja)}</b>${isJa()?"":`(${esc(x.ko)})`} — ${x.p.map(n=>`<span class="ja">${esc(prefByN(n).ja)}</span>`).join(" · ")}<br><span class="muted">${esc(T(x.note))}</span>`};
  },

  /* ── 세계 지리 ── */
  llRead(x, r){   // 점의 위경도 읽기
    const wr = llNeighbors(x, r).slice(0,3);
    const opts = shuffle([[x.lat,x.lon], ...wr], r);
    return {choices:opts.map(([la,lo])=>({main:llTxt(la,lo)})), answer:opts.findIndex(p=>p[0]===x.lat&&p[1]===x.lon), tag:LX("위도·경도","緯度・経度"),
      prompt:LX(`지도의 <span style="color:var(--map-hl)">빨간 점</span>은 <b>${esc(x.ko)}</b>에 있어요. 이 점의 위도·경도는?`, `地図中の<span style="color:var(--map-hl)">赤い点</span>は<b>${esc(T(x.ko))}</b>にある。この点の緯度・経度はどれか。`), svg:llSVG(x,[{lat:x.lat,lon:x.lon,ring:true}], true), svgAfter:llSVG(x,[{lat:x.lat,lon:x.lon,ring:true}]),
      explain:`<b>${esc(T(x.ko))}</b> — ${esc(llTxt(x.lat,x.lon))}<br><span class="muted">${esc(T(x.note))}</span>`};
  },
  llName(x, r){   // 지도 없이 글로: 위경도 → 어디? (답한 뒤 지도)
    const same = shuffle(WLL.filter(y=>y!==x && (y.lat===x.lat || y.lon===x.lon)), r);   // 같은 위도·같은 경도인 곳을 먼저 오답으로
    const rest = shuffle(WLL.filter(y=>y!==x && !same.includes(y)), r);
    const w=[...same, ...rest].slice(0,3);
    const k = mk(x, w, r, y=>({main:T(y.ko)}));
    return {...k, tag:LX("위도·경도","緯度・経度"), prompt:`<span class="big">${esc(llTxt(x.lat,x.lon))}</span>${LX("이 위치에 있는 반도·섬·지역은?","この位置にある半島・島・地域はどれか。")}`, svgAfter:llSVG(x,[{lat:x.lat,lon:x.lon,ring:true}]),
      explain:`<b>${esc(T(x.ko))}</b> — ${esc(llTxt(x.lat,x.lon))}<br><span class="muted">${esc(T(x.note))}</span><br><span class="muted">${w.map(y=>`${esc(T(y.ko))}: ${esc(llTxt(y.lat,y.lon))}`).join(" / ")}</span>`};
  },
  llPick(x, r){   // 위경도를 보고 A~D 중 고르기
    const [s0,n0,w0,e0]=x.view, st=x.step, inner=[];
    for(let la=Math.ceil(s0/st)*st; la<=n0; la+=st) for(let lo=Math.ceil(w0/st)*st; lo<=e0; lo+=st) if(!(la===x.lat&&lo===x.lon) && la>s0 && la<n0 && lo>w0 && lo<e0) inner.push([la,lo]);
    // 위도·경도를 둘 다 읽어야 고를 수 있게: 정답을 꼭짓점으로 하는 2×2 사각형 (같은 위도에 2개, 같은 경도에 2개)
    const has=(la,lo)=>inner.some(q=>q[0]===la&&q[1]===lo);
    const sq=shuffle([[st,st],[st,-st],[-st,st],[-st,-st]], r).map(([a,b])=>[[x.lat,x.lon+b],[x.lat+a,x.lon],[x.lat+a,x.lon+b]]).find(t=>t.every(p=>has(...p)));
    const others = sq || [...llNeighbors(x, r).filter(p=>has(...p)), ...shuffle(inner, r)].filter((p,i,a)=>a.findIndex(q=>q[0]===p[0]&&q[1]===p[1])===i).slice(0,3);
    const all = shuffle([[x.lat,x.lon], ...others], r), L="ABCD";
    const ans = all.findIndex(p=>p[0]===x.lat&&p[1]===x.lon);
    const pts = all.map((p,i)=>({lat:p[0], lon:p[1], lab:L[i]}));
    return {choices:all.map((p,i)=>({main:L[i], sub:""})), answer:ans, tag:LX("위도·경도","緯度・経度"),
      prompt:LX(`<b>${esc(llTxt(x.lat,x.lon))}</b>에 해당하는 점은 A~D 중 어느 것일까요?`, `<b>${esc(llTxt(x.lat,x.lon))}</b>に当たる点はA～Dのうちどれか。`), svg:llSVG(x, pts, true), svgAfter:llSVG(x, pts),
      explain:`${LX("정답","正解")} <b>${L[ans]}</b> — ${esc(T(x.ko))} (${esc(llTxt(x.lat,x.lon))})<br><span class="muted">${esc(T(x.note))}</span><br><span class="muted">${all.map((p,i)=>i===ans?"":`${L[i]}: ${llTxt(p[0],p[1])}`).filter(Boolean).join(" / ")}</span>`};
  },
  countryMap(c, r){
    const w = nearCountries(c, 3, undefined, r);
    const k = mk(c, w, r, ctryLabel);
    return {...k, tag:LX("나라 위치","国の位置"), prompt:LX(`지도에 <span style="color:var(--map-hl)">빨간색</span>으로 칠한 나라는?`, `地図中の<span style="color:var(--map-hl)">赤色</span>で塗られた国はどれか。`), svg:worldSVG(c.iso), explain:ctryExplain(c)};
  },
  countryCapital(c, r){
    const w = nearCountries(c, 6, x=>x.cap && x.cap!==c.cap, r).slice(0,3);
    const k = mk(c, w, r, x=>({main:T(x.cap)}));
    return {...k, tag:LX("수도","首都"), prompt:LX(`<span style="color:var(--map-hl)">빨간색</span>으로 칠한 나라의 수도는?`, `<span style="color:var(--map-hl)">赤色</span>で塗られた国の首都はどれか。`), svg:worldSVG(c.iso), explain:ctryExplain(c)};
  },
  capitalCountry(c, r){
    if(c.cap===c.ko) return BUILD.countryCapital(c, r);
    const w = nearCountries(c, 3, x=>x.cap, r);
    const k = mk(c, w, r, ctryLabel);
    return {...k, tag:LX("수도","首都"), prompt:`<span class="big">${esc(T(c.cap))}</span>${LX("어느 나라의 수도일까요?","はどの国の首都か。")}`, svgAfter:worldSVG(c.iso), explain:ctryExplain(c)};
  },
  countryHint(f, r){
    const c = f.base || f, h = f.fh || c.hint;
    const reg = shuffle(CTRY.filter(x=>x!==c && x.reg===c.reg), r), near = nearCountries(c, 6, undefined, r);
    const w=[]; for(const x of [...reg, ...near]){ if(w.length>=3) break; if(!w.includes(x)) w.push(x); }
    const k = mk(c, w, r, ctryLabel);
    const more = (c.feats||[]).filter(x=>x!==h).slice(0,2);
    return {...k, tag:LX("나라의 특징","国の特徴"), pass:[esc(T(h))], prompt:`<span class="qtext">${esc(T(h))}</span>`, subPrompt:LX("이 설명에 해당하는 나라는?","この説明に当てはまる国はどれか。"), svgAfter: WPATH[c.iso]? worldSVG(c.iso) : null,
            explain:ctryExplain({...c, hint:null}) + (more.length? `<br><span class="muted">${LX("다른 특징","その他の特徴")}: ${more.map(v=>esc(T(v))).join(" / ")}</span>` : "")};
  },
  climOndo(st, r){
    const k = mk(st.k, climWrong(st.k, r), r, climLabel);
    return {...k, tag:LX("기후 그래프","気候グラフ"), prompt:LX(`이 기후 그래프(雨温図)에 해당하는 기후는?`, `この雨温図に当てはまる気候はどれか。`), svg:climSVG(st,"ondo"), explain:climExplain(st)};
  },
  climHyther(st, r){
    if(!st.p) return BUILD.climOndo(st, r);
    const k = mk(st.k, climWrong(st.k, r), r, climLabel);
    return {...k, tag:LX("하이더그래프","ハイサーグラフ"), prompt:LX(`이 하이더그래프(ハイサーグラフ)에 해당하는 기후는?`, `このハイサーグラフに当てはまる気候はどれか。`), svg:climSVG(st,"hyther"), explain:climExplain(st)};
  },
  climCity(st, r){
    if(!st.fam) return BUILD.climOndo(st, r);          // 낯선 도시(쇼와기지)는 도시 맞히기에 쓰지 않음 (2026-11-22)
    const kinds = climWrong(st.k, r, 12).filter(k=>CLIM.some(x=>x.k===k && x.fam));
    const w = kinds.map(k=>shuffle(CLIM.filter(x=>x.k===k && x.fam), r)[0]).filter(Boolean).slice(0,3);
    const k = mk(st, w, r, x=>({main:T(x.ko), sub:x.cn && x.cn!==x.ko ? T(x.cn) : ""}));
    return {...k, tag:LX("기후 그래프 · 도시","気候グラフ · 都市"), prompt:LX(`이 기후 그래프(雨温図)에 해당하는 도시는?`, `この雨温図に当てはまる都市はどれか。`), svg:climSVG(st,"ondo"),
      explain: climExplain(st) + `<br><span class="muted">${w.map(x=>`${esc(T(x.ko))} = ${esc(x.k)}`).join(" / ")}</span>`};
  },


  /* ── 세계 자연지리 ── */
  wlMap(x, r){
    const w = wlPick(x, r, y=>y.xy);
    const c = mk(x, w, r, wlLabel);
    const whatJa = `地図中の<span style="color:var(--map-hl)">${x.t==="해류"?"赤い矢印":x.xy.some(l=>l.length>1)?"赤い線":"赤い点"}</span>で示された${esc(T(x.t))}はどれか。`;
    const what = x.t==="해류" ? `<span style="color:var(--map-hl)">빨간 화살표</span>로 표시된 해류` : x.xy.some(l=>l.length>1) ? `<span style="color:var(--map-hl)">빨간 선</span>으로 표시된 ${esc(x.t)}` : `<span style="color:var(--map-hl)">빨간 점</span>으로 표시된 ${esc(x.t)}`;
    return {...c, tag:T(x.t)+LX(" · 지도"," · 地図"), prompt:LX(`지도에 ${what}${josa(x.t.split("·").pop(),"는","은")}?`, whatJa), svg:wfeatSVG(x), explain:wlExplain(x)};
  },
  wlClue(x, r){
    const cl = wlClues(x); if(!cl.length) return BUILD.wlMap(x, r);
    const c = mk(x, wlPick(x, r, y=>!wlConflict(x,y) && !wlConflict(y,x)), r, wlLabel);
    const sh = wlCluesShow(x);
    return {...c, tag:T(x.t), pass:sh.map(esc), prompt:`<span class="qtext">${sh.map(esc).join("<br>")}</span>`, subPrompt:LX(`이 설명에 해당하는 ${esc(x.t)}${josa(x.t.split("·").pop(),"는","은")}?`, `この説明に当てはまる${esc(T(x.t))}はどれか。`), svgAfter:x.xy?wfeatSVG(x):null, explain:wlExplain(x)};
  },
  wlMouth(x, r){
    const others = shuffle([...new Set(WLAND.filter(y=>y.t==="하천" && y.mouth && y.mouth!==x.mouth).map(y=>y.mouth))], r).slice(0,3);
    const c = mk(x.mouth, others, r, m=>({main:T(m)}));
    return {...c, tag:LX("하천 · 하구","河川 · 河口"), prompt:`<span class="big">${esc(T(x.ko))}</span>${LX("어느 바다로 흘러들까요?","が流れ込む海はどれか。")}`, svgAfter:x.xy?wfeatSVG(x):null,
      explain:wlExplain(x)+`<br><span class="muted">${WLAND.filter(y=>y.t==="하천" && others.includes(y.mouth)).map(y=>`${esc(T(y.ko))} → ${esc(T(y.mouth))}`).join(" / ")}</span>`};
  },
  wlLink(x, r){
    const c = mk(x, wlPick(x, r, ()=>true), r, wlLabel);
    return {...c, tag:LX("해협·운하","海峡・運河"), prompt:`<span class="big">${esc(T(x.link))}</span>${LX("두 바다를 잇는 곳은?","この二つの海を結ぶのはどれか。")}`, svgAfter:x.xy?wfeatSVG(x):null, explain:wlExplain(x)};
  },
  wlBelt(x, r){
    const other = Object.entries(WBELT).filter(([g])=>g!==x.belt).flatMap(([g,l])=>l.map(n=>({n,g})));
    const w = shuffle(other, r).slice(0,3);
    const c = mk({n:x.ko, g:x.belt}, w, r, o=>({main:T(o.n)}));
    return {...c, tag:LX("대지형","大地形"), prompt:LX(`다음 중 <b>${esc(x.belt)}</b>에 속하는 것은?`, `次のうち<b>${esc(T(x.belt))}</b>に属するものはどれか。`),
      explain:Object.entries(WBELT).map(([g,l])=>`<b>${esc(T(g))}</b> ${l.map(v=>esc(T(v))).join(" · ")}`).join("<br>")};
  },
  wlCont(x, r){
    const w = wlPick(x, r, y=>y.cont!==x.cont && !(x.t==="산맥" && /우랄/.test(y.ko+x.ko)));
    if(w.length<3) return x.xy? BUILD.wlMap(x, r) : BUILD.wlBelt(x, r);
    const c = mk(x, w, r, y=>({main:T(y.ko)}));
    const c2 = c;
    return {...c2, tag:T(x.t), prompt:LX(`다음 중 <b>${esc(x.cont)}</b>에 있는 ${esc(x.t)}${josa(x.t.split("·").pop(),"는","은")}?`, `次のうち<b>${esc(T(x.cont))}</b>にある${esc(T(x.t))}はどれか。`), svgAfter:x.xy?wfeatSVG(x):null,
      explain:wlExplain(x)+`<br><span class="muted">${w.map(y=>`${esc(T(y.ko))} = ${esc(T(y.cont))}`).join(" / ")}</span>`};
  },
  wlCurClue(x, r){
    const c = mk(x, wlPick(x, r, y=>y.grp!==x.grp), r, y=>({main:T(y.ko)}));
    return {...c, tag:LX("해류","海流"), pass:[esc(T(x.note))], prompt:`<span class="qtext">${esc(T(x.note))}</span>`, subPrompt:LX("이와 관련된 해류는?","これに関係する海流はどれか。"), svgAfter:x.xy?wfeatSVG(x):null, explain:wlExplain(x)};
  },
  wlWarm(x, r){
    const w = shuffle(WLAND.filter(y=>y.t==="해류" && y.warm!==x.warm), r).slice(0,3);
    const c = mk(x, w, r, wlLabel);
    const kind = x.warm? "난류" : "한류";
    return {...c, tag:LX("해류","海流"), prompt:LX(`다음 중 <b>${kind}</b>${josa(kind,"는","은")}?`, `次のうち<b>${x.warm?"暖流":"寒流"}</b>はどれか。`),
      explain:`<b>${LX("난류","暖流")}</b> ${WLAND.filter(y=>y.t==="해류"&&y.warm).map(y=>esc(T(y.ko))).join(" · ")}<br><b>${LX("한류","寒流")}</b> ${WLAND.filter(y=>y.t==="해류"&&!y.warm).map(y=>esc(T(y.ko))).join(" · ")}`};
  },

  /* ── 세계 주요 통계 ── */
  stTop(x, r){
    const w = [...shuffle(x.ranks.slice(1), r), ...wsOutsiders(x, r, 3)].slice(0,3);
    const c = mk(x.ranks[0], w, r, n=>({main:T(n)}));
    return {...c, tag:LX("통계","統計")+" · "+T(x.cat), prompt:`<span class="big">${esc(wsName(x))}</span>${LX("세계 1위 국가는?","の世界1位の国はどれか。")}`, explain:wsExplain(x)};
  },
  stNotIn(x, r){
    const out = wsOutsiders(x, r, 1)[0]; if(!out) return BUILD.stTop(x, r);
    const c = mk(out, shuffle(x.ranks, r).slice(0,3), r, n=>({main:T(n)}));
    return {...c, tag:LX("통계","統計")+" · "+T(x.cat), prompt:`<span class="big">${esc(wsName(x))}</span>${LX(`상위 ${x.ranks.length}개국에 <u>들지 않는</u> 나라는?`, `の上位${x.ranks.length}か国に<u>含まれない</u>国はどれか。`)}`, explain:wsExplain(x)};
  },
  stWhich(x, r){
    const sib = shuffle(WSTAT.filter(y=>y!==x && y.kind==="rank" && y.cat===x.cat && y.meas===x.meas && y.ranks.slice(0,3).join()!==x.ranks.slice(0,3).join()), r).slice(0,3);
    if(sib.length<3) return BUILD.stTop(x, r);
    const c = mk(x, sib, r, y=>({main:T(y.item)}));
    return {...c, tag:LX("통계","統計")+" · "+T(x.cat), pass:x.ranks.slice(0,3).map(v=>esc(T(v))), prompt:`<span class="qtext">${x.ranks.slice(0,3).map((n,i)=>`${circ(i)} ${esc(T(n))}`).join("  ")}</span>`, subPrompt:LX(`${esc(x.meas||"")} 상위국이 이와 같은 품목은?`, `${esc(T(x.meas||""))}の上位国がこのようになる品目はどれか。`),
      explain:wsExplain(x)+`<br><span class="muted">${sib.map(y=>`${esc(T(y.item))}: ${y.ranks.slice(0,3).map(v=>esc(T(v))).join("·")}`).join(" / ")}</span>`};
  },
  stMost(x, r){
    let pick=null;
    for(let t=0;t<30 && !pick;t++){
      const cand = shuffle(x.rows.map((row,i)=>({row,i})), r).slice(0,4);
      const best = cand.reduce((a,b)=> (x.hi? b.i<a.i : b.i>a.i) ? b : a);
      if(cand.every(o=>o===best || o.row[1]!==best.row[1])) pick={cand,best};
    }
    const {cand,best} = pick;
    const c = mk(best, cand.filter(o=>o!==best), r, o=>({main:T(o.row[0])}));
    const lst = cand.slice().sort((a,b)=>a.i-b.i).map(o=>`${o===best?"<b>":""}${esc(T(o.row[0]))} ${esc(T(o.row[1]))}${T(x.unit)||""}${o===best?"</b>":""}`).join(" · ");
    return {...c, tag:LX("통계","統計")+" · "+T(x.cat), prompt:LX(`다음 중 <b>${esc(x.q)}</b> 나라는?`, `次のうち<b>${esc(T(x.q))}</b>国はどれか。`), explain:`${lst}<br><span class="muted">${esc(T(best.row[2])||"")}</span>`};
  },

  /* ── 연표 (한국어) ── */
  yearToEvent(e, r, pool){
    const cands = pool.filter(x=>x.y!==e.y && x.eff!==e.y && Math.abs(x.y-e.y)<=25 && x.ko!==e.ko);   // 발효 연도가 같은 사건도 오답에서 뺌: 「2002년에 있었던 일」에 ICC(1998 채택·2002 발효)가 오답으로 나오면 정답이 둘 (2026-12-17)
    const sameType = shuffle(cands.filter(x=>x.t===e.t), r), rest=shuffle(cands, r);
    const w=[]; for(const x of [...sameType,...rest]){ if(w.length>=3) break; if(!w.includes(x) && !w.some(z=>z.ko===x.ko)) w.push(x); }
    if(w.length<3){   // ±25년 안에 같은 과목 사건이 모자라면(예: 현대사회 1883 질병보험법) 연도가 가까운 순으로 채움 — 보기가 1개만 나오던 것 (2026-12-17)
      const far = shuffle(pool.filter(x=>x.y!==e.y && x.eff!==e.y && x.ko!==e.ko && !w.includes(x)), r).sort((a,b)=>Math.abs(a.y-e.y)-Math.abs(b.y-e.y));
      for(const x of far){ if(w.length>=3) break; if(!w.some(z=>z.ko===x.ko)) w.push(x); }
    }
    const c=mk(e, w, r, x=>isJa()? {main:evName(x), ja:true} : {main:x.ko, sub:x.ja});
    return {...c, tag:LX("연도 → 사건","年 → 出来事"), prompt:LX(`<span class="big">${e.y}년</span>에 있었던 일은?`, `<span class="big">${e.y}年</span>の出来事はどれか。`), explain:chronoExplain([e,...w], e)};
  },
  eventToYear(e, r, pool){
    const ys=new Set([e.y]); const w=[];
    const add=y=>{ if(y && !ys.has(y) && w.length<3 && y<2020){ ys.add(y); w.push(y); } };
    if(e.eff) add(e.eff);
    shuffle(pool.filter(x=>Math.abs(x.y-e.y)<=12 && x.y!==e.y), r).forEach(x=>add(x.y));
    while(w.length<3) add(e.y + (Math.floor(r()*12)-6));
    const c=mk(e.y, w, r, y=>({main:String(y), year:true}));
    return {...c, tag:LX("사건 → 연도","出来事 → 年"), prompt:isJa()? `<span class="big">${esc(evName(e))}</span>` : `<span class="big">${esc(e.ko)}</span><span class="jaline">${esc(e.ja)}</span>`, subPrompt: e.eff? LX("채택·체결(성립)된 해는?","採択・締結（成立）された年はいつか。") : LX("몇 년?","何年か。"), explain:chronoExplain([e], e)};
  },
  effYear(e, r, pool){
    if(!e.eff) return BUILD.eventToYear(e, r, pool);
    const ys=new Set([e.eff]); const w=[];
    const add=y=>{ if(y && !ys.has(y) && w.length<3){ ys.add(y); w.push(y); } };
    add(e.y); add(e.eff+1); add(e.eff-2); add(e.y-1);
    const c=mk(e.eff, w, r, y=>({main:String(y), year:true}));
    const bare=(t,re)=>t.replace(re,"");   // 「채택」이 붙은 채로 발효 연도를 물으면 헷갈리므로 동작 낱말을 뗌
    const ko=bare(e.ko,/\s*(채택|체결|설립|결성|제정|발포|공포|성립|신설)$/), ja=bare(e.ja,/(採択|締結|設立|結成|制定|発布|公布|成立|設置)$/);
    return {...c, tag:LX("채택 ↔ 발효","採択 ↔ 発効"), prompt:isJa()? `<span class="big">${esc(ja||evName(e))}</span>` : `<span class="big">${esc(ko)}</span><span class="jaline">${esc(ja)}</span>`, subPrompt:LX("발효·시행된 해는?","発効・施行された年はいつか。"), explain:chronoExplain([e], e)};
  },
  order(e, r, pool){
    const near = shuffle(pool.filter(x=>x!==e && Math.abs(x.y-e.y)>=2 && Math.abs(x.y-e.y)<=40 && x.ko!==e.ko), r);
    const picked=[e];
    for(const x of near){ if(picked.length>=3) break; if(picked.every(p=>Math.abs(p.y-x.y)>=2)) picked.push(x); }
    if(picked.length<3) return BUILD.eventToYear(e, r, pool);
    const items = shuffle(picked, r);
    const correctOrder = items.map((x,i)=>i).sort((a,b)=>items[a].y-items[b].y);
    return {tag:LX("순서 배열","年代順"), order:true, prompt:LX("오래된 것부터 차례로 누르세요","古い順に押しなさい。"), orderHint:true, choices:items.map(x=>isJa()? {main:evName(x), sub:"", y:x.y} : {main:x.ko, sub:x.ja, y:x.y}), correctOrder,
      explain: chronoExplain(items, e)};
  },

  /* ── 개념 (기출 키워드) ── */
  concept(x, r){
    const idx = [0,1,2,3]; const ord = shuffle(idx, r);
    const tr = isJa()? JA().c[x.src] : null;
    const src = tr || x;
    // 한국어 모드라도 선지가 일본 지명이면 일본어를 아래에 같이 (2026-12-23 선생님: 「일본 지명은 다 일본어로 나와야지」) — 지도·이름 문제의 koJa 와 같은 꼴
    const sub = !tr && JP_PLACE_Q.has(x.src) && JA() && JA().c[x.src];
    const choices = ord.map(i=>({main:src.c[i], ja:!!tr, ...(sub? {sub:sub.c[i]} : {})}));
    const cm = CMAP[x.src];
    return {tag:(tr? T(x.subj) : x.subj)+LX(" · 개념"," · 概念"), prompt:`<span class="qtext">${esc(src.q)}</span>`, choices, answer: ord.indexOf(x.a), svgAfter: cm? gmap(cm) : null,
      explain:`${esc(src.e)}<br><span class="muted">${LX("키워드","キーワード")}: ${src.kw.map(esc).join(" · ")}</span>`};
  }
};
function chronoExplain(list, key){
  return list.slice().sort((a,b)=>a.y-b.y).map(x=>`${yr(x.y)}${x.eff?`<span class="muted">→${x.eff}</span>`:""} ${x===key?"<b>":""}${esc(evName(x))}${x===key?"</b>":""}${isJa()?"":` <span class="ja muted">${esc(x.ja)}</span>`}`).join("<br>")
    + (key && key.core ? `<br><span class="muted">${esc(T(key.core))}</span>` : "");
}
function itemId(setId, it){ return it.n ? "P"+String(it.n).padStart(2,"0") : it.id; }
function itemName(it){ return it.n ? it.ja : (it.ko || it.q || it.ja); }
function itemLabel(it){ const t = it.n ? it.ko : it.fh ? it.ko+" — "+it.fh : (it.ko || it.q || it.ja); return t.length>42 ? t.slice(0,40)+"…" : t; }

function planSet(set, n, seed){
  if(set.review){
    const r = rngFrom(seed);
    return shuffle(set.review, r).slice(0, n).map(({it,sid})=>{ const own=setById(sid);
      const pl = planSet({...own, uniq:null, w:()=>1, pool:()=>[it]}, 1, Math.floor(r()*1e9))[0];
      return {...pl, sid}; });
  }
  if(set.composite) return planComposite(set, n, seed);
  const r = rngFrom(seed);
  const pool = set.pool();
  let items = weightedSample(pool, set.w, Math.min(set.uniq? n*4 : n, pool.length), r);
  if(set.uniq){ const seen=new Set(); items = items.filter(it=>{ const k=set.uniq(it); if(seen.has(k)) return false; seen.add(k); return true; }).slice(0, n); }
  return items.map(it=>{
    let kind;
    if(set.kinds==="chrono"){
      const opts=["yearToEvent","eventToYear","eventToYear","order"]; if(it.eff) opts.push("effYear");
      kind = pick(opts, r);
    } else kind = pick(typeof set.kinds==="function" ? set.kinds(it) : set.kinds, r);
    return {it, kind};
  });
}
function planComposite(set, n, seed){
  const r = rngFrom(seed);
  // 부분별 문항 수: 비율대로 나누고 남는 건 소수점이 큰 쪽부터
  const raw = set.composite.map(p=>p.share*n), q = raw.map(Math.floor);
  let left = n - q.reduce((a,b)=>a+b,0);
  raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).forEach(([_,i])=>{ if(left>0){ q[i]++; left--; } });
  const used = new Set(), out = [], hasJH = set.composite.some(p=>p.sets.includes("jp-his"));
  set.composite.forEach((part,pi)=>{
    const subs = part.sets.map(setById);
    for(let k=0;k<q[pi];k++){
      const sub = weightedSample(subs, s=>part.wts? (part.wts[s.id]||0) : s.size? s.size() : s.pool().length, 1, r)[0];   // wts가 있으면 그 비율, 없으면 문항 수 비례
      const cand = sub.pool().filter(it=>!used.has(itemId(sub.id,it)) && !(sub.uniq && used.has("u:"+sub.id+":"+sub.uniq(it))) && !(sub.id.startsWith("w-") && it.jp && hasJH));   // 통합본: 일본연표에 있는 사건은 세계연표 쪽에서 빼서 중복 방지
      const pl = planSet({...sub, pool:()=>cand}, 1, Math.floor(r()*1e9))[0];
      if(!pl) continue;
      used.add(itemId(sub.id, pl.it)); if(sub.uniq) used.add("u:"+sub.id+":"+sub.uniq(pl.it)); out.push({...pl, sid:sub.id});
    }
  });
  return shuffle(out, r);
}
function buildQ(set, plan, seed, lang){
  const r=rngFrom(seed);
  const src = plan.sid ? setById(plan.sid) : set;
  QL = lang==="ja" ? "ja" : "ko";
  try{ return {...BUILD[plan.kind](plan.it, r, src.pool()), src}; } finally{ QL="ko"; }
}
/* 서버 채점 (2026-12-01): 서버(supabase/functions/api-dev/qgen.js)가 이 파일을 화면 없이 읽어 같은 시드로 문제를 다시 만들고 첫 시도 답을 채점함.
   KQ_SERVER 일 때는 문제 만드는 부분까지만 읽고 여기서 멈춤 — 이 줄 위에는 화면(document·location 등)을 쓰는 코드를 두지 말 것 */
const QSEED = (seed, idx, tries) => seed + idx*7919 + tries*104729;   // 문항 하나의 시드 (서버와 같은 식)
if(window.KQ_SERVER){ window.KQ_GEN = { setById, planSet, buildQ, QSEED }; return; }

/* ───────── 상태 ───────── */
const params = new URLSearchParams(location.search);
let preset = store.get("preset2", {set:"all", n:CONFIG.defaultN, c:null, date:""});
if(params.get("set")){ preset = {set:params.get("set"), n:+params.get("n")||CONFIG.defaultN, c:params.get("c")||null, date:today()}; store.set("preset2", preset); }   // QR에 반이 없으면 학생이 고름
// QR(주소에 set=)로 들어왔거나 오늘 받은 세트가 있으면 수업 모드, 아니면 혼자 연습 모드
let mode = (params.get("set") || preset.date===today()) ? "class" : "practice";
if(params.has("_v")){ params.delete("_v"); const q=params.toString(); history.replaceState(null, "", location.pathname+(q?"?"+q:"")+location.hash); }   // 자동 새로고침 때 붙인 표시 지우기
try{ const um=sessionStorage.getItem(SK+"updMode"); if(um){ sessionStorage.removeItem(SK+"updMode"); if(um==="class"||um==="practice") mode=um; } }catch(e){}   // 새로고침 전 화면(수업/연습) 그대로
let prac = store.get("prac", {set:"jp-region", n:10});
preset.set = okSet(preset.set); prac.set = okPrac(prac.set);
if(params.get("set")){ preset.lang = okLang(params.get("l")); store.set("preset2", preset); }   // QR 의 l= : 강사가 정한 문제 언어 (없으면 학생이 고름)
let myLang = okLang(store.get("qlang","")) || "ko";
const langFor = practice => (!practice && okLang(preset.lang)) || myLang;
function langField(practice){
  const fixed = !practice && okLang(preset.lang), cur = langFor(practice);
  return `<div class="field"><span class="lbl">문제 언어${fixed?` <span class="muted" style="font-weight:400">(선생님이 정함)</span>`:""}</span>
    <div class="seg" role="group" aria-label="문제 언어">${LANGS.map(([k,t])=>`<button data-lang="${k}" aria-pressed="${k===cur}" ${fixed&&k!==cur?"disabled":""}>${t}</button>`).join("")}</div></div>`;
}
function bindLang(){ document.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{ if(b.disabled) return; myLang=b.dataset.lang; store.set("qlang", myLang); render(); }); }
const GROUP_JA = {"일본 지리":"日本地理","세계 지리":"世界地理","일본 연표":"日本年表","세계 연표":"世界年表","개념":"概念"};
const langName = l => l==="ja" ? "日本語" : l==="ko" ? "한국어" : "";
const home = () => mode==="class" ? "entry" : "practice";
let S = null;         // 퀴즈 진행 상태
const pinHash = ()=>store.get("pinh", CONFIG.teacherPinHash);   // 강사 화면에서 바꾼 PIN(이 기기)이 있으면 그것, 없으면 CONFIG 값
const hubAdmin = ()=> !!(window.HUB && window.HubSession && HubSession.isAdmin && HubSession.isAdmin());   // 허브에서 관리자 비밀번호로 로그인했으면 PIN 없이 강사 화면 (2026-11-24). 허브 밖(옛 단독 페이지)은 PIN 그대로
const tUnlocked = ()=> hubAdmin() || (()=>{ try{ return sessionStorage.getItem(SK+"t")==="1"; }catch(e){ return false; } })();
let view = location.hash==="#teacher" ? (tUnlocked() ? "teacher" : "pin") : home();
const clsFixed = ()=> !!CONFIG.classes[preset.c];   // QR(강사 설정)에 반이 들어 있으면 학생은 반을 고르지 않음
let entry = {cls: clsFixed()? preset.c : (CONFIG.classes[params.get("c")]? params.get("c") : null), name: store.get("lastName", null), raw:"", confirm:false}; if(!okName(entry.name)) entry.name=null;   // QR에 반이 없으면 학생이 직접 골라야 함(기본값 없음)
/* ── 일련번호 입장 (이름 입장은 2026-12-15 뺌 — 늘 일련번호) ── 원생: 일련번호 8자리 = 영문 2 + 숫자 6(끝자리 확인숫자, 2026-10-17) → Apps Script가 가린 이름만 알려 줌 / 원외생: 아무 이름, 혼자 연습만 */
let me = store.get("me", null);   // 원생 {id, nm(가린 이름)} · 원외생 {guest:true, nm} — 원생은 지금 어느 반이든 상관없이 전부 이용 (2026-10-17)
let who = {raw:"", busy:false, err:"", found:null, fails:0, lockUntil:0};
const SID_RE = /^[A-HJ-NP-Z]{2}\d{6}$/;   // 영문 2자(I·O 빼고) + 숫자 6자리, 예: KM482913
const sidNorm = v => String(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
const luhnOk = s => { if(!SID_RE.test(s)) return false; const ds=[...s].map(c=>/\d/.test(c)? c : String(c.charCodeAt(0)-55)).join(""); let t=0; [...ds].reverse().forEach((ch,i)=>{ let d=+ch; if(i%2){ d*=2; if(d>9) d-=9; } t+=d; }); return t%10===0; };   // 끝자리 확인숫자(영문은 A=10…Z=35로 바꿔 Luhn)
// 스토어 사이트에서 넘어온 번호(#sid=번호): 주소 조각은 서버로 가지 않음. 바로 지우고 확인
{ const hm=/[#&]sid=([A-Za-z0-9 -]{6,12})/.exec(location.hash);
  if(hm){ try{ history.replaceState(null,"",location.pathname+location.search); }catch(e){}
    const v=sidNorm(hm[1]); window.__AUTOWHO=/[?&]ok=1/.test(location.search); if(!me && luhnOk(v)){ who.raw=v; window.addEventListener("load",()=>setTimeout(()=>{ if(!me && (view==="entry"||view==="practice")) whoLookup(); },0)); } } }
const isGuest = () => !!(me && me.guest);
const isMember = () => !!(me && me.id);
const guestOk = id => CONFIG.guestSets.includes(id);
const nOpts = () => isGuest() ? [CONFIG.guestN] : CONFIG.memberN;
function fixGuestPrac(){ if(!isGuest()) return; if(!guestOk(prac.set)) prac.set=CONFIG.guestSets[0]; prac.n=CONFIG.guestN; }
if(window.HUB && isGuest()){ mode="practice"; fixGuestPrac(); if(view==="entry") view="practice"; }   // 허브에 원외생 임시 코드로 들어옴(2026-12-01): 수업 퇴근 미션 없이 바로 혼자 연습(일부 범위·10문항)
fixGuestPrac();
if(!nOpts().includes(prac.n)) prac.n = 10;
let clockTimer = null, advTimer = null, lockTimer = null;
/* ── 새 버전 자동 새로고침 (2026-10-21) ──
   서버의 index.html 속 APP_V 가 지금 화면의 APP_V 와 다르면 새 버전이 나온 것.
   첫 화면(수업 입장·혼자 연습)에 있으면 바로 새로고침, 퀴즈·퇴근증·결과·랭킹·강사 화면이면 첫 화면으로 돌아갈 때 새로고침.
   확인 시점: 화면 켤 때(탭으로 돌아올 때) + 열어 둔 동안 5분마다. 배포할 때마다 APP_V 를 바꿀 것. */
const APP_V = "2026-11-22a";
let newV = null;
const safeView = v => v==="entry" || v==="practice";
function reloadNew(){
  try{ sessionStorage.setItem(SK+"updTried", newV); sessionStorage.setItem(SK+"updMode", mode); }catch(e){}
  const p=new URLSearchParams(location.search); p.set("_v", newV);
  location.replace(location.pathname+"?"+p.toString()+location.hash);
}
async function checkV(){
  if(window.HUB) return;   // 허브 index.html 에는 APP_V 가 없어 5분마다 페이지를 통째로 받고 버리기만 했음 (2026-11-30)
  if(document.hidden || newV) return;
  try{
    const r=await fetch(location.pathname+"?_chk="+Date.now(), {cache:"no-store"});
    if(!r.ok) return;
    const m=(await r.text()).match(/const APP_V = "([^"]+)"/);
    if(!m || m[1]===APP_V) return;
    let tried=null; try{ tried=sessionStorage.getItem(SK+"updTried"); }catch(e){}
    if(tried===m[1]) return;   // 한 번 새로고침했는데도 옛 화면이면 다시 안 함 (무한 새로고침 방지)
    newV=m[1];
    if(safeView(view)) reloadNew();
  }catch(e){}
}
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) checkV(); });
window.addEventListener("pageshow", e=>{ if(e.persisted) checkV(); });
setInterval(checkV, 5*60*1000);
setTimeout(checkV, 3000);

function go(v){ if(newV && safeView(v)){ view=v; reloadNew(); return; } view=v; clearInterval(clockTimer); clearTimeout(advTimer); clearInterval(lockTimer); render(); window.scrollTo({top:0}); }
$("#logo").onclick = e=>{ e.preventDefault();
  if(S && !S.done && (view==="quiz" || view==="lap") && !confirm("처음 화면으로 갈까요? 풀던 퀴즈는 처음부터 다시 풀어야 해요.")) return;
  if(location.hash) history.replaceState(null, "", location.pathname+location.search);
  S=null; go(home()); };
$("#nav-student").onclick = ()=>{ if(view==="teacher") go(S&&!S.done? "quiz" : home()); };
$("#nav-teacher").onclick = ()=>go(tUnlocked() ? "teacher" : "pin");
window.addEventListener("hashchange", ()=>{ if(location.hash==="#teacher") go(tUnlocked() ? "teacher" : "pin"); });

/* ───────── 화면: 강사 PIN ───────── */
function renderPin(){
  return `<div class="wrap">
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <span class="eyebrow">강사 화면</span>
      <h1 style="font-size:22px">PIN을 입력하세요</h1>
      <div class="field"><label for="pin">강사 PIN</label><input id="pin" class="pick" type="password" autocomplete="off" maxlength="30" autofocus></div>
      <div class="muted" id="pin-msg" style="font-size:13px;min-height:1.2em"></div>
      <button class="btn primary" id="pin-go">열기</button>
      <button class="btn ghost" id="pin-back">학생 화면으로</button>
    </section>
  </div>`;
}
function bindPin(){
  const inp=$("#pin"), msg=$("#pin-msg");
  const tryPin=()=>{
    if(hashStr(inp.value.trim())===pinHash()){ try{ sessionStorage.setItem(SK+"t","1"); }catch(e){} $("#nav-teacher").hidden=false; go("teacher"); }
    else { msg.textContent="PIN이 달라요."; inp.value=""; inp.focus(); }
  };
  $("#pin-go").onclick=tryPin;
  inp.onkeydown=e=>{ if(e.key==="Enter") tryPin(); };
  $("#pin-back").onclick=()=>{ history.replaceState(null,"",location.pathname+location.search); go(home()); };
}

/* ───────── 화면: 입장 ───────── */
function renderEntry(){
  const set = setById(preset.set), [sn, sc] = SUBJ[set.subj];
  const hk = isMember()? me.id : null, hist = hk ? store.get("hist."+hk+"."+set.id, []) : [];
  return `<div class="wrap">
    <section class="card setcard">
      <div class="stkm">${myMg(84,"happy","m-rocket-happy")}</div>
      <span class="eyebrow">오늘의 퇴근 미션 · ${korDateShort()}</span>
      <h1>${esc(set.name)}</h1>
      <div class="meta"><span><b>${preset.n}</b>문항</span><span>한 번에 다 맞혀야 퇴근</span><span>틀리면 처음부터</span></div>
      <div class="chips">${clsFixed()? `<span class="clschip">${esc(preset.c)}</span>` : ""}${set.composite? set.composite.map(c=>`<span>${esc(c.chip||c.label)}</span>`).join("") : `<span>${esc(set.group)}</span>`}</div>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      ${clsFixed()? "" : `<div class="field"><span class="lbl">반</span>
        <div class="seg" role="group" aria-label="반 선택">${MISSION_CLASSES().map(c=>`<button data-cls="${esc(c)}" aria-pressed="${c===entry.cls}">${clsBtn(c)}</button>`).join("")}</div>
      </div>`}
      ${langField(false)}
      ${authBlock(false)}
      ${hist.length?`<div class="muted" style="font-size:13px">지난 기록: 첫 시도 ${hist[hist.length-1].first}/${hist[hist.length-1].n}</div>`:""}
    </section>
    ${startArea(false)}
    <div class="linkrow"><button class="linkbtn" id="to-rank">퇴근 미션 랭킹 →</button><button class="linkbtn" id="to-prac">집에서 혼자 연습하기 →</button></div>
    ${!isMember()? contactCard("원외생이라면 수업 문의는 여기로") : ""}
  </div>`;
}
function contactCard(msg){
  return `<section class="card contactcard"><div class="muted" style="font-size:13px">${msg||"수업이 궁금하다면 편하게 물어보세요"}</div>
    <a class="btn ghost" href="${esc(CONFIG.contactUrl)}" target="_blank" rel="noopener">💬 수업 문의하기 (카카오톡)</a></section>`;
}
function authBlock(practice){
  if(isMember()) return `<div class="field"><span class="lbl">내 번호</span><div class="mebox"><b>${esc(me.nm)}</b><span class="mono muted">${esc(me.id)}</span><button class="linkbtn" id="me-change">번호 바꾸기</button></div></div>`;
  if(isGuest() && practice) return `<div class="field"><label for="gname">이름 <span class="muted" style="font-weight:400">(원외생 · 아무 이름이나)</span></label>
      <input id="gname" class="nameinput" type="text" maxlength="20" autocomplete="off" placeholder="예: 하늘" value="${esc(me.nm||"")}"></div>
      <button class="linkbtn" id="me-change" style="align-self:flex-start">일련번호가 있어요 →</button>`;
  if(who.found) return `<div class="whocard" role="alertdialog" aria-label="번호 확인"><span class="eyebrow">번호 확인</span>
      <div class="cf-name">${esc(who.found.nm)} 학생 맞나요?</div>
      <div class="muted" style="font-size:13px">일련번호 ${esc(who.found.id)}</div>
      <div class="cf-row"><button class="btn ghost" id="who-no">아니에요</button><button class="btn" id="who-yes">맞아요</button></div></div>`;
  return `<div class="field"><label for="sid">일련번호</label>
      <div class="sidrow"><input id="sid" class="nameinput mono" type="text" inputmode="text" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="10" autocomplete="off" placeholder="예: KM482913" value="${esc(who.raw)}"><button class="btn ghost" id="sid-go" ${who.busy?"disabled":""}>${who.busy?"확인 중…":"확인"}</button></div>
      <div class="muted ${who.err?"errmsg":""}" id="sid-msg" style="font-size:13px;min-height:1.2em">${esc(who.err || "선생님께 받은 번호를 넣어 주세요")}</div></div>
    ${practice? `<button class="linkbtn" id="as-guest" style="align-self:flex-start">일련번호가 없어요 (원외생) →</button>`
              : `<p class="muted" style="font-size:12px;margin:0">퇴근 미션은 원생만 할 수 있어요. 원외생은 「혼자 연습하기」로 풀어 보세요.</p>`}`;
}
function whoLookup(){
  const id=who.raw;
  if(Date.now()<who.lockUntil){ who.err="잠시 후 다시 시도해 주세요"; render(); return; }
  if(!luhnOk(id)){ who.err = id.length<8? "영문 2자 + 숫자 6자리를 모두 넣어 주세요" : "번호를 다시 확인해 주세요"; if(id.length===8 && ++who.fails>=5){ who.lockUntil=Date.now()+60000; who.fails=0; } render(); return; }
  const url=rankUrl(); if(!url){ who.err="지금은 확인할 수 없어요. 선생님께 말씀해 주세요"; render(); return; }
  who.busy=true; who.err=""; render();
  getJSON(url+(url.includes("?")?"&":"?")+"mode=who&id="+id, d=>{
      who.busy=false;
      if(d && d.ok && d.member){ who.found={id, nm:d.nm}; who.fails=0;
        if(window.__AUTOWHO){ window.__AUTOWHO=false; me={id:who.found.id, nm:who.found.nm}; store.set("me", me); who={raw:"", busy:false, err:"", found:null, fails:0, lockUntil:0}; if(!CONFIG.memberN.includes(prac.n)) prac.n=10; }   // 허브에서 이미 확인한 번호는 다시 묻지 않음
      }
      else if(d && d.error==="busy") who.err="잠시 후 다시 시도해 주세요";
      else { who.err="등록되지 않은 번호예요. 선생님께 확인해 주세요"; if(++who.fails>=5){ who.lockUntil=Date.now()+60000; who.fails=0; } }
      render(); },
    ()=>{ who.busy=false; who.err="인터넷 연결을 확인하고 다시 눌러 주세요"; render(); });
}
function bindAuth(practice){
  const sid=$("#sid");
  if(sid){ sid.oninput=()=>{ const v=sidNorm(sid.value); if(sid.value!==v) sid.value=v; who.raw=v; if(who.err){ who.err=""; const m=$("#sid-msg"); if(m){ m.textContent="선생님께 받은 번호를 넣어 주세요"; m.classList.remove("errmsg"); } } };
           sid.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); whoLookup(); } }; }
  const sg=$("#sid-go"); if(sg) sg.onclick=whoLookup;
  const wy=$("#who-yes"); if(wy) wy.onclick=()=>{ me={id:who.found.id, nm:who.found.nm}; store.set("me", me); who={raw:"", busy:false, err:"", found:null, fails:0, lockUntil:0};
      if(!CONFIG.memberN.includes(prac.n)) prac.n=10; render(); };
  const wn=$("#who-no"); if(wn) wn.onclick=()=>{ who.found=null; who.raw=""; render(); const x=$("#sid"); if(x) x.focus(); };
  const mc=$("#me-change"); if(mc) mc.onclick=()=>{ me=null; store.set("me", null); who={raw:"", busy:false, err:"", found:null, fails:0, lockUntil:0}; render(); const x=$("#sid"); if(x) x.focus(); };
  const ag=$("#as-guest"); if(ag) ag.onclick=()=>{ me={guest:true, nm:""}; store.set("me", me); fixGuestPrac(); render(); const x=$("#gname"); if(x) x.focus(); };
  const gn=$("#gname");
  if(gn){ gn.oninput=()=>{ me={guest:true, nm:gn.value.trim().slice(0,20)}; store.set("me", me); const st=$("#start"); if(st){ const m=gateMsg(practice); st.disabled=!!m; st.textContent=m || "연습 시작"; } };
          gn.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); tryStart(practice); } }; }
}
// 시작 버튼 — 반·이름이 맞아야 눌림. 이 기기에서 처음 쓰는 이름이면 한 번 확인받고 시작
function gateMsg(practice){
  if(!practice && !isMember()) return "일련번호를 먼저 확인하세요";
  if(!practice && !CONFIG.classes[entry.cls]) return "반을 먼저 고르세요";
  if(isMember()) return "";
  if(isGuest()) return me.nm ? "" : "이름을 써 주세요";
  return "일련번호를 확인하거나 원외생으로 들어오세요";
}
function startArea(practice){
  const msg = gateMsg(practice);
  return `<button class="btn" id="start" ${msg?"disabled":""}>${msg || (practice? "연습 시작" : "시작하기")}</button>`;
}
function bindStart(practice){
  bindAuth(practice);
  const st=$("#start"); if(st) st.onclick=()=>tryStart(practice);
}
function tryStart(practice){
  if(gateMsg(practice)) return;
  startQuiz(practice);
}
function bindEntry(){
  const tp=$("#to-prac"); if(tp) tp.onclick=()=>{ mode="practice"; go("practice"); };
  const tr=$("#to-rank"); if(tr) tr.onclick=()=>openRank("cls", "entry");
  document.querySelectorAll("[data-cls]").forEach(b=>b.onclick=()=>{ entry.cls=b.dataset.cls; entry.confirm=false; render(); });
  bindStart(false);
  bindLang();
}

/* ───────── 내 오답 다시 풀기 (2026-12-23): 처음에 틀린 문항을 다음 날부터 모아 다시 냄. 복습에서 첫 시도에 맞히면 빠짐 ───────── */
let reviewIds = null;
function myPile(){
  if(!isMember() || !window.HubReview) return {due:[], today:[]};
  const recs = mineAll().filter(r=>r.name===me.nm || r.mine);
  const p = HubReview.pile(recs.map(r=>({ts:+r.ts, wrong:(r.wrong||[]).map(w=>w.id), asked:r.asked_ids||[]})), store.get("rvok."+me.id, {}));
  const known = l => l.filter(id=>rvOwner(id));
  return {due:known(p.due), today:known(p.today)};
}
function reviewCard(){
  if(!isMember()) return "";
  if(!MR.loading && !MR.err && Date.now()-MR.at>60000) setTimeout(()=>mineRemoteLoad(), 0);
  const p=myPile(), n=Math.min(p.due.length, RV_MAX), t=Math.min(p.today.length, RV_MAX);
  if(!n && !t) return "";
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px">
    <div class="an-ttl"><h2>내 오답 다시 풀기</h2><span class="muted" style="font-size:12px">${n? `복습할 문항 ${p.due.length}개` : `오늘 틀린 ${p.today.length}개`}</span></div>
    <p class="muted" style="margin:0;font-size:13px">${n? "처음에 틀렸던 문제예요. 다시 첫 시도에 맞히면 목록에서 빠져요." : "오늘 틀린 문제는 내일부터 복습에 나와요. 지금 바로 풀 수도 있어요."}</p>
    <button class="btn ${n?"":"ghost"}" id="rv-go" data-rv="${n?"due":"today"}">${n? `복습 ${n}문항 시작` : `지금 ${t}문항 풀기`}</button></section>`;
}
function startReview(kind){
  const ids = myPile()[kind==="today"?"today":"due"].slice(0, RV_MAX);
  if(!ids.length){ go("practice"); return; }
  reviewIds = ids; startQuiz(true);
}
function bindReview(){ const b=$("#rv-go"); if(b) b.onclick=()=>startReview(b.dataset.rv); }

/* ───────── 화면: 혼자 연습 ───────── */
function renderPractice(){
  const set=setById(prac.set), [sn, sc]=SUBJ[set.subj];
  const hk = isMember()? me.id : isGuest()&&me.nm? me.nm : null, hist = hk ? store.get("phist."+hk+"."+set.id, []) : [];
  const hasClass = preset.date===today();
  return `<div class="wrap">
    <section class="card setcard">
      <div class="stkm">${myMg(84,"base","m-pencil")}</div>
      <span class="eyebrow">혼자 연습 · ${korDateShort()}</span>
      <h1>${esc(set.name)}</h1>
      <div class="meta"><span><b>${prac.n}</b>문항</span><span>틀린 문제는 다시 나와요</span></div>
    </section>
    ${reviewCard()}
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="psel">범위</label>
        <select id="psel" class="pick">${menuList(x=>!x.soon && !x.teacherOnly).map(({menu:g, sets:gs})=>`<optgroup label="${esc(g)}">${gs.map(x=>{ const lock=isGuest() && !guestOk(x.id); return `<option value="${x.id}" ${x.id===set.id?"selected":""} ${lock?"disabled":""}>${lock?"🔒 ":""}${esc(mname(x))}${lock?" (원생 전용)":""}</option>`; }).join("")}</optgroup>`).join("")}</select>
      </div>
      <div class="field"><span class="lbl">문항 수</span>
        <div class="seg" role="group" aria-label="문항 수">${nOpts().map(n=>`<button data-pn="${n}" aria-pressed="${n===prac.n}">${n}</button>`).join("")}</div>
      </div>
      ${langField(true)}
      ${authBlock(true)}
      ${hist.length?`<div class="muted" style="font-size:13px">이 범위 지난 기록: 첫 시도 ${hist[hist.length-1].first}/${hist[hist.length-1].n}</div>`:""}
    </section>
    ${startArea(true)}
    <div class="linkrow"><button class="linkbtn" id="to-mine">내 기록 보기 →</button><button class="linkbtn" id="to-rank">연습 랭킹 →</button></div>
    ${isGuest()? contactCard("원외생은 10문항 · 일부 범위만 풀 수 있어요. 전 범위가 궁금하다면") : ""}
    ${hasClass?`<div style="text-align:center"><button class="linkbtn" id="to-class">오늘 퇴근 미션으로 →</button></div>`:`<p class="muted" style="text-align:center;font-size:12px">수업 퇴근 미션은 선생님이 띄운 QR로 들어오세요.</p>`}
  </div>`;
}
function bindPractice(){
  $("#psel").onchange=e=>{ if(isGuest() && !guestOk(e.target.value)){ render(); return; } prac={...prac, set:e.target.value}; store.set("prac", prac); render(); };
  document.querySelectorAll("[data-pn]").forEach(b=>b.onclick=()=>{ if(!nOpts().includes(+b.dataset.pn)) return; prac={...prac, n:+b.dataset.pn}; store.set("prac", prac); render(); });
  bindStart(true);
  bindLang();
  bindReview();
  const tc=$("#to-class"); if(tc) tc.onclick=()=>{ mode="class"; go("entry"); };
  $("#to-mine").onclick=()=>openMine("practice");
  $("#to-rank").onclick=()=>openRank("prac", "practice");
}

const MISSION_CLASSES = () => Object.keys(CONFIG.classes);   // 개념반도 퇴근 미션을 냄 (2026-12-23 선생님 — 12/1 에 뺐던 것을 되돌림)
function clsBtn(c){ const k=(CONFIG.classKind||{})[c]; return k&&k!==c? `<span class="ck">${esc(k)}</span>${esc(c)}` : esc(c); }
let starting=false;
async function startQuiz(practice){
  if(starting) return;
  if(gateMsg(practice)) return;
  if(practice){ fixGuestPrac(); if(!nOpts().includes(prac.n)) prac.n=10; }
  if(!practice && clsFixed()) entry.cls = preset.c;
  if(!practice) reviewIds=null;
  if(!practice) store.set("lastCls", entry.cls);
  const set=setById(reviewIds? "rv:"+reviewIds.join("~") : practice? prac.set : preset.set);
  const nWant = reviewIds? set.review.length : practice? prac.n : preset.n;
  reviewIds=null;
  if(!nWant) return;
  const lang = langFor(practice);
  const disp = me.nm, rid = me.guest? me.nm : me.id;   // 화면엔 가린 이름, 기록엔 일련번호(원외생은 쓴 이름)
  // 서버 채점 (2026-12-01): 시드는 서버가 정해 줌(기록할 때 서버가 같은 문제를 다시 만들어 첫 시도 답을 채점). 서버에 못 닿으면 기기에서 정함(기록은 「미검증」)
  const att = await quizAttempt({rid, set:set.id, n:nWant, practice:!!practice});
  if(att && att.err){ alert(att.err); return; }   // 허브: 번호로 로그인한 브라우저에서만 시작 (2026-12-02 선생님)
  const seed = att ? att.seed : hashStr(today()+"|"+set.id+"|"+rid+"|"+Date.now());
  const plans = planSet(set, nWant, seed);
  S = { set, lang, practice:!!practice, cls: practice? (isGuest()? "원외생" : "연습") : entry.cls, name:disp, rid, n:plans.length, plans, seed, attempt: att ? att.id : "", ans:{},
        round:1, queue:plans.map((_,i)=>i), pos:0, next:[], cleared:new Set(), firstOk:new Set(), firstWrong:[],
        streak:{}, tries:{}, startAt:Date.now(), done:false, q:null, sel:[] };
  loadQ(); go("quiz");
}
/** 서버에 시드 받기 — 3초 안에 못 받으면 null (허브가 아닐 때·주소가 없을 때도 null) */
async function quizAttempt(p){
  if(!(DEV || window.HUB) || !CONFIG.statsUrl) return null;
  starting=true;
  try{
    if(window.HUB && window.HubSession && HubSession.tok){   // 로그인 열쇠를 같이 보냄 — 서버가 번호와 브라우저를 확인
      const t = await HubSession.tok();
      if(!t || !t.ok) return {err: (t && t.error) || "번호로 다시 들어와 주세요."};
      p = {...p, tok:t.tok};
    }
    const ac = typeof AbortController==="function" ? new AbortController() : null, tm = ac ? setTimeout(()=>ac.abort(), 3000) : 0;
    const r = await fetch(CONFIG.statsUrl,{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({action:"quizStart",payload:{...p, env:DEV?"dev":"prod"}}),signal:ac?ac.signal:undefined}).then(x=>x.json());
    clearTimeout(tm);
    if(r && r.error==="login") return {err:"이 브라우저에서는 퇴근 미션을 시작할 수 없어요. 내 번호로 들어갈 수 있는 브라우저에서 해 주세요. (안 되면 선생님께 말해 주세요)"};
    if(r && r.ok && r.id && Number.isInteger(r.seed)) return {id:r.id, seed:r.seed};
    return window.HUB ? {err:"지금은 퇴근 미션을 시작할 수 없어요. 잠시 뒤 다시 눌러 주세요."} : null;
  }catch(e){ return window.HUB ? {err:"인터넷 연결을 확인하고 다시 눌러 주세요."} : null; }
  finally{ starting=false; }
}
function loadQ(){
  const idx=S.queue[S.pos]; S.tries[idx]=(S.tries[idx]||0)+1;
  S.q = buildQ(S.set, S.plans[idx], QSEED(S.seed, idx, S.tries[idx]), S.lang);
  S.sel=[]; S.answered=false;
}

/* ───────── 화면: 풀이 ───────── */
function railHTML(){
  const left=S.n-S.cleared.size, p=S.cleared.size/S.n*100;
  const lap = !S.practice? (S.round>1? S.round+"번째 도전 · ":"")+(S.pos+1)+" / "+S.queue.length : S.round>1? S.round+"번째 바퀴 · 틀린 것만" : (S.pos+1)+" / "+S.queue.length;
  // 첫 시도 정답률 (2026-11-30 선생님): 1바퀴째는 지금까지 처음 푼 문제 중, 그 뒤로는 전체 문제 중
  const tried=S.firstOk.size+S.firstWrong.length, acc = S.round>1? Math.round(S.firstOk.size/S.n*100) : tried? Math.round(S.firstOk.size/tried*100) : null;
  // 집에 가까워질수록 (2026-11-30 선생님): 남은 문제가 2할(최소 2) 이하면 near, 1문제면 last — 집이 반짝이고 몽글이가 들썩임
  const near = left>0 && left<=Math.max(2, Math.ceil(S.n*0.2)), last = left===1;
  const from = S.railP==null? p : Math.min(S.railP, p); S.railP = p;   // 지난 위치에서 출발해 새 위치로 미끄러지게(bindQuiz 에서 옮김)
  const at = v => `clamp(15px, ${v}%, calc(100% - 15px))`;
  return `<div class="qprog${near?" near":""}${last?" last":""}">
    <div class="rowx"><strong>${last?`<span class="almost">집 앞이에요!</span> `:""}집까지 <span class="num">${left}</span>문제</strong><span class="c">${acc!==null?`<span class="acc ${acc>=80?"hi":acc>=50?"mid":"lo"}">정답률 <b>${acc}</b>%</span>`:""}${lap}</span></div>
    <div class="track"><div class="prog" role="progressbar" aria-label="맞힌 문제" aria-valuemin="0" aria-valuemax="${S.n}" aria-valuenow="${S.cleared.size}" data-p="${p}" data-from="${from}"><i style="width:${from}%"></i><span class="rider" style="left:${at(from)}">${myMg(30,"base","m-rocket")}</span></div><span class="home">${HOUSE_SVG}${near?`<i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i>`:""}</span></div>
  </div>`;
}
// 첫 시도에 맞혔을 때 몽글이 세리머니 5가지 — 빙글빙글 · 헤드스핀 · 백덤블링 · 춤 · 통통 (2026-11-30 선생님). 같은 것이 두 번 연달아 나오지 않게
const CELEB = ["spin","head","flip","dance","boing"];
function pickCeleb(){ const pool=CELEB.filter(x=>x!==S.cel); return pool[Math.floor(Math.random()*pool.length)]; }
function renderQuiz(){
  const q=S.q, qs=q.src||S.set, [sn,sc]=SUBJ[qs.subj];
  const keys="1234";
  let choices="";
  if(q.order){
    choices = q.choices.map((c,i)=>{ const o=S.sel.indexOf(i);
      let cls="choice"; if(S.answered){ cls += q.correctOrder[o]===i? " right":" wrong"; }
      return `<button class="${cls}" data-i="${i}" ${S.answered?"disabled":""}><span class="t"><span class="main">${esc(c.main)}</span><span class="sub">${esc(c.sub)}</span></span>${S.answered?`<span class="yr">${c.y}</span>`:""}<span class="ord${o<0?" empty":""}">${o<0?"":o+1}</span></button>`; }).join("");
  } else {
    choices = q.choices.map((c,i)=>{ let cls="choice"+(c.year||c.mono?" year":"");
      if(S.answered){ if(i===q.answer) cls+=" right"; else if(S.sel[0]===i) cls+=" wrong"+(S.just?" just":""); else cls+=" dim"; }
      return `<button class="${cls}" data-i="${i}" ${S.answered?"disabled":""}><span class="k">${keys[i]}</span><span class="t"><span class="main${c.ja?" ja":""}">${esc(c.main)}</span>${c.sub?`<span class="sub">${esc(c.sub)}</span>`:""}</span></button>`; }).join("");
  }
  const showMap = q.map || (S.answered && q.mapAfter);
  const mapIds = (S.answered && q.mapAfter) ? q.mapAfter : (q.map || []);
  let fb="";
  if(S.answered){
    const ok=S.lastOk, firstTry = S.round===1 && S.firstOk.has(S.queue[S.pos]);
    fb = `<section class="fbsheet"><div class="fb ${ok?"ok":"ng"}">${ok? okSVG() : ""}
        <div class="t"><span class="head">${ok? (firstTry? "첫 시도에 맞혔어요" : "이번엔 맞혔어요") : S.practice?"아쉬워요 — 뒤에서 다시 나와요":"아쉬워요 — 끝까지 풀고 처음부터 다시!"}</span><div${S.lang==="ja"?' lang="ja"':""}>${q.explain}</div>${S.locked?`<span class="lock" id="lock">세 번 연속 틀렸어요. 해설을 읽고 <b id="lockn">${LOCK_SEC}</b>초 뒤에 넘어갈 수 있어요.</span>`:""}</div>
        ${ok? `<div class="ch${firstTry&&S.cel?" cel-"+S.cel:""}">${myMg(42,"happy","m-check-happy")}</div>` : ""}</div>
      ${!ok && canAsk()? `<button type="button" class="btn ghost" id="ask-q">이 문제 질문하기</button>`:""}
      <button class="btn" id="next" ${S.locked?"disabled":""}>${ok?"다음":"확인했어요"}</button></section>`;
  }
  return `<div class="wrap">
    ${railHTML()}
    <section class="card q qcard"${S.lang==="ja"?' lang="ja"':""}>
      <div class="qtag"><span class="chip" style="--c:${sc}">${esc(S.lang==="ja"&&GROUP_JA[qs.group]||qs.group)}${S.set.composite&&qs.id.startsWith("w-")?" · "+esc(qs.name):""}</span><span>${esc(q.tag)}</span></div>
      <div class="prompt">${q.pass? passageHTML(q) : q.prompt + (q.subPrompt?`<span style="display:block;font-size:16px;margin-top:6px">${q.subPrompt}</span>`:"")}${q.orderHint&&!S.answered?`<span class="muted" style="display:block;font-size:13px;font-weight:500;margin-top:6px">잘못 눌렀으면 다시 누르면 취소돼요</span>`:""}</div>
      ${showMap?`<div class="mapbox">${mapSVG(mapIds,{ring:q.ring})}</div>`:""}
      ${q.svg?`<div class="mapbox">${S.answered && q.svgAfter? q.svgAfter : q.svg}</div>`:""}${S.answered && q.svgAfter && !q.svg?`<div class="mapbox">${q.svgAfter}</div>`:""}
      <div class="choices${(showMap||q.svg) && !q.order && q.choices.every(c=>String(c.main).length<=8) ? " grid2":""}">${choices}</div>
    </section>
    ${fb}
  </div>`;
}
/* ── 틀린 문제를 바로 질문 (2026-12-23 선생님): 허브에서만. 문제·보기·정답·내가 고른 답을 내용에 채워 질문 시트를 띄움(올리는 것은 학생이 확인한 뒤) ── */
const canAsk = ()=> !!(window.HUB && window.HubSession && HubSession.call && !hubAdmin());
const plainText = h => { const d=document.createElement("div"); d.innerHTML=String(h==null?"":h).replace(/<svg[\s\S]*?<\/svg>/g,"").replace(/<br\s*\/?>|<\/(div|p|li)>/g,"\n"); return d.textContent.replace(/[ \t]+/g," ").replace(/\s*\n\s*/g,"\n").trim(); };
function askDraft(){
  const q=S.q, qs=q.src||S.set, subj=(SUBJ[qs.subj]||SUBJ[S.set.subj]||[])[0];
  const text = q.pass? q.pass.map(plainText).join("\n")+"\n"+plainText(q.subPrompt) : [plainText(q.prompt), plainText(q.subPrompt)].filter(Boolean).join("\n");
  const name = c => plainText(c.main)+(c.sub? " ("+plainText(c.sub)+")":"");
  const list = q.choices.map((c,i)=>(i+1)+") "+name(c)).join("\n");
  const num = a => a.map(i=>i+1).join(" → ");
  const right = q.order? num(q.correctOrder) : String(q.answer+1), mine = q.order? num(S.sel) : String(S.sel[0]+1);
  const body = "[문제]\n"+text+(q.map||q.svg? "\n(그림은 빠져 있어요)":"")+"\n\n"+list+"\n\n정답: "+right+" / 내가 고른 답: "+mine+"\n\n[궁금한 점]\n";
  return { subject: ["정치","경제","현대사회","지리","역사"].indexOf(subj)>=0? subj : "", title: (String(q.tag||qs.name||"퇴근 미션")+" 문제 질문").slice(0,80), body: body.slice(0,1900) };
}
function askQuestion(btn){
  const d=askDraft();   // 누른 때의 문제로 (불러오는 동안 화면이 바뀌어도)
  const load = window.HubQna? Promise.resolve() : new Promise((res,rej)=>{ const s=document.createElement("script"); s.src="qna/qna.js?v="+Date.now(); s.onload=res; s.onerror=rej; document.head.appendChild(s); });
  load.then(()=>HubQna.ask(Object.assign({ session:HubSession, onDone:()=>{ btn.textContent="질문을 올렸어요 ✓ 「질문」 탭에서 볼 수 있어요"; btn.disabled=true; } }, d)))
    .catch(()=>{ btn.textContent="잠시 뒤에 다시 눌러 주세요"; });
}
function bindQuiz(){
  document.querySelectorAll(".choice[data-i]").forEach(b=>b.onclick=()=>choose(+b.dataset.i));
  const nx=$("#next"); if(nx) nx.onclick=advance;
  const aq=$("#ask-q"); if(aq) aq.onclick=()=>askQuestion(aq);
  const pr=$(".qprog .prog");   // 막대·몽글이를 지난 자리에서 새 자리로 (다시 그려도 미끄러지게) + 한 칸 갈 때 폴짝
  if(pr && pr.dataset.p!==pr.dataset.from){ const to=pr.dataset.p, fill=pr.querySelector("i"), rd=pr.querySelector(".rider");
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(fill) fill.style.width=to+"%"; if(rd){ rd.style.left=`clamp(15px, ${to}%, calc(100% - 15px))`; rd.classList.add("hop"); } })); }
  if(S.just){ S.just=false; const fs=$(".fbsheet"); if(fs && fs.scrollIntoView){ const rm=window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; try{ fs.scrollIntoView({block:"nearest", behavior:rm?"auto":"smooth"}); }catch(e){} } }
  if(S.locked){ let n=LOCK_SEC; clearInterval(lockTimer); lockTimer=setInterval(()=>{ n--; const el=$("#lockn"); if(el) el.textContent=n; if(n<=0){ clearInterval(lockTimer); S.locked=false; const b=$("#next"); if(b) b.disabled=false; const l=$("#lock"); if(l) l.textContent="이제 넘어갈 수 있어요."; } },1000); }
}
function choose(i){
  if(S.answered) return;
  const q=S.q;
  if(q.order){ const at=S.sel.indexOf(i); if(at>=0){ S.sel.splice(at,1); render(); return; }   // 고른 것을 다시 누르면 취소 (2026-10-24)
    S.sel.push(i); if(S.sel.length<q.choices.length){ render(); return; } }
  else S.sel=[i];
  const ok = q.order ? S.sel.every((v,k)=>v===q.correctOrder[k]) : i===q.answer;
  const idx=S.queue[S.pos];
  if(S.tries[idx]===1 && !(idx in S.ans)) S.ans[idx] = q.order ? S.sel.join(".") : String(i);   // 첫 시도 답(서버 채점용)
  S.answered=true; S.lastOk=ok; S.just=true;
  if(ok){ S.cleared.add(idx); S.streak[idx]=0; S.missRun=0; if(S.round===1){ S.firstOk.add(idx); S.cel=pickCeleb(); } S.locked=false; }
  else { S.streak[idx]=(S.streak[idx]||0)+1; S.missRun=(S.missRun||0)+1; S.next.push(idx); if(S.round===1) S.firstWrong.push(idx); S.locked = S.missRun>=3; }   // 문제가 달라도 세 번 연속 틀리면 잠금 (2026-11-30)
  render();
}
function advance(){
  clearTimeout(advTimer); clearInterval(lockTimer);
  if(!S.answered || S.locked) return;
  S.pos++;
  if(S.pos>=S.queue.length){
    if(S.next.length){
      S.round++; S.lastMiss=S.next.length; S.pos=0;
      if(S.practice) S.queue=S.next;                                   // 연습: 틀린 것만 다시
      else { S.queue=S.plans.map((_,i)=>i); S.cleared=new Set(); }      // 퇴근 미션: 한 번에 전부 맞혀야 통과 → 처음부터
      S.next=[]; go("lap"); return;
    }
    finish(); return;
  }
  loadQ(); render(); window.scrollTo({top:0});
}
function renderLap(){
  return `<div class="wrap">${railHTML()}
    ${S.practice
      ? `<section class="card lapcard"><span class="eyebrow">${S.round}번째 바퀴</span><span class="n">${S.queue.length}</span><h2>틀린 문제만 다시!</h2><p class="muted" style="margin:0">보기 순서와 오답이 바뀌어서 나와요.</p></section>`
      : `<section class="card lapcard"><span class="eyebrow">${S.round}번째 도전</span><span class="n">↺</span><h2>처음부터 다시!</h2><p style="margin:0;font-weight:600">지난 도전에서 <b style="color:var(--stop)">${S.lastMiss}문제</b> 틀렸어요</p><p class="muted" style="margin:0">${S.n}문제를 한 번에 전부 맞혀야 집에 갈 수 있어요.<br>보기 순서와 오답이 바뀌어서 나와요.</p></section>`}
    <button class="btn" id="go">${S.practice?"다시 풀기":"처음부터 다시 도전"}</button></div>`;
}
function bindLap(){ $("#go").onclick=()=>{ loadQ(); go("quiz"); }; }

/* ───────── 퇴근증 ───────── */
function finish(){
  S.done=true; S.endAt=Date.now();
  const date=today();
  const first=S.firstOk.size;
  const histKey=(S.practice?"phist.":"hist.")+(S.rid||S.name)+"."+S.set.id;
  const hist=store.get(histKey, []);
  S.prev = hist.length? hist[hist.length-1] : null;
  hist.push({date, first, n:S.n}); store.set(histKey, hist.slice(-20));
  const asked = S.set.review ? S.plans.map(pl=>itemId("",pl.it)) : [];
  if(S.set.review && S.rid){ const ok=store.get("rvok."+S.rid, {}); [...S.firstOk].forEach(i=>ok[itemId("",S.plans[i].it)]=Date.now()); store.set("rvok."+S.rid, ok); }
  const rec = { lang:S.lang, asked, ts:new Date().toISOString(), hm:fmtTime(new Date()).slice(0,5), date, cls:S.cls, name:S.name, rid:S.rid||S.name, set:S.set.id, setName:(S.practice?"연습 · ":"")+setLabel(S.set), n:S.n, first,
    elapsed:S.endAt-S.startAt, rounds:S.round, wrong:S.firstWrong.map(i=>({id:itemId(S.set.id,S.plans[i].it), name:itemName(S.plans[i].it)})) };
  if(!S.practice){ const log=store.get("log", []); log.push(rec); store.set("log", log.slice(-500)); }
  { const my=store.get("mylog", []); my.push({ts:rec.ts, name:S.name, cls:S.cls, set:S.set.id, setName:setLabel(S.set), n:S.n, first, sec:Math.round(rec.elapsed/1000), rounds:S.round, wrong:rec.wrong, practice:!!S.practice, lang:S.lang, asked}); store.set("mylog", my.slice(-500)); }
  S.sent = submit(rec); MR.at=0;
  go(S.practice? "result" : "ticket");
}
function submit(rec){
  if(window.HUB){   // 허브(개발판·본판 모두): 새 서버(Supabase)의 퀴즈기록 표로 보냄 (판='dev'|'prod')
    try{ fetch(CONFIG.statsUrl,{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({action:"quizLog",payload:{rid:rec.rid||"",name:rec.name||"",cls:rec.cls,setName:rec.setName,first:rec.first,n:rec.n,elapsed:Math.round(rec.elapsed/1000),wrong:rec.wrong.map(w=>w.id+" "+w.name).join(", "),rounds:rec.rounds,attempt:S.attempt||"",lang:rec.lang,review:(rec.asked||[]).join(" "),ans:Array.from({length:S.n},(_,k)=>k in S.ans? S.ans[k] : ""),env:DEV?"dev":"prod"}})}).catch(()=>{}); return true; }catch(e){ return false; }
  }
  return false;   // 허브 밖(옛 단독 페이지)은 이 기기에만 저장 — 구글 폼 전송은 2026-12-15 뺌
}
function korDate(d){ return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]}요일)`; }
function korDateShort(d=new Date()){ return `${d.getMonth()+1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`; }
function mixLine(){
  if(!S.set.composite) return `${S.n}문항`;
  const cnt={}; S.plans.forEach(pl=>{ const g=setById(pl.sid).group; cnt[g]=(cnt[g]||0)+1; });
  return Object.entries(cnt).map(([g,c])=>`${g} ${c}`).join(" · ") + ` · 총 ${S.n}문항`;
}
function renderTicket(){   // 퇴근증 = 시안 A 「클레이 카드」(2026-12-01 선생님). 몽글이는 그 학생이 꾸민 모습. 선생님이 문 앞에서 보는 정보(반·이름·오늘 암호·현재 시각·도전 횟수·첫 시도·푼 문제·시간)는 카드 한 장에
  const date=today(), code=dailyCode(date, S.set.id);
  let growth = "첫 기록이에요";
  if(S.prev){ const d=S.firstOk.size-S.prev.first; growth = d>0? `지난번 ${S.prev.first}/${S.prev.n} → <span class="up">+${d}</span>` : d===0? `지난번과 같아요 (${S.prev.first}/${S.prev.n})` : `지난번 ${S.prev.first}/${S.prev.n}`; }
  const setTxt = S.set.custom? S.set.name : S.set.composite? "통합본 테스트" : S.set.group+" · "+S.set.name;
  const solved = Object.values(S.tries).reduce((a,b)=>a+b,0);
  const pass = S.round>1? S.round+"번째 도전에 통과" : "한 번에 통과";
  const d=new Date(S.endAt), when = (d.getMonth()+1)+"월 "+d.getDate()+"일 ("+"일월화수목금토"[d.getDay()]+")";
  return `<div class="tk">
    <div class="tk-stage"><div class="tk-ped" aria-hidden="true"></div><div class="tk-ch">${myMg(168,"happy","")}</div></div>
    <h1 class="tk-h">퇴근 완료!</h1>
    <p class="tk-say">${S.n}문제 전부 정답. <b>집에 가도 돼요.</b></p>
    <section class="tk-card" aria-label="퇴근증">
      <div class="tk-who"><b>${esc(S.name)}</b><span>${esc(S.cls)}</span><time>${esc(when)}</time></div>
      <div class="tk-set">${esc(setTxt)} · ${pass}${S.lang==="ja"?" · 日本語":""}<small>${esc(mixLine())}</small></div>
      <div class="tk-big"><div><span>오늘 암호</span><b class="code">${code}</b></div><div><span>현재 시각</span><b class="clock" id="clock">${fmtTime(new Date())}</b></div></div>
      <div class="tk-rec"><div><b>${S.round}회</b><span>도전 횟수</span></div><div><b>${S.firstOk.size}/${S.n}</b><span>첫 시도 정답</span></div><div><b>${solved}문제</b><span>푼 문제</span></div><div><b>${fmtDur(S.endAt-S.startAt)}</b><span>걸린 시간</span></div></div>
    </section>
    <p class="tk-show">문 앞에서 이 화면을 선생님께 보여 주세요</p>
    <p class="tk-growth">${growth} · ${S.sent?"결과가 저장됐어요":"이 기기에만 저장됐어요"}</p>
    <button class="tk-btn" id="to-rank">퇴근 미션 랭킹 보기</button>
    <div class="tk-links"><button class="linkbtn" id="to-mine">내 기록 보기</button><button class="linkbtn" id="again">처음 화면으로</button></div>
  </div>`;
}
function renderResult(){
  let growth = "이 범위 첫 기록이에요";
  if(S.prev){ const d=S.firstOk.size-S.prev.first; growth = d>0? `지난번 ${S.prev.first}/${S.prev.n} → <span class="up">+${d}</span>` : d===0? `지난번과 같아요 (${S.prev.first}/${S.prev.n})` : `지난번 ${S.prev.first}/${S.prev.n}`; }
  return `<div class="wrap">
    <section class="card prac-res" aria-label="연습 결과">
      <div class="mas-row"><span class="mg" style="width:84px">${myMg(84,"happy","m-party-happy")}</span></div>
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="prac-tag">${S.set.review?"오답 복습":"연습"}${S.lang==="ja"?" · 日本語":""}</span><span class="muted" style="font-size:12px">${korDate(new Date(S.endAt))}</span></div>
      <div><span class="chip" style="--c:${SUBJ[S.set.subj][1]}">${esc(S.set.group)}</span></div>
      <h1 style="font-size:22px">${esc(S.set.name)} 다 맞혔어요</h1>
      <div class="muted" style="font-size:13px">${esc(mixLine())}</div>
      <div class="t-grid">
        <div class="f"><span>이름</span><b>${esc(S.name)}</b></div>
        <div class="f mono"><span>시도 횟수</span><b>${S.round}회</b></div>
        <div class="f mono"><span>첫 시도 정답</span><b>${S.firstOk.size} / ${S.n}</b></div>
        <div class="f mono"><span>푼 문제 수</span><b>${Object.values(S.tries).reduce((a,b)=>a+b,0)}문제</b></div>
        <div class="f mono"><span>걸린 시간</span><b>${fmtDur(S.endAt-S.startAt)}</b></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="growth">${growth}</span><span class="muted" style="font-size:12px">${S.round>1? S.round+"번째 시도에 완료":"한 번에 완료!"}</span></div>
      ${S.firstWrong.length? `<div class="field"><span class="lbl">처음에 틀린 것</span><div${S.lang==="ja"?' lang="ja"':""} class="muted" style="font-size:13px;line-height:1.6">${S.firstWrong.map(i=>{ const it=S.plans[i].it; if(S.lang!=="ja") return esc(itemLabel(it)); const c=it.src && (JA().c||{})[it.src]; const t=c? c.q : it.ja || it.kj || itemLabel(it); return esc(t.length>42? t.slice(0,40)+"…" : t); }).join(" · ")}</div></div>`:""}
    </section>
    <button class="btn" id="again-same">${S.set.review?"연습 화면으로":"같은 범위 한 번 더"}</button>
    <button class="btn ghost" id="again">다른 범위 고르기</button>
    <div class="linkrow"><button class="linkbtn" id="to-mine">내 기록 보기 →</button><button class="linkbtn" id="to-rank">연습 랭킹 →</button></div>
    ${S.cls==="원외생"? contactCard("전 범위·더 많은 문항으로 풀고 싶다면") : ""}
  </div>`;
}
function bindResult(){
  $("#again-same").onclick=()=>{ if(S.set.review){ S=null; go("practice"); } else startQuiz(true); };
  $("#again").onclick=()=>{ S=null; go("practice"); };
  $("#to-mine").onclick=()=>{ S=null; openMine("practice"); };
  $("#to-rank").onclick=()=>{ S=null; openRank("prac", "practice"); };
}
function bindTicket(){
  clearInterval(clockTimer); clockTimer=setInterval(()=>{ const c=$("#clock"); if(!c || document.hidden || !c.offsetParent) return; c.textContent=fmtTime(new Date()); },1000);   // 다른 탭·꺼진 화면에서는 쉬기
  $("#again").onclick=()=>{ S=null; go(home()); };
  $("#to-mine").onclick=()=>{ clearInterval(clockTimer); openMine(home()); };
  $("#to-rank").onclick=()=>{ clearInterval(clockTimer); openRank("cls", home()); };
}


/* ───────── 내 기록 (이 기기에 저장된 기록만) ───────── */
let mineBack = null, mineName = null;
/* 서버에 있는 내 기록 (2026-12-16): 다른 기기·브라우저에서 푼 것까지. 허브 로그인(원생)일 때만. 못 받으면 이 폰 기록만 */
const MR = { recs:null, loading:false, err:false, at:0 };
function mineRemoteLoad(force){
  if(!(window.HUB && window.HubSession && HubSession.tok) || MR.loading) return;
  if(!force && MR.recs && Date.now()-MR.at<60000) return;
  MR.loading=true; MR.err=false;
  HubSession.tok().then(t=>{ if(!t||!t.ok) throw 0; return fetch(CONFIG.statsUrl,{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({action:"quizMine",payload:{tok:t.tok, env:DEV?"dev":"prod"}})}).then(x=>x.json()); })
    .then(d=>{ if(!d||!d.ok) throw 0; MR.recs=anParse(d.head,d.rows); MR.at=Date.now(); }).catch(()=>{ MR.err=true; })
    .then(()=>{ MR.loading=false; if(view==="mine"||view==="practice") render(); });
}
function mineAll(){
  const seen=new Set(), out=[];
  const add=(r,practice)=>{ if(!r||!r.ts||!r.name||seen.has(r.ts)) return; seen.add(r.ts);
    const set=SETS.find(x=>x.id===r.set) || anSet(r.setName); const n=+r.n, first=+r.first; if(!n) return;
    const wrong=r.wrong||[]; const {asked,wg}=anDerive(set, r.setName, n, first, wrong);
    out.push({ts:new Date(r.ts), name:r.name, key:String(r.name).replace(/\s+/g,""), cls:practice?"연습":r.cls, setName:String(r.setName||"").replace(/^연습 · /,""), set, practice, first, n,
      sec: r.sec!=null? +r.sec : Math.round((+r.elapsed||0)/1000), rounds:+r.rounds||1, wrong, asked, wg, lang:r.lang||"", asked_ids:Array.isArray(r.asked)? r.asked : []}); };
  store.get("mylog", []).forEach(r=>add(r, !!r.practice));
  store.get("log", []).forEach(r=>add(r, false));
  if(MR.recs && MR.recs.length){   // 서버 기록이 기준. 이 폰에만 있는(아직 못 보낸) 기록은 서버에 같은 것이 없을 때만 더함
    const rn=new Set(MR.recs.map(r=>r.name));
    const near=l=>MR.recs.some(r=>r.first===l.first && r.n===l.n && Math.abs(r.ts-l.ts)<5*6e4);
    return [...MR.recs.map(r=>({...r, mine:true})), ...out.filter(l=>rn.has(l.name) && !near(l))].sort((a,b)=>a.ts-b.ts);
  }
  return out.sort((a,b)=>a.ts-b.ts);
}
function streakDays(rs){
  const days=new Set(rs.map(r=>r.ts.toDateString())); let n=0; const d=new Date();
  if(!days.has(d.toDateString())) d.setDate(d.getDate()-1);
  while(days.has(d.toDateString())){ n++; d.setDate(d.getDate()-1); }
  return n;
}
/* ───── 내 기록 그래프 (성적 노트 느낌: 요약 줄 · 면적 그래프 · 둥근 막대 · 점선 평균) 2026-12-16 ───── */
const monOf = d => { const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const accCol = v => v==null? "var(--track)" : v>=.8? "var(--ok)" : v>=.5? "var(--pt)" : "var(--warn)";
function weekBarsHTML(rs){
  const thisW = monOf(new Date()), W=[];
  for(let i=7;i>=0;i--){ const d=new Date(thisW); d.setDate(d.getDate()-7*i); W.push({d, cls:0, prac:0}); }
  rs.forEach(r=>{ const m=monOf(r.ts).getTime(), w=W.find(x=>x.d.getTime()===m); if(w){ if(r.practice) w.prac+=r.n; else w.cls+=r.n; } });
  const tot=W.map(w=>w.cls+w.prac), mx=Math.max(10, ...tot), act=tot.filter(t=>t>0), avg=act.length? act.reduce((a,b)=>a+b,0)/act.length : 0;
  return `<div class="wbars">${avg? `<i class="wavg" style="bottom:${(18+avg/mx*104).toFixed(1)}px" title="공부한 주 평균 ${Math.round(avg)}문항"></i>` : ""}${W.map((w,i)=>{ const t=tot[i];
    return `<div class="wbar${i===7?" now":""}" title="${mmdd(w.d)} 주 · 수업 ${w.cls}문항 · 연습 ${w.prac}문항">
      <span class="wv">${t||""}</span>
      <span class="wcol"><i class="wp" style="height:${w.prac/mx*100}%"></i><i class="wc" style="height:${w.cls/mx*100}%"></i></span>
      <span class="wl">${mmdd(w.d)}</span></div>`; }).join("")}</div>`;
}
/* 정답률 흐름: 공부한 날마다 첫 시도 정답률(그날 합계), 면적 + 점선 평균 + 마지막 점 */
function areaSVG(rs){
  const by=new Map(); rs.forEach(r=>{ const k=r.ts.toDateString(), x=by.get(k)||{d:r.ts,f:0,n:0}; x.f+=r.first; x.n+=r.n; by.set(k,x); });
  const D=[...by.values()].slice(-14), n=D.length; if(!n) return "";
  const tf=rs.reduce((a,r)=>a+r.first,0), tn=rs.reduce((a,r)=>a+r.n,0), avg=tn? tf/tn : 0;
  const W=440,H=200,L=34,R=14,T=32,B=26, x=i=> n<2? (L+W-R)/2 : L+i*(W-L-R)/(n-1), y=a=>T+(1-a)*(H-T-B);
  const P=D.map((d,i)=>[x(i), y(d.f/d.n), d]);
  const grid=[0,.5,1].map(a=>`<line x1="${L}" x2="${W-R}" y1="${y(a)}" y2="${y(a)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${y(a)+4}" text-anchor="end" class="ax">${a*100}</text>`).join("");
  const line=P.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
  const area= n>1? `<path d="${line} L${P[n-1][0].toFixed(1)} ${y(0)} L${P[0][0].toFixed(1)} ${y(0)} Z" fill="url(#qzArea)"/><path d="${line}" fill="none" stroke="var(--pt)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : "";
  const dots=P.map((p,i)=>{ const last=i===n-1, a=p[2].f/p[2].n; return `<g class="pt"><circle cx="${p[0]}" cy="${p[1]}" r="12" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="${last?5.5:3.5}" fill="${last?"var(--pt)":"var(--card)"}" stroke="var(--pt)" stroke-width="2"/><title>${mmdd(p[2].d)} · ${Math.round(a*100)}% (${p[2].f}/${p[2].n})</title></g>`; }).join("");
  const lp=P[n-1], lv=Math.round(lp[2].f/lp[2].n*100), bx=Math.min(Math.max(lp[0],L+18),W-R-18);
  const badge=`<g><rect x="${bx-19}" y="${lp[1]-27}" width="38" height="19" rx="9.5" fill="var(--ink)"/><text x="${bx}" y="${lp[1]-13.5}" text-anchor="middle" class="bdg">${lv}%</text></g>`;
  const avgl=`<line x1="${L}" x2="${W-R}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--sub)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  const xl=`<text x="${x(0)}" y="${H-7}" class="ax" text-anchor="${n<2?"middle":"start"}">${mmdd(D[0].d)}</text>${n>1?`<text x="${x(n-1)}" y="${H-7}" class="ax" text-anchor="end">${mmdd(D[n-1].d)}</text>`:""}`;
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="첫 시도 정답률 흐름"><defs><linearGradient id="qzArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pt)" stop-opacity=".28"/><stop offset="1" stop-color="var(--pt)" stop-opacity="0"/></linearGradient></defs>${grid}${area}${avgl}${dots}${badge}${xl}</svg>
    <div class="lg"><span><i class="lgl"></i>하루 정답률</span><span><i class="lgl dash"></i>전체 평균 ${Math.round(avg*100)}%</span></div>`;
}
/* 수업 vs 연습 도넛 (푼 문항 수 기준) */
function donutHTML(rs){
  const c=rs.filter(r=>!r.practice).reduce((a,r)=>a+r.n,0), p=rs.filter(r=>r.practice).reduce((a,r)=>a+r.n,0), t=c+p; if(!t) return "";
  const R=44, C=2*Math.PI*R, cl=c/t*C, pr=p/t*C;
  return `<div class="donut"><svg viewBox="0 0 110 110" role="img" aria-label="수업과 연습 비율"><circle cx="55" cy="55" r="${R}" fill="none" stroke="var(--track)" stroke-width="14"/>
    <circle cx="55" cy="55" r="${R}" fill="none" stroke="var(--pt)" stroke-width="14" stroke-dasharray="${cl} ${C-cl}" transform="rotate(-90 55 55)" stroke-linecap="butt"/>
    <circle cx="55" cy="55" r="${R}" fill="none" stroke="var(--pt)" stroke-opacity=".35" stroke-width="14" stroke-dasharray="${pr} ${C-pr}" stroke-dashoffset="${-cl}" transform="rotate(-90 55 55)"/>
    <text x="55" y="53" text-anchor="middle" class="dn">${t}</text><text x="55" y="68" text-anchor="middle" class="dl">문항</text></svg>
    <div class="dkey"><div><i class="sw"></i>퇴근 미션(수업) <b>${c}</b><small>${Math.round(c/t*100)}%</small></div><div><i class="sw prac"></i>혼자 연습 <b>${p}</b><small>${Math.round(p/t*100)}%</small></div></div></div>`;
}
/* 영역별 막대: 80%↑ 초록 · 50%↑ 보라 · 그 아래 빨강, 80% 점선 */
function fieldBarsHTML(s){
  const L=AN_GROUPS.map(g=>({g,a:s.g[g].a,ok:s.g[g].a-s.g[g].w,v:s.g[g].a? 1-s.g[g].w/s.g[g].a : null}));
  const cand=L.filter(x=>x.a>=3), weak=cand.length>=2? cand.slice().sort((a,b)=>a.v-b.v)[0].g : null;
  return `<div class="fbars"><i class="goal" title="80%"></i>${L.map(x=>`<div class="fbar${x.a?"":" none"}"><span class="g">${esc(x.g)}${x.g===weak?'<em class="wk">약함</em>':""}</span>
    <span class="track">${x.v!=null?`<i style="width:${Math.max(x.v*100,2)}%;background:${accCol(x.v)}"></i>`:""}</span>
    <span class="v">${x.v!=null? pct(x.v) : "–"}<small>${x.a? ` ${x.ok}/${x.a}` : ""}</small></span></div>`).join("")}</div>
    <div class="lg"><span><i class="lgb" style="background:var(--ok)"></i>80%↑</span><span><i class="lgb" style="background:var(--pt)"></i>50%↑</span><span><i class="lgb" style="background:var(--warn)"></i>50% 미만</span></div>`;
}
/* 공부 달력: 최근 5주, 월~일, 그날 푼 문항 수에 따라 진하게 */
function heatCalHTML(rs){
  const by={}; rs.forEach(r=>{ const k=r.ts.toDateString(); by[k]=(by[k]||0)+r.n; });
  const m0=monOf(new Date()); m0.setDate(m0.getDate()-28); const today=new Date(); today.setHours(0,0,0,0); const cells=[];
  const dn=["월","화","수","목","금","토","일"];
  for(let w=0;w<5;w++) for(let d=0;d<7;d++){ const x=new Date(m0); x.setDate(x.getDate()+w*7+d); const v=by[x.toDateString()]||0, fut=x>today;
    cells.push(`<i class="hc${fut?" fut":v>=40?" l3":v>=20?" l2":v>0?" l1":""}${x.getTime()===today.getTime()?" tod":""}" title="${mmdd(x)} · ${fut?"":v+"문항"}" style="grid-row:${d+1};grid-column:${w+2}"></i>`); }
  return `<div class="heat">${dn.map((t,i)=>`<span class="hd" style="grid-row:${i+1};grid-column:1">${t}</span>`).join("")}${cells.join("")}</div>
    <div class="lg"><span>적게</span><i class="hc l1"></i><i class="hc l2"></i><i class="hc l3"></i><span>많이 (10 · 20 · 40문항)</span></div>`;
}
function accDelta(rs){
  const cut=Date.now()-7*864e5, a=rs.filter(r=>r.ts>=cut), b=rs.filter(r=>r.ts<cut), f=x=>x.reduce((t,r)=>t+r.first,0)/Math.max(1,x.reduce((t,r)=>t+r.n,0));
  if(!a.length||!b.length) return "첫 시도에 맞힌 비율";
  const d=Math.round((f(a)-f(b))*100); return d===0? "지난주와 같아요" : `지난주보다 ${Math.abs(d)}%p ${d>0?"높아요":"낮아요"}`;
}
function renderMine(){
  const all=mineAll(), names=[...new Set(all.map(r=>r.name))];
  if(!mineName || !names.includes(mineName)) mineName = names.includes(entry.name)? entry.name : (names.includes(store.get("lastName",""))? store.get("lastName","") : names[names.length-1]);
  const back=`<button class="btn small ghost" id="mine-back" style="align-self:flex-start">← 돌아가기</button>`;
  const note=`<p class="hint" style="text-align:center">${MR.recs? "서버에 저장된 기록이에요. 다른 기기에서 푼 것도 함께 보여요." : MR.loading? "서버 기록을 불러오는 중이에요…" : "이 폰(브라우저)에서 푼 기록만 보여요."}</p>`;
  if(!all.length) return `<div class="wrap">${back}<section class="card an-msg">${MR.loading? "기록을 불러오는 중이에요…" : "아직 저장된 기록이 없어요.<br>퀴즈를 한 번 끝까지 풀면 여기에 쌓여요."}</section>${note}</div>`;
  const rs=all.filter(r=>r.name===mineName), s=anSum(rs);
  const since7=Date.now()-7*864e5, p7=rs.filter(r=>r.practice && r.ts>=since7).length, st=streakDays(rs);
  const bySet={}; rs.forEach(r=>{ const k=r.set? setLabel(r.set) : r.setName; const x=bySet[k]||(bySet[k]={k,c:0,f:0,q:0,last:r.ts}); x.c++; x.f+=r.first; x.q+=r.n; x.last=r.ts; });
  const sets=Object.values(bySet).sort((a,b)=>b.last-a.last);
  const worst=anWorst(rs, 10), recent=rs.slice(-10).reverse();
  return `<div class="wrap mine">
    ${back}
    <section class="card setcard" style="gap:8px">
      <div class="stkm">${myMg(84,"base","m-book-happy")}</div>
      <span class="eyebrow">내 기록</span>
      <h1>${esc(mineName)}</h1>
      ${names.length>1? `<select id="mine-name" class="pick" aria-label="이름">${names.map(n=>`<option ${n===mineName?"selected":""}>${esc(n)}</option>`).join("")}</select>` : ""}
    </section>
    <section class="card sumcard">
      <div class="sum"><span><i class="dt"></i>푼 문항</span><b>${rs.reduce((a,r)=>a+r.n,0)}<small>개</small></b><em>${s.n}회 · 수업 ${s.cls} · 연습 ${s.prac}</em></div>
      <div class="sum"><span><i class="dt a"></i>첫 시도 정답률</span><b>${pct(s.acc)}</b><em>${accDelta(rs)}</em></div>
      <div class="sum"><span>연속 공부</span><b>${st}<small>일</small></b><em>${st? "오늘도 이어가요!" : "오늘 한 세트 풀어볼까요?"}</em></div>
      <div class="sum"><span>이번 주</span><b>${rs.filter(r=>r.ts>=monOf(new Date())).reduce((a,r)=>a+r.n,0)}<small>문항</small></b><em>최근 7일 연습 ${p7}회</em></div>
    </section>
    <section class="card an-card"><div class="an-ttl"><h2>정답률 흐름</h2><span class="muted" style="font-size:12px">첫 시도 · 최근 14일</span></div>${areaSVG(rs)}</section>
    <section class="card an-card"><div class="an-ttl"><h2>주별 학습량</h2><span class="legend"><i class="barkey"></i>수업 <i class="barkey prac"></i>연습</span></div>${weekBarsHTML(rs)}<p class="hint" style="margin:0">최근 8주 · 푼 문항 수 · 점선은 공부한 주의 평균</p></section>
    <section class="card an-card"><div class="an-ttl"><h2>수업 vs 연습</h2><span class="muted" style="font-size:12px">푼 문항 기준</span></div>${donutHTML(rs)}</section>
    <section class="card an-card"><div class="an-ttl"><h2>영역별 첫 시도 정답률</h2></div>${fieldBarsHTML(s)}</section>
    <section class="card an-card"><div class="an-ttl"><h2>공부 달력</h2><span class="muted" style="font-size:12px">최근 5주</span></div>${heatCalHTML(rs)}</section>
    <section class="card an-card"><div class="an-ttl"><h2>자주 틀린 문항</h2><span class="muted" style="font-size:12px">첫 시도 기준</span></div>
      ${worst.length? `<ol class="wlist">${worst.map(w=>`<li><span class="gchip">${esc(w.g||"기타")}</span><span class="lb">${esc(w.label)}</span><span class="c">${w.c}회</span></li>`).join("")}</ol>` : `<div class="empty">첫 시도에 틀린 문항이 없어요. 👏</div>`}</section>
    <section class="card an-card"><div class="an-ttl"><h2>범위별</h2></div><div class="tbl"><table><thead><tr><th>범위</th><th>횟수</th><th>정답률</th><th>마지막</th></tr></thead><tbody>
      ${sets.map(x=>`<tr><td>${esc(x.k)}</td><td class="num">${x.c}</td><td class="num">${pct(x.f/x.q)}</td><td class="muted">${agoTxt(x.last)}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="card an-card"><div class="an-ttl"><h2>최근 기록</h2></div><div class="tbl"><table><thead><tr><th>날짜</th><th>구분</th><th>범위</th><th>언어</th><th>첫 시도</th><th>시간</th></tr></thead><tbody>
      ${recent.map(r=>`<tr><td class="num">${mmdd(r.ts)}</td><td>${r.practice?"연습":"수업"}</td><td>${esc(r.set? setLabel(r.set) : r.setName)}</td><td>${langName(r.lang)||"한국어"}</td><td class="num">${r.first}/${r.n}</td><td class="num">${fmtDur(r.sec*1000)}</td></tr>`).join("")}</tbody></table></div></section>
    ${note}
  </div>`;
}
function bindMine(){
  $("#mine-back").onclick=()=>{ const b=mineBack||home(); mineBack=null; go(b); };
  const sel=$("#mine-name"); if(sel) sel.onchange=()=>{ mineName=sel.value; render(); };
}
function openMine(from){ mineBack=from; mineRemoteLoad(true); go("mine"); window.scrollTo(0,0); }


/* ───────── 랭킹 (시트 → Apps Script ?mode=rank, 상위 3명만 공개) ───────── */
const RK = { data:null, at:0, loading:false, err:null, kind:"prac", per:"week", cls:null, back:null, board:"acc" };
function jsonp(url, ok, fail, ms=15000){
  const cb="__kq"+Date.now()+Math.floor(Math.random()*1e4), sc=document.createElement("script");
  const end=()=>{ clearTimeout(tm); try{ delete window[cb]; }catch(e){ window[cb]=undefined; } sc.remove(); };
  const tm=setTimeout(()=>{ end(); fail(); }, ms);
  window[cb]=d=>{ end(); ok(d); }; sc.onerror=()=>{ end(); fail(); };
  sc.src=url+(url.includes("?")?"&":"?")+"callback="+cb; document.head.appendChild(sc);
}
// 구글 계정 여러 개로 로그인된 브라우저에선 <script>(JSONP)가 쿠키 때문에 막힐 수 있어서, 먼저 쿠키 없이 fetch → 안 되면 JSONP
function getJSON(url, ok, fail){
  const ctl = window.AbortController? new AbortController() : null; const tm=setTimeout(()=>ctl&&ctl.abort(), 15000);
  fetch(url, {credentials:"omit", cache:"no-store", signal:ctl?ctl.signal:undefined}).then(r=>{ if(!r.ok) throw 0; return r.json(); })
    .then(d=>{ clearTimeout(tm); ok(d); }).catch(()=>{ clearTimeout(tm); jsonp(url, ok, fail); });
}
function rankUrl(){ return CONFIG.statsUrl || store.get("an.url", ""); }
function rankLoad(force){
  const url=rankUrl(); if(!url){ RK.err="none"; render(); return; }
  if(!force){ try{ const c=JSON.parse(sessionStorage.getItem(SK+"rank")||"null"); if(c && Date.now()-c.t<60000){ RK.data=c.d; RK.at=c.t; render(); return; } }catch(e){} }
  RK.loading=true; RK.err=null; render();
  getJSON(url+(url.includes("?")?"&":"?")+"mode=rank", d=>{ RK.loading=false; if(d && d.ok){ RK.data=d; RK.at=Date.now(); try{ sessionStorage.setItem(SK+"rank", JSON.stringify({t:RK.at, d})); }catch(e){} } else RK.err="net"; render(); },
    ()=>{ RK.loading=false; RK.err="net"; render(); });
}
function openRank(kind, back){ RK.kind=kind; RK.back=back; if(!RK.cls) RK.cls = entry.cls || preset.c || "전체"; go("rank"); window.scrollTo(0,0); }
/* 랭킹 이름은 서버가 「홍○동」으로 가려 보냄 (2026-11-30) — 「나」는 내 이름도 같은 꼴로 가려서 맞춤 */
const rkMask = n => { const a=Array.from(String(n||"").replace(/\(.*?\)/g,"").replace(/\s+/g,"")); return a.length<=1? a.join("") : a.length===2? a[0]+"○" : a[0]+"○".repeat(a.length-2)+a[a.length-1]; };
function rkIsMe(x){ const my = (S && S.name) || (me && me.nm) || entry.name || ""; return !!(x && (x.me || (my && rkMask(x.name)===rkMask(my)))); }
function rkAv(x, size, crown){   // 랭킹 줄 캐릭터: 그 학생 몽글이(top[i].char) — 캐릭터를 끈 학생(null)은 이니셜 동그라미. 1위는 왕관
  const ini = x.ini || String(x.name||"").trim().charAt(0);
  // char: 객체 = 그 학생 몽글이 · null = 캐릭터를 끈 학생(이니셜) · 없음(서버가 아직 char 를 안 보냄) = 기본 몽글이
  if(x.char!==null && HM()){ const st = x.char || null; return mg(crown? {...(st||{}), hat:"crown"} : st, size, {expr:crown?"happy":"base", anim:false, shadow:false}); }
  return mg(null, size, {show:false, initial:ini}) + (crown? CROWN_SVG : "");
}
function renderRank(){   // 랭킹 (2026-11-29 선생님: J 포스터가 이상해서 B 스타일 목록으로 — 별 랭킹과 같은 모양). 정렬·조건·공개 범위(TOP 5)는 서버 그대로
  const prac = RK.kind==="prac", board = prac? RK.board : "acc";
  const perTxt = RK.per==="week"? "이번 주" : "이번 달";
  const title = perTxt+" "+(prac? (board==="qty"? "갓생러" : "혼자 연습") : "퇴근 미션");
  const since = RK.data? (RK.per==="week"? RK.data.weekStart : RK.data.monthStart) : "";
  const sinceTxt = since? `${+since.slice(5,7)}/${+since.slice(8,10)}~` : perTxt;
  const boardSeg = prac? `<div class="seg rk-boards" role="tablist" aria-label="랭킹 종류">${[["acc","스나이퍼","첫 시도 정답률"],["qty","갓생러","푼 문제 수"]].map(([k,t,d])=>`<button data-rboard="${k}" aria-pressed="${k===board}"><b>${t}</b><small>${d}</small></button>`).join("")}</div>` : "";
  const perSeg=`<div class="seg" role="group" aria-label="기간">${[["week","이번 주"],["month","이번 달"]].map(([k,t])=>`<button data-rper="${k}" aria-pressed="${k===RK.per}">${t}</button>`).join("")}</div>`;
  const clsSeg = "";   // 반 탭 없음 — 반은 하나로 합침(2026-11-29 선생님). 랭킹은 항상 「전체」
  if(!prac) RK.cls = "전체";
  let body, L=null;
  if(RK.err==="none") body=`<div class="rkb-msg">랭킹은 곧 열려요!</div>`;
  else if(RK.err) body=`<div class="rkb-msg">랭킹을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.<button class="linkbtn" id="rk-retry">다시 불러오기</button></div>`;
  else if(!RK.data) body=`<div class="rkb-msg">불러오는 중…</div>`;
  else {
    const key = prac? `prac|${RK.per}${board==="qty"?"|qty":""}` : `cls|${RK.cls}|${RK.per}`;
    const L0 = RK.data.lists[key], min=RK.data.min||{};
    if(!L0 && board==="qty") body=`<div class="rkb-msg">갓생러 랭킹은 곧 열려요!</div>`;
    else {
      L = {...(L0||{n:0,top:[]})}; L.top=(L.top||[]).filter(x=>/^[가-힣A-Za-z○]{1,12}$/.test(String(x.name).replace(/\s+/g,""))).slice(0,5).map(x=>({...x, name:rkMask(x.name)}));
      const big = x => board==="qty"? `${x.q}<em>문제</em>` : `${x.acc}<em>%</em>`;
      const sub = x => board==="qty"? `정답률 ${x.acc}%` : (prac? `${x.q}문제` : `${x.c}회 · ${x.q}문제`);
      // 시안 B(2026-11-30 선생님 선택): 1위는 큰 카드(색종이), 2~5위는 목록
      const CF = ["#C6F432","#FF6AD5","#FFD35A","#8FD3FF","#fff"];
      const hero = x => { const mine=rkIsMe(x);
        return `<div class="rk-hero${mine?" me":""}"><div class="cf" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="left:${6+i*7}%;background:${CF[i%5]};animation-delay:${(-(i*0.37)%2.6).toFixed(2)}s"></i>`).join("")}</div>
          <div class="ch">${rkAv(x, 92, true)}</div><div class="tx"><span class="tag">${perTxt} 1위</span><b>${esc(x.name)}${mine?" <i>나</i>":""}</b><span class="v">${big(x)}</span><small>${sub(x)}</small></div></div>`; };
      const rows = L.top.length ? hero(L.top[0]) + L.top.slice(1).map((x,k)=>{ const i=k+1, mine=rkIsMe(x);
        return `<div class="rr r${i+1}${mine?" me":""}"><span class="n">${i+1}</span><div class="ch">${rkAv(x, 36, false)}</div><div class="who"><b>${esc(x.name)}${mine?" <i>나</i>":""}</b><small>${sub(x)}</small></div><span class="v">${big(x)}</span></div>`; }).join("")
        : `<div class="rkb-empty">${myMg(64,"base","")}<b>아직 도전자가 없어요</b><span>첫 1위가 되어 보세요.</span></div>`;
      const cond = board==="qty"? "" : prac? `${min.prac||50}문제 이상` : `${RK.per==="week"? (min.clsWeek||1) : (min.clsMonth||3)}회 이상`;
      const mi = L.top.findIndex(rkIsMe), known = !!((S && S.name) || (me && me.nm) || entry.name);
      let myTxt = "";
      if(mi===0) myTxt = "지금 1위예요.";
      else if(mi>0){ const a=L.top[mi-1], b=L.top[mi];
        myTxt = board==="qty"? `${mi}위와 ${a.q-b.q}문제 차이.` : (a.acc===b.acc? `${mi}위와 정답률이 같아요.<br>푼 문제 수로 갈려요.` : `${mi}위와 정답률 ${Math.round((a.acc-b.acc)*10)/10}%p 차이.`); }
      else myTxt = `아직 TOP 5 밖이에요.${cond? `<br>${cond} 푼 사람이 올라요.` : ""}`;
      const myrk = known? `<div class="myrk"><div class="ch">${myMg(40,"base","")}</div><div class="mk"><small>내 순위</small><b>${mi>=0? (mi+1)+"위" : "—"}</b></div><p>${myTxt}</p></div>` : "";
      body=`<div class="rk-list">${rows}</div>${myrk}
        <div class="rk-meta">${cond?`<span>${cond} 푼 사람</span>`:""}<span>${fmtTime(new Date(RK.at)).slice(0,5)} 업데이트</span></div>`;
    }
  }
  const backTxt = RK.back==="practice"? "연습하러 가기" : RK.back==="entry"? "오늘 퇴근 미션으로" : "돌아가기";
  return `<div class="rkb">
    <div class="rkb-bar"><button class="rkb-x" id="rk-back" aria-label="돌아가기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="rkb-t"><small>${prac?"연습 랭킹":"퇴근 미션 랭킹"}</small><h1>${esc(title)}</h1></div><span class="rkb-pill">${esc(sinceTxt)}</span></div>
    <div class="rkb-ctl">${boardSeg}${perSeg}${clsSeg}</div>
    ${body}
    <button class="btn" id="rk-back2">${backTxt}</button>
  </div>`;
}
function bindRank(){
  const rkb=()=>{ const b=RK.back||home(); RK.back=null; go(b); };
  $("#rk-back").onclick=rkb; const rk2=$("#rk-back2"); if(rk2) rk2.onclick=rkb;
  document.querySelectorAll("[data-rper]").forEach(b=>b.onclick=()=>{ RK.per=b.dataset.rper; render(); });
  document.querySelectorAll("[data-rboard]").forEach(b=>b.onclick=()=>{ RK.board=b.dataset.rboard; render(); });
  document.querySelectorAll("[data-rcls]").forEach(b=>b.onclick=()=>{ RK.cls=b.dataset.rcls; render(); });
  const rt=$("#rk-retry"); if(rt) rt.onclick=()=>rankLoad(true);
  if(!RK.data && !RK.loading && !RK.err) rankLoad(false);
  else if(RK.data && Date.now()-RK.at>60000 && !RK.loading) rankLoad(true);
  clearInterval(rankTimer); rankTimer=setInterval(()=>{ if(view!=="rank"){ clearInterval(rankTimer); return; } if(document.hidden) return; if(!RK.loading && Date.now()-RK.at>=60000) rankLoad(true); }, 15000);
}
let rankTimer=null;

/* ───────── 강사 화면 ───────── */
let tstate = {cls:preset.c || Object.keys(CONFIG.classes)[0], set:preset.set, n:preset.n, lang:okLang(preset.lang), tab:(()=>{ try{ return sessionStorage.getItem(SK+"ttab")||"set"; }catch(e){ return "set"; } })()};
const tSel = () => String(tstate.set||"all").split(",");
function studentURL(){
  const base = location.origin+location.pathname;
  return base+"?set="+encodeURIComponent(tstate.set)+"&n="+tstate.n+"&c="+encodeURIComponent(tstate.cls)+(tstate.lang?"&l="+tstate.lang:"");
}
/* ── 강사 화면 「랭킹」 (2026-12-05): 학생 화면과 같은 순위를 실명·전체로. 허브에서 관리자 로그인했을 때만 ── */
const TR = { kind:"cls", per:"week", board:"acc", quiz:null, star:null, loading:false, err:null };
const trKey = () => TR.kind==="star"? "star" : "quiz";
function trLoad(){
  const k=trKey(); TR.loading=true; TR.err=null; render();
  const done=d=>{ TR.loading=false;
    if(d && d.ok) TR[k] = k==="star"? d.data : d;
    else TR.err = d && d.needLogin? "로그인이 풀렸어요. 새로고침해서 다시 로그인해 주세요." : "랭킹을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.";
    if(view==="teacher" && tstate.tab==="rk") render(); };
  HubSession.adminCall(k==="star"? "starRankAll" : "quizRank", {}).then(done, ()=>done(null));
}
function trTable(){
  const d=TR[trKey()];
  if(TR.err) return `<div class="note">${esc(TR.err)}</div>`;
  if(TR.loading || !d) return `<div class="note">불러오는 중…</div>`;
  const table=(head, rows)=> rows.length? `<div class="tbl"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : `<div class="note">아직 기록이 없어요.</div>`;
  const tr=cells=>`<tr>${cells.map((c,i)=>`<td${i===1?"":' class="num"'}>${c}</td>`).join("")}</tr>`;
  const title=(t, sub)=>`<div class="an-ttl"><h2>${t}</h2><span class="muted" style="font-size:12px">${sub}</span></div>`;
  if(TR.kind==="star") return title(`${+d.month.slice(5,7)}월 별`, `${d.total}명`) + table(["순위","이름","반","이번 달 별"], d.rows.map(r=>`<tr><td class="num">${r.rank}</td><td>${esc(r.name)}</td><td>${esc(r.classes.join(", "))}</td><td class="num">${r.star}</td></tr>`));
  const prac=TR.kind==="prac", qty=prac && TR.board==="qty";
  const L=d.lists[(prac? `prac|${TR.per}` : `cls|전체|${TR.per}`) + (qty? "|qty" : "")] || {top:[], rest:[], total:0};
  const since=TR.per==="week"? d.weekStart : d.monthStart, min=d.min||{};
  const cond=qty? "" : prac? `${min.prac}문제 이상` : `${TR.per==="week"? min.clsWeek : min.clsMonth}회 이상`;
  const head=qty? ["순위","이름","푼 문제","정답률"] : prac? ["순위","이름","정답률","푼 문제"] : ["순위","이름","정답률","횟수","푼 문제"];
  const cells=(r, n)=> qty? [n, esc(r.name), r.q, r.acc+"%"] : prac? [n, esc(r.name), r.acc+"%", r.q] : [n, esc(r.name), r.acc+"%", r.c, r.q];
  return title(`${TR.per==="week"?"이번 주":"이번 달"} ${qty?"갓생러":prac?"스나이퍼":"퇴근 미션"}`, `${+since.slice(5,7)}/${+since.slice(8,10)}~ · 참여 ${L.total}명${cond? ` · 순위는 ${cond}`:""}`)
    + table(head, L.top.map((r,i)=>tr(cells(r, i+1))).concat((L.rest||[]).map(r=>tr(cells(r, "–")))));
}
function renderTRank(){
  const seg=(attr, cur, items)=>`<div class="seg" role="group">${items.map(([k,t])=>`<button ${attr}="${k}" aria-pressed="${k===cur}">${t}</button>`).join("")}</div>`;
  return `<div class="wrap wide">${teacherTabs()}
    <div style="display:flex;flex-direction:column;gap:4px"><span class="eyebrow">강사 화면 · ${korDate(new Date())}</span><h1 style="font-size:24px">랭킹</h1></div>
    <div class="an-filters">${seg("data-trk", TR.kind, [["cls","퇴근 미션"],["prac","혼자 연습"],["star","별"]])}
      ${TR.kind==="star"? "" : seg("data-trp", TR.per, [["week","이번 주"],["month","이번 달"]])}
      ${TR.kind==="prac"? seg("data-trb", TR.board, [["acc","스나이퍼"],["qty","갓생러"]]) : ""}
      <button class="btn small ghost" id="tr-reload">새로 불러오기</button></div>
    <section class="card an-card">${trTable()}</section>
    <div class="note">실명은 선생님 화면에서만 보여요. 순서는 학생 화면 랭킹과 같고, 학생에게는 앞순위만 이름을 가려서 보여요. 「–」은 순위 조건에 아직 못 미친 학생이에요. 랭킹에서 빼도록 설정한 이름은 여기서도 빠져요.</div>
  </div>`;
}
function bindTRank(){
  document.querySelectorAll("[data-trk]").forEach(b=>b.onclick=()=>{ TR.kind=b.dataset.trk; TR.err=null; render(); });
  document.querySelectorAll("[data-trp]").forEach(b=>b.onclick=()=>{ TR.per=b.dataset.trp; render(); });
  document.querySelectorAll("[data-trb]").forEach(b=>b.onclick=()=>{ TR.board=b.dataset.trb; render(); });
  $("#tr-reload").onclick=()=>{ TR.quiz=null; TR.star=null; trLoad(); };
  if(!TR[trKey()] && !TR.loading && !TR.err) trLoad();
}
function teacherTabs(){ return `<div class="seg ttabs" role="tablist" aria-label="강사 화면">${[["set","오늘 세트"],["an","학생 분석"]].concat(hubAdmin()? [["rk","랭킹"]] : []).map(([k,t])=>`<button data-ttab="${k}" role="tab" aria-pressed="${(tstate.tab||"set")===k}">${t}</button>`).join("")}</div>`; }
function renderTeacher(){
  if(tstate.tab==="rk" && !hubAdmin()) tstate.tab="set";
  if(tstate.tab==="rk") return renderTRank();
  if(tstate.tab==="an") return `<div class="wrap wide">${teacherTabs()}${renderAnalysis()}</div>`;
  const MC = {"통합본":SUBJ.all[1], "일본":"var(--c-geo)", "세계":"var(--c-his)", "연표":SUBJ.his[1], "개념":SUBJ.con[1]};
  const setlist = menuList(x=>!x.soon || x.id==="w-pol").map(({menu:g, sets:ss})=>
    `<div class="setgroup"><h3 style="--c:${MC[g]||"var(--go)"}">${esc(g)}</h3>${ss.map(s=>{
      const cnt = s.soon? s.soon : s.pool().length+"개";
      return `<label class="setopt${s.soon?" off":""}${s.teacherOnly?" tonly":""}"><input type="checkbox" name="set" value="${s.id}" ${tSel().includes(s.id)?"checked":""} ${s.soon?"disabled":""}><span class="nm">${esc(s.soon && s.group==="세계 연표" ? "세계 연표" : mname(s))}${s.teacherOnly?` <em class="tchip">강사용</em>`:""}</span><span class="ct">${esc(cnt)}</span></label>`; }).join("")}</div>`).join("");
  const log=store.get("log", []).filter(r=>r.date===today()).reverse();
  const tally={}; log.forEach(r=>r.wrong.forEach(w=>{ tally[w.id]=tally[w.id]||{name:w.name,c:0}; tally[w.id].c++; }));
  const worst=Object.values(tally).sort((a,b)=>b.c-a.c).slice(0,5);
  const rows = log.map(r=>`<tr><td class="num">${esc(r.hm||r.ts.slice(11,16))}</td><td>${esc(r.name)}</td><td>${esc(r.cls)}</td><td>${esc(r.setName)}${r.lang==="ja"?" · 日本語":""}</td><td class="num">${r.first}/${r.n}</td><td class="num">${r.rounds}회</td><td class="num">${fmtDur(r.elapsed)}</td></tr>`).join("");
  const set=setById(tstate.set);
  return `<div class="wrap wide">${teacherTabs()}
    <div style="display:flex;flex-direction:column;gap:4px"><span class="eyebrow">강사 화면 · ${korDate(new Date())}</span><h1 style="font-size:24px">오늘 세트 만들기</h1></div>
    <div class="tgrid">
      <section class="card" style="display:flex;flex-direction:column;gap:14px">
        <div class="field"><span class="lbl">반</span><div class="seg" role="group" aria-label="반">${MISSION_CLASSES().map(c=>`<button data-tcls="${esc(c)}" aria-pressed="${c===tstate.cls}">${clsBtn(c)}</button>`).join("")}</div></div>
        <div class="field"><span class="lbl">문제 언어</span><div class="seg" role="group" aria-label="문제 언어">${[["ko","한국어"],["ja","日本語"],["","학생 선택"]].map(([k,t])=>`<button data-tl="${k}" aria-pressed="${k===tstate.lang}">${t}</button>`).join("")}</div></div>
        <div class="field"><span class="lbl">문항 수</span><div class="seg" role="group" aria-label="문항 수">${[10,15,20,30,50].map(n=>`<button data-tn="${n}" aria-pressed="${n===tstate.n}">${n}문항</button>`).join("")}</div></div>
        <div class="field"><span class="lbl">범위 <span class="muted" style="font-weight:500">· 여러 개 고르면 같은 비율로 섞여요</span></span><div class="setlist">${setlist}</div></div>
      </section>
      <div style="display:flex;flex-direction:column;gap:14px">
        <section class="card qrpane">
          <span class="eyebrow">${esc(tstate.cls)} · ${tstate.n}문항 · ${langName(tstate.lang)||"언어는 학생 선택"}</span>
          <h2 style="font-size:18px">${esc(setLabel(set))}</h2>
          <div id="qr" aria-label="학생용 QR 코드"></div>
          <div class="url" id="url">${esc(studentURL())}</div>
          <div class="bigcode"><span class="muted" style="font-size:13px;font-weight:600">오늘 암호</span><b>${dailyCode(today(), tstate.set)}</b></div>
          <p class="muted" style="margin:0;font-size:13px">학생 퇴근증의 암호가 이 숫자와 같으면 오늘 이 세트를 통과한 것입니다.</p>
          <button class="btn" id="preview">이 세트로 학생 화면 열기</button>
        </section>
        <section class="card" style="display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h2 style="font-size:16px">오늘 퇴근 기록</h2><span class="muted" style="font-size:12px">${log.length}명</span></div>
          <div class="note">여기에는 이 기기에서 푼 기록만 보여요. 학생 전체 기록은 「학생 분석」 탭에서 보세요. <button class="linkbtn" id="clear-local">이 기기 기록 비우기</button></div>
          ${log.length? `<div class="tbl"><table><thead><tr><th>시각</th><th>이름</th><th>반</th><th>세트</th><th>첫 시도</th><th>시도</th><th>시간</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty">아직 기록이 없어요. 학생 화면에서 한 세트를 끝까지 풀어보세요.</div>`}
          ${worst.length? `<div class="field"><span class="lbl">첫 시도에 많이 틀린 문항</span><div class="worst">${worst.map(w=>`<div><span>${esc(w.name)}</span><span class="c">${w.c}명</span></div>`).join("")}</div></div>`:""}
        </section>
        ${hubAdmin()? "" : `<section class="card" style="display:flex;flex-direction:column;gap:10px">
          <h2 style="font-size:16px">강사 PIN 바꾸기</h2>
          <div class="note">숫자·영문·기호 아무거나, 4~30자. 이 기기에서만 적용돼요 (다른 기기는 기존 PIN 그대로).</div>
          <div class="field"><input id="pin-new" class="pick" type="password" autocomplete="new-password" maxlength="30" placeholder="새 PIN"></div>
          <div class="muted" id="pin-new-msg" style="font-size:13px;min-height:1.2em"></div>
          <button class="btn ghost" id="pin-new-go">바꾸기</button>
        </section>`}
      </div>
    </div>
  </div>`;
}
function bindTeacher(){
  document.querySelectorAll("[data-ttab]").forEach(b=>b.onclick=()=>{ tstate.tab=b.dataset.ttab; try{ sessionStorage.setItem(SK+"ttab", tstate.tab); }catch(e){} render(); });
  if(tstate.tab==="an"){ bindAnalysis(); return; }
  if(tstate.tab==="rk"){ bindTRank(); return; }
  document.querySelectorAll("[data-tcls]").forEach(b=>b.onclick=()=>{ tstate.cls=b.dataset.tcls; render(); });
  document.querySelectorAll("[data-tl]").forEach(b=>b.onclick=()=>{ tstate.lang=b.dataset.tl; render(); });
  document.querySelectorAll("[data-tn]").forEach(b=>b.onclick=()=>{ tstate.n=+b.dataset.tn; render(); });
  document.querySelectorAll('input[name="set"]').forEach(x=>x.onchange=()=>{
    let sel = tSel().filter(id=>id!==x.value); if(x.checked) sel.push(x.value);
    if(!sel.length){ x.checked=true; return; }                                   // 최소 하나는 남김
    const order = SETS.map(s=>s.id); sel.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    tstate.set = sel.join(","); render(); });
  if($("#pin-new-go")) $("#pin-new-go").onclick=()=>{ const v=$("#pin-new").value.trim(), m=$("#pin-new-msg");
    if(v.length<4){ m.textContent="4자 이상으로 해 주세요."; return; }
    store.set("pinh", hashStr(v)); $("#pin-new").value=""; m.textContent="바뀌었어요. 다음 입장부터 새 PIN으로 들어가요."; };
  $("#clear-local").onclick=()=>{ if(!confirm("이 기기에 저장된 풀이 기록(오늘 퇴근 기록·지난 점수)을 모두 지울까요? 시트 기록은 그대로예요.")) return;
    try{ Object.keys(localStorage).filter(k=>k.startsWith(SK) && /^(log|mylog|hist\.|phist\.)/.test(k.slice(SK.length))).forEach(k=>localStorage.removeItem(k)); }catch(e){} render(); };
  $("#preview").onclick=()=>{ preset={...tstate, date:today()}; store.set("preset2", preset); mode="class"; entry={cls:tstate.cls, name:null}; S=null; go("entry"); };
  const box=$("#qr");
  if(window.QRCode){ try{ new QRCode(box,{text:studentURL(),width:400,height:400,colorDark:"#15211C",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.M}); }catch(e){ box.textContent="QR 생성 실패"; } }
  else box.innerHTML='<span class="muted" style="line-height:1.4;font-size:13px">QR 라이브러리를 불러오지 못했어요</span>';
}

/* ───────── 강사 화면 · 학생 분석 (시트 기록 → Apps Script 웹 앱 → 여기) ───────── */
const AN_GROUPS = ["일본 지리","세계 지리","일본 연표","세계 연표","개념"].filter(g=>CONFIG.worldChrono || g!=="세계 연표");
const AN = { raw:null, recs:null, at:null, err:null, loading:false, cls:"전체", kind:"all", days:30, sort:"low", stu:null, setup:false };
function anConf(){ return { url: store.get("an.url", CONFIG.statsUrl||""), key: store.get("an.key", "") }; }
const anReady = ()=> hubAdmin() || !!(anConf().url && anConf().key);   // 허브 강사 로그인이면 키·주소 입력 없이 바로 (관리자 토큰으로 서버 quizStats)
let AN_IDX = null;   // 문항 ID → {g: 영역, label}
function anIndex(){
  if(AN_IDX) return AN_IDX;
  AN_IDX = {};
  SETS.filter(s=>!s.composite && !s.soon).forEach(s=>s.pool().forEach(it=>{ const id=itemId(s.id,it); if(!AN_IDX[id]) AN_IDX[id]={g:s.group, label:itemLabel(it)}; }));
  return AN_IDX;
}
const AN_LABEL = (()=>{ const m={}; SETS.forEach(s=>{ m[setLabel(s)]=s; }); return m; })();
function anSet(label){
  let l=String(label||"").replace(/^연습 · /,"").trim().replace(/^개념\(기출\)/,"개념").replace("도도부현 위치","토도부현").replace("도도부현","토도부현").replace("통합본 · 일본 (지리+연표)","통합본 · 일본 전체 통합").replace("통합본 · 세계 지리","통합본 · 세계 전체 통합").replace("통합본 · 개념","개념 · 전 과목").replace("자연지리(지형)","세계 지형").replace("기후 그래프(쾨펜)","기후 그래프");
  if(AN_LABEL[l]) return AN_LABEL[l];
  if(/^복습/.test(l)) return null;
  if(/^맞춤 · /.test(l)){ const ids=l.slice(5).split(" + ").map(x=>AN_LABEL[x.trim()]).filter(Boolean).map(x=>x.id); if(ids.length) return setById(ids.join(",")); }
  if(/일본 지리 · 지형/.test(l)) return setById("jp-land");
  return null;
}
const AN_ID = /, (?=(?:P\d{2}|L\d{3}|J\d{3}|G\d+|CL\d+|EV-\d+|WL\d{3}|LL\d{2}|WS\d{3}|K\d{4}-[\w-]+) )/;
function anDerive(set, setName, n, first, wrong){   // 영역별 출제 수·첫 시도 오답 수
  const idx=anIndex(), asked={}, wg={};
  if(set && set.composite){
    const raw=set.composite.map(p=>p.share*n), q=raw.map(Math.floor); let left=n-q.reduce((a,b)=>a+b,0);
    raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).forEach(([_,i])=>{ if(left>0){ q[i]++; left--; } });
    set.composite.forEach((p,i)=>asked[p.label]=(asked[p.label]||0)+q[i]);
    wrong.forEach(w=>{ const g=(idx[w.id]||{}).g; if(g) wg[g]=(wg[g]||0)+1; });
  } else {
    const g = set? set.group : (String(setName||"").replace(/^연습 · /,"").split(" · ")[0].replace(/^개념\(기출\)/,"개념"));
    if(AN_GROUPS.includes(g)){ asked[g]=n; wg[g]=n-first; }
  }
  return {asked, wg};
}
function anParse(head, rows){
  const H=head.map(h=>String(h).trim());
  const col=(re,def)=>{ const i=H.findIndex((h,k)=>k>0 && re.test(h)); return i>=0? i : def; };
  const C={ name:col(/이름|name/i,1), cls:col(/^반|반$|class/i,2), set:col(/세트|범위|set/i,3), first:col(/첫|정답|점수|first|score/i,4),
            time:col(/시간|초\)|time/i,5), wrong:col(/틀린|오답|wrong/i,6), rounds:col(/바퀴|횟수|round/i,7), lang:col(/언어|lang/i,-1), rv:col(/복습/,-1) };
  const idx=anIndex();
  return rows.map(r=>{
    const ts=new Date(r[0]); if(isNaN(ts)) return null;
    const name=String(r[C.name]||"").trim(); if(!name) return null;
    const cls=String(r[C.cls]||"").trim(), setName=String(r[C.set]||"").trim();
    const m=String(r[C.first]||"").match(/(\d+)\s*\/\s*(\d+)/); if(!m) return null;
    const first=+m[1], n=+m[2]; if(!n) return null;
    const practice = cls==="연습" || /^연습 · /.test(setName);
    const set=anSet(setName);
    const wtxt=String(r[C.wrong]||"").trim();
    const wrong = wtxt? wtxt.split(AN_ID).map(s=>{ const k=s.indexOf(" "); const id=k>0? s.slice(0,k) : s; return {id, name:k>0? s.slice(k+1) : ""}; }) : [];
    // 영역별 출제 수·첫 시도 오답 수
    const {asked, wg} = anDerive(set, setName, n, first, wrong);
    const t=ts; const day=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");
    return { ts, day, name, key:name.replace(/\s+/g,""), cls: practice? "연습" : cls, setName: setName.replace(/^연습 · /,""), set, practice, first, n,
             sec:+r[C.time]||0, rounds:+r[C.rounds]||1, wrong, asked, wg, lang:C.lang<0? "" : String(r[C.lang]||""), asked_ids:C.rv<0? [] : String(r[C.rv]||"").split(" ").filter(Boolean) };
  }).filter(Boolean).sort((a,b)=>a.ts-b.ts);
}
function anLoad(force){
  const hub=hubAdmin(), {url,key}=anConf();
  if(!hub && (!url || !key)){ AN.setup=true; render(); return; }
  if(!force && !AN.recs){ try{ const c=JSON.parse(sessionStorage.getItem(SK+"an")||"null"); if(c){ AN.raw=c; AN.recs=anParse(c.head,c.rows); AN.at=new Date(c.at); render(); return; } }catch(e){} }
  AN.loading=true; AN.err=null; render();
  const done=d=>{ AN.loading=false;
    if(!d || !d.ok){ AN.err = d && (d.needLogin || d.error==="login") ? "login" : d && d.error==="key" ? "key" : "net"; }
    else { AN.raw=d; AN.recs=anParse(d.head, d.rows); AN.at=new Date(d.at||Date.now()); AN.setup=false; try{ sessionStorage.setItem(SK+"an", JSON.stringify(d)); }catch(e){} }
    render(); };
  if(hub){ HubSession.adminCall("quizStats", {}).then(done, ()=>done(null)); return; }
  getJSON(url+(url.includes("?")?"&":"?")+"key="+encodeURIComponent(key), done, ()=>{ AN.loading=false; AN.err="net"; render(); });
}

/* 집계 */
function anClassesOf(recs){ const m={}; recs.forEach(r=>{ if(!r.practice && r.cls) (m[r.key]=m[r.key]||new Set()).add(r.cls); }); return m; }
function anFilter(){
  const all=AN.recs||[], since=AN.days? Date.now()-AN.days*864e5 : 0, cm=anClassesOf(all);
  return all.filter(r=> r.ts>=since && (AN.kind==="all" || (AN.kind==="class")===!r.practice)
    && (AN.cls==="전체" || (cm[r.key] && cm[r.key].has(AN.cls)) || (AN.cls==="연습만" && !cm[r.key])));
}
function anSum(recs){
  const s={n:recs.length, cls:0, prac:0, first:0, q:0, sec:0, g:{}};
  AN_GROUPS.forEach(g=>s.g[g]={a:0,w:0});
  recs.forEach(r=>{ r.practice? s.prac++ : s.cls++; s.first+=r.first; s.q+=r.n; s.sec+=r.sec;
    Object.entries(r.asked).forEach(([g,a])=>{ if(s.g[g]){ s.g[g].a+=a; s.g[g].w+=Math.min(a, r.wg[g]||0); } }); });
  s.acc = s.q? s.first/s.q : null;
  return s;
}
function anStudents(recs){
  const cm=anClassesOf(AN.recs||[]), by={};
  recs.forEach(r=>{ (by[r.key]=by[r.key]||[]).push(r); });
  return Object.entries(by).map(([k,rs])=>{
    const s=anSum(rs); const weak=AN_GROUPS.filter(g=>s.g[g].a>=5).map(g=>[g,1-s.g[g].w/s.g[g].a]).sort((a,b)=>a[1]-b[1])[0];
    return { key:k, name:rs[rs.length-1].name, cls: cm[k]? [...cm[k]].join("·") : "연습만", recs:rs, s, weak: weak && weak[1]<.8 ? weak : null, last:rs[rs.length-1].ts };
  });
}
function anWorst(recs, lim){
  const idx=anIndex(), t={};
  recs.forEach(r=>r.wrong.forEach(w=>{ const x=t[w.id]||(t[w.id]={id:w.id, c:0, who:new Set(), g:(idx[w.id]||{}).g||"", label:(idx[w.id]||{}).label||w.name}); x.c++; x.who.add(r.key); }));
  return Object.values(t).sort((a,b)=>b.c-a.c || b.who.size-a.who.size).slice(0, lim);
}

/* 표시 도우미 */
const pct = v => v==null? "–" : Math.round(v*100)+"%";
const mmdd = d => (d.getMonth()+1)+"/"+d.getDate();
function agoTxt(d){ const t0=new Date(); t0.setHours(0,0,0,0); const days=Math.round((t0-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5); return days<=0?"오늘":days===1?"어제":days+"일 전"; }
function sparkSVG(rs){
  const v=rs.slice(-10).map(r=>r.first/r.n); if(!v.length) return "";
  const W=72,H=22, x=i=> v.length<2? W/2 : 3+i*(W-6)/(v.length-1), y=a=>H-3-a*(H-6);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${v.map((a,i)=>x(i)+","+y(a)).join(" ")}" fill="none" stroke="var(--go)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(v.length-1)}" cy="${y(v[v.length-1])}" r="2.6" fill="var(--go)"/></svg>`;
}
function trendSVG(rs){
  const W=440,H=180,L=36,R=10,T=10,B=24, n=rs.length;
  const x=i=> n<2? (L+W-R)/2 : L+i*(W-L-R)/(n-1), y=a=>T+(1-a)*(H-T-B);
  const grid=[0,.5,1].map(a=>`<line x1="${L}" x2="${W-R}" y1="${y(a)}" y2="${y(a)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${y(a)+4}" text-anchor="end" class="ax">${a*100}%</text>`).join("");
  const line = n>1? `<polyline points="${rs.map((r,i)=>x(i)+","+y(r.first/r.n)).join(" ")}" fill="none" stroke="var(--go)" stroke-width="2" stroke-linejoin="round"/>` : "";
  const pts = rs.map((r,i)=>{ const a=r.first/r.n, tip=`${mmdd(r.ts)} ${r.practice?"연습":"수업"} · ${r.setName} · ${r.first}/${r.n}`;
    return `<g class="pt"><circle cx="${x(i)}" cy="${y(a)}" r="12" fill="transparent"/><circle cx="${x(i)}" cy="${y(a)}" r="4.5" fill="${r.practice?"var(--paper)":"var(--go)"}" stroke="var(--go)" stroke-width="2"/><title>${esc(tip)}</title></g>`; }).join("");
  const xl = n? `<text x="${x(0)}" y="${H-6}" class="ax" text-anchor="${n<2?"middle":"start"}">${mmdd(rs[0].ts)}</text>${n>1?`<text x="${x(n-1)}" y="${H-6}" class="ax" text-anchor="end">${mmdd(rs[n-1].ts)}</text>`:""}` : "";
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="첫 시도 정답률 추이">${grid}${line}${pts}${xl}</svg>`;
}
function barsHTML(s, base){
  return `<div class="abars">${AN_GROUPS.map(g=>{ const a=s.g[g].a, v=a? 1-s.g[g].w/a : null, b=base&&base.g[g].a? 1-base.g[g].w/base.g[g].a : null;
    return `<div class="abar${a?"":" none"}" title="${esc(g)} ${a? `${a-s.g[g].w}/${a} 정답` : "기록 없음"}${b!=null?` · 반 평균 ${pct(b)}`:""}"><span class="g">${esc(g)}</span>
      <span class="track">${v!=null?`<i style="width:${Math.max(v*100,1.5)}%"></i>`:""}${b!=null&&base!==s?`<b style="left:${b*100}%"></b>`:""}</span>
      <span class="v">${v!=null? pct(v) : "–"}<small>${a? ` ${a-s.g[g].w}/${a}` : ""}</small></span></div>`; }).join("")}</div>`;
}

function renderAnalysis(){
  const hub=hubAdmin(), ready=anReady();
  const head = `<div class="an-head"><div><span class="eyebrow">학생 분석${AN.at? ` · ${fmtTime(AN.at).slice(0,5)} 기준` : ""}</span><h1 style="font-size:24px">${AN.stu? "학생별 기록" : "반 전체 기록"}</h1></div>
    <div class="an-actions">${ready? `<button class="btn small ghost" id="an-reload" ${AN.loading?"disabled":""}>${AN.loading?"불러오는 중…":"새로고침"}</button>` : ""}${hub? "" : `<button class="btn small ghost" id="an-setup-btn">연결 설정</button>`}</div></div>`;
  if(!hub && (AN.setup || !ready)) return head + anSetupHTML();
  if(AN.err==="login") return head + `<section class="card an-msg">선생님 로그인이 풀렸어요. 다시 로그인하면 기록을 볼 수 있어요.<br><button class="linkbtn" id="an-relogin">다시 로그인</button></section>`;
  if(AN.err) return head + `<section class="card an-msg">${AN.err==="key"? "비밀 키가 맞지 않아요. 「연결 설정」에서 Apps Script 코드의 KEY와 같은지 확인해 주세요." : "기록을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요."}${hub? `<br><button class="linkbtn" id="an-reload2">다시 불러오기</button>` : ""}</section>`;
  if(!AN.recs) return head + `<section class="card an-msg">불러오는 중…</section>`;
  const recs=anFilter(), sum=anSum(recs);
  const cm=anClassesOf(AN.recs), clsOpts=["전체", ...Object.keys(CONFIG.classes), ...(AN.recs.some(r=>!cm[r.key])? ["연습만"] : [])];
  const filters = `<div class="an-filters">
    <div class="seg" role="group" aria-label="반">${clsOpts.map(c=>`<button data-acls="${esc(c)}" aria-pressed="${c===AN.cls}">${esc(c)}</button>`).join("")}</div>
    <div class="seg" role="group" aria-label="기록 종류">${[["all","전체"],["class","수업"],["prac","연습"]].map(([k,t])=>`<button data-akind="${k}" aria-pressed="${k===AN.kind}">${t}</button>`).join("")}</div>
    <div class="seg" role="group" aria-label="기간">${[[7,"7일"],[30,"30일"],[0,"전체"]].map(([d,t])=>`<button data-adays="${d}" aria-pressed="${d===AN.days}">${t}</button>`).join("")}</div></div>`;
  if(AN.stu) return head + filters + anStudentHTML(recs, sum);
  const studs=anStudents(recs);
  const sorters={ low:(a,b)=>(a.s.acc??2)-(b.s.acc??2), many:(a,b)=>b.s.n-a.s.n, recent:(a,b)=>b.last-a.last, name:(a,b)=>a.name.localeCompare(b.name,"ko") };
  studs.sort(sorters[AN.sort]||sorters.low);
  const since7=Date.now()-7*864e5, prac7=new Set(recs.filter(r=>r.practice && r.ts>=since7).map(r=>r.key)).size;
  const kpis = `<div class="kpis">
    <div class="kpi"><span>학생</span><b>${studs.length}<small>명</small></b></div>
    <div class="kpi"><span>응시</span><b>${sum.n}<small>회</small></b><em>수업 ${sum.cls} · 연습 ${sum.prac}</em></div>
    <div class="kpi"><span>첫 시도 정답률</span><b>${pct(sum.acc)}</b></div>
    <div class="kpi"><span>최근 7일 혼자 연습</span><b>${prac7}<small>명</small></b></div></div>`;
  const rows = studs.map(st=>`<tr data-stu="${esc(st.key)}" tabindex="0"><td><b>${esc(st.name)}</b></td><td>${esc(st.cls)}</td><td class="num">${st.s.cls}</td><td class="num">${st.s.prac}</td>
      <td><span class="accb"><i style="width:${(st.s.acc||0)*100}%"></i></span><span class="num">${pct(st.s.acc)}</span></td><td>${sparkSVG(st.recs)}</td>
      <td>${st.weak? `<span class="weak">${esc(st.weak[0])} ${pct(st.weak[1])}</span>` : `<span class="muted">–</span>`}</td><td class="muted">${agoTxt(st.last)}</td></tr>`).join("");
  const worst=anWorst(recs, 10);
  return head + filters + kpis + `<div class="tgrid an-grid">
    <section class="card an-card"><div class="an-ttl"><h2>학생별</h2><label class="sortsel">정렬 <select id="an-sort">${[["low","정답률 낮은 순"],["many","응시 많은 순"],["recent","최근 순"],["name","이름순"]].map(([k,t])=>`<option value="${k}" ${k===AN.sort?"selected":""}>${t}</option>`).join("")}</select></label></div>
      ${studs.length? `<div class="tbl"><table class="stbl"><thead><tr><th>이름</th><th>반</th><th>수업</th><th>연습</th><th>정답률</th><th>최근 10회</th><th>약한 영역</th><th>마지막</th></tr></thead><tbody>${rows}</tbody></table></div><p class="hint">이름을 누르면 그 학생의 자세한 기록이 나와요.</p>` : `<div class="empty">이 조건에 맞는 기록이 없어요.</div>`}</section>
    <div style="display:flex;flex-direction:column;gap:14px">
      <section class="card an-card"><div class="an-ttl"><h2>영역별 첫 시도 정답률</h2></div>${barsHTML(sum, null)}</section>
      <section class="card an-card"><div class="an-ttl"><h2>많이 틀린 문항</h2><span class="muted" style="font-size:12px">틀린 횟수 · 학생 수</span></div>
        ${worst.length? `<ol class="wlist">${worst.map(w=>`<li><span class="gchip">${esc(w.g||"기타")}</span><span class="lb">${esc(w.label)}</span><span class="c">${w.c}회 · ${w.who.size}명</span></li>`).join("")}</ol>` : `<div class="empty">틀린 문항이 없어요.</div>`}</section>
    </div></div>`;
}
function anStudentHTML(recs, classSum){
  const rs=recs.filter(r=>r.key===AN.stu), all=(AN.recs||[]).filter(r=>r.key===AN.stu);
  const name = all.length? all[all.length-1].name : AN.stu;
  const back = `<button class="btn small ghost" id="an-back">← 반 전체</button>`;
  if(!rs.length) return `<section class="card an-card">${back}<div class="empty">${esc(name)} 학생은 이 기간·조건에 기록이 없어요.${all.length? ` (전체 기간 ${all.length}회)` : ""}</div></section>`;
  const s=anSum(rs), since7=Date.now()-7*864e5, p7=rs.filter(r=>r.practice && r.ts>=since7).length;
  const cm=anClassesOf(AN.recs); const cls=cm[AN.stu]? [...cm[AN.stu]].join("·") : "연습만";
  // 범위별
  const bySet={}; rs.forEach(r=>{ const k=r.set? setLabel(r.set) : r.setName; const x=bySet[k]||(bySet[k]={k,c:0,f:0,q:0,last:r.ts}); x.c++; x.f+=r.first; x.q+=r.n; x.last=r.ts; });
  const sets=Object.values(bySet).sort((a,b)=>b.last-a.last);
  const worst=anWorst(rs, 12);
  const recent=rs.slice(-15).reverse();
  return `<section class="card an-card stu-head">${back}
      <div class="stu-id"><h2>${esc(name)}</h2><span class="muted">${esc(cls)} · 마지막 ${agoTxt(rs[rs.length-1].ts)}</span></div>
      <div class="kpis in">
        <div class="kpi"><span>수업 응시</span><b>${s.cls}<small>회</small></b></div>
        <div class="kpi"><span>혼자 연습</span><b>${s.prac}<small>회</small></b><em>최근 7일 ${p7}회</em></div>
        <div class="kpi"><span>첫 시도 정답률</span><b>${pct(s.acc)}</b><em>반 전체 ${pct(classSum.acc)}</em></div>
        <div class="kpi"><span>문항당 시간</span><b>${s.q? Math.round(s.sec/s.q) : "–"}<small>초</small></b></div></div></section>
    <div class="tgrid an-grid">
      <section class="card an-card"><div class="an-ttl"><h2>첫 시도 정답률 추이</h2><span class="legend"><i class="dot on"></i>수업 <i class="dot"></i>연습</span></div>${trendSVG(rs)}<p class="hint">점에 마우스를 올리면 날짜·범위·점수가 보여요.</p></section>
      <section class="card an-card"><div class="an-ttl"><h2>영역별 첫 시도 정답률</h2><span class="legend"><i class="barkey"></i>${esc(name)} <i class="tick"></i>반 평균</span></div>${barsHTML(s, classSum)}</section>
      <section class="card an-card"><div class="an-ttl"><h2>자주 틀린 문항</h2><span class="muted" style="font-size:12px">첫 시도 기준</span></div>
        ${worst.length? `<ol class="wlist">${worst.map(w=>`<li><span class="gchip">${esc(w.g||"기타")}</span><span class="lb">${esc(w.label)}</span><span class="c">${w.c}회</span></li>`).join("")}</ol>` : `<div class="empty">첫 시도에 틀린 문항이 없어요.</div>`}</section>
      <section class="card an-card"><div class="an-ttl"><h2>범위별</h2></div><div class="tbl"><table><thead><tr><th>범위</th><th>응시</th><th>정답률</th><th>마지막</th></tr></thead><tbody>
        ${sets.map(x=>`<tr><td>${esc(x.k)}</td><td class="num">${x.c}</td><td class="num">${pct(x.f/x.q)}</td><td class="muted">${agoTxt(x.last)}</td></tr>`).join("")}</tbody></table></div></section>
    </div>
    <section class="card an-card"><div class="an-ttl"><h2>최근 기록</h2><span class="muted" style="font-size:12px">최근 ${recent.length}회</span></div><div class="tbl"><table><thead><tr><th>날짜</th><th>구분</th><th>범위</th><th>첫 시도</th><th>바퀴</th><th>시간</th></tr></thead><tbody>
      ${recent.map(r=>`<tr><td class="num">${mmdd(r.ts)} ${fmtTime(r.ts).slice(0,5)}</td><td>${r.practice?"연습":esc(r.cls)}</td><td>${esc(r.set? setLabel(r.set) : r.setName)}</td><td class="num">${r.first}/${r.n}</td><td class="num">${r.rounds}</td><td class="num">${fmtDur(r.sec*1000)}</td></tr>`).join("")}</tbody></table></div></section>`;
}
function anSetupHTML(){
  const {url,key}=anConf();
  return `<section class="card an-card setup">
    <h2>시트 기록 연결</h2>
    <p class="muted" style="margin:0">학생 기록은 구글 시트에 있어요. 시트에 작은 읽기 코드(Apps Script)를 한 번 붙여 두면 여기서 학생별로 분석해 볼 수 있어요. 비밀 키를 아는 사람만 기록을 볼 수 있어요.</p>
    <ol class="steps">
      <li>기록 시트 → <b>확장 프로그램 → Apps Script</b></li>
      <li>받은 <b>kitaku_apps_script.gs</b> 내용을 통째로 붙여넣고 저장</li>
      <li><b>배포 → 새 배포</b> → 유형 「웹 앱」, 실행: 나, 액세스: <b>모든 사용자</b> → 배포 (처음엔 권한 허용 창이 떠요)</li>
      <li>나온 <b>웹 앱 URL</b>과 코드 맨 위 <b>KEY</b>를 아래에 붙여넣기</li>
    </ol>
    <div class="field"><label for="an-url">웹 앱 URL</label><input class="pick mono" id="an-url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(url)}" autocomplete="off" spellcheck="false"></div>
    <div class="field"><label for="an-key">비밀 키</label><input class="pick mono" id="an-key" placeholder="xxxx-xxxx-xxxx" value="${esc(key)}" autocomplete="off" spellcheck="false"></div>
    <button class="btn" id="an-save">저장하고 불러오기</button>
    <p class="hint">URL과 키는 이 기기(브라우저)에만 저장돼요. 다른 기기에서 볼 때는 한 번 더 넣어 주세요.</p>
  </section>`;
}
function bindAnalysis(){
  const on=(sel,f)=>{ const e=$(sel); if(e) e.onclick=f; };
  on("#an-reload", ()=>anLoad(true));
  on("#an-reload2", ()=>anLoad(true));
  on("#an-relogin", ()=>location.reload());   // 허브: 새로고침하면 관리자 비밀번호 화면부터 (관리자 열쇠는 이 탭의 메모리에만 있음)
  on("#an-setup-btn", ()=>{ AN.setup=!AN.setup; render(); });
  on("#an-back", ()=>{ AN.stu=null; render(); window.scrollTo(0,0); });
  on("#an-save", ()=>{ const u=$("#an-url").value.trim(), k=$("#an-key").value.trim(); if(!u||!k) return; store.set("an.url", u); store.set("an.key", k); AN.setup=false; AN.recs=null; try{ sessionStorage.removeItem(SK+"an"); }catch(e){} anLoad(true); });
  document.querySelectorAll("[data-acls]").forEach(b=>b.onclick=()=>{ AN.cls=b.dataset.acls; render(); });
  document.querySelectorAll("[data-akind]").forEach(b=>b.onclick=()=>{ AN.kind=b.dataset.akind; render(); });
  document.querySelectorAll("[data-adays]").forEach(b=>b.onclick=()=>{ AN.days=+b.dataset.adays; render(); });
  const so=$("#an-sort"); if(so) so.onchange=()=>{ AN.sort=so.value; render(); };
  document.querySelectorAll("tr[data-stu]").forEach(tr=>{ const go_=()=>{ AN.stu=tr.dataset.stu; render(); window.scrollTo(0,0); }; tr.onclick=go_; tr.onkeydown=e=>{ if(e.key==="Enter") go_(); }; });
  if(!AN.recs && !AN.loading && !AN.err && !AN.setup && anReady()) anLoad(false);
}

/* ───────── 렌더 ───────── */
function render(){
  { const g=$("#toGrades"); g.hidden = !(me && me.id); if(!g.hidden) g.href="../#sid="+me.id; }   // 성적 노트로 번호를 따라 보냄 (2026-11-22)
  $("#nav-student").setAttribute("aria-pressed", view!=="teacher");
  $("#nav-teacher").setAttribute("aria-pressed", view==="teacher");
  const app=$("#app");
  { const pane=app.closest(".qz"); if(pane) pane.classList.toggle("qz-tk", view==="ticket" && !!S); }   // 퇴근증: 판 전체를 연보라 그라데이션으로
  $("#nav-teacher").hidden = !(tUnlocked() || view==="teacher");
  $(".nav").hidden = $("#nav-teacher").hidden;
  if(view==="pin"){ app.innerHTML=renderPin(); bindPin(); }
  else if(view==="teacher"){ app.innerHTML=renderTeacher(); bindTeacher(); }
  else if(view==="quiz" && S){ app.innerHTML=renderQuiz(); bindQuiz(); }
  else if(view==="lap" && S){ app.innerHTML=renderLap(); bindLap(); }
  else if(view==="ticket" && S){ app.innerHTML=renderTicket(); bindTicket(); }
  else if(view==="result" && S){ app.innerHTML=renderResult(); bindResult(); }
  else if(view==="mine"){ app.innerHTML=renderMine(); bindMine(); }
  else if(view==="rank"){ app.innerHTML=renderRank(); bindRank(); }
  else if(view==="practice" || (view!=="entry" && mode==="practice")){ view="practice"; app.innerHTML=renderPractice(); bindPractice(); }
  else { view="entry"; app.innerHTML=renderEntry(); bindEntry(); }
  if(hubAdmin() && view!=="teacher" && view!=="pin"){   // 허브엔 위쪽 「강사 화면」 버튼이 없으니, 강사가 학생 화면을 미리 본 뒤 돌아올 길
    app.insertAdjacentHTML("afterbegin", `<div class="wrap tback"><button class="btn small ghost" id="t-back">← 강사 화면으로</button></div>`);
    $("#t-back").onclick=()=>{ if(S && !S.done && (view==="quiz"||view==="lap") && !confirm("강사 화면으로 갈까요? 풀던 퀴즈는 처음부터 다시 풀어야 해요.")) return; S=null; go("teacher"); };
  }
}
document.addEventListener("keydown",e=>{
  if(view!=="quiz"||!S) return;
  const tg=e.target, app=$("#app");   // 글자를 쓰는 칸이거나 퇴근 미션 화면이 안 보일 때(다른 탭)는 숫자·엔터를 가로채지 않음
  if((tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName||"")) || (app && !app.getClientRects().length) || document.querySelector(".q-sheet-ov")) return;
  if(!S.answered && /^[1-4]$/.test(e.key)){ const i=+e.key-1; if(i<S.q.choices.length) choose(i); }
  else if(S.answered && (e.key==="Enter"||e.key===" ")){ e.preventDefault(); advance(); }
});
render();
loadMyChar();
window.HubQuiz = { reset: function(){   // 허브에서 다른 탭으로 나가면 부름 — 다시 들어올 때 시작 화면이 보이게 (2026-11-30). 퇴근증(보여 줘야 하는 화면)·강사 화면은 그대로
  if(view==="teacher"||view==="pin"||view==="ticket"||view==="entry") return;
  S=null; go(home()); },
  review: function(){   // 허브 홈 「오답 복습」 카드
    if(S && !S.done && (view==="quiz" || view==="lap")) return;
    mode="practice"; S=null; go("practice"); setTimeout(()=>{ const b=$("#rv-go"); if(b && b.scrollIntoView) b.scrollIntoView({block:"center"}); }, 50); },
  openRank: function(kind){   // 허브 홈 「이번 주 랭킹」 카드 → 퇴근 미션 탭을 연 뒤 부름. kind: 'cls'(기본) | 'prac'
  const k = kind==="prac" ? "prac" : "cls";
  if(S && !S.done && (view==="quiz" || view==="lap")) return;   // 풀던 미션은 끊지 않음
  RK.per="week"; if(k==="prac") RK.board="acc";
  openRank(k, (view==="entry"||view==="practice")? view : home()); } };
if(window.__QZ_TEST) window.__qz = { get S(){ return S; }, choose, advance, go, openRank, render };   // test.html 전용(화면 확인용) — 허브에선 꺼져 있음
/* 몽글이(mongle.js)가 퀴즈보다 늦게 오면 한 번 다시 그림 */
(function(){ const ok=()=>{ const M=HM(); if(!M) return false; try{ if(M.mount) M.mount(); }catch(e){} return true; };
  if(ok()) return; let n=0; const t=setInterval(()=>{ if(ok()){ clearInterval(t); if(view==="quiz"||view==="lap"||view==="ticket") reCh(); else render(); } else if(++n>30) clearInterval(t); }, 300); })();
/* 공지 팝업 (이미지) — 한 번 닫으면 이 폰에서는 다시 안 뜸.
   새 공지를 띄울 땐 NOTICE.id 를 바꾸면 모두에게 다시 한 번 뜬다. 내릴 땐 NOTICE.img 를 ""로. */
const NOTICE = { id:"2026-11-08-pause", img:(DEV||window.HUB)?"":"qz/notice.png",   /* 개발판(허브)에서는 점검 공지를 안 띄움 (2026-11-24) */ alt:"공지: 11월 8일 오후 3시 이후 사이트 운영 중단, 12월 중 재오픈" };
(function(){
  if(!NOTICE.img) return;
  const key = SK+"notice."+NOTICE.id;
  try{ if(localStorage.getItem(key)) return; }catch(e){}
  const ov = document.createElement("div");
  ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true");
  ov.style.cssText="position:fixed;inset:0;z-index:9999;background:rgba(30,20,60,.55);display:flex;align-items:center;justify-content:center;padding:16px;cursor:pointer";
  const im = new Image(); im.src = NOTICE.img; im.alt = NOTICE.alt;
  im.style.cssText="max-width:min(100%,400px);max-height:100%;filter:drop-shadow(0 16px 36px rgba(0,0,0,.35))";
  ov.appendChild(im);
  const close = ()=>{ try{ localStorage.setItem(key,"1"); }catch(e){} ov.remove(); };
  ov.addEventListener("click", close);
  im.addEventListener("load", ()=>document.body.appendChild(ov));
})();
/* 사이트 닫기 — CLOSED=true 면 닫을 수 없는 공지 이미지가 화면 전체를 덮음(혼자 연습 불가). 수업 QR로 들어온 수업 모드(퇴근 미션)는 열려 있음. 강사 화면(#teacher)은 그대로 열림.
   다시 열 땐 CLOSED=false 로 바꾸고 APP_V 를 올릴 것. */
const CLOSED = (DEV || window.HUB) ? false : true;   // 허브(won-sogo)는 개발판·본판 모두 열어 둠. 옛 단독 페이지 본판만 닫힘 (2026-11-30)
(function(){
  if(!CLOSED || location.hash==="#teacher" || mode==="class") return;   // 수업 QR(set=)로 들어온 수업 모드(오늘 받은 세트 포함)는 열어 둠 — 혼자 연습만 막음 (2026-11-14)
  const ov = document.createElement("div");
  ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true");
  ov.style.cssText="position:fixed;inset:0;z-index:10000;background:#2b2150;display:flex;align-items:center;justify-content:center;padding:16px";
  const im = new Image(); im.src = NOTICE.img; im.alt = NOTICE.alt;
  im.style.cssText="max-width:min(100%,400px);max-height:100%";
  ov.appendChild(im); document.body.appendChild(ov);
})();
})();
