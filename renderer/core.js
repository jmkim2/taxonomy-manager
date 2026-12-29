'use strict';
// ───────────────────────── 공통: IPC, 상태, 상수, 유틸
const T = window.tm;
async function ipc(name, ...a) { const r = await T[name](...a); if (!r.ok) throw new Error(r.error); return r.data; }

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + Number(n)); return iso(d); };
const dayDiff = (a, b) => Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 86400000);
const fmtTs = (ts) => { if (!ts) return '-'; const d = new Date(ts); return `${iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const italic = (name) => name ? `<em class="tx">${esc(name)}</em>` : '';

// 체크리스트 정의 — 연구실 Taxonomy 균주 정보 표(Checklist)와 원고 Methods 순서를 따른다.
// checks의 d는 시작일 기준 확인일(일). 'N'은 균주별 기본 배양 기간. 모두 계획 생성 시 수정할 수 있는 기본값이다.
const CHECK_GROUPS = [
  { key: 'phylo', name: '계통 · 유전체', en: 'Phylogeny & genome', items: [
    { key: 's16', name: '16S rRNA 시퀀싱 · Top-hit 확인 (EzBioCloud)', en: '16S rRNA sequencing · top-hit (EzBioCloud)', checks: [] },
    { key: 'tree16', name: '16S rRNA 계통수 (ML / NJ / MP)', en: '16S rRNA tree (ML / NJ / MP)', checks: [] },
    { key: 'wgs', name: 'Genome sequencing (gDNA 추출 · 의뢰 · 조립)', en: 'Genome sequencing (gDNA, order, assembly)', checks: [{ d: 21, label: '시퀀싱 결과 수령 확인', en: 'sequencing data received' }] },
    { key: 'genomics', name: '유전체 분석 (CheckM2, GTDB-Tk tree, ANI, dDDH)', en: 'Genome analysis (CheckM2, GTDB-Tk, ANI, dDDH)', checks: [] },
    { key: 'acc16s', name: '16S rRNA accession (GenBank)', en: '16S rRNA accession (GenBank)', checks: [{ d: 3, label: 'accession 발급 확인', en: 'accession issued' }] },
    { key: 'accGenome', name: 'Genome accession (GenBank)', en: 'Genome accession (GenBank)', checks: [{ d: 7, label: 'accession 발급 확인', en: 'accession issued' }] },
  ] },
  { key: 'growth', name: 'Growth test', en: 'Growth test', items: [
    { key: 'media', name: 'Media (MA, R2A, TSA, NA, LB …)', en: 'Media (MA, R2A, TSA, NA, LB …)', checks: [{ d: 'N', label: '생장 확인', en: 'growth check' }] },
    { key: 'temp', name: 'Temperature range / optimum', en: 'Temperature range / optimum', checks: [{ d: 'N', label: '생장 확인', en: 'growth check' }] },
    { key: 'nacl', name: 'NaCl range / optimum', en: 'NaCl range / optimum', checks: [{ d: 'N', label: '생장 확인', en: 'growth check' }] },
    { key: 'ph', name: 'pH range / optimum', en: 'pH range / optimum', checks: [{ d: 'N', label: '생장 확인', en: 'growth check' }] },
    { key: 'anaerobic', name: 'Anaerobic growth (GasPak)', en: 'Anaerobic growth (GasPak)', checks: [{ d: 7, label: '중간 확인', en: 'interim check' }, { d: 14, label: '중간 확인', en: 'interim check' }, { d: 21, label: '최종 판독', en: 'final read-out' }] },
  ] },
  { key: 'pheno', name: '형태 · 생리 · 생화학', en: 'Morphology, physiology, biochemistry', items: [
    { key: 'gram', name: 'Gram staining', en: 'Gram staining', checks: [] },
    { key: 'oxcat', name: 'Oxidase / Catalase', en: 'Oxidase / catalase', checks: [] },
    { key: 'motility', name: 'Motility test (swimming / gliding, 0.3% agar)', en: 'Motility test (swimming / gliding, 0.3% agar)', checks: [{ d: 'N', label: '판독', en: 'read-out' }] },
    { key: 'tem', name: 'TEM (세포 형태 · 편모)', en: 'TEM (cell shape, flagella)', checks: [] },
    { key: 'hydrolysis', name: 'Hydrolysis (casein, esculin, starch, tyrosine, Tween 20/80, gelatin)', en: 'Hydrolysis (casein, esculin, starch, tyrosine, Tween 20/80, gelatin)', checks: [{ d: 'N', label: '판독', en: 'read-out' }] },
    { key: 'api', name: 'API 20NE', en: 'API 20NE', checks: [{ d: 1, label: '24 h 판독', en: '24 h read-out' }, { d: 2, label: '48 h 판독', en: '48 h read-out' }] },
  ] },
  { key: 'chemo', name: 'Chemotaxonomy', en: 'Chemotaxonomy', items: [
    { key: 'quinone', name: 'Respiratory quinone (HPLC)', en: 'Respiratory quinone (HPLC)', checks: [] },
    { key: 'polarlipid', name: 'Polar lipid (2D-TLC)', en: 'Polar lipid (2D-TLC)', checks: [] },
    { key: 'fattyacid', name: 'Fatty acid (MIDI)', en: 'Fatty acid (MIDI)', checks: [] },
  ] },
  { key: 'deposit', name: '균주 기탁', en: 'Culture collection deposit', items: [
    { key: 'depKacc', name: 'Certificate — KACC', en: 'Certificate — KACC', checks: [{ d: 30, label: 'certificate 수령 확인', en: 'certificate received' }] },
    { key: 'dep2', name: 'Certificate — 해외 기관 (JCM / DSM 등)', en: 'Certificate — overseas collection (JCM / DSM …)', checks: [{ d: 60, label: 'certificate 수령 확인', en: 'certificate received' }] },
  ] },
];
const ALL_ITEMS = CHECK_GROUPS.flatMap((g) => g.items);
const ITEM = Object.fromEntries(ALL_ITEMS.map((i) => [i.key, i]));
const STATUS = { todo: '미시작', doing: '진행 중', done: '완료', na: '해당 없음' };
const STATUS_EN = { todo: 'Not started', doing: 'In progress', done: 'Done', na: 'N/A' };
// 화면 언어에 맞춘 이름
const tEN = () => S.db && S.db.settings.lang === 'en';
const iname = (it) => (tEN() && it.en ? it.en : it.name);
const gname = (g) => (tEN() && g.en ? g.en : g.name);
const clabel = (c) => (tEN() && c.en ? c.en : c.label);
const tstatus = (k) => (tEN() ? STATUS_EN[k] : STATUS[k]) || k;

const HYDRO = ['Esculin', 'Tyrosine', 'Tween 20', 'Tween 80', 'Starch', 'Casein', 'Gelatin'];
const API_ENZ = ['Nitrate reduction to nitrite', 'Nitrate reduction to N2', 'Indole production', 'Glucose fermentation', 'Arginine dihydrolase', 'Urease', 'β-Galactosidase'];
const API_ASSIM = ['d-Glucose', 'l-Arabinose', 'd-Mannose', 'd-Mannitol', 'N-Acetyl-glucosamine', 'd-Maltose', 'Potassium gluconate', 'Capric acid', 'Adipic acid', 'Malic acid', 'Trisodium citrate', 'Phenylacetic acid'];

// [key, 표시 이름, 입력 예시]
const DATA_FIELDS_EN = { '16S · 유전체': '16S & genome', 'Growth': 'Growth', '형태 · 생리': 'Morphology & physiology', 'Chemotaxonomy': 'Chemotaxonomy', '기탁 · 기타': 'Deposit & other',
  topHit: 'Top-hit taxon', sim16s: '16S rRNA similarity (%)', genome: 'Genome (status, size, G+C)', genomeSize: 'Genome size (kb)', gc: 'G+C content (mol%)', ani: 'ANI (%) vs reference', dddh: 'dDDH (%) vs reference', acc16s: '16S rRNA accession', accGenome: 'Genome accession',
  media: 'Media (optimal)', temp: 'Temp range (optimum) °C', nacl: 'NaCl range (optimum) %', ph: 'pH range (optimum)', anaerobic: 'Anaerobic growth', colony: 'Colony (colour, form)', cell: 'Cell shape and size (µm)', gram: 'Gram staining', oxidase: 'Oxidase', catalase: 'Catalase', motility: 'Motility (swimming)', gliding: 'Gliding motility',
  quinone: 'Respiratory quinone', lipids: 'Polar lipids', kacc: 'KACC', cc2: 'Overseas collection (JCM / DSM …)', isolation: 'Isolation source', etymology: 'Etymology (novel taxon)' };
const fname = (k, ko) => (tEN() && DATA_FIELDS_EN[k] ? DATA_FIELDS_EN[k] : ko);
const DATA_FIELDS = [
  { g: '16S · 유전체', f: [['topHit', 'Top-hit taxon', 'V. crassostreae'], ['sim16s', '16S rRNA similarity (%)', '99.80'], ['genome', 'Genome (status, size, G+C)', 'C (2), 5430 kb, G+C 44.2 mol%'], ['genomeSize', 'Genome size (kb)', '5430'], ['gc', 'G+C content (mol%)', '44.2'], ['ani', 'ANI (%) vs 근연종', '91.6 (vs V. crassostreae)'], ['dddh', 'dDDH (%) vs 근연종', '44.3 (vs V. crassostreae)'], ['acc16s', '16S rRNA accession', 'PQ311731'], ['accGenome', 'Genome accession', 'CP176471–2']] },
  { g: 'Growth', f: [['media', 'Media (optimal)', 'MA, R2A, TSA, NA, LB (MA, TSA, LB)'], ['temp', 'Temp range (optimum) °C', '10–30 (25)'], ['nacl', 'NaCl range (optimum) %', '1–9 (2–3)'], ['ph', 'pH range (optimum)', '6–10 (7–8)'], ['anaerobic', 'Anaerobic growth', '+ 또는 –']] },
  { g: '형태 · 생리', f: [['colony', 'Colony (색 · 형태)', 'Cream, smooth, round'], ['cell', 'Cell 형태 · 크기 (µm)', 'Rod, 0.5–0.7 × 1.8–2.2'], ['gram', 'Gram staining', '–'], ['oxidase', 'Oxidase', '+'], ['catalase', 'Catalase', '+'], ['motility', 'Motility (swimming)', '+ (polar flagellum)'], ['gliding', 'Gliding motility', '–']] },
  { g: 'Chemotaxonomy', f: [['quinone', 'Respiratory quinone', 'Q-8'], ['lipids', 'Polar lipids', 'PE, PG, DPG']] },
  { g: '기탁 · 기타', f: [['kacc', 'KACC', 'KACC 00000'], ['cc2', '해외 기관 (JCM / DSM 등)', 'DSM 00000'], ['isolation', '분리원', 'Marine alga (Sargassum miyabei)'], ['etymology', 'Etymology (신종)', "ex.em'plum. L. neut. n. exemplum, an example; …"]] },
];
const ATT_CATS_EN = { 'Growth (media/temp/NaCl/pH)': 'Growth (media/temp/NaCl/pH)', 'Phylogenetic tree': 'Phylogenetic tree', '연구노트': 'Lab notebook', '표 · 데이터 파일': 'Table / data file', '기타': 'Other' };
const attcat = (c) => (tEN() && ATT_CATS_EN[c] ? ATT_CATS_EN[c] : c);
const ATT_CATS = ['Colony', 'Gram staining', 'TEM', 'Growth (media/temp/NaCl/pH)', 'Anaerobic growth', 'Hydrolysis', 'API 20NE', 'Motility', 'Quinone (HPLC)', 'Polar lipid (TLC)', 'Fatty acid (MIDI)', 'Phylogenetic tree', 'Genome', 'Certificate', '연구노트', '표 · 데이터 파일', '기타'];
const DEFAULT_JOURNALS = ['International Journal of Systematic and Evolutionary Microbiology (IJSEM)', 'Systematic and Applied Microbiology', 'Journal of Microbiology', 'Journal of Microbiology and Biotechnology', 'Antonie van Leeuwenhoek', 'Current Microbiology', 'Archives of Microbiology', 'Frontiers in Microbiology'];

// ───────────────────────── 상태
const S = { db: null, cfg: null, route: { view: 'dash' }, ui: { projTab: 'matrix', strainTab: 'data', cal: null, attFilter: '', watchFilter: {} }, saveState: '', lab: null, busy: {} };

const DEFAULT_COPYRIGHT = `© ${new Date().getFullYear()} EMBL · Jeong Min Kim. All rights reserved.`;
function newDb() {
  return {
    version: 1, createdAt: Date.now(), user: { name: '' }, projects: [], strains: [], events: [], watch: [],
    settings: { lang: 'ko', ai: { provider: 'gemini', geminiModel: 'gemini-3.8-flash', claudeModel: 'claude-sonnet-5-6', openaiModel: 'gpt-6.3-astra', useSearch: true }, sharedDir: '', shareConsent: false, shareNames: false, journals: DEFAULT_JOURNALS.slice(), autoDaily: true, pubYears: 2, templates: {}, tokens: 0, foldProg: {}, rev: 3, theme: {}, copyright: DEFAULT_COPYRIGHT, mail: { to: '', host: '', port: 587, user: '', daily: false, lastDay: '' } },
    snippets: [], papers: [],
  };
}
function migrate(db) {
  const d = Object.assign(newDb(), db);
  d.settings = Object.assign(newDb().settings, db.settings || {});
  d.settings.ai = Object.assign(newDb().settings.ai, (db.settings || {}).ai || {});
  const rev = (db.settings || {}).rev || 1; S.db = d; // taxTerm이 설정의 학술지 목록을 참조
  if (rev < 2) d.settings.journals = d.settings.journals.filter((j) => j !== 'Marine Life Science & Technology');
  if (rev < 3) { // 검색식을 "후보 학술지에 실린 분류학 논문"으로 교체하고 다음 갱신 때 목록을 새로 받는다
    d.watch.forEach((w) => { if (w.term === `"${w.taxon}"[Title/Abstract]` || w.term === oldTaxTerm(w.taxon)) { w.term = taxTerm(w.taxon); w.lastCheck = 0; w.papers = []; w.seen = []; } });
  }
  d.settings.rev = 3; d.snippets = d.snippets || []; d.snippets.forEach((x) => { if (x.open == null) x.open = true; }); d.papers = d.papers || []; d.settings.theme = d.settings.theme || {}; d.settings.mail = Object.assign({ to: '', host: '', port: 587, user: '', daily: false, lastDay: '' }, d.settings.mail || {});
  if (d.settings.copyright == null) d.settings.copyright = DEFAULT_COPYRIGHT;
  d.projects.forEach(fixProject); d.strains.forEach(fixStrain);
  return d;
}
function fixProject(p) {
  p.piDir = p.piDir || ''; p.pub = Object.assign({ no: '2', same: true, onlyDiff: true }, p.pub || {}); p.fa = p.fa || []; p.faMajor = p.faMajor == null ? 5 : p.faMajor; p.ms = p.ms || { text: '', source: '', updatedAt: 0 };
  p.issues = p.issues || []; p.chat = p.chat || []; p.drafts = p.drafts || {}; p.advice = p.advice || null; if (p.share == null) p.share = true;
  return p;
}
function fixStrain(s) {
  s.data = s.data || {}; s.checklist = s.checklist || {}; s.attachments = s.attachments || [];
  s.pi = s.pi || null; s.prov = s.prov || {}; s.cite = s.cite || ''; s.reclass = !!s.reclass; s.reclassNote = s.reclassNote || ''; s.hydro = s.hydro || {}; s.apiEnz = s.apiEnz || {}; s.apiAssim = s.apiAssim || {}; s.incubDays = s.incubDays || 2;
  return s;
}
// PubMed 검색식: 속 이름 + 후보 학술지 목록에 실린 분류학 논문만
const PM_JOURNAL = { 'International Journal of Systematic and Evolutionary Microbiology (IJSEM)': 'Int J Syst Evol Microbiol', 'International Journal of Systematic and Evolutionary Microbiology': 'Int J Syst Evol Microbiol', 'Systematic and Applied Microbiology': 'Syst Appl Microbiol', 'Journal of Microbiology': 'J Microbiol', 'Journal of Microbiology and Biotechnology': 'J Microbiol Biotechnol', 'Antonie van Leeuwenhoek': 'Antonie Van Leeuwenhoek', 'Current Microbiology': 'Curr Microbiol', 'Archives of Microbiology': 'Arch Microbiol', 'Frontiers in Microbiology': 'Front Microbiol' };
const TAX_WORDS = '"sp. nov."[Title/Abstract] OR "gen. nov."[Title/Abstract] OR "comb. nov."[Title/Abstract] OR "fam. nov."[Title/Abstract] OR "novel species"[Title/Abstract] OR "novel genus"[Title/Abstract] OR taxonom*[Title/Abstract] OR reclassif*[Title/Abstract] OR emended[Title/Abstract]';
function taxTerm(t) {
  const js = ((S.db && S.db.settings.journals) || DEFAULT_JOURNALS).map((j) => PM_JOURNAL[j] || j.replace(/\s*\(.*\)$/, ''));
  const ij = js.filter((j) => j === 'Int J Syst Evol Microbiol'); const rest = js.filter((j) => j !== 'Int J Syst Evol Microbiol');
  const q = (arr) => arr.map((j) => `"${j}"[Journal]`).join(' OR ');
  const parts = []; if (ij.length) parts.push(q(ij)); if (rest.length) parts.push(`((${q(rest)}) AND (${TAX_WORDS}))`);
  return `("${t}"[Title/Abstract]) AND (${parts.join(' OR ') || TAX_WORDS})`;
}
const oldTaxTerm = (t) => `("${t}"[Title/Abstract]) AND ("sp. nov."[Title/Abstract] OR "gen. nov."[Title/Abstract] OR "comb. nov."[Title/Abstract] OR "fam. nov."[Title/Abstract] OR "novel species"[Title/Abstract] OR "novel genus"[Title/Abstract] OR taxonom*[Title/Abstract] OR reclassif*[Title/Abstract] OR emended[Title/Abstract] OR "Int J Syst Evol Microbiol"[Journal])`;
const project = (id) => S.db.projects.find((p) => p.id === id);
const strain = (id) => S.db.strains.find((s) => s.id === id);
const strainsOf = (pid) => S.db.strains.filter((s) => s.projectId === pid);
const label = (s) => s.strainId || s.taxon || '(이름 없음)';

function progress(s) {
  let done = 0, doing = 0, total = 0;
  for (const it of ALL_ITEMS) {
    const st = (s.checklist[it.key] || {}).status || 'todo';
    if (st === 'na') continue;
    total++; if (st === 'done') done++; else if (st === 'doing') doing++;
  }
  return { done, doing, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
const bar = (pct) => `<div class="bar"><i style="width:${pct}%"></i></div>`;

// ───────────────────────── 저장
let saveTimer = null, shareTimer = null;
function touch() {
  S.saveState = { k: 'saving' }; paintSaveState();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (!S.db) return;
  try {
    const r = await ipc('db_save', S.db);
    S.saveState = { k: 'saved', t: Date.now() };
    if (r.conflict) toast('다른 기기에서 변경된 데이터가 있어 backups 폴더에 보존한 뒤 저장했습니다.', true);
  } catch (e) { S.saveState = { k: 'fail' }; toast('저장 실패: ' + e.message, true); }
  paintSaveState();
  clearTimeout(shareTimer); shareTimer = setTimeout(writeShare, 3000);
}
function saveStateText() {
  const s = S.saveState; if (!s) return '';
  if (typeof s === 'string') return s;
  if (s.k === 'saving') return tEN() ? 'Saving…' : '저장 중…';
  if (s.k === 'fail') return tEN() ? 'Save failed' : '저장 실패';
  return (tEN() ? 'Saved ' : '저장됨 ') + fmtTs(s.t).slice(11);
}
function paintSaveState() { const el = $('#saveState'); if (el) el.textContent = saveStateText(); }

function sharePayload() {
  const st = S.db.settings; const t = today();
  const list = S.db.strains.filter((s) => s.type === 'novel' && (project(s.projectId) || {}).share !== false).map((s) => {
    const p = progress(s); const pr = project(s.projectId) || {};
    return {
      strainId: s.strainId, project: st.shareNames ? pr.name : '', taxon: st.shareNames ? s.taxon : '',
      pct: p.pct, done: p.done, total: p.total,
      items: Object.fromEntries(ALL_ITEMS.map((i) => [i.key, (s.checklist[i.key] || {}).status || 'todo'])),
      upcoming: S.db.events.filter((e) => e.strainId === s.id && !e.done && e.date >= t && e.date <= addDays(t, 14)).sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ date: e.date, title: e.title })),
    };
  });
  const papers = st.sharePapers === false ? [] : (S.db.papers || []).map((x) => ({ title: x.title, journal: x.journal, status: x.status, date: x.published || x.accepted || x.submitted || '', doi: x.doi || '' }));
  return { app: 'TaxonomyManager', name: S.db.user.name, updatedAt: Date.now(), strains: list, papers };
}
async function writeShare() {
  const st = S.db.settings;
  if (!st.shareConsent || !st.sharedDir || !S.db.user.name) return;
  try { await ipc('share_write', st.sharedDir, S.db.user.name, sharePayload()); } catch (e) { console.warn(e); }
}

// ───────────────────────── UI 도구
function toast(msg, err) {
  const d = document.createElement('div'); if (err) d.className = 'err'; d.textContent = trText(msg);
  $('#toast').appendChild(d); setTimeout(() => d.remove(), err ? 7000 : 3200);
}
function openModal(html, wide) {
  const m = $('#modal'); m.innerHTML = trText(`<div class="box ${wide ? 'wide' : ''}">${html}</div>`); m.classList.remove('hidden');
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
function go(route) { S.route = route; render(); $('#main').scrollTop = 0; }

// data-b="kind|id|path" 양방향 바인딩
function refObj(kind, id) {
  if (kind === 'strain') return strain(id);
  if (kind === 'project') return project(id);
  if (kind === 'settings') return S.db.settings;
  if (kind === 'user') return S.db.user;
  if (kind === 'watch') return S.db.watch.find((w) => w.id === id);
  if (kind === 'journal') return journalList()[Number(id)];
  if (kind === 'event') return S.db.events.find((e) => e.id === id);
  if (kind === 'att') { const [sid, aid] = id.split('~'); return (strain(sid) || { attachments: [] }).attachments.find((a) => a.id === aid); }
  return null;
}
function setPath(o, path, v) {
  const ks = path.split('.'); let cur = o;
  for (let i = 0; i < ks.length - 1; i++) { if (cur[ks[i]] == null || typeof cur[ks[i]] !== 'object') cur[ks[i]] = {}; cur = cur[ks[i]]; }
  cur[ks[ks.length - 1]] = v;
}
function getPath(o, path) { return path.split('.').reduce((c, k) => (c == null ? undefined : c[k]), o); }
function bindAttr(kind, id, path) { return `data-b="${esc(kind)}|${esc(id)}|${esc(path)}"`; }
function inp(kind, id, path, extra = '') {
  const v = getPath(refObj(kind, id) || {}, path);
  return `<input ${bindAttr(kind, id, path)} value="${esc(v)}" ${extra}>`;
}

const actions = {};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled) { const fn = actions[el.dataset.act]; if (fn) { e.preventDefault(); Promise.resolve(fn(el, e)).catch((err) => toast(err.message, true)); } return; }
  if (e.target.id === 'modal') closeModal();
});
function onBind(e) {
  const el = e.target.closest('[data-b]'); if (!el) return;
  const [kind, id, path] = el.dataset.b.split('|');
  const o = refObj(kind, id); if (!o) return;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.type === 'number') v = el.value === '' ? '' : Number(el.value);
  setPath(o, path, v); touch();
  if (el.dataset.rr != null && e.type === 'change') render();
}
document.addEventListener('input', onBind);
document.addEventListener('change', (e) => { if (e.target.matches('select,[type=checkbox],[type=date],[data-rr]')) onBind(e); });

async function withBusy(btn, fn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = '처리 중…';
  try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
}
async function copyHtml(el) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([el.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([el.innerText], { type: 'text/plain' }) })]);
  } catch { const r = document.createRange(); r.selectNode(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); sel.removeAllRanges(); }
  toast('복사했습니다. Word에 붙여넣기 하세요.');
}
