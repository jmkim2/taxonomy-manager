'use strict';
// ───────────────────────── 화면 1: 사이드바, 대시보드, 프로젝트, 균주

function dueEvents() {
  const t = today();
  const ev = S.db.events.filter((e) => !e.done && strain(e.strainId));
  return { late: ev.filter((e) => e.date < t), now: ev.filter((e) => e.date === t), soon: ev.filter((e) => e.date > t && e.date <= addDays(t, 7)) };
}
const newPaperCount = () => S.db.watch.reduce((n, w) => n + (w.papers || []).filter((p) => p.isNew).length, 0);

actions.nav = (el) => go({ view: el.dataset.view });

function evRow(e) {
  const s = strain(e.strainId); const late = !e.done && e.date < today();
  return `<li class="row between"><label class="row" style="gap:8px"><input type="checkbox" data-act="evToggle" data-id="${e.id}" ${e.done ? 'checked' : ''}>
    <span class="nowrap ${late ? 'badge bad' : 'mute'}">${e.date.slice(5)}</span><span>${esc(evTitle(e))}</span></label>
    <a class="x small" data-act="openStrain" data-id="${s.id}" data-tab="check">${esc(label(s))}</a></li>`;
}
actions.evToggle = (el) => { const e = S.db.events.find((x) => x.id === el.dataset.id); if (e) { e.done = !e.done; touch(); render(); } };
actions.openStrain = (el) => { if (el.dataset.tab) S.ui.strainTab = el.dataset.tab; go({ view: 'strain', id: el.dataset.id }); };
actions.openProject = (el) => { if (el.dataset.tab) S.ui.projTab = el.dataset.tab; go({ view: 'project', id: el.dataset.id }); };

// ───────────────────────── 프로젝트 목록
function vProjects() {
  const cards = S.db.projects.map((p) => {
    const sts = strainsOf(p.id); const nov = sts.filter((s) => s.type === 'novel');
    const avg = nov.length ? Math.round(nov.reduce((a, s) => a + progress(s).pct, 0) / nov.length) : 0;
    return `<div class="card click" data-act="openProject" data-id="${p.id}"><div class="row between"><h2 style="margin:0">${esc(p.name)}</h2><span class="row" style="gap:6px"><span class="badge">${esc(p.targetJournal || '저널 미정')}</span><button class="sm danger" data-act="delProject" data-id="${p.id}" title="프로젝트 삭제">삭제</button></span></div>
      <p class="mute small" style="margin:6px 0">${tEN() ? `${nov.length} novel candidate(s) · ${sts.length - nov.length} reference strain(s)` : `신종 후보 ${nov.length}주 · 근연종 ${sts.length - nov.length}주`}</p>
      <div class="small" style="margin-bottom:8px">${nov.map((s) => `<span class="badge novel">${esc(label(s))}</span>`).join(' ')}</div>${bar(avg)}<div class="small mute right">${avg}%</div></div>`;
  }).join('');
  return `<div class="row between"><p class="sub" style="margin:0">논문 한 편에 함께 들어갈 균주(신종 후보와 근연종)를 프로젝트로 묶습니다.</p>
    <div class="row"><button data-act="pptImport">균주 정보 PPT 업로드</button><button class="pri" data-act="newProject">＋ 프로젝트</button></div></div>
    ${dupBanner()}${cards ? `<div class="grid g3">${cards}</div>` : '<div class="card"><p>프로젝트가 없습니다. [균주 정보 PPT 업로드]로 Checklist 표가 들어 있는 PPT를 올리면 균주와 진행 상황이 자동으로 만들어집니다.</p></div>'}`;
}
actions.newProject = () => {
  let nm = '새 프로젝트'; for (let i = 2; S.db.projects.some((q) => q.name === nm); i++) nm = `새 프로젝트 ${i}`;
  const p = fixProject({ id: uid('p'), name: nm, genus: '', higher: '', isolation: '', targetJournal: '', notes: '' });
  S.db.projects.push(p); touch(); S.ui.projTab = 'info'; go({ view: 'project', id: p.id });
};
actions.seed = (el) => {
  if (!S.admin) return;
  const seed = JSON.parse(JSON.stringify(window.TM_SEED));
  if (seed.projects.some((p) => project(p.id))) return toast('기본 Taxonomy 데이터가 이미 들어 있습니다. 값을 갱신하려면 PPT를 업로드하세요.', true);
  seed.projects.forEach((p) => S.db.projects.push(fixProject(p)));
  seed.strains.forEach((s) => S.db.strains.push(fixStrain(s)));
  touch(); render(); toast(`프로젝트 ${seed.projects.length}개, 균주 ${seed.strains.length}주를 가져왔습니다.`);
};

// ───────────────────────── 프로젝트 상세
const PROJ_TABS = [['matrix', '현황표'], ['info', '정보 · 균주'], ['geno', '유전체 분석'], ['watch', '분류 정보 · 신규 논문'], ['compare', '비교 데이터'], ['pub', '논문용 표'], ['ms', '원고 · 검수'], ['chat', 'AI 토론'], ['draft', '저널 · 초안']];
function vProject() {
  const p = project(S.route.id); if (!p) return '<p>프로젝트를 찾을 수 없습니다.</p>';
  const tab = PROJ_TABS.some((t) => t[0] === S.ui.projTab) ? S.ui.projTab : (S.ui.projTab = 'matrix');
  const body = { matrix: pMatrix, info: pInfo, geno: pGeno, watch: pWatch, compare: pCompare, pub: pPub, ms: pMs, chat: pChat, draft: pDraft }[tab](p);
  return `<div class="row between"><div class="row"><span class="badge big">${esc(p.targetJournal || '저널 미정')}</span><button class="sm" data-act="noteScan" data-id="${p.id}">연구노트 사진 인식</button></div><button class="sm danger" data-act="delProject" data-id="${p.id}">프로젝트 삭제</button></div>
    <div class="tabs">${PROJ_TABS.map(([k, n]) => `<a data-act="projTab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</a>`).join('')}</div>${body}`;
}
actions.projTab = (el) => { S.ui.projTab = el.dataset.tab; render(); };

