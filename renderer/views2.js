'use strict';
// ───────────────────────── 화면 2: 원고·검수, AI 토론, 저널·초안, 일정, 분류 정보, 공유, 설정

const SEV = { high: '높음', mid: '중간', low: '낮음' };
const SEV_EN = { high: 'high', mid: 'medium', low: 'low' };
const TYPE_EN = { '불일치': 'Mismatch', '오타': 'Typo', '논리': 'Logic', '형식': 'Style', '누락': 'Missing', '기타': 'Other' };
const isev = (k) => (tEN() ? SEV_EN[k] || k : SEV[k] || '');
const itype = (k) => (tEN() ? TYPE_EN[k] || k : k);
function issueHtml(p, i) {
  return `<div class="issue ${esc(i.severity)} ${i.closed ? 'closed' : ''}"><div class="row between"><div><span class="badge ${i.severity === 'high' ? 'bad' : i.severity === 'mid' ? 'warn' : ''}">${esc(itype(i.type))} · ${esc(isev(i.severity))}</span> <span class="badge">${i.src === 'ai' ? 'AI' : '규칙'}</span></div>
    <button class="sm" data-act="issueToggle" data-id="${p.id}" data-i="${i.id}">${i.closed ? '다시 열기' : '확인 완료'}</button></div>
    ${i.location ? `<q>${esc(i.location)}</q>` : ''}<div>${esc(i.problem)}</div>${i.suggestion ? `<div class="small mute">→ ${esc(i.suggestion)}</div>` : ''}</div>`;
}
function pMs(p) {
  const words = (p.ms.text.trim().match(/\S+/g) || []).length;
  const open = p.issues.filter((i) => !i.closed); const order = { high: 0, mid: 1, low: 2 };
  const sorted = p.issues.slice().sort((a, b) => (a.closed - b.closed) || (order[a.severity] - order[b.severity]));
  return `<div class="grid g2"><div class="card"><div class="row between"><h2>원고</h2><div class="row"><button class="sm" data-act="msImport" data-id="${p.id}">Word(.docx) · 텍스트 불러오기</button><button class="sm" data-act="msExport" data-id="${p.id}">텍스트로 내보내기</button></div></div>
    <p class="small mute">${p.ms.source ? `${tEN() ? 'Loaded from' : '불러온 파일'}: ${esc(p.ms.source)} · ` : ''}${words.toLocaleString()} ${tEN() ? 'words' : '단어'}${p.ms.updatedAt ? (tEN() ? ' · updated ' : ' · 수정 ') + fmtTs(p.ms.updatedAt) : ''}. ${tEN() ? 'The original Word file is never changed; only the text is kept here (tables come in cell by cell).' : '원본 Word 파일은 변경되지 않으며, 여기에는 텍스트만 보관됩니다(표는 셀 단위 텍스트로 들어옵니다).'}</p>
    <textarea rows="30" id="msText" ${bindAttr('project', p.id, 'ms.text')} placeholder="원고를 붙여넣거나 Word 파일을 불러오세요.">${esc(p.ms.text)}</textarea></div>
    <div class="card"><div class="row between"><h2>검수 결과 <span class="badge ${open.length ? 'warn' : 'ok'}">${tEN() ? 'open' : '미확인'} ${open.length}</span></h2><div class="row"><button class="sm" data-act="ruleCheck" data-id="${p.id}">규칙 검사</button><button class="sm pri" data-act="aiReview" data-id="${p.id}">AI 검수</button>${p.issues.length ? `<button class="sm" data-act="issueClear" data-id="${p.id}">비우기</button>` : ''}</div></div>
    <p class="small mute">규칙 검사는 AI 없이 입력된 데이터(균주 번호, accession, 기탁번호, 생장 범위, G+C)와 원고를 대조하고 표기 오류와 Fig./Table/인용 번호 누락을 찾습니다. AI 검수는 데이터-원고 불일치와 논리 문제를 함께 봅니다. 두 방식 모두 놓치거나 잘못 지적할 수 있으므로 각 항목을 직접 확인하세요.</p>
    ${p.reviewSummary ? `<div class="info"><b>AI 총평</b> (${fmtTs(p.reviewSummary.ts)})<br>${esc(p.reviewSummary.text)}</div>` : ''}
    ${sorted.map((i) => issueHtml(p, i)).join('') || '<p class="mute">아직 검수 결과가 없습니다.</p>'}</div></div>`;
}
actions.msImport = async (el) => {
  const p = project(el.dataset.id); const r = await ipc('file_importText'); if (!r) return;
  if (p.ms.text.trim() && !confirm('현재 원고 텍스트를 불러온 파일로 바꿀까요?')) return;
  p.ms = { text: r.text, source: r.name, updatedAt: Date.now() }; touch(); render(); toast('원고를 불러왔습니다.');
};
actions.msExport = async (el) => { const p = project(el.dataset.id); const f = await ipc('file_saveText', `${p.name}_manuscript_edited.txt`, p.ms.text, 'txt'); if (f) toast('저장했습니다: ' + f); };
actions.ruleCheck = (el) => {
  const p = project(el.dataset.id); if (!p.ms.text.trim()) return toast('원고가 비어 있습니다.', true);
  const found = ruleCheck(p); p.issues = p.issues.filter((i) => i.src !== 'rule').concat(found); touch(); render(); toast(`규칙 검사: ${found.length}건`);
};
actions.aiReview = async (el) => {
  const p = project(el.dataset.id); if (!p.ms.text.trim()) return toast('원고가 비어 있습니다.', true);
  await withBusy(el, async () => {
    const j = await aiReview(p);
    const found = (j.issues || []).map((i) => ({ id: uid('i'), src: 'ai', type: i.type || '기타', severity: ['high', 'mid', 'low'].includes(i.severity) ? i.severity : 'mid', location: i.location || '', problem: i.problem || '', suggestion: i.suggestion || '', closed: false }));
    p.issues = p.issues.filter((i) => i.src !== 'ai').concat(found); p.reviewSummary = { text: j.summary || '', ts: Date.now() }; touch();
  });
  render();
};
actions.issueToggle = (el) => { const p = project(el.dataset.id); const i = p.issues.find((x) => x.id === el.dataset.i); i.closed = !i.closed; touch(); render(); };
actions.issueClear = (el) => { const p = project(el.dataset.id); if (confirm('검수 결과를 모두 지울까요?')) { p.issues = []; p.reviewSummary = null; touch(); render(); } };

