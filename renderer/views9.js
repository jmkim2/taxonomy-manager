'use strict';
// ───────────────────────── 화면 9: PhycoInteract 유전체 분석 연동, 커맨드 접기, LPSN 기준 날짜 변동 안내

// ── TSV 파서
function tsv(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return { head: [], rows: [] };
  const head = lines[0].split('\t');
  return { head, rows: lines.slice(1).map((l) => l.split('\t')) };
}
const frac = (v) => { const m = String(v || '').match(/^(\d+)\s*\/\s*(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : null; };
const DETECTED = ['high', 'present'];
const ST_LABEL = { high: '높음', present: '검출', shared: '공유', partial: '부분', truncated: '절단', absent: '없음' };

// PhycoInteract 결과 폴더의 파일들을 게놈별 구조로 변환
function piParse(res) {
  const F = res.files; const out = { genomes: [], byGenome: {} };
  const ps = tsv(F['pathway_summary.tsv']); const cs = tsv(F['category_summary.tsv']);
  const gm = tsv(F['gene_matrix.tsv']); const gc = tsv(F['gene_copies.tsv']);
  const km = tsv(F['kegg_module_summary.tsv']); const hits = tsv(F['hits_min.tsv']);
  const base = ps.head.length ? ps.head.indexOf('core_genes') + 1 : gm.head.indexOf('core') + 1;
  const src = ps.head.length ? ps : gm;
  out.genomes = src.head.slice(base);
  const copies = {}; // gene|genome -> n
  if (gc.head.length) { const b = gc.head.indexOf('ko') + 1; gc.rows.forEach((r) => gc.head.slice(b).forEach((g, i) => { copies[`${r[2]}|${g}`] = Number(r[b + i]) || 0; })); }
  const loci = {}; // genome -> gene -> [{...}]
  if (hits.head.length) hits.rows.forEach((r) => { const [g, gene, st, id, cov, lt, ct] = r; if (!DETECTED.includes(st)) return; ((loci[g] = loci[g] || {})[gene] = (loci[g][gene] || [])).push({ lt, id, cov, ct }); });
  for (const g of out.genomes) {
    const gi = src.head.indexOf(g);
    const o = { genome: g, dir: res.dir, importedAt: Date.now(), cats: [], funcs: [], genes: [], mods: [], loci: loci[g] || {} };
    if (cs.head.length) { const ci = cs.head.indexOf(g); cs.rows.forEach((r) => o.cats.push([r[0], r[1], Number(r[2]) || 0, Number(r[ci]) || 0])); }
    if (ps.head.length) ps.rows.forEach((r) => { const f = frac(r[gi]); o.funcs.push([r[0], r[1], r[2], Number(r[3]) || 0, f ? f[0] : 0]); });
    if (gm.head.length) { const mi = gm.head.indexOf(g); gm.rows.forEach((r) => { const st = r[mi] || 'absent'; o.genes.push([r[0], r[1], r[2], r[3], r[5], Number(r[6]) || 0, st, copies[`${r[2]}|${g}`] || 0, DETECTED.includes(st) ? r[4] : '']); }); }
    if (km.head.length) { const ki = km.head.indexOf(g); km.rows.forEach((r) => o.mods.push([r[0], Number(r[1]) || 0, Number(r[ki]) || 0])); }
    out.byGenome[g] = o;
  }
  return out;
}
const piFuncs = (pi) => pi.funcs.map(([cat, fn, role, core, n]) => ({ cat, fn, role, core, n, pct: core ? Math.round((n / core) * 100) : 0 }));
const piGenes = (pi) => pi.genes.map(([cat, fn, gene, ko, role, core, status, copies, product]) => ({ cat, fn, gene, ko, role, core, status, copies, product }));
const piCats = (pi) => pi.cats.filter((c) => c[0] === 'category').map(([, g, total, n]) => ({ g, total, n }));
const piRoles = (pi) => pi.cats.filter((c) => c[0] === 'role').map(([, g, total, n]) => ({ g, total, n }));

// AI에 넘길 요약 (검출 유전자와 핵심 유전자 결손 중심)
function piForAI(s) {
  const pi = s.pi; const fs = piFuncs(pi); const gs = piGenes(pi);
  const det = (fn) => gs.filter((g) => g.fn === fn && DETECTED.includes(g.status)).map((g) => g.gene + (g.copies > 1 ? `(x${g.copies})` : ''));
  const miss = (fn) => gs.filter((g) => g.fn === fn && g.core && !DETECTED.includes(g.status)).map((g) => g.gene);
  return {
    tool: 'PhycoInteract', genomeLabel: pi.genome, analysedOn: iso(new Date(pi.importedAt)),
    note: 'core genes detected / core genes of the function. Calls are sequence-similarity based candidate homologues.',
    categories: Object.fromEntries(piCats(pi).map((c) => [c.g, `${c.n}/${c.total} genes detected`])),
    functions: fs.filter((f) => f.core).map((f) => ({ category: f.cat, function: f.fn, role: f.role, completeness: `${f.n}/${f.core}`, detectedGenes: det(f.fn), missingCoreGenes: miss(f.fn) })),
    keggModulesComplete: pi.mods.filter((m) => m[1] && m[2] >= m[1]).map((m) => m[0]),
  };
}

// ── 가져오기
async function piImport(p, preDir) {
  const res = await ipc('pi_pick', preDir || '');
  if (!res) return;
  const parsed = piParse(res);
  if (!parsed.genomes.length) throw new Error('결과 파일에서 게놈 열을 찾지 못했습니다.');
  const sts = strainsOf(p.id);
  const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const guess = (g) => { const n = norm(g); const hit = sts.find((s) => s.strainId && (n.includes(norm(s.strainId)) || norm(s.strainId).includes(n))) || sts.find((s) => s.taxon && n.includes(norm(s.taxon.split(' ').pop()))); return hit ? hit.id : ''; };
  S.ui.pi = { p: p.id, res, parsed };
  openModal(`<h2 style="font-size:19px">PhycoInteract 결과 가져오기</h2>
    <ul class="kv"><li><b>폴더</b><span>${esc(res.dir)}</span></li><li><b>게놈</b><span>${parsed.genomes.length}개</span></li>
      <li><b>읽은 항목</b><span>기능 ${(parsed.byGenome[parsed.genomes[0]] || { funcs: [] }).funcs.length}개 · 유전자 ${(parsed.byGenome[parsed.genomes[0]] || { genes: [] }).genes.length}개${res.figures.length ? ` · 그림 ${res.figures.length}개` : ''}</span></li>
      ${res.missing.length ? `<li><b>없는 파일</b><span>${res.missing.map(esc).join(', ')}</span></li>` : ''}</ul>
    <p class="hint">결과의 게놈을 이 프로젝트의 균주에 연결하세요. 이름이 비슷하면 자동으로 골라 둡니다. 연결하지 않은 게놈은 가져오지 않습니다.</p>
    <table class="t"><tr><th>결과의 게놈</th><th>연결할 균주</th><th class="c">검출 기능</th></tr>
    ${parsed.genomes.map((g) => { const o = parsed.byGenome[g]; const n = o.funcs.filter((f) => f[4] > 0).length;
      return `<tr><td><b>${esc(g)}</b></td><td><select class="piMap" data-g="${esc(g)}"><option value="">가져오지 않음</option>${sts.map((s) => `<option value="${s.id}" ${guess(g) === s.id ? 'selected' : ''}>${esc(label(s))}${s.type === 'ref' ? ' (근연종)' : ''}</option>`).join('')}</select></td><td class="c">${n}</td></tr>`; }).join('')}</table>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button data-act="closeModal">취소</button><button class="pri" data-act="piApply">가져오기</button></div>`, true);
}
actions.piImport = (el) => piImport(project(el.dataset.id));
actions.piApply = () => {
  const { p: pid, res, parsed } = S.ui.pi; const p = project(pid); let n = 0;
  for (const el of $$('.piMap')) { if (!el.value) continue; const s = strain(el.value); if (!s) continue; s.pi = parsed.byGenome[el.dataset.g]; n++; }
  p.piDir = res.dir; S.ui.pi = null; touch(); closeModal(); render();
  toast(n ? `${n}개 균주에 PhycoInteract 결과를 연결했습니다.` : '연결한 균주가 없습니다.');
};
actions.piOpen = async (el) => { try { await ipc('open_path', el.dataset.p); } catch (e) { toast('열 수 없습니다: ' + e.message, true); } };
actions.piClear = (el) => { const s = strain(el.dataset.id); if (!confirm(`${label(s)}의 PhycoInteract 결과를 지울까요? (원본 파일은 그대로입니다)`)) return; s.pi = null; touch(); render(); };

// ── 프로젝트의 [유전체 분석] 탭 (속 수준에서 전체 균주를 한 번에)
const ROLE_KO = { beneficial: '숙주에 유익', dependence: '파트너 의존', host_substrate: '숙주 유래 기질 이용', n_loss: '질소 손실', colonization: '정착', dual: '양면적', competition: '경쟁', harmful: '유해' };
function piIntro(p) {
  return `<div class="card"><h2>PhycoInteract 유전체 분석</h2>
    <p>해조류-미생물 상호작용 유전자 탐색 도구 <b>PhycoInteract</b>의 결과 폴더(<code>phycointeract_out</code>)를 불러오면, 이 프로젝트의 균주들에 결과가 연결되어 기능별 완성도와 검출 유전자가 정리되고 비교표·본문 초안에 쓰입니다.</p>
    <div class="row"><button class="pri" data-act="piImport" data-id="${p.id}">PhycoInteract 결과 폴더 불러오기</button>${p.piDir ? `<button data-act="piImport2" data-id="${p.id}" data-p="${esc(p.piDir)}">직전 폴더 다시 읽기</button>` : ''}<button data-act="piCmd" data-id="${p.id}">실행 커맨드 보기</button></div>
    <p class="hint">한 번의 실행 결과에 들어 있는 여러 게놈을 프로젝트의 균주에 한 번에 연결합니다. 결과 폴더에 pathway_summary.tsv 또는 gene_matrix.tsv가 있어야 합니다. 속(genus) 단위로 신종 후보와 근연종을 함께 돌린 결과를 그대로 쓰면 됩니다.</p></div>`;
}
function pGeno(p) {
  const sts = orderStrains(p); const withPi = sts.filter((s) => s.pi);
  if (!withPi.length) return piIntro(p);
  const u = S.ui.geno = S.ui.geno || { cat: '', only: true, sel: '' };
  if (!withPi.some((s) => s.id === u.sel)) u.sel = withPi[0].id;
  const sel = strain(u.sel); const pi = sel.pi;
  const dir = p.piDir || pi.dir || '';
  // 개요: 범주별 검출 수 (전체 균주)
  const allCats = []; const seenC = new Set();
  withPi.forEach((s) => piCats(s.pi).forEach((c) => { if (!seenC.has(c.g)) { seenC.add(c.g); allCats.push(c); } }));
  const catN = (s, g) => { const c = piCats(s.pi).find((x) => x.g === g); return c ? c.n : null; };
  const fs = piFuncs(pi); const gs = piGenes(pi); const cats = piCats(pi);
  const det = gs.filter((g) => DETECTED.includes(g.status));
  const bar2 = (n, t) => `<div class="bar" style="min-width:90px"><i style="width:${t ? Math.round((n / t) * 100) : 0}%"></i></div>`;
  const byCat = {}; fs.forEach((f) => (byCat[f.cat] = byCat[f.cat] || []).push(f));
  const cl = (f) => (f.pct >= 100 ? 'done' : f.pct > 0 ? 'doing' : 'todo');
  const show = gs.filter((g) => (!u.cat || g.cat === u.cat) && (!u.only || DETECTED.includes(g.status)));
  return `<div class="row between"><div class="row"><span class="mute small">결과 폴더</span><span class="badge">${esc(dir || '-')}</span><span class="mute small">${tEN() ? `${withPi.length} / ${sts.length} strains linked` : `연결된 균주 ${withPi.length} / ${sts.length}`}</span></div>
      <div class="row"><button class="pri" data-act="piDraftP" data-id="${p.id}">이 결과로 본문 단락 작성 (AI)</button><button data-act="piTable" data-id="${p.id}">비교표 (논문용)</button>
      ${dir ? `<button data-act="piOpen" data-p="${esc(dir)}">결과 폴더</button><button data-act="piOpen" data-p="${esc(dir)}\\report.html">report.html</button>` : ''}
      <button data-act="piImport" data-id="${p.id}">다시 불러오기</button><button data-act="piCmd" data-id="${p.id}">실행 커맨드</button></div></div>
    <div class="card" style="margin-top:14px"><h2>${tEN() ? 'Genes detected by category — strain comparison' : '범주별 검출 유전자 — 균주 비교'}</h2>
      <table class="t"><tr><th>범주</th><th class="c">전체</th>${withPi.map((s) => `<th class="c">${esc(label(s))}${s.type === 'ref' ? '<div class="small mute">근연종</div>' : ''}</th>`).join('')}</tr>
      ${allCats.map((c) => `<tr><td>${esc(c.g)}</td><td class="c mute">${c.total}</td>${withPi.map((s) => { const n = catN(s, c.g); return `<td class="c">${n == null ? '<span class="mute">na</span>' : `<b>${n}</b>`}</td>`; }).join('')}</tr>`).join('')}</table>
      <p class="hint">숫자는 그 범주에서 검출된 상호작용 유전자 수입니다. 기능별 완성도와 유전자 목록은 아래에서 균주를 골라 봅니다.</p></div>
    <div class="row" style="margin-top:16px;gap:8px"><span class="mute small">균주 선택</span><div class="pick">${withPi.map((s) => `<label class="pill ${s.id === u.sel ? 'on' : ''}"><input type="radio" name="genoSel" value="${s.id}" ${s.id === u.sel ? 'checked' : ''} data-act-genosel> ${esc(label(s))}</label>`).join('')}</div>
      <span class="mute small">${esc(pi.genome)} · ${tEN() ? 'imported' : '가져온 날짜'} ${fmtTs(pi.importedAt)}</span><button class="sm danger" data-act="piClear" data-id="${sel.id}">이 균주 결과 지우기</button></div>
    <div class="grid g4" style="margin-top:12px">
      <div class="card stc"><div class="lb">검출된 상호작용 유전자</div><div class="stat">${det.length}<small> / ${gs.length}</small></div></div>
      <div class="card stc"><div class="lb">완전한 기능 (core 전부)</div><div class="stat">${fs.filter((f) => f.core && f.n >= f.core).length}<small> / ${fs.filter((f) => f.core).length}</small></div></div>
      <div class="card stc"><div class="lb">완전한 KEGG 모듈</div><div class="stat">${pi.mods.filter((m) => m[1] && m[2] >= m[1]).length}<small> / ${pi.mods.length}</small></div></div>
      <div class="card stc"><div class="lb">locus tag가 확인된 유전자</div><div class="stat">${Object.keys(pi.loci).length}</div></div></div>
    <div class="grid g2" style="margin-top:16px"><div class="card"><h2>${tEN() ? 'Genes detected by category' : '범주별 검출 유전자'} — ${esc(label(sel))}</h2>
      <table class="t">${cats.map((c) => `<tr><td>${esc(c.g)}</td><td style="width:40%">${bar2(c.n, c.total)}</td><td class="c nowrap"><b>${c.n}</b> / ${c.total}</td></tr>`).join('')}</table>
      <h3>역할별</h3><div>${piRoles(pi).map((r) => `<span class="chip">${esc(ROLE_KO[r.g] || r.g)} <b>${r.n}</b>/${r.total}</span>`).join('')}</div></div>
      <div class="card"><h2>기능별 완성도 <span class="mute small">— core 유전자 검출 수 / 전체</span></h2>
      <div style="max-height:420px;overflow:auto">${Object.entries(byCat).map(([c, list]) => `<h3 style="margin-top:10px">${esc(c)}</h3><table class="t">${list.map((f) => `<tr><td>${esc(f.fn)}<div class="small mute">${esc(ROLE_KO[f.role] || f.role || '')}</div></td><td style="width:34%">${bar2(f.n, f.core)}</td><td class="c nowrap"><span class="ichip ${cl(f)}">${f.n}/${f.core}</span></td></tr>`).join('')}</table>`).join('')}</div></div></div>
    <div class="card" style="margin-top:16px"><div class="row between"><h2 style="margin:0">${tEN() ? 'Gene list' : '유전자 목록'} — ${esc(label(sel))}</h2>
      <div class="row"><select id="genoCat"><option value="">전체 범주</option>${cats.map((c) => `<option ${u.cat === c.g ? 'selected' : ''}>${esc(c.g)}</option>`).join('')}</select>
      <label class="small"><input type="checkbox" id="genoOnly" ${u.only ? 'checked' : ''}> 검출된 것만</label><button class="sm" data-act="piCopyGenes">표 복사</button></div></div>
      <div style="max-height:520px;overflow:auto;margin-top:10px"><table class="t" id="genoTbl"><tr><th>기능</th><th>유전자</th><th>KO</th><th class="c">상태</th><th class="c">copy</th><th>locus tag</th><th>설명</th></tr>
      ${show.map((g) => { const lo = (pi.loci[g.gene] || []).map((x) => x.lt).filter(Boolean);
        return `<tr><td class="small">${esc(g.fn)}${g.core ? ' <span class="badge">core</span>' : ''}</td><td><b><i>${esc(g.gene)}</i></b></td><td class="small mute">${esc(g.ko)}</td>
        <td class="c"><span class="ichip ${DETECTED.includes(g.status) ? 'done' : g.status === 'absent' ? 'todo' : 'doing'}">${esc(ST_LABEL[g.status] || g.status)}</span></td><td class="c">${g.copies || ''}</td>
        <td class="small mute">${esc(lo.slice(0, 3).join(', '))}${lo.length > 3 ? ` 외 ${lo.length - 3}` : ''}</td><td class="small">${esc(g.product || '')}</td></tr>`; }).join('')}</table></div>
      <p class="hint">상태: 높음(identity ≥ 50%, coverage ≥ 80%) · 검출(≥ 30%, ≥ 50%) · 공유(다른 유전자에 더 잘 맞는 locus) · 부분 / 절단. 서열 유사도에 근거한 후보 상동유전자이므로 기능이 확인된 것은 아닙니다.</p></div>`;
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'genoCat') { S.ui.geno.cat = e.target.value; render(); }
  if (e.target.id === 'genoOnly') { S.ui.geno.only = e.target.checked; render(); }
  if (e.target.name === 'genoSel') { S.ui.geno.sel = e.target.value; S.ui.geno.cat = ''; render(); }
});
actions.piImport2 = (el) => piImport(project(el.dataset.id), el.dataset.p);
actions.piCopyGenes = () => copyHtml($('#genoTbl'));