const SUMMARY = {
  s16: (d) => d.topHit ? `${d.topHit}${d.sim16s ? ` (${d.sim16s})` : ''}` : '', wgs: (d) => d.genome || [d.genomeSize && d.genomeSize + ' kb', d.gc && d.gc + ' mol%'].filter(Boolean).join(', '),
  genomics: (d) => [d.ani && 'ANI ' + d.ani, d.dddh && 'dDDH ' + d.dddh].filter(Boolean).join(', '), acc16s: (d) => d.acc16s, accGenome: (d) => d.accGenome,
  media: (d) => d.media, temp: (d) => d.temp, nacl: (d) => d.nacl, ph: (d) => d.ph, anaerobic: (d) => d.anaerobic, gram: (d) => d.gram,
  oxcat: (d) => (d.oxidase || d.catalase) ? `${d.oxidase || '?'} / ${d.catalase || '?'}` : '', motility: (d) => d.motility, quinone: (d) => d.quinone, polarlipid: (d) => d.lipids,
  depKacc: (d) => d.kacc, dep2: (d) => d.cc2,
};
function pMatrix(p) {
  const sts = strainsOf(p.id).filter((s) => s.type === 'novel');
  if (!sts.length) return '<div class="card">신종 후보 균주가 없습니다. [정보 · 균주] 탭에서 추가하세요.</div>';
  let h = `<table class="t"><tr><th style="min-width:230px">Checklist</th>${sts.map((s) => `<th><a class="x" data-act="openStrain" data-id="${s.id}" data-tab="check">${esc(label(s))}</a><div class="small mute">${italic(s.taxon)}</div>${bar(progress(s).pct)}<div class="small mute">${progress(s).pct}%</div></th>`).join('')}</tr>`;
  for (const g of CHECK_GROUPS) {
    h += `<tr><th colspan="${sts.length + 1}">${gname(g)}</th></tr>`;
    for (const it of g.items) {
      h += `<tr><td>${esc(iname(it))}</td>${sts.map((s) => {
        const c = s.checklist[it.key] || {}; const st = c.status || 'todo';
        const sm = (SUMMARY[it.key] ? SUMMARY[it.key](s.data) : '') || c.result || '';
        return `<td><a data-act="cycleStatus" data-id="${s.id}" data-item="${it.key}" title="${tEN() ? 'Click to change status' : '클릭: 상태 변경'} (${tstatus(st)})" style="cursor:pointer"><span class="st ${st}"></span></a><span class="small">${esc(sm) || `<span class="mute">${tstatus(st)}</span>`}</span></td>`;
      }).join('')}</tr>`;
    }
  }
  return `<p class="mute small"><span class="st"></span>미시작 <span class="st doing" style="margin-left:10px"></span>진행 중 <span class="st done" style="margin-left:10px"></span>완료 <span class="st na" style="margin-left:10px"></span>해당 없음 — 점을 클릭하면 상태가 바뀝니다.</p><div style="overflow:auto">${h}</table></div>`;
}
actions.cycleStatus = (el) => {
  const s = strain(el.dataset.id); const k = el.dataset.item; const c = s.checklist[k] = s.checklist[k] || {};
  const order = ['todo', 'doing', 'done', 'na']; c.status = order[(order.indexOf(c.status || 'todo') + 1) % 4]; touch(); render();
};

