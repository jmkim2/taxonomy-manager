'use strict';
// ───────────────────────── 화면 3: 틀(메뉴·경로 표시), 대시보드, 실험 빠른 추가, PPT 자동 반영, 연구노트 인식

const IC = (d) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  dash: IC('<rect x="3" y="3" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5" rx="1.5"/><rect x="13.5" y="12" width="7.5" height="9" rx="1.5"/><rect x="3" y="16" width="7.5" height="5" rx="1.5"/>'),
  projects: IC('<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>'),
  cal: IC('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  watch: IC('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h4"/>'),
  lab: IC('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.700 4.500 4.500"/>'),
  cmds: IC('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7.500 9.500l3 2.500-3 2.500M13 15h4"/>'),
  links: IC('<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3a4.500 4.500 0 0 0-6.400-6.400l-1 1"/><path d="M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/>'),
  settings: IC('<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>'),
};
const MENU = [
  ['dash', '', '대시보드', '오늘 할 일 · 진행 상황', ''],
  ['projects', '', '프로젝트 · 균주', '데이터 · 체크리스트 · 원고', '연구'],
  ['cal', '', '실험 일정', '시작 · 결과 확인 달력', '연구'],
  ['watch', '', '분류 정보 · 신규 논문', 'LPSN · PubMed', '연구'],
  ['lab', '', '연구실 공유', '논문 현황 · 진행 상황', '연구실'],
  ['cmds', '', '커맨드 노트', 'Linux · R 명령어', '도구'],
  ['links', '', '주요 링크', 'DB · 분석 · 기탁 · 학술지', '도구'],
  ['settings', '', '설정', '저장 위치 · AI · 보안', '관리'],
];
function crumbs() {
  const r = S.route; const top = (k) => { const m = MENU.find((x) => x[0] === k); return { name: m[2], act: 'nav', view: k }; };
  if (r.view === 'project') { const p = project(r.id) || {}; return [top('projects'), { name: p.name || '프로젝트' }]; }
  if (r.view === 'strain') { const s = strain(r.id) || {}; const p = project(s.projectId) || {}; return [top('projects'), { name: p.name || '프로젝트', act: 'openProject', id: p.id }, { name: label(s) }]; }
  return [top(MENU.some((m) => m[0] === r.view) ? r.view : 'dash')];
}
function render() {
  if (!S.db) return;
  renderSide();
  const v = S.route.view;
  const fn = { dash: vDash, projects: vProjects, project: vProject, strain: vStrain, cal: vCal, watch: vWatch, lab: vLab, links: vLinks, cmds: vCmds, settings: vSettings }[v] || vDash;
  const cs = crumbs();
  const head = `<div class="top">${cs.map((c, i) => { const last = i === cs.length - 1; return last ? `<span class="cur">${esc(c.name)}</span>` : `<a class="up" data-act="${c.act}" ${c.view ? `data-view="${c.view}"` : ''} ${c.id ? `data-id="${c.id}"` : ''}>${esc(c.name)}</a><span class="sep">›</span>`; }).join('')}<span class="grow"></span><span class="langsw">${['ko', 'en'].map((l) => `<button class="${(S.db.settings.lang || 'ko') === l ? 'on' : ''}" data-act="lang" data-v="${l}">${l === 'ko' ? 'KR' : 'EN'}</button>`).join('')}</span><button class="helpbtn" data-act="help" title="이 화면의 도움말">? 도움말</button><div class="ainote">AI가 작성 · 추출한 내용은 틀릴 수 있습니다. 반드시 원자료와 대조해 검토하세요.</div></div>`;
  $('#main').innerHTML = trText(head + fn());
  if (v === 'strain' && S.ui.strainTab === 'att') mountDrop();
  paintSaveState(); paintTokens();
}
function renderSide() {
  const d = dueEvents(); const np = newPaperCount(); const v = S.route.view;
  const cnt = { dash: d.late.length + d.now.length, watch: np };
  $('#side').innerHTML = trText(`<div class="brand">Taxonomy Manager<small>실험 · 데이터 · 원고 관리</small></div>
    ${MENU.map(([k, ic, name, sub, grp], i) => `${grp && grp !== (MENU[i - 1] || [])[4] ? `<div class="grp">${grp}</div>` : ''}<a data-act="nav" data-view="${k}" class="${(v === k || (k === 'projects' && (v === 'project' || v === 'strain'))) ? 'on' : ''}"><span class="ic">${ICONS[k]}</span><span class="nm">${name}<small>${sub}</small></span>${cnt[k] ? `<span class="badge">${cnt[k]}</span>` : ''}</a>`).join('')}
    <div class="foot"><div id="saveState"></div><div id="tokState"></div><div>${esc(S.db.user.name || '')}</div>${S.db.settings.lock ? '<a data-act="lockNow" style="padding:4px 0;margin:4px 0;border:0;font-size:12px">🔒 지금 잠그기</a>' : ''}<div class="credit"><span data-act="adminTap">${tEN() ? 'Built by' : '제작'}</span> · EMBL Jeong Min Kim${S.admin ? ' <span class="badge new">관리자</span>' : ''}<br>v${esc(S.cfg.version)}<div class="copy">${esc(S.db.settings.copyright || '')}</div></div></div>`);
}