// AI 토론
function srcHtml(sources) { return sources && sources.length ? `<div class="small" style="margin-top:6px">출처: ${sources.map((s) => `<a class="x" data-act="ext" data-url="${esc(s.url)}">${esc(s.title)}</a>`).join(' · ')}</div>` : ''; }
actions.ext = (el) => ipc('open_external', el.dataset.url);
function pChat(p) {
  const o = S.ui.chatOpt = S.ui.chatOpt || { withMs: true, useSearch: false };
  return `<div class="card"><div class="row between"><h2>AI 토론 · 피드백</h2><div class="row small"><label><input type="checkbox" data-act="chatOpt" data-k="withMs" ${o.withMs ? 'checked' : ''}> 원고 포함</label><label><input type="checkbox" data-act="chatOpt" data-k="useSearch" ${o.useSearch ? 'checked' : ''}> 웹 검색 사용</label>${p.chat.length ? `<button class="sm" data-act="chatClear" data-id="${p.id}">대화 지우기</button>` : ''}</div></div>
    <p class="small mute">이 프로젝트의 실험 데이터${o.withMs ? '와 원고' : ''}가 매번 함께 전달됩니다. 예: "신종 판단 근거 중 심사에서 지적될 만한 약점은?", "근연종 대비 감별 특성 문단의 논리를 검토해 줘", "Discussion에서 다룰 만한 생태학적 해석은?"</p>
    <div id="chatLog">${p.chat.map((m) => `<div class="msg ${m.role}">${esc(m.text)}${srcHtml(m.sources)}</div>`).join('') || '<p class="mute">질문을 입력하세요.</p>'}</div>
    <div class="row" style="align-items:flex-end;margin-top:10px"><textarea id="chatIn" rows="3" class="grow" placeholder="예: 근연종 대비 감별 특성 문단에서 심사위원이 지적할 만한 약점은?"></textarea><button class="pri" data-act="chatSend" data-id="${p.id}">보내기</button></div></div>`;
}
actions.chatOpt = (el) => { S.ui.chatOpt[el.dataset.k] = el.checked; render(); };
actions.chatClear = (el) => { const p = project(el.dataset.id); if (confirm('대화를 지울까요?')) { p.chat = []; touch(); render(); } };
actions.chatSend = async (el) => {
  const p = project(el.dataset.id); const q = $('#chatIn').value.trim(); if (!q) return;
  await withBusy(el, async () => {
    const r = await aiChat(p, q, S.ui.chatOpt);
    p.chat.push({ role: 'user', text: q, ts: Date.now() }, { role: 'assistant', text: r.text, sources: r.sources, ts: Date.now() }); touch();
  });
  render(); const m = $('#main'); m.scrollTop = m.scrollHeight;
};