function pInfo(p) {
  const sts = strainsOf(p.id);
  const jopts = [''].concat(S.db.settings.journals).map((j) => `<option ${p.targetJournal === j ? 'selected' : ''}>${esc(j)}</option>`).join('');
  return `<div class="grid g2"><div class="card"><h2>프로젝트 정보</h2>
    ${dupBanner(p.id)}<label class="f">프로젝트 이름${inp('project', p.id, 'name', 'placeholder="예: Taxonomy · Vibrio" data-rr')}</label>
    <div class="grid g2"><label class="f">대상 속 (Genus)${inp('project', p.id, 'genus', 'placeholder="예: Vibrio"')}</label><label class="f">상위 분류군${inp('project', p.id, 'higher', 'placeholder="예: Vibrionaceae, Pseudomonadota"')}</label></div>
    <label class="f">분리원 · 연구 배경${inp('project', p.id, 'isolation', 'placeholder="예: phycosphere of marine algae"')}</label>
    <label class="f">대상 학술지<select ${bindAttr('project', p.id, 'targetJournal')} data-rr>${jopts}</select></label>
    <label class="f">메모<textarea rows="3" placeholder="예: 근연종 2주는 KACC 분양 예정, Fig. 3 CAZy 분석 추가" ${bindAttr('project', p.id, 'notes')}>${esc(p.notes)}</textarea></label>
    <label class="row small"><input type="checkbox" ${bindAttr('project', p.id, 'share')} ${p.share !== false ? 'checked' : ''}> 연구실 공유에 이 프로젝트의 진행 상황 포함 (공유 동의가 켜진 경우)</label>
    <div class="row" style="margin-top:12px"><button class="danger sm" data-act="delProject" data-id="${p.id}">프로젝트 삭제</button></div></div>
    <div class="card"><div class="row between"><h2>균주</h2><div class="row"><button class="sm" data-act="addStrain" data-type="novel" data-id="${p.id}">+ 신종 후보</button><button class="sm" data-act="addStrain" data-type="ref" data-id="${p.id}">+ 근연종 (reference)</button></div></div>
    <table class="t"><tr><th>구분</th><th>균주 번호</th><th>학명</th><th class="c">진행</th><th></th></tr>
    ${sts.map((s) => `<tr><td><span class="badge ${s.type}">${s.type === 'novel' ? '신종 후보' : '근연종'}</span></td><td>${inp('strain', s.id, 'strainId', 'placeholder="예: AB12-3"')}</td><td>${inp('strain', s.id, 'taxon', 'style="font-style:italic" placeholder="예: Vibrio exemplum"')}</td><td class="c nowrap">${s.type === 'novel' ? progress(s).pct + '%' : '-'}</td><td class="nowrap"><button class="sm" data-act="openStrain" data-id="${s.id}">열기</button> <button class="sm danger" data-act="delStrain" data-id="${s.id}">삭제</button></td></tr>`).join('') || '<tr><td colspan="5" class="mute">균주가 없습니다.</td></tr>'}</table>
    <p class="small mute">표의 열 순서는 여기 나열된 순서를 따릅니다 (신종 후보 → 근연종).</p></div></div>`;
}
actions.addStrain = (el) => {
  const type = el.dataset.type;
  const s = fixStrain({ id: uid('s'), projectId: el.dataset.id, type, strainId: '', taxon: '', notes: '' });
  S.db.strains.push(s); touch(); render();
};
actions.delStrain = (el) => {
  const s = strain(el.dataset.id); if (!confirm(`균주 "${label(s)}"와 일정·체크리스트를 삭제할까요?\n첨부 파일은 데이터 폴더(attachments)에 그대로 남습니다.`)) return;
  S.db.strains = S.db.strains.filter((x) => x.id !== s.id); S.db.events = S.db.events.filter((e) => e.strainId !== s.id); touch(); render();
};
actions.delProject = (el) => {
  const p = project(el.dataset.id); const n = strainsOf(p.id).length;
  if (!confirm(`프로젝트 "${p.name}"와 소속 균주 ${n}주, 해당 균주의 일정·체크리스트·원고·AI 대화를 삭제합니다.\n되돌릴 수 없습니다(전날까지의 내용은 backups 폴더의 자동 백업에 남아 있습니다). 첨부 파일은 데이터 폴더에 그대로 남습니다.\n\n삭제할까요?`)) return;
  const ids = new Set(strainsOf(p.id).map((s) => s.id));
  S.db.strains = S.db.strains.filter((s) => !ids.has(s.id)); S.db.events = S.db.events.filter((e) => !ids.has(e.strainId));
  S.db.projects = S.db.projects.filter((x) => x.id !== p.id); S.db.watch.forEach((w) => { if (w.projectId === p.id) w.projectId = ''; }); touch(); go({ view: 'projects' }); toast('프로젝트를 삭제했습니다.');
};

// 비교 데이터 (+ / w / – 토글, 지방산)
const orderStrains = (p) => strainsOf(p.id).sort((a, b) => (a.type === b.type ? 0 : a.type === 'novel' ? -1 : 1));
const tv = (s, g, i) => (['+', 'w', '-'].includes(s[g][i]) ? s[g][i] : 'na'); // 입력하지 않은 칸은 na(자료 없음)
const realDiff = (vals) => new Set(vals.filter((v) => v !== 'na')).size > 1;
function toggleTable(p, title, names, g) {
  const sts = orderStrains(p);
  return `<h3>${title}</h3><table class="t"><tr><th style="min-width:210px">항목</th>${sts.map((s, i) => `<th class="c"><span class="badge ${s.type}">${i + 1}</span> ${esc(label(s))}</th>`).join('')}</tr>
    ${names.map((n, i) => { const vals = sts.map((s) => tv(s, g, i)); const diff = realDiff(vals);
    return `<tr class="${diff ? 'diff' : ''}"><td>${esc(n)} ${diff ? '<span class="badge" style="background:#e6dbf7;color:#5b3f96">Diff</span>' : ''}</td>${sts.map((s) => { const v = tv(s, g, i); return `<td class="c"><button class="tg ${v === '+' ? 'pos' : v === 'w' ? 'weak' : v === '-' ? 'neg' : 'nav'}" data-act="tg" data-id="${s.id}" data-g="${g}" data-i="${i}">${v === '-' ? '–' : v}</button></td>`; }).join('')}</tr>`; }).join('')}</table>`;
}
actions.tg = (el) => { const s = strain(el.dataset.id); const g = el.dataset.g, i = el.dataset.i; const cur = tv(s, g, i); const nx = { na: '+', '+': 'w', w: '-', '-': 'na' }[cur]; if (nx === 'na') delete s[g][i]; else s[g][i] = nx; touch(); render(); };
function pCompare(p) {
  const sts = orderStrains(p);
  if (!sts.length) return '<div class="card">균주를 먼저 추가하세요.</div>';
  const fa = `<h3>Cellular fatty acids (%)</h3><div class="row small" style="margin-bottom:6px"> ${tEN() ? 'Major threshold' : 'Major 기준'} &gt; <input type="number" style="width:64px" step="0.5" ${bindAttr('project', p.id, 'faMajor')} value="${esc(p.faMajor)}" data-rr> % · 미검출은 "-", 흔적량은 "tr"로 입력 <button class="sm" data-act="faAdd" data-id="${p.id}">+ 지방산 행</button></div>
    <table class="t"><tr><th style="min-width:230px">Fatty acid</th>${sts.map((s, i) => `<th class="c">${i + 1}. ${esc(label(s))}</th>`).join('')}<th></th></tr>
    ${p.fa.map((f, r) => `<tr><td>${inp('project', p.id, `fa.${r}.name`, 'placeholder="예: C16:0, Summed feature 3"')}</td>${sts.map((s) => { const v = f.vals[s.id] || ''; const maj = parseFloat(v) > Number(p.faMajor); return `<td><input ${bindAttr('project', p.id, `fa.${r}.vals.${s.id}`)} value="${esc(v)}" style="text-align:right;${maj ? 'font-weight:700;background:var(--ok-soft)' : ''}" data-rr></td>`; }).join('')}<td class="c"><button class="sm danger" data-act="faDel" data-id="${p.id}" data-r="${r}">×</button></td></tr>`).join('') || `<tr><td colspan="${sts.length + 2}" class="mute">행을 추가하여 MIDI 결과를 입력하세요.</td></tr>`}</table>`;
  return `<p class="mute small">버튼을 클릭하면 na(자료 없음) → + → w → – 순으로 바뀝니다. 균주 간 결과가 다른 항목은 Diff로 표시되고 [논문용 표]의 differential table에 들어갑니다. 근연종 값은 [논문용 표] 탭에서 보고 논문 PDF로부터 추출해 채울 수 있습니다.</p>
    ${toggleTable(p, 'Hydrolysis', HYDRO, 'hydro')}${toggleTable(p, 'API 20NE — 효소 활성 · 발효', API_ENZ, 'apiEnz')}${toggleTable(p, 'API 20NE — Assimilation', API_ASSIM, 'apiAssim')}${fa}`;
}
actions.faAdd = (el) => { project(el.dataset.id).fa.push({ name: '', vals: {} }); touch(); render(); };
actions.faDel = (el) => { project(el.dataset.id).fa.splice(Number(el.dataset.r), 1); touch(); render(); };

