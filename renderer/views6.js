'use strict';
// ───────────────────────── 화면 6: 논문용 Table (Differential phenotypic characteristics) 생성, 근연종 논문 수치 추출

const SYM = (v) => (v === '+' ? '+' : v === 'w' ? 'w' : v === '-' ? '–' : 'na');
// 데이터 칸의 자유 입력을 기호로 정리 ("+ (polar flagellum)" → "+")
function normSym(t) { const x = normTxt(t || '').trim(); if (!x) return 'na'; if (/^\+/.test(x)) return '+'; if (/^-/.test(x)) return '-'; if (/^w/i.test(x)) return 'w'; return x; }
const rangeOnly = (v) => { const x = normTxt(v || '').replace(/\s*\(.*\)/, '').replace(/[%℃]|°C/g, '').trim(); return x ? x.replace(/\s*-\s*/g, '–') : 'na'; };
const sc = (n) => esc(n).replace(/^([dl])-/i, (_, c) => `<span class="sc">${c.toLowerCase()}</span>-`); // D-/L- 접두사는 small caps
const lcFirst = (n) => (/^(Tween|N-)/.test(n) ? n : /^[dl]-/i.test(n) ? n.replace(/^([dl]-)(.)/i, (_, a, b) => a + b.toLowerCase()) : n.charAt(0).toLowerCase() + n.slice(1));
const joinAnd = (a) => (a.length <= 1 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1]);
const LIPID_ABBR = { PE: 'phosphatidylethanolamine', PG: 'phosphatidylglycerol', DPG: 'diphosphatidylglycerol', PC: 'phosphatidylcholine', PS: 'phosphatidylserine', PI: 'phosphatidylinositol', PME: 'phosphatidylmonomethylethanolamine', AL: 'unidentified aminolipid', GL: 'unidentified glycolipid', PL: 'unidentified phospholipid', APL: 'unidentified aminophospholipid', L: 'unidentified lipid' };
// API 20NE 효소·발효 항목의 표 내 분류: plain(단독 행) / enzyme(Enzyme activity of:)
const ENZ_KIND = [['plain', 'nitrate reduction'], ['plain', 'reduction of nitrate to N2'], ['plain', 'indole production'], ['plain', 'glucose fermentation'], ['enzyme', 'arginine dihydrolase'], ['enzyme', 'urease'], ['enzyme', 'β-galactosidase']];