// ───────────────────────── 대시보드
function vDash() {
  const d = dueEvents(); const nov = S.db.strains.filter((s) => s.type === 'novel');
  const avg = nov.length ? Math.round(nov.reduce((a, s) => a + progress(s).pct, 0) / nov.length) : 0;
  const list = (arr, empty) => arr.length ? `<ul class="plain">${arr.sort((a, b) => a.date.localeCompare(b.date)).map(evRow).join('')}</ul>` : `<p class="mute">${empty}</p>`;
  const papers = S.db.watch.flatMap((w) => (w.papers || []).filter((p) => p.isNew).map((p) => ({ w, p }))).slice(0, 6);
  const groups = S.db.projects.map((p) => {
    const sts = strainsOf(p.id).filter((s) => s.type === 'novel'); if (!sts.length) return '';
    const pa = Math.round(sts.reduce((a, s) => a + progress(s).pct, 0) / sts.length);
    const fold = (S.db.settings.foldProg || {})[p.id];
    return `<div class="pgroup"><div class="row between phead"><span class="row" style="gap:8px"><button class="fold" data-act="progFold" data-id="${p.id}" title="${fold ? '펼치기' : '접기'}">${fold ? '▸' : '▾'}</button><a class="x" data-act="openProject" data-id="${p.id}" data-tab="matrix"><b>${esc(p.name)}</b></a></span><span class="row"><span class="mute small">${sts.length}${tEN() ? ' strains' : '주'}</span><span class="badge">${esc(p.targetJournal || '저널 미정')}</span><span class="pct">${pa}%</span></span></div>
      ${fold ? '' : `<div class="pcards">${sts.map((s) => { const pr = progress(s);
        const left = ALL_ITEMS.filter((i) => ['todo', undefined].includes((s.checklist[i.key] || {}).status)).length;
        return `<div class="pcard"><div class="row between"><div><a class="x pname" data-act="openStrain" data-id="${s.id}" data-tab="check">${esc(label(s))}</a><div class="small">${italic(s.taxon) || '<span class="mute">학명 미정</span>'}</div></div><div class="bigpct">${pr.pct}<small>%</small></div></div>
          <div class="bar thick"><i style="width:${pr.pct}%"></i></div>
          <div class="small" style="margin:5px 0 8px">${tEN() ? `<b>${pr.done} done</b> · ${pr.doing} in progress · ${left} to go <span class="mute">/ ${pr.total} total</span>` : `<b>완료 ${pr.done}</b> · 진행 중 ${pr.doing} · 남음 ${left} <span class="mute">/ 전체 ${pr.total}</span>`}</div>
          ${CHECK_GROUPS.map((g) => `<div class="igrp"><span class="gname">${esc(gname(g))}</span>${g.items.map((i) => { const st = (s.checklist[i.key] || {}).status || 'todo'; return `<span class="ichip ${st}" title="${esc(iname(i))} — ${tstatus(st)}">${esc(shortName(i).replace(/ \/ optimum| range|Respiratory |Certificate — | \(GenBank\)/g, ''))}</span>`; }).join('')}</div>`).join('')}
          <div class="reclass"><label><input type="checkbox" ${bindAttr('strain', s.id, 'reclass')} ${s.reclass ? 'checked' : ''} data-rr> Reclassification</label>${s.reclass ? inp('strain', s.id, 'reclassNote', 'placeholder="예: Genus A → Genus B comb. nov."') : ''}</div></div>`; }).join('')}</div>`}</div>`;
  }).join('');
  return `<div class="actions">
      <button class="big pri" data-act="quick"><b>＋ 실험 추가</b><small>균주 · 항목 · 날짜만 고르면 확인일까지 등록</small></button>
      <button class="big" data-act="pptImport"><b>균주 정보 PPT 업로드</b><small>Checklist 표를 읽어 데이터 · 진행 상황 자동 반영</small></button>
      <button class="big" data-act="noteScan"><b>연구노트 사진 인식</b><small>사진 속 실험 계획 · 결과를 읽어 자동 반영 (AI)</small></button>
    </div>
    <div class="grid g4" style="margin-top:16px">
      <div class="card stc ${d.late.length ? 'alert' : ''}"><div class="lb">지연된 확인</div><div class="stat">${d.late.length}<small> ${tEN() ? '' : '건'}</small></div></div>
      <div class="card stc"><div class="lb">오늘 할 일</div><div class="stat">${d.now.length}<small> ${tEN() ? '' : '건'}</small></div></div>
      <div class="card stc"><div class="lb">신종 후보 · 평균 진행률</div><div class="stat">${nov.length}<small> ${tEN() ? 'strains · ' : '주 · '}</small>${avg}<small> %</small></div></div>
      <div class="card stc click" data-act="nav" data-view="watch"><div class="lb">확인하지 않은 신규 논문</div><div class="stat">${newPaperCount()}<small> ${tEN() ? '' : '편'}</small></div></div>
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><h2>지연 · 오늘</h2>${list(d.late.concat(d.now), '확인할 일정이 없습니다.')}</div>
      <div class="card"><h2>7일 이내 예정</h2>${list(d.soon, '예정된 일정이 없습니다.')}
      ${papers.length ? `<h3>신규 논문</h3><ul class="plain">${papers.map(({ w, p }) => `<li><span class="badge new">NEW</span> <span class="small mute">${esc(w.taxon)} · ${esc(p.journal)} ${esc(p.pubdate)}</span><br>${esc(p.title)}</li>`).join('')}</ul>` : ''}</div>
    </div>
    <div class="card" style="margin-top:16px"><div class="row between"><h2 style="font-size:20px;margin:0">균주별 진행률 <span class="mute small">— 프로젝트별 · 항목 색: <span class="ichip done">완료</span><span class="ichip doing">진행 중</span><span class="ichip todo">미시작</span><span class="ichip na">해당 없음</span></span></h2><div class="row"><button class="sm" data-act="progFoldAll" data-v="1">모두 접기</button><button class="sm" data-act="progFoldAll" data-v="0">모두 펼치기</button></div></div>${dupBanner()}${groups || '<p class="mute">등록된 균주가 없습니다. [균주 정보 PPT 업로드]로 시작하세요.</p>'}</div>`;
}