// 논문용 표 (three-line table)
function pPub(p) {
  const sts = orderStrains(p); if (!sts.length) return '<div class="card">균주를 먼저 추가하세요.</div>';
  const only = S.ui.onlyDiff !== false;
  const dash = (v) => (v === '-' ? '–' : v === 'w' ? '<i>w</i>' : esc(v));
  const taxa = sts.map((s, i) => `${i + 1}, ${s.type === 'novel' ? 'strain ' + esc(s.strainId) + '<sup>T</sup> (this study)' : italic(s.taxon) + ' ' + esc(s.strainId) + '<sup>T</sup>'}`).join('; ');
  const rng = (v) => normTxt(v || '').replace(/\s*\(.*\)/, '').replace(/[%℃]|°C/g, '').replace(/-/g, '–').trim() || 'na';
  const base = [['Isolation source', sts.map((s) => esc(s.data.isolation || 'na'))], ['Colony colour', sts.map((s) => esc(s.data.colony || 'na'))], ['Anaerobic growth', sts.map((s) => dash(s.data.anaerobic || 'na'))], ['Cell motility', sts.map((s) => dash(s.data.motility || 'na'))], ['Gliding motility', sts.map((s) => dash(s.data.gliding || 'na'))]];
  const growth = [['Temperature (°C)', sts.map((s) => rng(s.data.temp))], ['pH', sts.map((s) => rng(s.data.ph))], ['NaCl (w/v, %)', sts.map((s) => rng(s.data.nacl))]];
  const grp = (title, names, g) => { const rows = names.map((n, i) => [n, sts.map((s) => tv(s, g, i))]).filter(([, v]) => !only || v.some((x) => x !== v[0])); return rows.length ? `<tr><td colspan="${sts.length + 1}">${title}</td></tr>` + rows.map(([n, v]) => `<tr><td style="padding-left:22px">${esc(n)}</td>${v.map((x) => `<td class="c">${dash(x)}</td>`).join('')}</tr>`).join('') : ''; };
  const row = ([n, v]) => (!only || v.some((x) => x !== v[0])) ? `<tr><td>${n}</td>${v.map((x) => `<td class="c">${x}</td>`).join('')}</tr>` : '';
  const hasFa = p.fa.some((f) => f.name);
  const t1 = `<p><b>Table. Differential phenotypic characteristics between strain${sts.filter((s) => s.type === 'novel').length > 1 ? 's' : ''} ${sts.filter((s) => s.type === 'novel').map((s) => esc(s.strainId) + '<sup>T</sup>').join(' and ')} and closely related type strains${p.genus ? ' of the genus ' + italic(p.genus) : ''}.</b></p>
    <table><tr><th>Characteristic</th>${sts.map((_, i) => `<th class="c">${i + 1}</th>`).join('')}</tr>
    ${base.map((r) => row(r)).join('')}<tr><td colspan="${sts.length + 1}">Growth range of:</td></tr>${growth.map(([n, v]) => `<tr><td style="padding-left:22px">${n}</td>${v.map((x) => `<td class="c">${esc(x)}</td>`).join('')}</tr>`).join('')}
    ${grp('Enzyme activity / fermentation (API 20NE):', API_ENZ, 'apiEnz')}${grp('Hydrolysis of:', HYDRO, 'hydro')}${grp('Assimilation of:', API_ASSIM, 'apiAssim')}
    <tr><td>Major polar lipids</td>${sts.map((s) => `<td class="c">${esc(s.data.lipids || 'na')}</td>`).join('')}</tr></table>
    <p>Taxa: ${taxa}. Symbols: +, positive; <i>w</i>, weakly positive; –, negative; na, not available.</p>`;
  const t2 = hasFa ? `<p><b>Table. Cellular fatty acid compositions (%) of strain${sts.filter((s) => s.type === 'novel').length > 1 ? 's' : ''} ${sts.filter((s) => s.type === 'novel').map((s) => esc(s.strainId) + '<sup>T</sup>').join(' and ')} and closely related type strains.</b></p>
    <table><tr><th>Fatty acid</th>${sts.map((_, i) => `<th class="c">${i + 1}</th>`).join('')}</tr>
    ${p.fa.filter((f) => f.name).map((f) => `<tr><td>${esc(f.name)}</td>${sts.map((s) => { const v = f.vals[s.id] || '–'; return `<td class="c">${parseFloat(v) > Number(p.faMajor) ? `<b>${esc(v)}</b>` : esc(v === '-' ? '–' : v)}</td>`; }).join('')}</tr>`).join('')}</table>
    <p>Taxa: ${taxa}. Major components (&gt;${esc(p.faMajor)}%) are shown in bold. tr, trace amount; –, not detected.</p>` : '';
  return `<div class="row" style="margin-bottom:10px"><label class="row small"><input type="checkbox" data-act="onlyDiff" ${only ? 'checked' : ''}> 균주 간 차이가 있는 항목만 표시</label><button class="sm" data-act="copyPub" data-t="pub1">Differential table 복사</button>${hasFa ? '<button class="sm" data-act="copyPub" data-t="pub2">Fatty acid table 복사</button>' : ''}</div>
    <div class="note">표의 값은 입력된 데이터를 그대로 옮긴 것입니다. 표 번호, 근연종 데이터의 출처 표기(각주), 모든 균주에 공통인 특성 문장은 원고에서 직접 다듬어야 합니다.</div>
    <div class="card pub" id="pub1">${t1}</div>${hasFa ? `<div class="card pub" id="pub2" style="margin-top:14px">${t2}</div>` : '<p class="mute small">지방산 표는 [비교 데이터]에 지방산을 입력하면 생성됩니다.</p>'}`;
}
actions.onlyDiff = (el) => { S.ui.onlyDiff = el.checked; render(); };
actions.copyPub = (el) => copyHtml($('#' + el.dataset.t));