// 저널 · 초안
function pDraft(p) {
  const a = p.advice; const sec = S.ui.draftSec || 'description'; const d = p.drafts[sec];
  const pdfs = S.ui.pdfs && S.ui.pdfs.pid === p.id ? S.ui.pdfs.list : null;
  if (!pdfs) { ipc('pdf_list', p.id).then((list) => { S.ui.pdfs = { pid: p.id, list, sel: list.slice(0, 5) }; if (S.route.view === 'project' && S.ui.projTab === 'draft') render(); }).catch(() => {}); }
  const sel = (S.ui.pdfs && S.ui.pdfs.sel) || [];
  const jopts = [''].concat(S.db.settings.journals).map((j) => `<option ${p.targetJournal === j ? 'selected' : ''}>${esc(j)}</option>`).join('');
  return `<div class="grid g2"><div class="card"><div class="row between"><h2>투고 저널 판단</h2><div class="row"><label class="small"><input type="checkbox" id="advSearch" ${S.db.settings.ai.useSearch ? 'checked' : ''}> 웹 검색</label><button class="sm pri" data-act="advice" data-id="${p.id}">초고 수준 평가 · 저널 추천</button></div></div>
    <p class="small mute">원고와 데이터를 근거로 [설정]의 후보 저널 중 적합한 곳을 제안합니다. 판단 보조 자료이며, 최종 결정 전 각 저널의 최신 scope와 투고 규정을 확인하세요.</p>
    ${a ? `<div class="info">${esc(a.level || '')}</div>
      ${(a.strengths || []).length ? `<h3>강점</h3><ul>${a.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${(a.weaknesses || []).length ? `<h3>보완점</h3><ul>${a.weaknesses.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <table class="t"><tr><th>저널</th><th class="c">적합도</th><th>근거</th><th></th></tr>${(a.journals || []).map((j) => `<tr><td>${esc(j.name)} ${j.name === a.recommended ? '<span class="badge ok">추천</span>' : ''}</td><td class="c"><span class="badge ${j.fit === '높음' ? 'ok' : j.fit === '낮음' ? '' : 'warn'}">${esc(j.fit)}</span></td><td class="small">${esc(j.rationale)}</td><td><button class="sm" data-act="setJournal" data-id="${p.id}" data-j="${esc(j.name)}">선택</button></td></tr>`).join('')}</table>
      ${srcHtml(a.sources)}<p class="small mute">평가 시각 ${fmtTs(a.ts)}</p>` : '<p class="mute">아직 평가하지 않았습니다.</p>'}
    <label class="f" style="margin-top:12px">대상 학술지<select ${bindAttr('project', p.id, 'targetJournal')} data-rr>${jopts}</select></label>
    <h3>대상 저널의 참고 논문 PDF <button class="sm" data-act="pdfAdd" data-id="${p.id}">+ PDF</button></h3>
    <p class="small mute">초안 작성 시 선택한 PDF(최대 5개 권장)를 함께 보내 섹션 구성과 표기 형식을 맞춥니다.</p>
    ${(pdfs || []).map((n) => `<div class="row between small"><label><input type="checkbox" data-act="pdfSel" data-n="${esc(n)}" ${sel.includes(n) ? 'checked' : ''}> ${esc(n)}</label><a class="x" data-act="pdfDel" data-id="${p.id}" data-n="${esc(n)}">삭제</a></div>`).join('') || '<p class="mute small">등록된 PDF가 없습니다.</p>'}</div>
    <div class="card"><h2>섹션별 초안 작성</h2>
    <div class="row"><select id="draftSec" data-act-change="draftSec">${DRAFT_SECTIONS.map(([k, n]) => `<option value="${k}" ${sec === k ? 'selected' : ''}>${esc(n)}${p.drafts[k] ? ' ✓' : ''}</option>`).join('')}</select>
    <label class="small"><input type="checkbox" id="draftSearch"> 웹 검색</label><button class="pri" data-act="draft" data-id="${p.id}">${d ? '다시 작성' : '초안 작성'}</button></div>
    <label class="f" style="margin-top:8px">추가 지시 (선택)<input id="draftExtra" placeholder="예: 두 균주의 공통점을 먼저 쓰고 차이점을 뒤에 정리"></label>
    <p class="small mute">한 번에 한 섹션만 작성합니다. 입력된 데이터에 없는 값은 [데이터 필요], 문헌이 필요한 자리는 [REF]로 표시됩니다. 초안은 반드시 직접 검토하고 고쳐 쓰세요.</p>
    ${d ? `<div class="row between"><h3>English draft <span class="mute small">${fmtTs(d.ts)}</span></h3><button class="sm" data-act="copyTxt" data-t="dEn">복사</button></div><div class="out serif" id="dEn">${esc(d.english)}</div>
      <h3>한국어 번역</h3><div class="out">${esc(d.korean)}</div>${d.notes ? `<h3>확인 사항</h3><div class="note">${esc(d.notes)}</div>` : ''}${(d.references || []).length ? `<h3>인용한 문헌</h3><table class="t">${d.references.map((r) => `<tr><td class="c" style="width:44px">[${esc(r.n)}]</td><td class="small">${esc(r.citation)}${r.pmid ? ` <a class="x" data-act="ext" data-url="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/">PMID ${esc(r.pmid)}</a>` : ''}</td><td class="small" style="width:110px"><span class="badge ${/확인|웹/.test(r.basis || '') ? 'warn' : 'ok'}">${esc(r.basis || '')}</span></td></tr>`).join('')}</table>` : ''}${srcHtml(d.sources)}` : '<p class="mute">섹션을 선택하고 [초안 작성]을 누르세요.</p>'}
    ${Object.keys(p.drafts).length ? `<div class="row" style="margin-top:12px"><button class="sm" data-act="draftExport" data-id="${p.id}">작성된 초안 전체를 Word용 파일(.doc)로 저장</button></div>` : ''}</div></div>`;
}
document.addEventListener('change', (e) => { if (e.target.id === 'draftSec') { S.ui.draftSec = e.target.value; render(); } });
actions.advice = async (el) => { const p = project(el.dataset.id); if (!p.ms.text.trim() && !confirm('원고가 비어 있습니다. 데이터만으로 평가할까요?')) return; const us = $('#advSearch').checked; await withBusy(el, async () => { p.advice = await aiJournal(p, us); touch(); }); render(); };
actions.setJournal = (el) => { const p = project(el.dataset.id); p.targetJournal = el.dataset.j; if (!S.db.settings.journals.includes(p.targetJournal)) S.db.settings.journals.push(p.targetJournal); touch(); render(); toast('대상 학술지를 설정했습니다.'); };
actions.pdfAdd = async (el) => { await ipc('pdf_pick', el.dataset.id); S.ui.pdfs = null; render(); };
actions.pdfSel = (el) => { const s = S.ui.pdfs.sel; const n = el.dataset.n; if (el.checked) { if (!s.includes(n)) s.push(n); } else s.splice(s.indexOf(n), 1); };
actions.pdfDel = async (el) => { if (!confirm('이 PDF를 목록에서 삭제할까요? (파일은 _trash로 이동)')) return; await ipc('pdf_remove', el.dataset.id, el.dataset.n); S.ui.pdfs = null; render(); };
actions.draft = async (el) => {
  const p = project(el.dataset.id); const sec = $('#draftSec').value; const extra = $('#draftExtra').value.trim(); const us = $('#draftSearch').checked;
  if (!p.targetJournal && !confirm('대상 학술지가 지정되지 않았습니다. 계속할까요?')) return;
  await withBusy(el, async () => { p.drafts[sec] = await aiDraft(p, sec, extra, (S.ui.pdfs && S.ui.pdfs.sel) || [], us); S.ui.draftSec = sec; touch(); });
  render();
};
actions.copyTxt = async (el) => { await navigator.clipboard.writeText($('#' + el.dataset.t).innerText); toast('복사했습니다.'); };
actions.draftExport = async (el) => {
  const p = project(el.dataset.id);
  const body = DRAFT_SECTIONS.filter(([k]) => p.drafts[k]).map(([k, n]) => `<h2>${esc(n)}</h2>${esc(p.drafts[k].english).split(/\n+/).map((x) => `<p>${x}</p>`).join('')}`).join('');
  const html = `<html><head><meta charset="utf-8"><style>body{font-family:'Times New Roman';font-size:12pt;line-height:2}h2{font-size:12pt}</style></head><body><h1 style="font-size:14pt">${esc(p.name)} — draft (${esc(p.targetJournal || '')})</h1>${body}</body></html>`;
  const f = await ipc('file_saveText', `${p.name}_draft_edited.doc`, html, 'doc'); if (f) toast('저장했습니다: ' + f);
};

// ───────────────────────── 실험 일정 (달력)
function vCal() {
  const now = new Date(); const c = S.ui.cal = S.ui.cal || { y: now.getFullYear(), m: now.getMonth() };
  const first = new Date(c.y, c.m, 1); const start = new Date(first); start.setDate(1 - first.getDay());
  const t = today(); const byDate = {};
  S.db.events.filter((e) => strain(e.strainId)).forEach((e) => (byDate[e.date] = byDate[e.date] || []).push(e));
  let cells = ['일', '월', '화', '수', '목', '금', '토'].map((d) => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const ds = iso(d); const evs = (byDate[ds] || []);
    if (i === 35 && d.getMonth() !== c.m) break;
    cells += `<div class="${d.getMonth() !== c.m ? 'out' : ''} ${ds === t ? 'today' : ''}"><div class="dn">${d.getDate()}</div>${evs.map((e) => `<a class="ev ${e.kind === 'start' ? 'start' : ''} ${e.done ? 'done' : (e.date < t ? 'late' : '')}" data-act="evOpen" data-id="${e.id}" title="${esc(label(strain(e.strainId)) + ' · ' + evTitle(e))}">${esc(label(strain(e.strainId)))} · ${esc(evTitle(e))}</a>`).join('')}</div>`;
  }
  const d = dueEvents();
  return `<div class="row between"><div class="row"><button class="pri" data-act="quick">＋ 실험 추가</button><span class="mute">시작일과 결과 확인일이 달력에 등록됩니다.</span></div>
    <div class="row"><button data-act="calMove" data-d="-1">◀</button><b style="min-width:96px;text-align:center">${tEN() ? `${['January','February','March','April','May','June','July','August','September','October','November','December'][c.m]} ${c.y}` : `${c.y}년 ${c.m + 1}월`}</b><button data-act="calMove" data-d="1">▶</button><button data-act="calMove" data-d="0">오늘</button></div></div>
    <div class="row small" style="margin-bottom:8px"><span class="ev start" style="display:inline-block">시작</span><span class="ev" style="display:inline-block">결과 확인</span><span class="ev late" style="display:inline-block">지연</span><span class="mute">${tEN() ? 'Click a date to mark it done, move it or delete it.' : '일정을 클릭하면 완료 표시·날짜 변경·삭제를 할 수 있습니다.'} ${tEN() ? `${d.late.length} overdue · ${d.now.length} due today` : `지연 ${d.late.length}건 · 오늘 ${d.now.length}건`}</span></div>
    <div class="cal">${cells}</div>`;
}
actions.calMove = (el) => { const c = S.ui.cal; const d = Number(el.dataset.d); if (!d) { const n = new Date(); c.y = n.getFullYear(); c.m = n.getMonth(); } else { c.m += d; if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; } } render(); };
actions.evOpen = (el) => {
  const e = S.db.events.find((x) => x.id === el.dataset.id); const s = strain(e.strainId);
  openModal(`<h2>${esc(label(s))} · ${esc(evTitle(e))}</h2><div class="grid g2"><label class="f">날짜<input type="date" ${bindAttr('event', e.id, 'date')} value="${esc(e.date)}"></label><label class="f">내용${inp('event', e.id, 'title')}</label></div>
    <label class="row"><input type="checkbox" ${bindAttr('event', e.id, 'done')} ${e.done ? 'checked' : ''}> 완료</label>
    <div class="row between" style="margin-top:14px"><button class="danger" data-act="evDel2" data-id="${e.id}">삭제</button><div class="row"><button data-act="openStrain" data-id="${s.id}" data-tab="check" data-close="1">균주 열기</button><button class="pri" data-act="closeRender">닫기</button></div></div>`);
};
actions.closeRender = () => { closeModal(); render(); };
actions.evDel2 = (el) => { S.db.events = S.db.events.filter((e) => e.id !== el.dataset.id); touch(); closeModal(); render(); };
document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); }, true);