// ───────────────────────── 실험 빠른 추가
actions.progFold = (el) => { const f = S.db.settings.foldProg = S.db.settings.foldProg || {}; f[el.dataset.id] = !f[el.dataset.id]; touch(); render(); };
actions.progFoldAll = (el) => { const v = el.dataset.v === '1'; S.db.settings.foldProg = Object.fromEntries(S.db.projects.map((p) => [p.id, v])); touch(); render(); };
actions.quick = (el) => {
  const cur = el.dataset.id ? strain(el.dataset.id) : (S.route.view === 'strain' ? strain(S.route.id) : null);
  const pid = cur ? cur.projectId : (S.route.view === 'project' ? S.route.id : (S.db.projects.find((p) => strainsOf(p.id).some((s) => s.type === 'novel')) || {}).id);
  if (!pid) return toast('먼저 균주를 등록하세요.', true);
  S.ui.quick = { pid, sel: cur ? [cur.id] : [], item: '' };
  quickModal();
};
function quickModal() {
  const q = S.ui.quick; const sts = strainsOf(q.pid).filter((s) => s.type === 'novel');
  const it = ITEM[q.item]; const t = it ? tmpl(it) : null;
  openModal(`<h2 style="font-size:19px">＋ 실험 추가</h2>
    <label class="f">① 프로젝트<select id="qProj">${S.db.projects.map((p) => `<option value="${p.id}" ${p.id === q.pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <div class="f">② 균주 (여러 개 선택 가능)<div class="pick">${sts.map((s) => `<label class="pill"><input type="checkbox" class="qStrain" value="${s.id}" ${q.sel.includes(s.id) ? 'checked' : ''}> ${esc(label(s))}</label>`).join('') || '<span class="mute">신종 후보 균주가 없습니다.</span>'}</div></div>
    <label class="f">③ 실험 항목<select id="qItem"><option value="">선택하세요</option>${CHECK_GROUPS.map((g) => `<optgroup label="${esc(gname(g))}">${g.items.map((i) => `<option value="${i.key}" ${q.item === i.key ? 'selected' : ''}>${esc(iname(i))}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="grid g2"><label class="f">④ 시작일<input type="date" id="qDate" value="${today()}"></label>
    <label class="f">결과 확인 (시작 후 며칠 뒤, 쉼표로 여러 번)<input id="qChecks" value="${t ? esc(t.checks.map((c) => c.d).join(', ')) : ''}" placeholder="예: 2  또는  7, 14, 21  (N = 균주별 기본 배양 기간, 비우면 확인일 없음)"></label></div>
    <p class="hint">${t && t.checks.length ? '기본 확인 내용: ' + esc(t.checks.map((c) => c.label).join(' / ')) : '항목을 고르면 기본 확인일이 채워집니다. 그대로 [등록]만 눌러도 됩니다.'}</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="quickOk">등록</button></div>`);
}
document.addEventListener('change', (e) => {
  if (!S.ui.quick) return;
  if (e.target.id === 'qProj') { S.ui.quick.pid = e.target.value; S.ui.quick.sel = []; quickModal(); }
  if (e.target.id === 'qItem') { S.ui.quick.item = e.target.value; S.ui.quick.sel = $$('.qStrain:checked').map((x) => x.value); quickModal(); }
});
actions.quickOk = () => {
  const ids = $$('.qStrain:checked').map((x) => x.value); const k = $('#qItem').value; const date = $('#qDate').value;
  if (!ids.length) return toast('균주를 선택하세요.', true); if (!k) return toast('실험 항목을 선택하세요.', true); if (!date) return toast('시작일을 입력하세요.', true);
  const base = tmpl(ITEM[k]).checks;
  const checks = $('#qChecks').value.split(',').map((x) => x.trim()).filter(Boolean).map((d, i) => ({ d: /^n$/i.test(d) ? 'N' : Number(d), label: (base[i] || base[base.length - 1] || { label: '결과 확인' }).label })).filter((c) => c.d === 'N' || (Number.isFinite(c.d) && c.d >= 0));
  let n = 0; ids.forEach((id) => { n += startItem(strain(id), k, date, null, checks); });
  S.ui.quick = null; touch(); closeModal(); render(); toast(`${shortName(ITEM[k])} — 균주 ${ids.length}주, 일정 ${n}건 등록`);
};

// ───────────────────────── 균주 정보 PPT 자동 반영
const PPT_FIELD = { 'Media': 'media', 'Temp': 'temp', 'NaCl': 'nacl', 'pH': 'ph', 'Anaerobic growth': 'anaerobic', 'Gram staining': 'gram', 'Motility Test': 'motility', '16s rRNA accession': 'acc16s', 'Genome accession': 'accGenome' };
const PPT_ITEM = { 'Media': 'media', 'Temp': 'temp', 'NaCl': 'nacl', 'pH': 'ph', 'Genome sequencing': 'wgs', 'Oxidase/Catalase': 'oxcat', 'API 20NE': 'api', 'TEM': 'tem', 'Anaerobic growth': 'anaerobic', 'Gram staining': 'gram', 'Hydrolysis': 'hydrolysis', 'Motility Test': 'motility', 'Quinone': 'quinone', 'Polar lipid': 'polarlipid', 'Fatty acid': 'fattyacid', '16s rRNA accession': 'acc16s', 'Genome accession': 'accGenome' };
const FIELD_NAME = Object.fromEntries(DATA_FIELDS.flatMap((g) => g.f.map(([k, n]) => [k, n])));
function pptToStrains(tables) {
  const clean = (t) => String(t || '').trim().replace(/\s*\n\s*/g, ' ').replace(/℃/g, '').replace(/\s+/g, ' ').trim();
  const out = [];
  for (const { rows } of tables) {
    if (rows.length < 6 || clean(rows[1][0]) !== 'Checklist') continue;
    let cur = '';
    for (let c = 1; c < rows[1].length; c++) {
      if (clean(rows[0][c])) cur = clean(rows[0][c]);
      const raw = clean(rows[1][c]); if (!raw) continue;
      const parts = raw.split(' '); let strainId = raw, epithet = '';
      if (parts.length === 2 && /^[a-z]+$/.test(parts[0])) { epithet = parts[0]; strainId = parts[1]; }
      if (/^Strain \d+$/i.test(raw) && !rows.slice(2).some((r) => clean(r[c]))) continue; // 비어 있는 템플릿 열
      const x = { group: cur || '기타', strainId, taxon: epithet && /^[A-Z][a-z]+$/.test(cur) ? `${cur} ${epithet}` : '', data: {}, done: [] };
      for (const r of rows.slice(2)) {
        const k = clean(r[0]); const v = clean(r[c]); if (!v) continue;
        if (k.startsWith('Top-hit')) { const m = v.match(/^(.+?)\s*\(([\d.]+)\)$/); x.data.topHit = m ? m[1] : v; if (m) x.data.sim16s = m[2]; x.done.push('s16'); }
        else if (k.startsWith('Certificate')) { const [a, b] = v.split('/').map((z) => (z || '').trim()); if (a) { x.data.kacc = a; x.done.push('depKacc'); } if (b) { x.data.cc2 = b; x.done.push('dep2'); } }
        else if (k === 'Oxidase/Catalase') { const [a, b] = v.split('/').map((z) => (z || '').trim()); x.data.oxidase = a || ''; x.data.catalase = b || ''; x.done.push('oxcat'); }
        else if (k === 'Genome sequencing') { if (v !== 'O') x.data.genome = v; x.done.push('wgs'); }
        else if (PPT_ITEM[k]) { if (PPT_FIELD[k] && v !== 'O') x.data[PPT_FIELD[k]] = v === '-' ? '–' : v; x.done.push(PPT_ITEM[k]); }
      }
      out.push(x);
    }
  }
  return out;
}
actions.pptImport = async () => {
  const files = await ipc('ppt_pick'); if (!files.length) return;
  const found = files.flatMap((f) => pptToStrains(f.tables).map((x) => Object.assign(x, { src: f.name })));
  if (!found.length) return toast('PPT에서 내용이 채워진 Checklist 표를 찾지 못했습니다. [설정]에서 템플릿을 내려받아 표를 채운 뒤 올려 주세요.', true);
  pptPreview(found);
};
function pptDiff(x) {
  const ex = S.db.strains.find((s) => s.strainId.trim().toLowerCase() === x.strainId.toLowerCase());
  const fields = Object.entries(x.data).filter(([k, v]) => !ex || (ex.data[k] || '') !== v).map(([k, v]) => ({ k, old: ex ? ex.data[k] || '' : '', v }));
  const checks = x.done.filter((k) => !ex || !['done', 'na'].includes((ex.checklist[k] || {}).status));
  return { x, ex, fields, checks };
}
function pptPreview(found) {
  S.ui.ppt = found.map(pptDiff);
  const ch = S.ui.ppt; const nNew = ch.filter((c) => !c.ex).length; const nUpd = ch.filter((c) => c.ex && (c.fields.length || c.checks.length)).length;
  openModal(`<h2 style="font-size:19px">균주 정보 PPT 반영</h2><p>PPT의 Checklist 표에서 균주 ${ch.length}주를 읽었습니다. <b>새 균주 ${nNew}주</b>, <b>변경 ${nUpd}주</b>, 변경 없음 ${ch.length - nNew - nUpd}주.</p>
    <table class="t"><tr><th style="width:36px"></th><th>균주</th><th>구분</th><th>바뀌는 값 (기존 → PPT)</th><th>완료로 바뀌는 항목</th></tr>
    ${ch.map((c, i) => { const any = !c.ex || c.fields.length || c.checks.length; return `<tr><td class="c">${any ? `<input type="checkbox" class="pptSel" value="${i}" checked>` : ''}</td><td><b>${esc(c.x.strainId)}</b><div class="small mute">${esc(c.x.group)} · ${esc(c.x.src)}</div></td><td>${!c.ex ? '<span class="badge new">새 균주</span>' : any ? '<span class="badge warn">변경</span>' : '<span class="badge">동일</span>'}</td>
      <td class="small">${c.fields.map((f) => `${esc(FIELD_NAME[f.k] || f.k)}: ${f.old ? `<s class="mute">${esc(f.old)}</s> → ` : ''}<b>${esc(f.v)}</b>`).join('<br>') || '-'}</td><td class="small">${c.checks.map((k) => esc(shortName(ITEM[k]))).join(', ') || '-'}</td></tr>`; }).join('')}</table>
    <p class="hint">PPT에 값이 있는 칸만 반영하며, 프로그램에만 있는 값과 이미 완료·해당 없음으로 표시한 항목은 그대로 둡니다. 새 균주는 "Taxonomy · (표의 그룹 이름)" 프로젝트에 추가됩니다.</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="pptApply" ${nNew + nUpd ? '' : 'disabled'}>선택한 내용 반영</button></div>`, true);
}
actions.pptApply = () => {
  const sel = $$('.pptSel:checked').map((x) => S.ui.ppt[Number(x.value)]); let nNew = 0, nUpd = 0;
  for (const c of sel) {
    let s = c.ex;
    if (!s) {
      const pname = `Taxonomy · ${c.x.group}`;
      let p = S.db.projects.find((q) => q.name === pname) || S.db.projects.find((q) => q.genus && q.genus === c.x.group);
      if (!p) { p = fixProject({ id: uid('p'), name: pname, genus: /^[A-Z][a-z]+$/.test(c.x.group) ? c.x.group : '', higher: '', isolation: '', targetJournal: '', notes: `균주 정보 PPT(${c.x.src})에서 생성` }); S.db.projects.push(p); }
      s = fixStrain({ id: uid('s'), projectId: p.id, type: 'novel', strainId: c.x.strainId, taxon: c.x.taxon, notes: '' }); S.db.strains.push(s); nNew++;
    } else nUpd++;
    c.fields.forEach((f) => { s.data[f.k] = f.v; });
    c.checks.forEach((k) => { (s.checklist[k] = s.checklist[k] || {}).status = 'done'; });
    if (!s.taxon && c.x.taxon) s.taxon = c.x.taxon;
  }
  S.db.settings.lastPpt = { ts: Date.now(), files: [...new Set(sel.map((c) => c.x.src))] };
  S.ui.ppt = null; touch(); closeModal(); go({ view: 'dash' }); toast(`PPT 반영 완료 — 새 균주 ${nNew}주, 갱신 ${nUpd}주`);
};

// ───────────────────────── 연구노트 사진 인식 (AI)
async function shrinkImage(b64, mime) {
  const img = new Image(); img.src = `data:${mime};base64,${b64}`; await img.decode();
  const max = 2200; const sc = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.88).split(',')[1] };
}
actions.noteScan = (el) => {
  const pid = el.dataset.id || (S.route.view === 'strain' ? (strain(S.route.id) || {}).projectId : '') || (S.db.projects[0] || {}).id;
  if (!pid) return toast('먼저 균주를 등록하세요.', true);
  openModal(`<h2 style="font-size:19px">연구노트 사진 인식</h2>
    <p>연구노트를 찍은 사진을 올리면 AI가 균주 번호, 실험 항목, 날짜, 결과를 읽어 체크리스트·일정·데이터에 반영할 내용을 제안합니다. 반영 전에 항목별로 확인할 수 있습니다.</p>
    <label class="f">대상 프로젝트 (노트에 적힌 균주가 속한 곳)<select id="nsProj">${S.db.projects.map((p) => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.name)} — ${strainsOf(p.id).filter((s) => s.type === 'novel').map(label).map(esc).join(', ')}</option>`).join('')}</select></label>
    <label class="f">노트가 작성된 연도 (날짜에 연도가 없을 때 사용)<input id="nsYear" type="number" value="${new Date().getFullYear()}" style="width:120px"></label>
    <p class="hint">촬영 요령: 한 장에 한 쪽, 글씨가 선명하게, 그림자 없이. 한 번에 최대 6장. 사진은 설정한 AI(${esc(aiCfg().provider)} · ${esc(aiCfg().model)})로 전송되며, 원본은 해당 균주의 [사진 · 자료]에 "연구노트"로 보관됩니다. 손글씨 인식은 틀릴 수 있으므로 제안된 값을 반드시 대조하세요.</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="noteRun">사진 선택 · 인식 시작</button></div>`);
};
actions.noteRun = async (el) => {
  const p = project($('#nsProj').value); const year = $('#nsYear').value;
  const imgs = await ipc('img_pick'); if (!imgs.length) return;
  await withBusy(el, async () => {
    const small = []; for (const im of imgs) small.push(await shrinkImage(im.data, im.mime));
    const sts = strainsOf(p.id);
    const r = await runAI({ json: true, images: small, projectId: p.id, messages: [{ role: 'user', text: `첨부한 사진은 세균 분류학 실험 연구노트입니다. 사진에서 읽을 수 있는 실험 계획과 결과를 구조화하십시오.
[프로젝트의 균주] ${sts.map((s) => `${s.strainId}${s.taxon ? ' (' + s.taxon + ')' : ''}`).join(', ')}
[체크리스트 항목 key: 이름] ${ALL_ITEMS.map((i) => `${i.key}: ${i.name}`).join(' | ')}
[데이터 필드 key: 이름 (예시)] ${DATA_FIELDS.flatMap((g) => g.f).map(([k, n, ex]) => `${k}: ${n} (${ex})`).join(' | ')}
오늘 날짜 ${today()}, 연도가 없는 날짜는 ${year}년으로 봅니다.
규칙: 사진에서 실제로 읽은 내용만 씁니다. 읽기 어려운 글자나 숫자는 추측하지 말고 unreadable에 적습니다. 균주 번호는 위 목록에 있는 표기로 맞추되, 목록에 없으면 노트에 적힌 그대로 둡니다. 항목이 체크리스트에 대응하지 않으면 item을 빈 문자열로 둡니다. data에는 노트에 명시된 값만 필드 형식 예시에 맞춰 넣습니다.
JSON만 출력: {"summary":"노트 내용 요약 1~2문장","entries":[{"strain":"균주 번호","item":"체크리스트 key 또는 ''","kind":"plan 또는 result","start":"YYYY-MM-DD 또는 ''","checks":[{"date":"YYYY-MM-DD","label":"확인 내용"}],"result":"결과 요약(없으면 '')","data":{"필드key":"값"},"confidence":"high|mid|low","quote":"근거가 된 노트 문구"}],"unreadable":["읽지 못한 부분 설명"]}` }] });
    const j = parseJson(r.text);
    S.ui.note = { pid: p.id, imgs, res: j };
  });
  notePreview();
};
function notePreview() {
  const { pid, res } = S.ui.note; const sts = strainsOf(pid);
  const find = (name) => sts.find((s) => s.strainId.trim().toLowerCase() === String(name || '').trim().toLowerCase().replace(/t$/, '')) || sts.find((s) => s.strainId.trim().toLowerCase() === String(name || '').trim().toLowerCase());
  const es = (res.entries || []).map((e) => Object.assign(e, { _s: find(e.strain) }));
  openModal(`<h2 style="font-size:19px">연구노트 인식 결과</h2><div class="info">${esc(res.summary || '')}</div>
    ${(res.unreadable || []).length ? `<div class="note"><b>읽지 못한 부분:</b> ${res.unreadable.map(esc).join(' / ')}</div>` : ''}
    <table class="t"><tr><th style="width:36px"></th><th>균주</th><th>항목</th><th>구분 · 날짜</th><th>결과 · 데이터</th><th>노트 문구</th><th>신뢰도</th></tr>
    ${es.map((e, i) => { const ok = e._s && (ITEM[e.item] || Object.keys(e.data || {}).length);
      return `<tr><td class="c">${ok ? `<input type="checkbox" class="noteSel" value="${i}" ${e.confidence === 'low' ? '' : 'checked'}>` : ''}</td><td><b>${esc(e.strain)}</b>${e._s ? '' : '<div class="badge bad">목록에 없는 균주</div>'}</td><td>${ITEM[e.item] ? esc(shortName(ITEM[e.item])) : '<span class="mute">항목 미지정</span>'}</td>
      <td class="small">${e.kind === 'result' ? '<span class="badge ok">결과</span>' : '<span class="badge warn">계획</span>'} ${e.start ? '시작 ' + esc(e.start) : ''}${(e.checks || []).map((c) => `<br>확인 ${esc(c.date)} ${esc(c.label || '')}`).join('')}</td>
      <td class="small">${esc(e.result || '')}${Object.entries(e.data || {}).map(([k, v]) => `<br>${esc(FIELD_NAME[k] || k)}: ${e._s && e._s.data[k] && e._s.data[k] !== v ? `<s class="mute">${esc(e._s.data[k])}</s> → ` : ''}<b>${esc(v)}</b>`).join('')}</td><td class="small mute">${esc(e.quote || '')}</td><td><span class="badge ${e.confidence === 'high' ? 'ok' : e.confidence === 'low' ? 'bad' : 'warn'}">${esc(e.confidence || '')}</span></td></tr>`; }).join('') || '<tr><td colspan="7" class="mute">반영할 내용을 찾지 못했습니다.</td></tr>'}</table>
    <p class="hint">'계획'은 시작일·확인일을 일정에 등록하고 상태를 '진행 중'으로, '결과'는 결과 칸에 기록하고 상태를 '완료'로 바꿉니다. 기존 데이터 값이 달라지는 경우 취소선으로 표시됩니다. 신뢰도가 낮은 항목은 기본으로 선택 해제되어 있습니다.</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="noteApply">선택한 내용 반영 · 사진 보관</button></div>`, true);
}
actions.noteApply = async () => {
  const { imgs, res } = S.ui.note; const sel = $$('.noteSel:checked').map((x) => res.entries[Number(x.value)]); const touched = new Set(); let n = 0;
  const okDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '');
  for (const e of sel) {
    const s = e._s; if (!s) continue; touched.add(s.id); n++;
    if (ITEM[e.item]) {
      const it = ITEM[e.item]; const c = s.checklist[e.item] = s.checklist[e.item] || {};
      if (okDate(e.start)) c.start = e.start;
      if (e.kind === 'result') { c.status = 'done'; if (e.result) c.result = e.result; S.db.events.filter((ev) => ev.strainId === s.id && ev.itemKey === e.item && ev.date <= today()).forEach((ev) => { ev.done = true; }); }
      else {
        if (c.status !== 'done') c.status = 'doing'; if (e.result) c.result = e.result;
        if (okDate(e.start) && !S.db.events.some((ev) => ev.strainId === s.id && ev.itemKey === e.item && ev.kind === 'start' && ev.date === e.start)) S.db.events.push({ id: uid('e'), strainId: s.id, itemKey: e.item, date: e.start, label: '시작', title: `${shortName(it)} — 시작`, kind: 'start', done: e.start < today() });
        for (const ch of e.checks || []) if (okDate(ch.date) && !S.db.events.some((ev) => ev.strainId === s.id && ev.itemKey === e.item && ev.kind === 'check' && ev.date === ch.date)) S.db.events.push({ id: uid('e'), strainId: s.id, itemKey: e.item, date: ch.date, label: ch.label || '결과 확인', title: `${shortName(it)} — ${ch.label || '결과 확인'}`, kind: 'check', done: false });
      }
    }
    for (const [k, v] of Object.entries(e.data || {})) if (FIELD_NAME[k] && v) s.data[k] = String(v);
  }
  // 원본 사진 보관
  for (const sid of touched) for (const im of imgs) {
    const bin = Uint8Array.from(atob(im.data), (ch) => ch.charCodeAt(0));
    const r = await ipc('att_addBuffer', sid, im.name, bin.buffer);
    strain(sid).attachments.push({ id: uid('a'), file: r.file, name: r.name, size: r.size, category: '연구노트', itemKey: '', date: today(), caption: (res.summary || '').slice(0, 120), addedAt: Date.now() });
  }
  S.ui.note = null; touch(); closeModal(); render(); toast(`연구노트 내용 ${n}건을 반영했습니다.`);
};