// ───────────────────────── 균주 상세
function vStrain() {
  const s = strain(S.route.id); if (!s) return '<p>균주를 찾을 수 없습니다.</p>';
  const p = project(s.projectId) || {}; const pr = progress(s); const tab = ['data', 'check', 'att'].includes(S.ui.strainTab) ? S.ui.strainTab : (S.ui.strainTab = 'data');
  const tabs = [['data', '데이터'], ['check', '체크리스트 · 일정'], ['att', `${tEN() ? 'Photos & files' : '사진 · 자료'} (${s.attachments.length})`]];
  return `<div class="row between"><div><span class="badge big ${s.type}">${s.type === 'novel' ? '신종 후보' : '근연종'}</span> <span style="font-size:16px">${italic(s.taxon)}</span></div>
    ${s.type === 'novel' ? `<div style="min-width:240px">${bar(pr.pct)}<div class="small mute right">${tEN() ? `${pr.done}/${pr.total} done (${pr.pct}%) · ${pr.doing} in progress` : `체크리스트 ${pr.done}/${pr.total} 완료 (${pr.pct}%) · 진행 중 ${pr.doing}`}</div></div>` : ''}</div>
    <div class="tabs">${tabs.map(([k, n]) => `<a data-act="strainTab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</a>`).join('')}</div>
    ${{ data: sData, check: sCheck, att: sAtt }[tab](s)}`;
}
actions.strainTab = (el) => { S.ui.strainTab = el.dataset.tab; render(); };

function sData(s) {
  return `<div class="grid g2">${DATA_FIELDS.map((g) => `<div class="card"><h2>${fname(g.g, g.g)}</h2>${g.f.map(([k, n, ex]) => `<label class="f">${fname(k, n)}${inp('strain', s.id, 'data.' + k, `placeholder="${tEN() ? 'e.g.' : '예:'} ${esc(ex)}"`)}</label>`).join('')}</div>`).join('')}
    <div class="card"><h2>메모</h2><textarea rows="8" ${bindAttr('strain', s.id, 'notes')} placeholder="관찰 사항, 재실험 필요 여부 등">${esc(s.notes)}</textarea>
    <p class="small mute">Hydrolysis, API 20NE, 지방산 값은 프로젝트의 [비교 데이터] 탭에서 균주들을 나란히 놓고 입력합니다.</p></div></div>`;
}

function sCheck(s) {
  const t = today();
  let h = `<div class="row between" style="margin-bottom:10px"><div class="row small">기본 배양 기간 <input type="number" min="1" style="width:60px" ${bindAttr('strain', s.id, 'incubDays')} value="${esc(s.incubDays)}"> 일 (N)</div><div class="row"><button class="pri" data-act="quick" data-id="${s.id}">＋ 실험 추가</button><button data-act="plan" data-id="${s.id}">여러 항목 일괄 계획</button></div></div>
    <p class="hint">[▶ 오늘 시작]을 누르면 오늘 날짜로 시작되고 결과 확인일이 자동 등록됩니다. 결과는 오른쪽 칸에 적습니다 (예: "MA·TSA 생장 양호, LB 약함").</p>`;
  for (const g of CHECK_GROUPS) {
    h += `<h3>${gname(g)}</h3><table class="t"><tr><th style="width:27%">항목</th><th style="width:110px">상태</th><th style="width:140px">시작일</th><th>확인 일정</th><th style="width:24%">결과 · 메모</th></tr>`;
    for (const it of g.items) {
      const c = s.checklist[it.key] || {}; const st = c.status || 'todo';
      const evs = S.db.events.filter((e) => e.strainId === s.id && e.itemKey === it.key && e.kind !== 'start').sort((a, b) => a.date.localeCompare(b.date));
      const nAtt = s.attachments.filter((a) => a.itemKey === it.key).length;
      h += `<tr><td><span class="st ${st}"></span>${esc(iname(it))}${nAtt ? ` <a class="x small" data-act="attFor" data-id="${s.id}" data-item="${it.key}">사진 ${nAtt}</a>` : ''}</td>
        <td><select ${bindAttr('strain', s.id, `checklist.${it.key}.status`)} data-rr>${Object.keys(STATUS).map((k) => `<option value="${k}" ${st === k ? 'selected' : ''}>${tstatus(k)}</option>`).join('')}</select></td>
        <td>${st === 'todo' && !c.start ? `<button class="sm pri" data-act="startNow" data-id="${s.id}" data-item="${it.key}">▶ 오늘 시작</button>` : `<input type="date" ${bindAttr('strain', s.id, `checklist.${it.key}.start`)} value="${esc(c.start || '')}">`}</td>
        <td>${evs.map((e) => `<span class="chip ${e.done ? 'done' : e.date < t ? 'late' : ''}" title="${esc(evTitle(e))}"><input type="checkbox" data-act="evToggle" data-id="${e.id}" ${e.done ? 'checked' : ''}>${e.date.slice(5)} ${esc(evLabel(e))}<a class="x" data-act="evDel" data-id="${e.id}" title="삭제">×</a></span>`).join('')}<button class="sm" data-act="evAdd" data-id="${s.id}" data-item="${it.key}">+</button></td>
        <td>${inp('strain', s.id, `checklist.${it.key}.result`, 'placeholder="예: 10–30°C 생장, 최적 25°C"')}</td></tr>`;
    }
    h += '</table>';
  }
  return h;
}
actions.attFor = (el) => { S.ui.strainTab = 'att'; S.ui.attFilter = 'item:' + el.dataset.item; render(); };
actions.evDel = (el) => { S.db.events = S.db.events.filter((e) => e.id !== el.dataset.id); touch(); render(); };
actions.evAdd = (el) => {
  const s = strain(el.dataset.id); const it = ITEM[el.dataset.item];
  openModal(`<h2>${tEN() ? 'Add a read-out' : '확인 일정 추가'} — ${esc(iname(it))}</h2><div class="grid g2"><label class="f">날짜<input type="date" id="evDate" value="${today()}"></label><label class="f">내용<input id="evLabel" value="결과 확인"></label></div>
    <div class="row right" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="evAddOk" data-id="${s.id}" data-item="${it.key}">추가</button></div>`);
};
actions.closeModal = closeModal;
actions.evAddOk = (el) => {
  const s = strain(el.dataset.id); const it = ITEM[el.dataset.item]; const date = $('#evDate').value; const lb = $('#evLabel').value.trim() || '확인';
  if (!date) return toast('날짜를 입력하세요.', true);
  S.db.events.push({ id: uid('e'), strainId: s.id, itemKey: it.key, date, label: lb, title: `${shortName(it)} — ${lb}`, kind: 'check', done: false });
  touch(); closeModal(); render();
};
const CHK_EN = { '시작': 'start', '생장 확인': 'growth check', '판독': 'read-out', '중간 확인': 'interim check', '최종 판독': 'final read-out', '24 h 판독': '24 h read-out', '48 h 판독': '48 h read-out', '결과 확인': 'read-out', 'accession 발급 확인': 'accession issued', 'certificate 수령 확인': 'certificate received', '시퀀싱 결과 수령 확인': 'sequencing data received' };
const evLabel = (e) => (tEN() && CHK_EN[e.label] ? CHK_EN[e.label] : e.label || '');
const evTitle = (e) => { const it = ITEM[e.itemKey]; return tEN() && it ? `${shortName(it)} — ${evLabel(e)}` : e.title; };
const shortName = (it) => iname(it).replace(/\s*\(.*\)$/, '');

// 한 항목 시작: 상태를 '진행 중'으로 바꾸고 시작·확인 일정을 등록한다
function startItem(s, k, start, N, checks) {
  const it = ITEM[k]; const c = s.checklist[k] = s.checklist[k] || {}; let n = 1;
  c.status = 'doing'; c.start = start; if (N) s.incubDays = N;
  S.db.events = S.db.events.filter((e) => !(e.strainId === s.id && e.itemKey === k && !e.done));
  S.db.events.push({ id: uid('e'), strainId: s.id, itemKey: k, date: start, label: '시작', title: `${shortName(it)} — 시작`, kind: 'start', done: false });
  for (const ch of checks || tmpl(it).checks) { const dd = ch.d === 'N' ? (N || s.incubDays || 2) : Number(ch.d); S.db.events.push({ id: uid('e'), strainId: s.id, itemKey: k, date: addDays(start, dd), label: ch.label, title: `${shortName(it)} — ${ch.label}`, kind: 'check', done: false }); n++; }
  return n;
}
actions.startNow = (el) => { const s = strain(el.dataset.id); const n = startItem(s, el.dataset.item, today()); touch(); render(); toast(`${shortName(ITEM[el.dataset.item])} 시작 — 일정 ${n}건 등록`); };
// 실험 계획 생성 (여러 항목 일괄)
function tmpl(it) { return (S.db.settings.templates[it.key]) || { startOff: 0, checks: it.checks }; }
actions.plan = (el) => {
  const s = strain(el.dataset.id); const others = strainsOf(s.projectId).filter((x) => x.type === 'novel');
  const rows = CHECK_GROUPS.map((g) => `<tr><th colspan="4">${gname(g)}</th></tr>` + g.items.map((it) => {
    const t = tmpl(it); const st = (s.checklist[it.key] || {}).status || 'todo';
    return `<tr><td><label class="row" style="gap:6px"><input type="checkbox" class="plItem" value="${it.key}" ${st === 'todo' ? 'checked' : ''}>${esc(iname(it))} <span class="mute small">${st !== 'todo' ? '(' + tstatus(st) + ')' : ''}</span></label></td>
      <td><input class="plStart" data-k="${it.key}" type="number" min="0" value="${esc(t.startOff || 0)}" style="width:70px"></td>
      <td><input class="plChecks" data-k="${it.key}" value="${esc(t.checks.map((c) => c.d).join(', '))}" placeholder="없음"></td>
      <td class="small mute">${esc(t.checks.map(clabel).join(' / '))}</td></tr>`;
  }).join('')).join('');
  openModal(`<h2>실험 계획 생성</h2><p class="mute small">선택한 항목마다 시작일과 결과 확인일이 일정에 등록되고, 상태가 '진행 중'으로 바뀝니다. 확인일은 시작일 기준 일수이며 쉼표로 여러 개를 적을 수 있습니다. N은 균주의 기본 배양 기간입니다. 여기 적힌 일수는 편의를 위한 기본값이므로 실제 프로토콜과 균주의 생장 속도에 맞게 고치세요.</p>
    <div class="row" style="margin-bottom:10px"><label>계획 시작일 <input type="date" id="plDate" value="${today()}"></label><label>N = <input type="number" id="plN" min="1" value="${esc(s.incubDays)}" style="width:60px"> 일</label>
    <span>대상 균주: ${others.map((o) => `<label style="margin-right:8px"><input type="checkbox" class="plStrain" value="${o.id}" ${o.id === s.id ? 'checked' : ''}> ${esc(label(o))}</label>`).join('')}</span></div>
    <table class="t"><tr><th>항목</th><th>시작 (+일)</th><th>확인 (+일)</th><th>확인 내용</th></tr>${rows}</table>
    <div class="row between" style="margin-top:12px"><label class="small"><input type="checkbox" id="plSave"> 이 일수를 기본값으로 저장</label><div class="row"><button data-act="closeModal">취소</button><button class="pri" data-act="planOk">일정 등록</button></div></div>`, true);
};
actions.planOk = () => {
  const date = $('#plDate').value; const N = Math.max(1, Number($('#plN').value) || 2);
  if (!date) return toast('시작일을 입력하세요.', true);
  const targets = $$('.plStrain:checked').map((x) => strain(x.value)); const keys = $$('.plItem:checked').map((x) => x.value);
  if (!targets.length || !keys.length) return toast('균주와 항목을 선택하세요.', true);
  const saveT = $('#plSave').checked; let n = 0;
  for (const k of keys) {
    const it = ITEM[k]; const base = tmpl(it);
    const so = Math.max(0, Number($(`.plStart[data-k="${k}"]`).value) || 0);
    const raw = $(`.plChecks[data-k="${k}"]`).value.split(',').map((x) => x.trim()).filter(Boolean);
    const checks = raw.map((d, i) => ({ d: /^n$/i.test(d) ? 'N' : Number(d), label: (base.checks[i] || base.checks[base.checks.length - 1] || { label: '결과 확인' }).label })).filter((c) => c.d === 'N' || (Number.isFinite(c.d) && c.d >= 0));
    if (saveT) S.db.settings.templates[k] = { startOff: so, checks };
    for (const s of targets) n += startItem(s, k, addDays(date, so), N, checks);
  }
  touch(); closeModal(); render(); toast(`일정 ${n}건을 등록했습니다.`);
};

// 사진 · 자료
const isImg = (f) => /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f);
const attUrl = (s, a) => `tm://att/${encodeURIComponent(s.id)}/${encodeURIComponent(a.file)}`;
function sAtt(s) {
  const f = S.ui.attFilter || '';
  const list = s.attachments.filter((a) => !f || (f.startsWith('item:') ? a.itemKey === f.slice(5) : a.category === f)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const cats = [...new Set(s.attachments.map((a) => a.category).filter(Boolean))];
  return `<div class="drop" id="drop">여기에 사진·표·데이터 파일을 끌어다 놓거나, 캡처한 이미지를 Ctrl+V로 붙여넣으세요. <button class="sm" data-act="attPick" data-id="${s.id}">파일 선택</button>
    <div class="small">${tEN() ? `Files are copied into attachments/${esc(s.id)} in the data folder.` : `파일은 데이터 폴더의 attachments/${esc(s.id)} 에 복사되어 보관됩니다.`}</div></div>
    <div class="row" style="margin-bottom:10px"><span class="small mute">분류:</span><a class="x ${!f ? 'badge' : ''}" data-act="attFilter" data-f="">${tEN() ? 'all' : '전체'} ${s.attachments.length}</a>${cats.map((c) => `<a class="x ${f === c ? 'badge' : ''}" data-act="attFilter" data-f="${esc(c)}">${esc(attcat(c))}</a>`).join('')}${f.startsWith('item:') ? `<span class="badge">${esc(shortName(ITEM[f.slice(5)] || { name: '' }))}</span>` : ''}</div>
    <div class="gal">${list.map((a) => `<div class="it"><div class="th" data-act="attView" data-id="${s.id}" data-a="${a.id}">${isImg(a.file) ? `<img src="${attUrl(s, a)}" loading="lazy" alt="">` : `<span class="ext">${esc((a.file.split('.').pop() || '').toUpperCase())}</span>`}</div>
      <div class="meta"><div class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(a.name)}">${esc(a.name)}</div>
      <select ${bindAttr('att', s.id + '~' + a.id, 'category')}>${[''].concat(ATT_CATS).map((c) => `<option ${a.category === c ? 'selected' : ''} value="${esc(c)}">${esc(c ? attcat(c) : (tEN() ? 'Choose a category' : '분류 선택'))}</option>`).join('')}</select>
      <select ${bindAttr('att', s.id + '~' + a.id, 'itemKey')}><option value="">체크리스트 항목 연결</option>${ALL_ITEMS.map((i) => `<option value="${i.key}" ${a.itemKey === i.key ? 'selected' : ''}>${esc(shortName(i))}</option>`).join('')}</select>
      <input type="date" ${bindAttr('att', s.id + '~' + a.id, 'date')} value="${esc(a.date || '')}">
      <input ${bindAttr('att', s.id + '~' + a.id, 'caption')} value="${esc(a.caption || '')}" placeholder="설명 (조건, 배양일 등)">
      <div class="row" style="gap:6px"><button class="sm" data-act="attOpen" data-id="${s.id}" data-a="${a.id}">열기</button><button class="sm" data-act="attOpen" data-reveal="1" data-id="${s.id}" data-a="${a.id}">폴더</button><button class="sm danger" data-act="attDel" data-id="${s.id}" data-a="${a.id}">삭제</button></div></div></div>`).join('')}</div>
    ${list.length ? '' : '<p class="mute">등록된 자료가 없습니다.</p>'}`;
}
function guessCat(name) {
  const n = name.toLowerCase();
  const m = [['tem', 'TEM'], ['gram', 'Gram staining'], ['api', 'API 20NE'], ['tlc', 'Polar lipid (TLC)'], ['lipid', 'Polar lipid (TLC)'], ['quinone', 'Quinone (HPLC)'], ['hplc', 'Quinone (HPLC)'], ['fame', 'Fatty acid (MIDI)'], ['midi', 'Fatty acid (MIDI)'], ['fatty', 'Fatty acid (MIDI)'], ['tree', 'Phylogenetic tree'], ['colony', 'Colony'], ['hydro', 'Hydrolysis'], ['motil', 'Motility'], ['cert', 'Certificate'], ['kacc', 'Certificate'], ['jcm', 'Certificate']];
  for (const [k, c] of m) if (n.includes(k)) return c;
  return /\.(xlsx?|csv|tsv|pdf|docx?)$/.test(n) ? '표 · 데이터 파일' : '';
}
function attRegister(s, files) {
  const f = S.ui.attFilter || '';
  for (const r of files) s.attachments.push({ id: uid('a'), file: r.file, name: r.name, size: r.size, category: guessCat(r.name), itemKey: f.startsWith('item:') ? f.slice(5) : '', date: today(), caption: '', addedAt: Date.now() });
  touch(); render(); if (files.length) toast(`${files.length}개 파일을 추가했습니다.`);
}
actions.attPick = async (el) => { const s = strain(el.dataset.id); attRegister(s, await ipc('att_pick', s.id)); };
actions.attFilter = (el) => { S.ui.attFilter = el.dataset.f; render(); };
actions.attOpen = async (el) => { const s = strain(el.dataset.id); const a = s.attachments.find((x) => x.id === el.dataset.a); await ipc('att_open', s.id, a.file, !!el.dataset.reveal); };
actions.attDel = async (el) => {
  const s = strain(el.dataset.id); const a = s.attachments.find((x) => x.id === el.dataset.a);
  if (!confirm(`"${a.name}"을(를) 목록에서 삭제할까요?\n파일은 데이터 폴더의 _trash로 옮겨집니다.`)) return;
  try { await ipc('att_remove', s.id, a.file); } catch (e) { console.warn(e); }
  s.attachments = s.attachments.filter((x) => x.id !== a.id); touch(); render();
};
actions.attView = async (el) => {
  const s = strain(el.dataset.id); const a = s.attachments.find((x) => x.id === el.dataset.a);
  if (!isImg(a.file)) return ipc('att_open', s.id, a.file, false);
  openModal(`<div class="row between"><div><b>${esc(a.name)}</b> <span class="mute small">${esc(a.category || '')} · ${esc(a.date || '')}</span><div class="small">${esc(a.caption || '')}</div></div><button data-act="closeModal">닫기</button></div><img class="full" src="${attUrl(s, a)}" alt="">`, true);
};
async function addFilesFromList(s, fileList) {
  const out = [];
  for (const f of fileList) { const buf = await f.arrayBuffer(); out.push(await ipc('att_addBuffer', s.id, f.name || `pasted_${Date.now()}.png`, buf)); }
  attRegister(s, out);
}
function mountDrop() {
  const d = $('#drop'); if (!d) return; const s = strain(S.route.id);
  d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('over'); });
  d.addEventListener('dragleave', () => d.classList.remove('over'));
  d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('over'); addFilesFromList(s, Array.from(e.dataTransfer.files)).catch((err) => toast(err.message, true)); });
}
document.addEventListener('paste', (e) => {
  if (S.route.view !== 'strain' || S.ui.strainTab !== 'att' || e.target.matches('input,textarea')) return;
  const files = Array.from(e.clipboardData.files || []); if (!files.length) return;
  e.preventDefault(); addFilesFromList(strain(S.route.id), files).catch((err) => toast(err.message, true));
});