// ───────────────────────── 분류 정보 · 신규 논문
function diffSnap(a, b) {
  if (!a || !b) return null; const an = new Set(a.children.map((c) => c.name)), bn = new Set(b.children.map((c) => c.name));
  return { added: [...an].filter((x) => !bn.has(x)), removed: [...bn].filter((x) => !an.has(x)), changed: a.children.filter((c) => { const o = b.children.find((x) => x.name === c.name); return o && (o.nomenclatural !== c.nomenclatural || o.taxonomic !== c.taxonomic); }).map((c) => c.name) };
}
// 줄글을 문장·줄 단위 꼭지로 나눠 보여 준다
function bullets(text) {
  const lines = String(text || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  return lines.map((ln) => {
    const head = /^(#{1,4}\s|\(?\d+[.)]\s|\*\*.+\*\*:?$)/.test(ln) || (ln.length < 60 && /[:：]$/.test(ln));
    const clean = ln.replace(/^#{1,4}\s*/, '').replace(/^[-*•]\s+/, '').replace(/\*\*/g, '');
    if (head) return `<div class="bh">${esc(clean)}</div>`;
    const sents = clean.split(/(?<=[.!?다요음])\s+(?=[A-Z가-힣(\[])/).filter(Boolean);
    return `<ul>${sents.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }).join('');
}
const pubYear = (name) => { const m = String(name).match(/(\d{4})\D*$/); return m ? Number(m[1]) : 0; };
function watchView(list, pid) {
  const st = S.db.settings; const P = pid ? project(pid) : null;
  const sug = [...new Set((P ? [P] : S.db.projects).map((p) => (p.genus || '').trim()).filter(Boolean))].filter((g) => !S.db.watch.some((w) => w.taxon.toLowerCase() === g.toLowerCase()));
  const cut = new Date(); cut.setFullYear(cut.getFullYear() - 1); const cutYear = cut.getFullYear();
  const cards = list.map((w) => {
    const owners = S.db.projects.filter((p) => w.projectId === p.id || (p.genus || '').trim().toLowerCase() === w.taxon.toLowerCase());
    const snap = (w.lpsn || [])[0]; const prev = (w.lpsn || [])[1]; const df = diffSnap(snap, prev);
    const isValid = (c) => /validly published/i.test(c.nomenclatural); const isOk = (c) => isValid(c) && /correct name/i.test(c.taxonomic);
    const valid = snap ? snap.children.filter(isOk).length : 0;
    const recent = snap ? snap.children.filter((c) => isValid(c) && pubYear(c.name) >= cutYear) : [];
    const bdiff = snap ? baseDiff(w, snap) : null; const chg = (n) => bdiff && (bdiff.added.includes(n) || bdiff.removed.includes(n));
    const papers = w.papers || []; const nNew = papers.filter((p) => p.isNew).length;
    const F = snap ? snap.fields : {}; const fld = (k) => F[k] ? `<li><b>${k}</b><span>${esc(F[k])}</span></li>` : '';
    return `<div class="card" style="margin-bottom:16px"><div class="row between"><h2 style="margin:0;font-size:19px"><span class="badge big">${esc(w.rank)}</span> ${italic(w.taxon)} ${P ? '' : owners.map((p) => `<a class="x small" data-act="openProject" data-id="${p.id}" data-tab="watch">${esc(p.name)}</a>`).join(' ')}</h2>
      <div class="row"><button class="pri" data-act="watchRefresh" data-id="${w.id}">지금 갱신</button><button data-act="watchAI" data-id="${w.id}">AI 현황 요약 (웹 검색)</button><button class="danger" data-act="watchDel" data-id="${w.id}">삭제</button></div></div>
      <div class="grid g2" style="margin-top:12px"><div><h3 style="margin-top:0">LPSN <a class="x small" data-act="ext" data-url="https://lpsn.dsmz.de/${esc(w.rank)}/${esc(w.taxon.toLowerCase().replace(/\s+/g, '-'))}">페이지 열기</a></h3>
        ${snap ? `<div><ul class="kv">${['Name', 'Category', 'Proposed as', 'Etymology', 'Gender', 'Type species', 'Type genus', 'Valid publication', 'Effective publication', 'IJSEM list', 'Nomenclatural status', 'Taxonomic status', 'Parent taxon', 'Emendations', 'Emendation'].map(fld).join('')}</ul>
          ${baseBox(w, snap)}<div class="validbox"><span class="num">${valid}</span><span><b>validly published · correct name</b><br><span class="small">${tEN() ? `${snap.children.length} child taxa · checked ${fmtTs(snap.ts)}` : `하위 분류군 전체 ${snap.children.length}개 · 확인 ${fmtTs(snap.ts)}`}</span></span></div>
          ${recent.length ? `<div class="info"><b>${tEN() ? `${recent.length} name(s) validly published within the last year (since ${cutYear})` : `최근 1년 내(${cutYear}년 이후) validly published ${recent.length}건`}</b><ul style="margin:4px 0 0;padding-left:20px">${recent.map((c) => `<li><b><em class="tx">${esc(c.name)}</em></b></li>`).join('')}</ul></div>` : `<div class="mute small">최근 1년 내(${cutYear}년 이후) validly published 된 하위 분류군 없음</div>`}
          ${df && (df.added.length || df.removed.length || df.changed.length) ? `<div class="note">${tEN() ? `Changes since the previous check (${fmtTs(prev.ts)}): ` : `이전 확인(${fmtTs(prev.ts)}) 이후 변경: `}${df.added.length ? (tEN() ? 'added ' : '추가 ') + df.added.map(esc).join(', ') + '. ' : ''}${df.removed.length ? (tEN() ? 'removed ' : '삭제 ') + df.removed.map(esc).join(', ') + '. ' : ''}${df.changed.length ? (tEN() ? 'status changed ' : '상태 변경 ') + df.changed.map(esc).join(', ') + '.' : ''}</div>` : (prev ? `<div class="mute small">${tEN() ? `No changes since the previous check (${fmtTs(prev.ts)})` : `이전 확인(${fmtTs(prev.ts)}) 이후 변경 없음`}</div>` : '')}
          <details style="margin-top:8px" ${snap.children.length <= 25 ? 'open' : ''}><summary>하위 분류군 목록 (굵게 = 최근 1년 내 validly published)</summary><table class="t">${snap.children.map((c) => { const rc = isValid(c) && pubYear(c.name) >= cutYear; return `<tr class="${rc ? 'recent' : ''} ${chg(c.name) ? 'chgrow' : ''}"><td>${df && df.added.includes(c.name) ? '<span class="badge new">NEW</span> ' : ''}${rc ? `<b><em class="tx">${esc(c.name)}</em></b>` : `<em class="tx">${esc(c.name)}</em>`}</td><td><span class="badge ${isValid(c) ? 'ok' : ''}">${esc(c.nomenclatural)}</span></td><td><span class="badge ${/correct name/i.test(c.taxonomic) ? 'ok' : 'warn'}">${esc(c.taxonomic)}</span></td></tr>`; }).join('')}</table></details></div>`
        : `<p class="mute">${w.lpsnError ? '조회 실패: ' + esc(w.lpsnError) : '아직 조회하지 않았습니다.'}</p>`}
        ${w.aiSummary ? `<h3>AI 현황 요약 <span class="mute small">${fmtTs(w.aiSummary.ts)}</span></h3><div class="out bul">${bullets(w.aiSummary.text)}</div>${srcHtml(w.aiSummary.sources)}` : ''}</div>
      <div><h3 style="margin-top:0">${tEN() ? `PubMed — taxonomic papers in the candidate journals · last ${esc(st.pubYears)} years` : `PubMed — 후보 학술지의 분류학 논문 · 최근 ${esc(st.pubYears)}년`} ${nNew ? `<span class="badge new">신규 ${nNew}</span> <button class="sm" data-act="watchSeen" data-id="${w.id}">모두 확인</button>` : ''}</h3>
        <div class="row small" style="margin-bottom:6px"><span class="mute">검색식</span><input class="grow" ${bindAttr('watch', w.id, 'term')} value="${esc(w.term)}" placeholder='${tEN() ? 'e.g.' : '예:'} ("Vibrio"[Title/Abstract]) AND ("sp. nov."[Title/Abstract] OR …)'><button class="sm" data-act="watchTerm" data-id="${w.id}">기본 검색식</button></div>
        ${w.pubmedError ? `<p class="small mute">조회 실패: ${esc(w.pubmedError)}</p>` : ''}${w.truncated ? '<div class="note">결과가 600건을 넘어 일부만 가져왔습니다. 검색식을 좁히세요.</div>' : ''}
        ${papers.length ? `<ul class="plain" style="max-height:440px;overflow:auto">${papers.map((p) => `<li>${p.isNew ? '<span class="badge new">NEW</span> ' : ''}<a class="x" data-act="ext" data-url="https://pubmed.ncbi.nlm.nih.gov/${esc(p.pmid)}/">${esc(p.title)}</a><div class="small mute">${esc(p.authors)} · ${esc(p.journal)} · ${esc(p.pubdate)}</div></li>`).join('')}</ul><div class="small mute">검색 결과 ${w.pubmedCount || 0}건 전부 표시 (${papers.length}건) · 확인 ${fmtTs(w.lastCheck)}</div>` : '<p class="mute">표시할 논문이 없습니다.</p>'}</div></div></div>`;
  }).join('');
  return `<p class="sub">LPSN 등재 현황을 확인할 때마다 기록해 이전 기록과 비교하고, PubMed에서는 [설정]의 후보 학술지에 실린 분류학 논문만 검색해 새로 올라온 것을 표시합니다. ${st.autoDaily !== false ? '<b>매일 09:00에 자동 갱신</b>됩니다(프로그램이 꺼져 있었으면 다음 실행 때 갱신).' : '자동 갱신이 꺼져 있습니다.'}</p>
    <div class="card" style="margin-bottom:16px"><div class="row"><select id="wRank"><option>genus</option><option>family</option><option>species</option></select><input id="wTaxon" placeholder="예: Vibrio / Roseobacteraceae / Vibrio exemplum" style="width:360px"><button class="pri" data-act="watchAdd" data-pid="${pid || ''}">분류군 추가</button>
    ${sug.length ? `<span class="small mute">프로젝트의 속:</span>${sug.map((g) => `<button class="sm" data-act="watchAdd" data-pid="${pid || ''}" data-t="${esc(g)}">＋ ${esc(g)}</button>`).join('')}` : ''}</div></div>${cards || '<p class="mute">등록된 분류군이 없습니다.</p>'}`;
}
function vWatch() { return watchView(S.db.watch, ''); }
actions.watchTerm = (el) => { const w = refObj('watch', el.dataset.id); w.term = taxTerm(w.taxon); touch(); render(); };
actions.watchAdd = async (el) => {
  const taxon = (el.dataset.t || $('#wTaxon').value).trim(); const rank = el.dataset.t ? 'genus' : $('#wRank').value; if (!taxon) return;
  const dupe = S.db.watch.find((w) => w.taxon.toLowerCase() === taxon.toLowerCase()); if (dupe) { if (el.dataset.pid && !dupe.projectId) { dupe.projectId = el.dataset.pid; touch(); render(); return; } return toast('이미 등록되어 있습니다.', true); }
  const w = { id: uid('w'), projectId: el.dataset.pid || '', rank, taxon, term: taxTerm(taxon), lpsn: [], papers: [], seen: [], lastCheck: 0 };
  S.db.watch.push(w); touch(); render(); refreshWatch(w).then(render);
};
actions.watchDel = (el) => { if (confirm('이 분류군을 목록에서 삭제할까요?')) { S.db.watch = S.db.watch.filter((w) => w.id !== el.dataset.id); touch(); render(); } };
actions.watchSeen = (el) => { const w = refObj('watch', el.dataset.id); w.papers.forEach((p) => { p.isNew = false; }); touch(); render(); };
actions.watchRefresh = async (el) => { const w = refObj('watch', el.dataset.id); await withBusy(el, () => refreshWatch(w)); render(); };
actions.watchAI = async (el) => { const w = refObj('watch', el.dataset.id); await withBusy(el, async () => { const r = await aiTaxonSummary(w); w.aiSummary = { text: r.text, sources: r.sources, ts: Date.now() }; touch(); }); render(); };
async function refreshWatch(w) {
  try {
    const snap = await ipc('lpsn_fetch', w.rank, w.taxon); w.lpsnError = '';
    const last = (w.lpsn || [])[0];
    const same = last && JSON.stringify(last.children) === JSON.stringify(snap.children) && JSON.stringify(last.fields) === JSON.stringify(snap.fields);
    if (same) last.ts = snap.ts; else w.lpsn = [snap].concat(w.lpsn || []).slice(0, 12);
    if (!snap.children.length && !Object.keys(snap.fields).length) w.lpsnError = '페이지는 열렸으나 내용을 읽지 못했습니다. [페이지 열기]로 직접 확인하세요.';
  } catch (e) { w.lpsnError = e.message; }
  try {
    const r = await ipc('pubmed_search', w.term, Number(S.db.settings.pubYears) || 2); w.pubmedError = ''; w.pubmedCount = r.count; w.truncated = !!r.truncated;
    const first = !w.lastCheck; const seen = new Set(w.seen || []); const wasNew = new Set((w.papers || []).filter((p) => p.isNew).map((p) => p.pmid));
    w.papers = r.items.map((p) => Object.assign(p, { isNew: wasNew.has(p.pmid) || (!first && !seen.has(p.pmid)) }));
    w.seen = [...new Set([...(w.seen || []), ...r.items.map((p) => p.pmid)])].slice(-3000);
  } catch (e) { w.pubmedError = e.message; }
  w.lastCheck = Date.now(); touch();
}
// 매일 09:00 기준 자동 갱신: 마지막 확인이 가장 최근의 09:00보다 이전이면 갱신한다
function dailyBoundary() { const d = new Date(); const b = new Date(d); b.setHours(9, 0, 0, 0); if (d < b) b.setDate(b.getDate() - 1); return b.getTime(); }
let autoRunning = false;
async function autoCheck() {
  if (autoRunning || !S.db || S.db.settings.autoDaily === false) return;
  const due = S.db.watch.filter((w) => (w.lastCheck || 0) < dailyBoundary()); if (!due.length) return;
  autoRunning = true;
  try { for (const w of due) await refreshWatch(w); } finally { autoRunning = false; }
  if (!$('#modal .box')) render(); else renderSide();
  const n = newPaperCount(); if (n) toast(`분류 정보를 갱신했습니다. 확인하지 않은 신규 논문 ${n}편`);
}

// ───────────────────────── 연구실 공유
function vLab() { return vPapers() + vLabProgress(); }
function vLabProgress() {
  const st = S.db.settings; const ready = st.sharedDir && S.db.user.name;
  const mine = sharePayload();
  const members = S.lab || [];
  return `<h2 class="sect">실험 진행 상황 공유</h2><p class="sub">연구실 공유 폴더(OneDrive·NAS 등)를 지정하면, 공유에 동의한 사람의 체크리스트 진행 상황과 논문 현황이 그 폴더에 기록되어 서로 볼 수 있습니다.</p>
    <div class="grid g2"><div class="card"><h2>내 공유 설정</h2>
      <label class="f">내 이름${inp('user', '', 'name', 'placeholder="공유 시 표시될 이름"')}</label>
      <label class="f">공유 폴더<div class="row"><input class="grow" value="${esc(st.sharedDir)}" readonly placeholder="지정되지 않음"><button data-act="shareDir">폴더 선택</button></div></label>
      <label class="row"><input type="checkbox" data-act="shareConsent" ${st.shareConsent ? 'checked' : ''}> <b>내 진행 상황 공유에 동의합니다</b></label>
      <label class="row small" style="margin-top:6px"><input type="checkbox" ${bindAttr('settings', '', 'shareNames')} ${st.shareNames ? 'checked' : ''} data-rr> 프로젝트 이름과 제안 학명도 함께 공개 (끄면 균주 번호만 공개)</label>
      <label class="row small" style="margin-top:6px"><input type="checkbox" ${bindAttr('settings', '', 'sharePapers')} ${st.sharePapers !== false ? 'checked' : ''} data-rr> 내 논문 현황(제목 · 학술지 · 상태 · 날짜)도 함께 공유</label>
      <div class="info">공유되는 내용: 이름, 균주 번호, 체크리스트 항목별 상태와 진행률, 14일 이내 예정 일정, (선택 시) 논문 현황. <b>실험 결과 값, 사진, 원고, AI 대화는 공유되지 않습니다.</b> 프로젝트별로 [정보 · 균주] 탭에서 공유 대상에서 뺄 수 있고, 동의를 끄면 공유 폴더의 내 파일이 삭제됩니다.</div>
      ${st.shareConsent && !ready ? '<div class="note">이름과 공유 폴더를 모두 지정해야 공유가 시작됩니다.</div>' : ''}
      <details><summary class="small">${tEN() ? `Preview of what is shared (${mine.strains.length} strains)` : `지금 공유되는 내 정보 미리보기 (균주 ${mine.strains.length}주)`}</summary><pre class="small" style="max-height:220px;overflow:auto;background:#f6f7f9;padding:8px">${esc(JSON.stringify(mine, null, 1))}</pre></details></div>
    <div class="card"><div class="row between"><h2>구성원 진행 상황</h2><button class="sm" data-act="labRefresh">새로고침</button></div>
      ${!st.sharedDir ? `<p class="mute">${tEN() ? 'Choose a shared folder first.' : '공유 폴더를 먼저 지정하세요.'}</p>` : members.length ? members.sort((a, b) => b.updatedAt - a.updatedAt).map((m) => `<h3>${esc(m.name)} ${m.name === S.db.user.name ? '<span class="badge">나</span>' : ''} <span class="mute small">갱신 ${fmtTs(m.updatedAt)}</span></h3>
        <table class="t"><tr><th>균주</th><th style="width:30%">진행</th><th>진행 중인 항목</th><th>예정</th></tr>${(m.strains || []).map((s) => `<tr><td>${esc(s.strainId)}${s.taxon ? `<div class="small mute"><em class="tx">${esc(s.taxon)}</em></div>` : ''}${s.project ? `<div class="small mute">${esc(s.project)}</div>` : ''}</td><td>${bar(s.pct)}<span class="small mute">${s.done}/${s.total} (${s.pct}%)</span></td>
        <td class="small">${Object.entries(s.items || {}).filter(([, v]) => v === 'doing').map(([k]) => esc(shortName(ITEM[k] || { name: k }))).join(', ') || '-'}</td><td class="small">${(s.upcoming || []).slice(0, 3).map((u) => `${esc(u.date.slice(5))} ${esc(u.title)}`).join('<br>') || '-'}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">공유된 균주 없음</td></tr>'}</table>`).join('') : '<p class="mute">공유 폴더에 진행 상황 파일이 없습니다.</p>'}</div></div>`;
}
actions.shareDir = async () => { const d = await ipc('dir_choose', '연구실 공유 폴더 선택'); if (!d) return; S.db.settings.sharedDir = d; touch(); await loadLab(); render(); };
actions.shareConsent = async (el) => {
  const st = S.db.settings; st.shareConsent = el.checked; touch();
  if (!st.shareConsent && st.sharedDir && S.db.user.name) { try { await ipc('share_remove', st.sharedDir, S.db.user.name); toast('공유 폴더에서 내 진행 상황 파일을 삭제했습니다.'); } catch (e) { toast(e.message, true); } }
  else if (st.shareConsent) await writeShare();
  await loadLab(); render();
};
actions.labRefresh = async () => { await writeShare(); await loadLab(); render(); };
async function loadLab() { try { S.lab = S.db.settings.sharedDir ? await ipc('share_read', S.db.settings.sharedDir) : []; } catch (e) { S.lab = []; toast(e.message, true); } }

// ───────────────────────── 설정
function vSettings() {
  const st = S.db.settings; const a = st.ai; const c = S.cfg;
  return `<p class="sub">Taxonomy Manager ${tEN() ? 'version' : '버전'} ${esc(c.version)} · ${tEN() ? 'by' : '제작:'} EMBL Jeong Min Kim</p><div class="grid g2">
    <div class="card"><h2>데이터 저장 위치</h2><p class="small">모든 데이터(db.json), 사진·자료(attachments), 참고 PDF(refs), 자동 백업(backups, 하루 1회·최근 30개)이 이 폴더에 파일로 저장됩니다. OneDrive 폴더 안에 두면 다른 PC에서도 같은 데이터를 열 수 있습니다. 두 PC에서 동시에 열어 두고 수정하는 것은 피하세요.</p>
      <div class="row"><input class="grow" readonly value="${esc(c.dataDir)}"><button data-act="openData">폴더 열기</button><button data-act="changeData">변경</button></div>
      <h3>사용자</h3><label class="f">이름${inp('user', '', 'name', 'placeholder="예: 김정민"')}</label>
      <h3>분류 정보 · 신규 논문 자동 갱신</h3><label class="row"><input type="checkbox" ${bindAttr('settings', '', 'autoDaily')} ${st.autoDaily !== false ? 'checked' : ''}> 매일 09:00에 LPSN · PubMed 갱신 (1일 간격)</label>
      <div class="row" style="margin-top:6px">PubMed 검색 기간: 최근 <input type="number" min="1" max="10" style="width:64px" ${bindAttr('settings', '', 'pubYears')} value="${esc(st.pubYears)}"> 년</div>
      <p class="hint">프로그램이 켜져 있으면 09:00에, 꺼져 있었으면 다음 실행 때 바로 갱신합니다.</p>
      <h3>균주 정보 PPT</h3><div class="row"><button class="pri" data-act="pptImport">균주 정보 PPT 업로드 · 자동 반영</button></div>
      <div class="row" style="margin-top:6px"><button data-act="tplSave">Checklist 템플릿(.pptx) 내려받기</button></div>
      <p class="hint">템플릿의 표에 속 이름, 균주 번호, 결과를 채워 업로드하면 균주와 진행 상황이 만들어집니다. 같은 파일을 고쳐 다시 올리면 달라진 값만 반영됩니다.</p>
      <h3>실험 계획 기본 일수</h3><button data-act="tmplReset">기본값으로 되돌리기</button>
      <h3>설정 초기화</h3><button class="danger" data-act="settingsReset">설정 초기화</button><p class="hint">AI 모델, 후보 학술지, 자동 갱신, 실험 기본 일수, 공유 설정, 주요 링크를 처음 상태로 되돌립니다. 균주·일정·원고·사진 등 데이터와 데이터 폴더 위치는 지워지지 않습니다.</p></div>
    <div class="card"><h2>AI</h2>
      <label class="f">사용할 AI<select ${bindAttr('settings', '', 'ai.provider')} data-rr><option value="gemini" ${a.provider === 'gemini' ? 'selected' : ''}>Gemini (Google AI Studio)</option><option value="claude" ${a.provider === 'claude' ? 'selected' : ''}>Claude (Anthropic)</option><option value="openai" ${a.provider === 'openai' ? 'selected' : ''}>GPT (OpenAI)</option></select></label>
      ${['gemini', 'claude', 'openai'].map((pv) => `<div style="border-top:1px solid var(--line);padding-top:10px;margin-top:6px"><b>${{ gemini: 'Gemini', claude: 'Claude', openai: 'GPT (OpenAI)' }[pv]}</b> ${c.hasKey[pv] ? '<span class="badge ok">키 저장됨</span>' : '<span class="badge warn">키 없음</span>'}
        <div class="row" style="margin-top:6px"><input type="password" id="key_${pv}" class="grow" placeholder="${{ gemini: 'Google AI Studio API key', claude: 'Anthropic API key', openai: 'OpenAI API key (sk-…)' }[pv]}" autocomplete="off"><button data-act="keySave" data-p="${pv}">저장</button>${c.hasKey[pv] ? `<button class="danger" data-act="keyDel" data-p="${pv}">삭제</button>` : ''}</div>
        <div class="row" style="margin-top:6px"><span class="small mute">모델 ID</span><input class="grow" list="models_${pv}" ${bindAttr('settings', '', `ai.${pv}Model`)} value="${esc(a[pv + 'Model'])}"><datalist id="models_${pv}">${((S.ui.models || {})[pv] || []).map((m) => `<option value="${esc(m)}">`).join('')}</datalist><button class="sm" data-act="modelList" data-p="${pv}">사용 가능한 모델 조회</button></div></div>`).join('')}
      <p class="small mute">API 키는 이 PC의 사용자 프로필에만 ${c.encrypted ? 'Windows 자격 증명 보호(DPAPI)로 암호화하여' : ''} 저장되며, 데이터 폴더나 공유 폴더에는 기록되지 않습니다. 다른 PC에서는 키를 다시 입력해야 합니다.</p>
      <label class="row small"><input type="checkbox" ${bindAttr('settings', '', 'ai.useSearch')} ${a.useSearch ? 'checked' : ''}> 저널 추천에서 웹 검색을 기본으로 사용</label>
      <div class="row" style="margin-top:8px"><button data-act="aiTest">연결 테스트</button><span class="small mute">${tEN() ? 'Tokens' : '누적 토큰'} ${Number(st.tokens || 0).toLocaleString()} <a class="x" data-act="tokReset">초기화</a></span></div>
      <h3>후보 학술지 목록</h3><textarea rows="9" id="journals">${esc(st.journals.join('\n'))}</textarea><div class="row"><button class="sm" data-act="journalsSave">목록 저장</button><span class="small mute">한 줄에 하나씩</span></div></div></div>${settingsExtra()}${settingsSecurity()}`;
}
actions.openData = () => ipc('open_dataDir');
actions.changeData = async () => {
  const d = await ipc('cfg_chooseDir'); if (!d) return;
  if (!confirm(`데이터 폴더를 다음으로 바꿉니다.\n${d}\n\n그 폴더에 기존 데이터(db.json)가 있으면 그것을 열고, 없으면 현재 데이터를 그 폴더에 새로 저장합니다. 사진·자료 파일은 자동으로 옮겨지지 않으므로 attachments, refs 폴더를 직접 복사하세요.`)) return;
  await saveNow(); await ipc('cfg_setDataDir', d); S.cfg = await ipc('cfg_get');
  const r = await ipc('db_load'); if (r.db) S.db = migrate(r.db); else await saveNow();
  render(); toast('데이터 폴더를 변경했습니다.');
};
actions.keySave = async (el) => { const v = $('#key_' + el.dataset.p).value.trim(); if (!v) return toast('키를 입력하세요.', true); await ipc('cfg_setKey', el.dataset.p, v); S.cfg = await ipc('cfg_get'); render(); toast('API 키를 저장했습니다.'); };
actions.keyDel = async (el) => { await ipc('cfg_setKey', el.dataset.p, ''); S.cfg = await ipc('cfg_get'); render(); };
actions.modelList = async (el) => { await withBusy(el, async () => { S.ui.models = S.ui.models || {}; S.ui.models[el.dataset.p] = await ipc('ai_models', el.dataset.p); }); render(); toast(`모델 ${S.ui.models[el.dataset.p].length}개를 불러왔습니다. 모델 ID 칸을 클릭해 선택하세요.`); };
actions.aiTest = async (el) => { await withBusy(el, async () => { const r = await runAI({ system: 'Reply briefly.', messages: [{ role: 'user', text: 'Reply with the single word: OK' }] }); toast(`연결 성공 (${aiCfg().provider} · ${aiCfg().model}): ${r.text.trim().slice(0, 40)}`); }); };
actions.tokReset = () => { S.db.settings.tokens = 0; touch(); render(); };
actions.journalsSave = () => { const olds = S.db.watch.map((w) => taxTerm(w.taxon)); S.db.settings.journals = $('#journals').value.split('\n').map((x) => x.trim()).filter(Boolean); S.db.watch.forEach((w, i) => { if (w.term === olds[i]) { w.term = taxTerm(w.taxon); w.lastCheck = 0; } }); touch(); toast('저장했습니다. PubMed 검색식에도 반영되며 다음 갱신 때 적용됩니다.'); };
actions.tmplReset = () => { const n = Object.keys(S.db.settings.templates).length; if (!confirm(`직접 저장한 실험 계획 기본 일수${n ? ` (${n}개 항목)` : ''}를 지우고 처음 값으로 되돌릴까요?\n이미 등록된 일정은 바뀌지 않습니다.`)) return; S.db.settings.templates = {}; touch(); toast('기본값으로 되돌렸습니다.'); };

// ───────────────────────── 첫 실행 설정
function vSetup() {
  return `<div style="max-width:640px;margin:8vh auto"><div class="card"><h1>Taxonomy Manager</h1><p class="mute">제작: EMBL Jeong Min Kim</p><p>데이터를 저장할 폴더를 정합니다. 균주 정보, 체크리스트, 일정, 원고와 사진·자료가 모두 이 폴더에 파일로 저장되어 프로그램을 닫아도 유지됩니다. OneDrive 안의 폴더를 권장합니다.</p>
    <label class="f">데이터 폴더<div class="row"><input id="setupDir" class="grow" value="${esc(S.cfg.defaultDir)}"><button data-act="setupPick">폴더 선택</button></div></label>
    <p class="small mute">이미 사용하던 데이터 폴더를 선택하면 그 데이터를 그대로 엽니다.</p>
    <div class="row" style="justify-content:flex-end"><button class="pri" data-act="setupOk">시작</button></div></div></div>`;
}
actions.setupPick = async () => { const d = await ipc('cfg_chooseDir'); if (d) $('#setupDir').value = d; };
actions.setupOk = async () => { const d = $('#setupDir').value.trim(); if (!d) return; S.noSeed = true; await ipc('cfg_setDataDir', d); await boot(); };