// 프로젝트 비교표 (기능 완성도)
actions.piTable = (el) => {
  const p = project(el.dataset.id); const sts = orderStrains(p).filter((s) => s.pi);
  if (!sts.length) return toast('PhycoInteract 결과가 연결된 균주가 없습니다.', true);
  const keys = []; const seen = new Set();
  sts.forEach((s) => piFuncs(s.pi).forEach((f) => { const k = f.cat + '|' + f.fn; if (!seen.has(k)) { seen.add(k); keys.push({ k, cat: f.cat, fn: f.fn, role: f.role, core: f.core }); } }));
  const val = (s, k) => { const f = piFuncs(s.pi).find((x) => x.cat + '|' + x.fn === k.k); return f ? `${f.n}/${f.core}` : 'na'; };
  const only = S.ui.piOnlyDiff !== false;
  const rows = keys.filter((k) => !only || new Set(sts.map((s) => val(s, k))).size > 1);
  let cur = '';
  openModal(`<div class="row between"><h2 style="font-size:19px;margin:0">기능별 완성도 비교 — ${esc(p.name)}</h2><div class="row"><label class="small"><input type="checkbox" data-act="piDiffT" ${only ? 'checked' : ''}> 차이가 있는 기능만</label><button class="sm pri" data-act="copyPub" data-t="piTbl">복사</button><button data-act="closeModal">닫기</button></div></div>
    <div class="pub" id="piTbl" style="margin-top:10px"><p><b>Table. Completeness of algae–bacteria interaction functions predicted by PhycoInteract.</b></p>
    <table><tr><th>Function</th>${sts.map((_, i) => `<th class="c">${i + 1}</th>`).join('')}</tr>
    ${rows.map((k) => { const h = k.cat !== cur ? (cur = k.cat, `<tr><td colspan="${sts.length + 1}"><b>${esc(k.cat)}</b></td></tr>`) : ''; return h + `<tr><td style="padding-left:18px">${esc(k.fn)}</td>${sts.map((s) => `<td class="c">${esc(val(s, k))}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${sts.length + 1}">차이가 있는 기능이 없습니다.</td></tr>`}</table>
    <p>Strains: ${sts.map((s, i) => `${i + 1}, ${s.type === 'novel' ? `strain ${esc(s.strainId)}<sup>T</sup>` : `${italic(s.taxon)} ${esc(s.strainId)}<sup>T</sup>`}`).join('; ')}. Values are the number of core genes detected / the number of core genes of that function.</p></div>`, true);
};
actions.piDiffT = (el) => { S.ui.piOnlyDiff = el.checked; actions.piTable({ dataset: { id: S.route.view === 'strain' ? (strain(S.route.id) || {}).projectId : S.route.id } }); };

const PI_GUIDE = `이 섹션은 PhycoInteract로 탐색한 해조류-미생물 상호작용 유전자 결과를 서술합니다. 다음 순서를 따르되, 데이터에 결과가 있는 항목만 씁니다:
1. 서두: phycosphere 세균이 숙주에 기여하는 방식(비타민·질소 화합물 등 필수 대사물 공급)을 한두 문장으로 제시하고 본 균주에서 확인된 유전자 전반을 요약.
2. 비타민 생합성: 완전한 경로와 결손된 핵심 유전자를 유전자 이름(이탤릭)과 효소명으로 구체적으로 적고, 결손이 있어도 phycosphere 내 대사적 상보성으로 기능할 수 있음을 언급.
3. 질소 대사: DNRA, 질산 환원, 탈질, urea·ammonium 관련 유전자의 유무와 생태적 의미(질소 보존 대 손실).
4. 생장 조절 물질: IAA·PAA·2-hydroxyphenylacetic acid·폴리아민 관련 유전자(speA, speB, hisC, hppD 등)와 숙주 생장 촉진·스트레스 완화 의미.
5. 철 획득, 스트레스 보호, 다당류 분해, 정착(gliding motility, type IX secretion 등) 중 데이터가 뒷받침하는 항목.
6. 병원성: 주요 독소·병원성 유전자가 검출되지 않았다면 그 사실과 해석(유익한 공생자일 가능성)을 적습니다. 검출된 것이 있으면 사실대로 적습니다.
표기: 유전자 이름은 이탤릭(thiC, speA 등), 완성도는 "x of y core genes"처럼 풀어 쓰거나 표를 참조(Table S)로 넘깁니다. PhycoInteract 결과는 서열 유사도에 근거한 후보 상동유전자이므로 단정적 기능 주장("produces", "degrades") 대신 "encodes genes for", "has the genetic potential to"와 같은 표현을 씁니다. 검출되지 않은 기능을 있다고 쓰지 않습니다.`;
actions.piDraftP = async (el) => {
  const p = project(el.dataset.id);
  if (!strainsOf(p.id).some((s) => s.pi)) return toast('PhycoInteract 결과가 연결된 균주가 없습니다.', true);
  await withBusy(el, async () => {
    p.drafts.res_interaction = await aiDraft(p, 'res_interaction', PI_GUIDE, (S.ui.pdfs && S.ui.pdfs.pid === p.id && S.ui.pdfs.sel) || [], false);
    touch();
  });
  S.ui.projTab = 'draft'; S.ui.draftSec = 'res_interaction'; go({ view: 'project', id: p.id });
  toast('[저널 · 초안] 탭의 해당 섹션에 저장했습니다.');
};
actions.piCmd = (el) => {
  const p = project(el.dataset.id);
  const cmd = `# PhycoInteract — 해조류-미생물 상호작용 유전자 탐색
# 1) 근연종 type strain 유전체 내려받기 (선택)
./phycointeract fetch -g ${esc(p.genus || 'Genus')} -o related_genomes

# 2) 탐색 실행 (genomes/ 에 .fna, 같은 이름의 .gff 가 있으면 locus tag까지 표시)
./phycointeract run -i genomes related_genomes -o phycointeract_out -t 16 \\
    --labels related_genomes/labels.tsv

# 3) ggplot2 그림 (선택)
Rscript scripts/phycointeract_postprocess.R phycointeract_out related_genomes/labels.tsv

# 4) 결과 폴더(phycointeract_out)를 Taxonomy Manager의 [유전체 분석] 탭에서 불러오기`;
  openModal(`<div class="row between"><h2 style="font-size:19px;margin:0">PhycoInteract 실행 커맨드</h2><button data-act="closeModal">닫기</button></div>
    <pre style="background:#0f172a;color:#e6edf3;border-radius:10px;padding:14px;white-space:pre-wrap;font-family:Consolas,monospace;font-size:13.5px" id="piCmdBox">${esc(cmd)}</pre>
    <div class="row" style="justify-content:flex-end"><button data-act="piCmdSave">커맨드 노트에 저장</button><button class="pri" data-act="piCmdCopy">복사</button></div>`);
};
actions.piCmdCopy = async () => { await navigator.clipboard.writeText($('#piCmdBox').innerText); toast('복사했습니다.'); };
actions.piCmdSave = () => {
  const code = $('#piCmdBox').innerText;
  if (S.db.snippets.some((x) => x.code === code)) return toast('이미 같은 커맨드가 저장되어 있습니다.', true);
  S.db.snippets.unshift({ id: uid('c'), title: 'PhycoInteract 실행', lang: 'bash', tags: 'genome, phycosphere', code, note: '결과 폴더를 [유전체 분석] 탭에서 불러옵니다.', open: true, ts: Date.now() });
  touch(); closeModal(); toast('커맨드 노트에 저장했습니다.');
};

// ── LPSN 기준 날짜 이후 변동
const correctNames = (snap) => (snap ? snap.children.filter((c) => /validly published/i.test(c.nomenclatural) && /correct name/i.test(c.taxonomic)).map((c) => c.name) : []);
function baseDiff(w, snap) {
  if (!w.base || !snap) return null;
  const now = correctNames(snap); const old = w.base.names || [];
  const added = now.filter((x) => !old.includes(x)); const removed = old.filter((x) => !now.includes(x));
  return { added, removed, date: w.base.date, src: w.base.src, n: added.length + removed.length };
}
function baseBox(w, snap) {
  const d = baseDiff(w, snap);
  const ctl = `<div class="row small" style="margin:8px 0"><span class="mute">기준 날짜</span><input type="date" value="${esc((w.base || {}).date || '')}" data-act-base="${w.id}" style="width:150px">
    <button class="sm" data-act="baseNow" data-id="${w.id}">오늘을 기준으로</button>${w.base ? `<button class="sm" data-act="baseClear" data-id="${w.id}">해제</button>` : ''}
    <span class="mute">${w.base ? (tEN() ? `${(w.base.names || []).length} names on the baseline list (${esc(w.base.src || '')})` : `기준 목록 ${(w.base.names || []).length}개 (${esc(w.base.src || '')})`) : '날짜를 정하면 그 이후의 validly published · correct name 변동을 표시합니다'}</span></div>`;
  if (!d) return ctl;
  if (!d.n) return ctl + `<div class="small" style="color:var(--ok)">${tEN() ? `No change in validly published · correct names since ${esc(d.date)}` : `기준 날짜(${esc(d.date)}) 이후 validly published · correct name 변동 없음`}</div>`;
  return ctl + `<div class="alert-red"><b>${tEN() ? `⚠ ${d.n} change(s) in validly published · correct names since ${esc(d.date)}` : `⚠ 기준 날짜(${esc(d.date)}) 이후 validly published · correct name 변동 ${d.n}건`}</b>
    ${d.added.length ? `<div><b>추가</b><ul style="margin:3px 0 0;padding-left:20px">${d.added.map((x) => `<li><em class="tx">${esc(x)}</em></li>`).join('')}</ul></div>` : ''}
    ${d.removed.length ? `<div><b>빠짐 · 상태 변경</b><ul style="margin:3px 0 0;padding-left:20px">${d.removed.map((x) => `<li><em class="tx">${esc(x)}</em></li>`).join('')}</ul></div>` : ''}
    <div class="small" style="margin-top:4px">근연종 선정과 Introduction의 종 수를 다시 확인하세요.</div></div>`;
}
function setBase(w, date) {
  const snaps = (w.lpsn || []).slice().sort((a, b) => a.ts - b.ts);
  const t = new Date(date + 'T23:59:59').getTime();
  const at = snaps.filter((x) => x.ts <= t).pop();
  const src = at ? `${iso(new Date(at.ts))} 기록 기준` : '현재 상태 기준';
  w.base = { date, names: correctNames(at || snaps[snaps.length - 1]), src };
  touch(); render();
}
document.addEventListener('change', (e) => { const id = e.target.dataset && e.target.dataset.actBase; if (id && e.target.value) setBase(refObj('watch', id), e.target.value); });
actions.baseNow = (el) => setBase(refObj('watch', el.dataset.id), today());
actions.baseClear = (el) => { refObj('watch', el.dataset.id).base = null; touch(); render(); };