function buildTable2(p) {
  const sts = orderStrains(p); const nov = sts.filter((s) => s.type === 'novel'); const o = p.pub; const st = o.same ? '*' : '';
  const vec = (fn) => sts.map(fn);
  const isCommon = (v, x) => v.every((y) => y === x);
  const allNa = (v) => v.every((y) => y === 'na');
  const pos = { plain: [], enzyme: [], hydro: [], assim: [] }; const neg = { plain: [], enzyme: [], hydro: [], assim: [] };
  const rows = { plain: [], enzyme: [], hydro: [], assim: [] };
  const put = (kind, name, v) => { if (allNa(v)) return; if (isCommon(v, '+')) pos[kind].push(name); else if (isCommon(v, '-')) neg[kind].push(name); else if (o.onlyDiff && !realDiff(v) && !v.includes('na')) { /* 전부 w 등: 그대로 표에 */ rows[kind].push([name, v]); } else rows[kind].push([name, v]); };
  // 효소: catalase, oxidase(데이터 칸) + API 20NE
  put('enzyme', 'catalase', vec((s) => normSym(s.data.catalase))); put('enzyme', 'oxidase', vec((s) => normSym(s.data.oxidase)));
  API_ENZ.forEach((n, i) => put(ENZ_KIND[i][0], ENZ_KIND[i][1], vec((s) => tv(s, 'apiEnz', i))));
  [5, 4, 6, 1, 0, 2, 3].forEach((i) => put('hydro', HYDRO[i], vec((s) => tv(s, 'hydro', i)))); // 표 순서: casein, starch, gelatin, tyrosine, esculin, Tween
  API_ASSIM.forEach((n, i) => put('assim', n, vec((s) => tv(s, 'apiAssim', i))));
  const gram = vec((s) => normSym(s.data.gram));
  // 같은 결과 패턴의 항목을 한 행으로 묶기
  const merge = (list) => { const m = []; for (const [n, v] of list) { const k = v.join('|'); const ex = m.find((x) => x.k === k); if (ex) ex.names.push(n); else m.push({ k, names: [n], v }); } return m; };
  const cap = (n) => (/^[dl]-/i.test(n) ? n.replace(/^([dl]-)(.)/i, (_, a, b) => a + b.toUpperCase()) : n.charAt(0).toUpperCase() + n.slice(1));
  const rowLabel = (names) => names.map((n, i) => sc(i === 0 ? cap(n) : lcFirst(n))).join(', ');
  const cells = (v) => v.map((x) => `<td class="c">${esc(SYM(x) === 'na' && !['na', '+', 'w', '-'].includes(x) ? x : SYM(x))}</td>`).join('');
  const tr = (labelHtml, v, indent) => `<tr><td${indent ? ' style="padding-left:22px"' : ''}>${labelHtml}</td>${cells(v)}</tr>`;
  const txt = (label, v, always) => (always || !o.onlyDiff || new Set(v).size > 1) ? `<tr><td>${label}</td>${v.map((x) => `<td class="c">${esc(x)}</td>`).join('')}</tr>` : '';
  const symRow = (label, v) => { if (allNa(v)) return ''; if (o.onlyDiff && !realDiff(v) && !v.includes('na')) return ''; return tr(label, v); };
  const group = (title, kind) => { const m = merge(rows[kind]); return m.length ? `<tr><td colspan="${sts.length + 1}">${title}</td></tr>` + m.map((x) => tr(rowLabel(x.names), x.v, true)).join('') : ''; };
  const lip = vec((s) => (s.data.lipids || '').trim() || 'na');
  const body = [
    txt('Isolation source', vec((s) => s.data.isolation || 'na')), txt('Colony colour', vec((s) => s.data.colony || 'na')),
    symRow('Anaerobic growth', vec((s) => normSym(s.data.anaerobic))), symRow('Cell motility', vec((s) => normSym(s.data.motility))), symRow('Gliding motility', vec((s) => normSym(s.data.gliding))),
    `<tr><td colspan="${sts.length + 1}">Growth range of:</td></tr>`,
    ...[['Temperature (°C)', 'temp'], ['pH', 'ph'], ['NaCl (w/v, %)', 'nacl']].map(([l, k]) => `<tr><td style="padding-left:22px">${l}</td>${sts.map((s) => `<td class="c">${esc(rangeOnly(s.data[k]))}</td>`).join('')}</tr>`),
    ...merge(rows.plain).map((x) => tr(rowLabel(x.names) + st, x.v)),
    group(`Enzyme activity${st} of:`, 'enzyme'), group(`Hydrolysis${st} of:`, 'hydro'), group(`Assimilation${st} of:`, 'assim'),
    allNa(lip) ? '' : `<tr><td>Major polar lipids<sup>†</sup></td>${lip.map((x) => `<td class="c">${esc(x)}</td>`).join('')}</tr>`,
  ].join('');
  // 각주
  const g = (p.genus || '').trim(); const abbr = (t) => (g && t.startsWith(g + ' ') ? `<i>${esc(g[0])}. ${esc(t.slice(g.length + 1))}</i>` : `<i>${esc(t)}</i>`);
  const taxa = sts.map((s, i) => `${i + 1}, ${s.type === 'novel' ? `strain ${esc(s.strainId)}<sup>T</sup> (this study)` : `${abbr(s.taxon || '')} ${esc(s.strainId)}<sup>T</sup>${s.cite ? ' ' + esc(s.cite) : ''}`}`).join('; ');
  const phrase = (b, gramNeg) => { const parts = [];
    if (gramNeg) parts.push('Gram-staining');
    b.plain.forEach((n) => parts.push(esc(n) + st));
    if (b.enzyme.length) parts.push(`enzyme activity${st} of ${joinAnd(b.enzyme.map(esc))}`);
    if (b.hydro.length) parts.push(`hydrolysis${st} of ${joinAnd(b.hydro.map((n) => sc(lcFirst(n))))}`);
    if (b.assim.length) parts.push(`assimilation${st} of ${joinAnd(b.assim.map((n) => sc(lcFirst(n))))}`);
    return joinAnd(parts); };
  const rod = sts.length && sts.every((s) => /rod/i.test(s.data.cell || ''));
  const posTxt = phrase(pos, false); const negTxt = phrase(neg, isCommon(gram, '-'));
  const common = (posTxt ? `All strains are ${rod ? 'rod-shaped and ' : ''}positive for the following characteristics: ${posTxt}. ` : '') + (negTxt ? `All strains are negative for the following characteristics: ${negTxt}. ` : '');
  const used = [...new Set(lip.join(', ').split(/[,;\s]+/).map((x) => x.replace(/\d+$/, '')).filter((x) => LIPID_ABBR[x]))];
  const hasNa = /<td class="c">na<\/td>/.test(body); const hasW = /<td class="c">w<\/td>/.test(body);
  const title = `<b>Table ${esc(o.no)}. Differential phenotypic characteristics between strain${nov.length > 1 ? 's' : ''} ${joinAnd(nov.map((s) => esc(s.strainId) + '<sup>T</sup>'))} and ${nov.length > 1 ? 'their' : 'its'} closely related type strains${g ? ' of the genus <i>' + esc(g) + '</i>' : ''}.</b>`;
  const html = `<p>${title}</p><table><tr><th>Characteristic</th>${sts.map((_, i) => `<th class="c">${i + 1}</th>`).join('')}</tr>${body}</table>
    <p>Taxa: ${taxa}. ${common}Symbols: +, positive; –, negative${hasW ? '; w, weakly positive' : ''}${hasNa ? '; na, not available' : ''}.</p>
    ${o.same ? '<p>*These analyses were conducted under the same conditions in this study.</p>' : ''}${used.length ? `<p><sup>†</sup>${used.map((a) => `${a}, ${LIPID_ABBR[a]}`).join('; ')}.</p>` : ''}`;
  const gaps = sts.map((s) => ({ s, n: ['isolation', 'colony', 'anaerobic', 'motility', 'temp', 'ph', 'nacl', 'lipids'].filter((k) => !s.data[k]).length + HYDRO.filter((_, i) => tv(s, 'hydro', i) === 'na').length + API_ENZ.filter((_, i) => i !== 1 && tv(s, 'apiEnz', i) === 'na').length + API_ASSIM.filter((_, i) => tv(s, 'apiAssim', i) === 'na').length }));
  return { html, gaps, sts };
}

