'use strict';
// ───────────────────────── 화면 8: 연구실 논문 현황 (투고 · 출판 목록)
const PSTAT = [['prep', '준비 중'], ['submitted', '투고'], ['review', '심사 · 수정 중'], ['accepted', '게재 승인'], ['published', '출판']];
const PSTAT_NAME = Object.fromEntries(PSTAT);
const pBadge = (s) => `<span class="pstat ${esc(s)}">${esc(PSTAT_NAME[s] || s)}</span>`;
function vPapers() {
  const mine = (S.db.papers || []).slice().sort((a, b) => PSTAT.findIndex((x) => x[0] === b.status) - PSTAT.findIndex((x) => x[0] === a.status) || String(b.published || b.accepted || b.submitted || '').localeCompare(String(a.published || a.accepted || a.submitted || '')));
  const others = (S.lab || []).filter((m) => m.name !== S.db.user.name && (m.papers || []).length);
  const all = mine.map((x) => ({ who: S.db.user.name || '나', title: x.title, journal: x.journal, status: x.status, date: x.published || x.accepted || x.submitted || '', doi: x.doi })).concat(others.flatMap((m) => m.papers.map((x) => Object.assign({ who: m.name }, x))));
  const cnt = (st) => all.filter((x) => x.status === st).length; const yr = String(new Date().getFullYear());
  const pubYear = all.filter((x) => x.status === 'published' && String(x.date).startsWith(yr)).length;
  const e = S.ui.paperEdit;
  const form = e ? `<div class="card" style="margin-bottom:14px;border:2px solid var(--accent)"><h2>${e.id ? '논문 수정' : '논문 추가'}</h2>
    <label class="f">제목<input id="ppTitle" value="${esc(e.title || '')}" placeholder="예: Vibrio exemplum sp. nov., isolated from the phycosphere of marine algae"></label>
    <div class="grid g3"><label class="f">학술지<input id="ppJournal" list="ppJ" value="${esc(e.journal || '')}" placeholder="예: Journal of Microbiology and Biotechnology"><datalist id="ppJ">${S.db.settings.journals.map((j) => `<option value="${esc(j)}">`).join('')}</datalist></label>
      <label class="f">상태<select id="ppStatus">${PSTAT.map(([k, n]) => `<option value="${k}" ${e.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f">연결할 프로젝트 (선택)<select id="ppProj"><option value="">없음</option>${S.db.projects.map((p) => `<option value="${p.id}" ${e.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
    <div class="grid g4"><label class="f">투고일<input type="date" id="ppSub" value="${esc(e.submitted || '')}"></label><label class="f">승인일<input type="date" id="ppAcc" value="${esc(e.accepted || '')}"></label><label class="f">출판일<input type="date" id="ppPub" value="${esc(e.published || '')}"></label><label class="f">DOI (선택)<input id="ppDoi" value="${esc(e.doi || '')}" placeholder="예: 10.4014/jmb.2604.04007"></label></div>
    <div class="row" style="justify-content:flex-end"><button data-act="paperCancel">취소</button><button class="pri" data-act="paperSave" data-id="${e.id || ''}">저장</button></div></div>` : '';
  const row = (x, own) => `<tr><td>${pBadge(x.status)}</td><td><b>${esc(x.title)}</b><div class="small mute">${esc(x.journal || '')}${x.doi ? ` · <a class="x" data-act="ext" data-url="https://doi.org/${esc(String(x.doi).replace(/^https?:\/\/doi\.org\//, ''))}">${esc(x.doi)}</a>` : ''}</div></td><td class="nowrap small">${esc(x.date || '-')}</td><td class="nowrap">${own ? `<button class="sm" data-act="paperEdit" data-id="${own.id}">수정</button> <button class="sm danger" data-act="paperDel" data-id="${own.id}">삭제</button>` : `<span class="small mute">${esc(x.who)}</span>`}</td></tr>`;
  return `<h2 class="sect">논문 현황</h2>
    <div class="paperstats"><div class="ps pub"><div class="n">${cnt('published')}</div><div class="l">출판</div><div class="s">${tEN() ? `${pubYear} this year` : `올해 ${pubYear}편`}</div></div>
      <div class="ps"><div class="n">${cnt('accepted')}</div><div class="l">게재 승인</div></div><div class="ps"><div class="n">${cnt('review')}</div><div class="l">심사 · 수정 중</div></div>
      <div class="ps"><div class="n">${cnt('submitted')}</div><div class="l">투고</div></div><div class="ps"><div class="n">${cnt('prep')}</div><div class="l">준비 중</div></div></div>
    ${form}
    <div class="grid" style="grid-template-columns:1.5fr 1fr;margin-bottom:26px"><div class="card"><div class="row between"><h2 style="margin:0">내 논문</h2><button class="pri" data-act="paperNew">＋ 논문 추가</button></div>
      ${mine.length ? `<table class="t" style="margin-top:10px"><tr><th style="width:110px">상태</th><th>제목 · 학술지</th><th>날짜</th><th></th></tr>${mine.map((x) => row({ title: x.title, journal: x.journal, status: x.status, date: x.published || x.accepted || x.submitted || '', doi: x.doi }, x)).join('')}</table>` : '<p class="mute" style="margin-top:10px">아직 등록한 논문이 없습니다. 준비 중인 원고부터 적어 두면 투고 · 승인 · 출판까지의 과정을 한눈에 볼 수 있습니다.</p>'}</div>
    <div class="card"><h2>연구실 구성원의 논문</h2>${others.length ? others.map((m) => `<h3>${esc(m.name)} <span class="mute small">출판 ${m.papers.filter((x) => x.status === 'published').length} · 진행 ${m.papers.filter((x) => x.status !== 'published').length}</span></h3><table class="t">${m.papers.map((x) => row(Object.assign({ who: m.name }, x))).join('')}</table>`).join('') : `<p class="mute">${S.db.settings.sharedDir ? '공유된 논문 현황이 아직 없습니다.' : '아래에서 공유 폴더를 지정하면 구성원의 논문 현황이 여기에 모입니다.'}</p>`}</div></div>`;
}
actions.paperNew = () => { S.ui.paperEdit = { status: 'prep' }; render(); $('#ppTitle').focus(); };
actions.paperCancel = () => { S.ui.paperEdit = null; render(); };
actions.paperEdit = (el) => { S.ui.paperEdit = Object.assign({}, S.db.papers.find((x) => x.id === el.dataset.id)); render(); $('#main').scrollTop = 0; };
actions.paperDel = (el) => { const x = S.db.papers.find((y) => y.id === el.dataset.id); if (!confirm(`"${x.title}"을(를) 목록에서 삭제할까요?`)) return; S.db.papers = S.db.papers.filter((y) => y.id !== x.id); touch(); render(); };
actions.paperSave = (el) => {
  const title = $('#ppTitle').value.trim(); if (!title) return toast('제목을 입력하세요.', true);
  const dup = S.db.papers.find((x) => x.id !== el.dataset.id && x.title.trim().toLowerCase() === title.toLowerCase()); if (dup) return toast('같은 제목의 논문이 이미 있습니다.', true);
  const v = { title, journal: $('#ppJournal').value.trim(), status: $('#ppStatus').value, projectId: $('#ppProj').value, submitted: $('#ppSub').value, accepted: $('#ppAcc').value, published: $('#ppPub').value, doi: $('#ppDoi').value.trim() };
  const ex = S.db.papers.find((x) => x.id === el.dataset.id); const was = ex ? ex.status : '';
  if (ex) Object.assign(ex, v); else S.db.papers.push(Object.assign({ id: uid('pp') }, v));
  S.ui.paperEdit = null; touch(); render();
  toast(v.status === 'published' && was !== 'published' ? '출판을 축하합니다! 논문 현황에 반영했습니다.' : v.status === 'accepted' && was !== 'accepted' ? '게재 승인을 축하합니다!' : '저장했습니다.');
};