function pPub(p) {
  const sts = orderStrains(p); if (!sts.length) return '<div class="card">균주를 먼저 추가하세요.</div>';
  const t = buildTable2(p); const o = p.pub; const refs = sts.filter((s) => s.type === 'ref');
  const litUsers = refs.filter((s) => ['hydro', 'apiEnz', 'apiAssim'].some((gk) => Object.keys(s.prov).some((k) => k.startsWith(gk + '.'))));
  const hasFa = p.fa.some((f) => f.name);
  const fa = hasFa ? `<p><b>Table. Cellular fatty acid compositions (%) of strain${sts.filter((s) => s.type === 'novel').length > 1 ? 's' : ''} ${joinAnd(sts.filter((s) => s.type === 'novel').map((s) => esc(s.strainId) + '<sup>T</sup>'))} and closely related type strains.</b></p>
    <table><tr><th>Fatty acid</th>${sts.map((_, i) => `<th class="c">${i + 1}</th>`).join('')}</tr>${p.fa.filter((f) => f.name).map((f) => `<tr><td>${esc(f.name)}</td>${sts.map((s) => { const v = f.vals[s.id] || '–'; return `<td class="c">${parseFloat(v) > Number(p.faMajor) ? `<b>${esc(v)}</b>` : esc(v === '-' ? '–' : v)}</td>`; }).join('')}</tr>`).join('')}</table>
    <p>Major components (&gt;${esc(p.faMajor)}%) are shown in bold. tr, trace amount; –, not detected.</p>` : '';
  return `<div class="grid g2"><div class="card"><h2>① 표에 넣을 균주와 출처</h2>
      <table class="t"><tr><th class="c">열</th><th>균주</th><th>인용 표기</th><th class="c">빈 칸</th><th>근연종 논문에서 수치 채우기</th></tr>
      ${t.gaps.map(({ s, n }, i) => `<tr><td class="c"><b>${i + 1}</b></td><td>${s.type === 'novel' ? `<span class="badge novel">신종</span> ` : `<span class="badge ref">근연종</span> `}<a class="x" data-act="openStrain" data-id="${s.id}" data-tab="data">${esc(label(s))}</a><div class="small">${italic(s.taxon)}</div></td>
        <td>${s.type === 'ref' ? inp('strain', s.id, 'cite', 'placeholder="예: [3]" style="width:90px" data-rr') : '<span class="mute small">this study</span>'}</td><td class="c">${n ? `<span class="badge warn">${n}</span>` : '<span class="badge ok">0</span>'}</td>
        <td>${s.type === 'ref' ? `<button class="sm pri" data-act="litPdf" data-id="${s.id}">논문 PDF에서 추출 (AI)</button> <button class="sm" data-act="litWeb" data-id="${s.id}">웹 검색으로 찾기 (AI)</button>${Object.keys(s.prov).length ? `<div class="small mute">${tEN() ? `${Object.keys(s.prov).length} value(s) from the literature` : `문헌 값 ${Object.keys(s.prov).length}개`} · ${esc(s.provSrc || '')} <a class="x" data-act="litShow" data-id="${s.id}">근거 보기</a></div>` : ''}` : '<span class="mute small">직접 실험한 값을 [데이터] · [비교 데이터]에 입력</span>'}</td></tr>`).join('')}</table>
      ${refs.length ? '' : '<div class="note">근연종이 없습니다. [정보 · 균주] 탭에서 [＋ 근연종]으로 비교할 type strain을 추가하세요 (예: 균주 번호 KACC 00000, 학명 Vibrio exemplum).</div>'}
      <p class="hint">근연종을 처음 보고한 논문(또는 표현형이 실린 논문)의 PDF를 올리면 AI가 분리원, colony 색, 생장 범위, 효소 · 가수분해 · 동화 결과, polar lipid를 찾아 제안합니다. 근거 문구와 쪽 번호를 확인한 뒤 고른 값만 반영됩니다.</p></div>
    <div class="card"><h2>② 표 설정</h2>
      <div class="row"><label>표 번호 Table <input style="width:60px" ${bindAttr('project', p.id, 'pub.no')} value="${esc(o.no)}" data-rr></label>
      <label><input type="checkbox" ${bindAttr('project', p.id, 'pub.onlyDiff')} ${o.onlyDiff ? 'checked' : ''} data-rr> 균주 간 차이가 있는 특성만 표에 (공통 특성은 각주 문장으로)</label></div>
      <label class="row" style="margin-top:8px"><input type="checkbox" ${bindAttr('project', p.id, 'pub.same')} ${o.same ? 'checked' : ''} data-rr> 효소 · 가수분해 · 동화 시험을 <b>모든 균주에 대해 같은 조건으로 직접 수행</b>함 (별표 * 각주 표시)</label>
      ${o.same && litUsers.length ? `<div class="note"><b>확인 필요:</b> ${litUsers.map((s) => esc(label(s))).join(', ')}의 효소 · 가수분해 · 동화 값 일부가 문헌에서 온 값입니다. 이 상태로 "같은 조건에서 수행" 각주(*)를 쓰면 사실과 다릅니다. 근연종을 직접 시험한 값으로 바꾸거나 위 체크를 끄세요.</div>` : ''}
      <p class="hint">표 구성은 Journal of Microbiology and Biotechnology 게재 형식을 따릅니다: 결과가 같은 항목은 한 행으로 묶고(예: "Casein, starch, gelatin"), 모든 균주에 공통인 특성은 각주 문장으로 옮기며, 자료가 없는 칸은 na로 둡니다. 생장 범위는 [데이터]의 "10–30 (25)"에서 범위만 가져옵니다.</p>
      <div class="row"><button class="pri" data-act="copyPub" data-t="pub1">${tEN() ? `Copy Table ${esc(o.no)} (paste into Word)` : `Table ${esc(o.no)} 복사 (Word 붙여넣기)`}</button>${hasFa ? '<button data-act="copyPub" data-t="pub2">Fatty acid table 복사</button>' : ''}</div></div></div>
    <div class="card pub" id="pub1" style="margin-top:16px">${t.html}</div>
    ${hasFa ? `<div class="card pub" id="pub2" style="margin-top:16px">${fa}</div>` : ''}`;
}

// ── 근연종 논문에서 수치 추출
const LIT_FIELDS = [['isolation', 'Isolation source'], ['colony', 'Colony colour'], ['cell', 'Cell shape and size'], ['gram', 'Gram staining (+/-)'], ['anaerobic', 'Anaerobic growth (+/-)'], ['motility', 'Cell motility (+/-)'], ['gliding', 'Gliding motility (+/-)'], ['temp', 'Temperature range (optimum), e.g. 10–30 (25)'], ['ph', 'pH range (optimum), e.g. 6.0–10.0 (7.0–8.0)'], ['nacl', 'NaCl range % (optimum), e.g. 1.0–8.0 (2.0–3.0)'], ['oxidase', 'Oxidase (+/-)'], ['catalase', 'Catalase (+/-)'], ['quinone', 'Respiratory quinone'], ['lipids', 'Major polar lipids as abbreviations, e.g. PE, PG, DPG'], ['gc', 'DNA G+C content (mol%)']];
function litPrompt(s, mode) {
  return `대상 근연종: ${s.taxon || '(학명 미입력)'} ${s.strainId}T
${mode === 'pdf' ? '첨부한 PDF는 이 근연종의 표현형이 실린 논문입니다. PDF에 적힌 내용만 사용하십시오.' : '웹 검색으로 이 종을 처음 기재한 논문(또는 emended description)과 표현형 자료를 찾아, 확인한 출처에 적힌 내용만 사용하십시오. 출처를 열어 확인하지 못한 값은 넣지 않습니다.'}
아래 항목의 값을 찾아 정리합니다.
[특성 필드] ${LIT_FIELDS.map(([k, n]) => `${k}: ${n}`).join(' | ')}
[hydrolysis 항목] ${HYDRO.join(', ')}
[apiEnz 항목] ${API_ENZ.join(', ')}
[apiAssim 항목] ${API_ASSIM.join(', ')}
규칙: (1) 논문에 명시된 값만 적고, 없거나 불분명하면 그 항목을 생략합니다. 추측하거나 속의 일반적 특성으로 채우지 않습니다. (2) +/-/w 항목은 "+", "-", "w" 중 하나로 적습니다. 표에서 여러 균주가 나열된 경우 반드시 대상 균주의 열을 읽습니다. (3) 기질 이용(동화) 결과가 API 20NE가 아닌 다른 방법(Biolog, API 50CH, 단일 탄소원 배지 등)으로 얻어진 경우 method에 그 방법을 적습니다. (4) 각 값마다 근거가 된 원문 구절(짧게)과 쪽 번호 또는 표 번호를 evidence에 적습니다. (5) 논문의 대상 균주가 위 근연종의 type strain과 같은지 확인하여 sameStrain에 적고, 다르면 warnings에 이유를 적습니다.
JSON만 출력: {"paper":"저자, 연도, 학술지 (확인된 대로)","sameStrain":true,"method":"생화학 시험 방법 요약","data":{"필드key":"값"},"hydro":{"항목 이름":"+|-|w"},"apiEnz":{"항목 이름":"+|-|w"},"apiAssim":{"항목 이름":"+|-|w"},"evidence":{"필드key 또는 항목 이름":{"quote":"원문 구절","where":"p.3 / Table 1"}},"warnings":["주의할 점"]}`;
}
actions.litPdf = async (el) => {
  const s = strain(el.dataset.id); const p = project(s.projectId);
  const names = await ipc('pdf_pick', p.id); if (!names.length) return; S.ui.pdfs = null;
  await withBusy(el, async () => {
    const r = await runAI({ json: true, pdfs: names.slice(0, 2), projectId: p.id, messages: [{ role: 'user', text: litPrompt(s, 'pdf') }] });
    S.ui.lit = { sid: s.id, res: parseJson(r.text), src: names.slice(0, 2).join(', '), sources: [] };
  });
  litPreview();
};
actions.litWeb = async (el) => {
  const s = strain(el.dataset.id); if (!s.taxon) return toast('근연종의 학명을 먼저 입력하세요.', true);
  if (!confirm('웹 검색 결과는 논문 PDF를 직접 읽는 것보다 부정확할 수 있습니다. 가능하면 [논문 PDF에서 추출]을 쓰세요.\n\n웹 검색으로 진행할까요?')) return;
  await withBusy(el, async () => {
    const r = await runAI({ useSearch: true, projectId: s.projectId, messages: [{ role: 'user', text: litPrompt(s, 'web') }] });
    S.ui.lit = { sid: s.id, res: parseJson(r.text), src: '웹 검색', sources: r.sources };
  });
  litPreview();
};
function litItems(s, res) {
  const out = []; const ev = res.evidence || {};
  for (const [k, n] of LIT_FIELDS) { const v = (res.data || {})[k]; if (v != null && String(v).trim()) out.push({ key: 'data.' + k, name: n.split(',')[0].replace(/ \(.*/, ''), cur: s.data[k] || '', val: String(v).trim(), ev: ev[k] }); }
  for (const [gk, names] of [['hydro', HYDRO], ['apiEnz', API_ENZ], ['apiAssim', API_ASSIM]]) names.forEach((n, i) => {
    const raw = (res[gk] || {})[n]; if (raw == null) return; const v = normSym(String(raw)); if (!['+', '-', 'w'].includes(v)) return;
    out.push({ key: `${gk}.${i}`, name: (gk === 'hydro' ? 'Hydrolysis: ' : gk === 'apiEnz' ? '' : 'Assimilation: ') + n, cur: tv(s, gk, i) === 'na' ? '' : SYM(tv(s, gk, i)), val: v, ev: ev[n] });
  });
  return out;
}
function litPreview() {
  const { sid, res, src, sources } = S.ui.lit; const s = strain(sid); const items = S.ui.lit.items = litItems(s, res);
  openModal(`<h2 style="font-size:19px">근연종 수치 추출 결과 — ${italic(s.taxon)} ${esc(s.strainId)}<sup>T</sup></h2>
    <ul class="kv"><li><b>출처</b><span>${esc(res.paper || '확인 필요')} <span class="mute small">(${esc(src)})</span></span></li><li><b>시험 방법</b><span>${esc(res.method || '논문에 명시되지 않음')}</span></li></ul>
    ${res.sameStrain === false ? '<div class="note"><b>주의:</b> 논문의 대상 균주가 이 근연종의 type strain과 다를 수 있습니다. 반영 전에 확인하세요.</div>' : ''}
    ${(res.warnings || []).length ? `<div class="note">${res.warnings.map(esc).join('<br>')}</div>` : ''}${srcHtml(sources)}
    <table class="t" style="margin-top:8px"><tr><th style="width:36px"></th><th>항목</th><th>현재 값</th><th>추출 값</th><th>근거 (원문 · 위치)</th></tr>
    ${items.map((it, i) => { const same = normTxt(it.cur) === normTxt(it.val) || (it.cur && SYM(it.val) === it.cur); return `<tr><td class="c"><input type="checkbox" class="litSel" value="${i}" ${same || !it.ev ? '' : 'checked'}></td><td>${esc(it.name)}</td><td class="small">${esc(it.cur) || '<span class="mute">비어 있음</span>'}</td><td><b>${esc(['+', '-', 'w'].includes(it.val) ? SYM(it.val) : it.val)}</b>${same ? ' <span class="badge">동일</span>' : it.cur ? ' <span class="badge warn">변경</span>' : ''}</td><td class="small mute">${it.ev ? `${esc(it.ev.quote || '')} <b>${esc(it.ev.where || '')}</b>` : '<span class="badge bad">근거 없음</span>'}</td></tr>`; }).join('') || '<tr><td colspan="5" class="mute">논문에서 해당 항목을 찾지 못했습니다.</td></tr>'}</table>
    <p class="hint">근거가 제시되지 않은 값은 기본으로 선택 해제되어 있습니다. 반영한 값에는 "문헌 값" 표시가 붙어 표의 별표(*) 각주 점검에 쓰입니다. 인용 번호는 원고의 참고문헌 번호에 맞춰 ① 표의 "인용 표기"에 직접 입력하세요.</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="litApply">선택한 값 반영</button></div>`, true);
}
actions.litApply = () => {
  const { sid, res, src, items } = S.ui.lit; const s = strain(sid); let n = 0;
  for (const el of $$('.litSel:checked')) { const it = items[Number(el.value)]; const [g, k] = it.key.split('.');
    if (g === 'data') s.data[k] = it.val; else s[g][k] = it.val;
    s.prov[it.key] = { quote: (it.ev || {}).quote || '', where: (it.ev || {}).where || '', val: it.val }; n++; }
  s.provSrc = `${res.paper || src} · ${today()}`;
  S.ui.lit = null; touch(); closeModal(); render(); toast(`${label(s)}: 문헌 값 ${n}개를 반영했습니다.`);
};
actions.litShow = (el) => {
  const s = strain(el.dataset.id); const nameOf = (key) => { const [g, k] = key.split('.'); return g === 'data' ? (FIELD_NAME[k] || k) : ({ hydro: HYDRO, apiEnz: API_ENZ, apiAssim: API_ASSIM }[g] || [])[k] || key; };
  openModal(`<div class="row between"><h2 style="font-size:19px;margin:0">문헌 값 근거 — ${esc(label(s))}</h2><button data-act="closeModal">닫기</button></div><p class="small mute">${esc(s.provSrc || '')}</p>
    <table class="t"><tr><th>항목</th><th>값</th><th>원문 구절</th><th>위치</th></tr>${Object.entries(s.prov).map(([k, v]) => `<tr><td>${esc(nameOf(k))}</td><td><b>${esc(['+', '-', 'w'].includes(v.val) ? SYM(v.val) : v.val)}</b></td><td class="small">${esc(v.quote)}</td><td class="small">${esc(v.where)}</td></tr>`).join('')}</table>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="danger" data-act="litClear" data-id="${s.id}">문헌 값 표시 지우기 (값은 유지)</button></div>`, true);
};
actions.litClear = (el) => { const s = strain(el.dataset.id); if (!confirm('이 균주의 "문헌 값" 표시와 근거 기록을 지울까요? 입력된 값 자체는 그대로 둡니다.')) return; s.prov = {}; s.provSrc = ''; touch(); closeModal(); render(); };
