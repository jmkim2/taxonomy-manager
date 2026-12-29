'use strict';
// ───────────────────────── 화면 7: Introduction 초안(분류 정보 기반), 비밀번호 잠금, 데이터 완전 초기화, 관리 기능
// No built-in admin password in the public source: set one in Settings → Admin.
const ADMIN_DEFAULT = '';
async function kdf(text, salt) {
  const enc = new TextEncoder(); const key = await crypto.subtle.importKey('raw', enc.encode(text), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── Introduction 초안: 분류 정보 · 신규 논문 탭의 자료를 근거로 작성
const _pWatch = pWatch;
pWatch = function (p) {
  const g = (p.genus || '').trim();
  const mine = S.db.watch.filter((w) => w.projectId === p.id || (g && w.taxon.toLowerCase() === g.toLowerCase()));
  const nP = mine.reduce((n, w) => n + (w.papers || []).length, 0); const hasL = mine.some((w) => (w.lpsn || []).length);
  const pdfs = (S.ui.pdfs && S.ui.pdfs.pid === p.id) ? S.ui.pdfs.list : null;
  if (!pdfs) ipc('pdf_list', p.id).then((list) => { S.ui.pdfs = { pid: p.id, list, sel: list.slice(0, 5) }; if (S.route.view === 'project' && S.ui.projTab === 'watch') render(); }).catch(() => {});
  const card = `<div class="card" style="margin-bottom:16px;border:2px solid var(--accent)"><div class="row between"><h2 style="margin:0">Introduction 초안 작성</h2>
      <div class="row"><label class="small"><input type="checkbox" id="introSearch" checked> 부족한 정보는 웹 검색으로 직접 조사</label><button class="pri" data-act="introDraft" data-id="${p.id}">Introduction 초안 작성 (AI)</button></div></div>
    <ul class="kv" style="margin-top:10px"><li><b>LPSN 현황</b><span>${hasL ? '아래 기록을 사용 (명명자 · type species · validly published 종 수 · 확인일)' : '<span class="badge warn">아직 조회되지 않음</span> [지금 갱신]을 먼저 누르세요'}</span></li>
      <li><b>PubMed 논문</b><span>${tEN() ? `${nP} reference(s) available to cite` : `${nP}편의 서지 정보를 인용 후보로 사용`}</span></li>
      <li><b>근연종 논문 PDF</b><span>${(pdfs || []).length ? (tEN() ? `using ${Math.min(5, (pdfs || []).length)}: ${(pdfs || []).slice(0, 5).map(esc).join(', ')}` : `${Math.min(5, (pdfs || []).length)}개 사용: ${(pdfs || []).slice(0, 5).map(esc).join(', ')}`) : (tEN() ? 'none — add the PDF of a recent reference-strain paper and its values (quinone, fatty acids, polar lipids, G+C) are cited' : '없음 — 최신 근연종 논문 PDF를 추가하면 그 논문에 기재된 수치(quinone, 지방산, polar lipid, G+C 등)를 인용합니다')} <button class="sm" data-act="pdfAdd" data-id="${p.id}">＋ PDF</button></span></li>
      <li><b>본 연구</b><span>${esc(strainsOf(p.id).filter((s) => s.type === 'novel').map(label).join(', ') || '신종 후보 없음')} · ${tEN() ? 'isolated from' : '분리원'}: ${esc(p.isolation || (tEN() ? 'not entered (fill it in under Project & strains)' : '미입력 ([정보 · 균주]에서 입력)'))}</span></li></ul>
    ${p.drafts.intro ? `<p class="small">작성된 초안이 있습니다 (${fmtTs(p.drafts.intro.ts)}). <a class="x" data-act="introOpen" data-id="${p.id}">[저널 · 초안] 탭에서 보기</a></p>` : ''}
    <p class="hint">구성: 속의 정의와 일반 특성 → 생태적 범위 → LPSN 기준 종 수와 분리 환경 → 분리원과 관련된 생태적 역할 → 본 연구의 목적. 문헌은 PubMed 목록, 첨부 PDF, 검색으로 확인한 출처에서만 인용하며, 확인하지 못한 자리는 [REF]로 남깁니다.</p></div>`;
  return card + _pWatch(p);
};
actions.introOpen = (el) => { S.ui.projTab = 'draft'; S.ui.draftSec = 'intro'; go({ view: 'project', id: el.dataset.id }); };
actions.introDraft = async (el) => {
  const p = project(el.dataset.id); const g = (p.genus || '').trim(); const useSearch = $('#introSearch').checked;
  const mine = S.db.watch.filter((w) => w.projectId === p.id || (g && w.taxon.toLowerCase() === g.toLowerCase()));
  if (!mine.length) return toast('등록된 분류군이 없습니다. 대상 속을 입력하거나 분류군을 추가하세요.', true);
  const cut = new Date(); cut.setFullYear(cut.getFullYear() - 1);
  const taxa = mine.map((w) => { const snap = (w.lpsn || [])[0];
    const valid = snap ? snap.children.filter((c) => /validly published/i.test(c.nomenclatural) && /correct name/i.test(c.taxonomic)) : [];
    return { rank: w.rank, taxon: w.taxon, lpsnCheckedOn: snap ? iso(new Date(snap.ts)) : null, lpsnFields: snap ? snap.fields : null,
      validlyPublishedCorrectNames: snap ? valid.length : null, recentlyPublished: valid.filter((c) => pubYear(c.name) >= cut.getFullYear()).map((c) => c.name),
      childTaxa: snap ? snap.children.map((c) => c.name).slice(0, 250) : null,
      pubmed: (w.papers || []).slice(0, 80).map((x) => ({ pmid: x.pmid, authors: x.authors, title: x.title, journal: x.journal, date: x.pubdate, doi: x.doi })) }; });
  const pdfs = ((S.ui.pdfs && S.ui.pdfs.pid === p.id && S.ui.pdfs.list) || []).slice(0, 5);
  const now = new Date(); const monthYear = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  await withBusy(el, async () => {
    const r = await runAI({ json: !useSearch, useSearch, pdfs, projectId: p.id, messages: [{ role: 'user', text: `세균 신종 기재 논문의 Introduction 초안을 작성하십시오. 대상 학술지: ${p.targetJournal || '(미지정)'}
[분류 정보 — 앱이 LPSN·PubMed에서 가져온 자료(JSON)]
${JSON.stringify(taxa, null, 1)}
[본 연구]
${JSON.stringify({ genus: g, higherTaxa: p.higher || '', isolationSource: p.isolation || '', novelStrains: strainsOf(p.id).filter((s) => s.type === 'novel').map((s) => ({ strain: s.strainId, proposedName: s.taxon, isolation: s.data.isolation || '', topHit: s.data.topHit || '', reclassification: s.reclass ? s.reclassNote || 'yes' : 'no' })) }, null, 1)}
${pdfs.length ? `[첨부 PDF ${pdfs.length}개] 이 속의 최신 근연종 보고 논문입니다. 속의 일반 특성(Gram 반응, 산소 요구성, 운동성, 형태, oxidase·catalase, respiratory quinone, 주요 지방산, polar lipid, G+C 범위)과 분리 환경은 이 논문들에 기재된 내용과 수치를 우선 근거로 삼고, 해당 논문을 인용합니다.` : '[첨부 PDF 없음]'}
${useSearch ? '위 자료로 부족한 정보(속의 최초 제안 저자·연도, emendation, 일반 특성, 생태적 역할, 최근 근연종 논문의 수치)는 웹 검색으로 직접 확인하여 보충하고, 확인한 출처만 인용합니다.' : '웹 검색은 사용하지 않습니다. 위 자료에 없는 사실은 쓰지 말고 [REF] 또는 [확인 필요]로 남깁니다.'}
구성(문단 순서):
1. 속의 분류학적 위치(과·문), 최초 제안과 type species, emendation 이력, 일반 표현형·화학분류학적 특성.
2. 속의 생태적 범위와 알려진 특징(병원성·공생 등 해당하는 경우).
3. "As of ${monthYear}, …" 로 시작하는 validly published 종 수 문장(LPSN 기준)과 주요 분리 환경. 종 수는 위 JSON의 validlyPublishedCorrectNames 값을 그대로 쓰고, 값이 null이면 [LPSN 확인 필요]로 둡니다.
4. 본 연구의 분리원(${p.isolation || '미입력'})과 관련된 이 속의 생태적·대사적 역할.
5. 연구 배경과 "In the present study, …" 목적 문장(다상분류학적 접근, 신종 후보 균주 수).
규칙: 일반적 사실은 현재형, 본 연구의 수행은 과거형. 인용은 [1], [2] 번호로 하고 references에 같은 번호로 적습니다. references에는 위 PubMed 목록(pmid 포함), 첨부 PDF, 검색으로 실제 확인한 문헌만 넣고, 서지 정보를 기억에 의존해 만들지 않습니다. 근거를 확인하지 못한 문장은 본문에 [REF]로 표시합니다. 다른 논문의 문장을 그대로 옮기지 않습니다.
JSON만 출력: {"english":"Introduction 초안","korean":"한국어 번역","notes":"확인이 필요한 사실, 자료 공백, 수치의 출처","references":[{"n":1,"citation":"저자. 연도. 제목. 학술지 권: 쪽.","pmid":"있으면","basis":"PubMed 목록|첨부 PDF|웹 검색|확인 필요"}]}` }] });
    const j = parseJson(r.text); j.ts = Date.now(); j.sources = r.sources; p.drafts.intro = j; touch();
  });
  actions.introOpen({ dataset: { id: p.id } }); toast('Introduction 초안을 [저널 · 초안] 탭에 저장했습니다.');
};

// ── 비밀번호 잠금 (화면 잠금)
function vLock(msg) {
  $('#side').innerHTML = ''; S.locked = true;
  $('#main').innerHTML = `<div style="max-width:420px;margin:16vh auto"><div class="card" style="text-align:center"><div style="font-size:40px">🔒</div><h1>Taxonomy Manager</h1><p class="mute">비밀번호를 입력하세요.</p>
    <input type="password" id="lockPw" style="width:100%;text-align:center;font-size:18px" autocomplete="off" placeholder="비밀번호">${msg ? `<p style="color:var(--bad)">${esc(msg)}</p>` : ''}
    <div style="margin-top:12px"><button class="pri" data-act="unlock" style="width:100%">잠금 해제</button></div></div></div>`;
  const i = $('#lockPw'); i.focus(); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') actions.unlock(); });
}
actions.unlock = async () => { const l = S.db.settings.lock; if ((await kdf($('#lockPw').value, l.salt)) === l.hash) { S.locked = false; render(); } else vLock('비밀번호가 일치하지 않습니다.'); };
actions.lockNow = () => { closeModal(); vLock(); };
const _render7 = render;
render = function () { if (S.db && S.locked) return; _render7(); };
async function checkLockPw(id) { const l = S.db.settings.lock; return !l || (await kdf($('#' + id).value, l.salt)) === l.hash; }
actions.lockSet = async () => {
  const a = $('#lkNew').value, b = $('#lkNew2').value;
  if (S.db.settings.lock && !(await checkLockPw('lkCur'))) return toast('현재 비밀번호가 일치하지 않습니다.', true);
  if (a.length < 4) return toast('새 비밀번호는 4자 이상으로 입력하세요.', true); if (a !== b) return toast('새 비밀번호 확인이 일치하지 않습니다.', true);
  const salt = uid('k'); const had = !!S.db.settings.lock; S.db.settings.lock = { salt, hash: await kdf(a, salt) }; touch(); render(); toast(had ? '비밀번호를 변경했습니다.' : '비밀번호 잠금을 설정했습니다.');
};
actions.lockOff = async () => { if (!(await checkLockPw('lkCur'))) return toast('현재 비밀번호가 일치하지 않습니다.', true); if (!confirm('비밀번호 잠금을 해제할까요?')) return; S.db.settings.lock = null; touch(); render(); toast('잠금을 해제했습니다.'); };

// ── 데이터 완전 초기화 (2번 경고)
actions.wipeAll = async () => {
  const n = { p: S.db.projects.length, s: S.db.strains.length, e: S.db.events.length, a: S.db.strains.reduce((x, s) => x + s.attachments.length, 0) };
  if (!confirm(`[경고 1/2] 데이터 완전 초기화\n\n프로젝트 ${n.p}개, 균주 ${n.s}주, 일정 ${n.e}건, 첨부 ${n.a}개, 원고·검수·AI 대화, 분류 정보, 커맨드 노트, 모든 설정이 지워집니다.\n\n계속할까요?`)) return;
  if (!confirm('[경고 2/2] 정말로 모든 데이터를 지웁니까?\n\n초기화 후에는 프로그램 안에서 되돌릴 수 없습니다. 직전 상태의 db.json은 backups 폴더에, 첨부 파일과 참고 PDF는 _trash 폴더에 남으므로 필요하면 그 파일로 직접 복구해야 합니다.\n\n[확인]을 누르면 즉시 초기화됩니다.')) return;
  clearTimeout(saveTimer); await saveNow();
  const st = S.db.settings; if (st.shareConsent && st.sharedDir && S.db.user.name) { try { await ipc('share_remove', st.sharedDir, S.db.user.name); } catch (e) { console.warn(e); } }
  await ipc('db_wipe'); for (const k of ['gemini', 'claude', 'openai', 'smtp']) await ipc('cfg_setKey', k, '');
  S.cfg = await ipc('cfg_get'); S.db = newDb(); S.lab = []; S.ui.pdfs = null; applyTheme(); await saveNow(); go({ view: 'dash' }); toast('모든 데이터를 초기화했습니다.');
};

function settingsSecurity() {
  const st = S.db.settings; const on = !!st.lock;
  return `<div class="grid g2" style="margin-top:16px"><div class="card"><h2>비밀번호 잠금 ${on ? '<span class="badge ok">사용 중</span>' : '<span class="badge">꺼짐</span>'}</h2>
      ${on ? '<label class="f">현재 비밀번호<input type="password" id="lkCur" autocomplete="off"></label>' : ''}
      <div class="grid g2"><label class="f">${on ? '새 비밀번호' : '비밀번호'}<input type="password" id="lkNew" autocomplete="off" placeholder="4자 이상"></label><label class="f">한 번 더 입력<input type="password" id="lkNew2" autocomplete="off"></label></div>
      <div class="row"><button class="pri" data-act="lockSet">${on ? '비밀번호 변경' : '잠금 설정'}</button>${on ? '<button data-act="lockOff">잠금 해제 (끄기)</button><button data-act="lockNow">지금 잠그기</button>' : ''}</div>
      <p class="hint">설정하면 프로그램을 열 때마다 비밀번호를 묻습니다. 화면 잠금이며 데이터 폴더의 파일을 암호화하지는 않으므로, 폴더 자체의 접근 권한은 별도로 관리하세요. 비밀번호를 잊으면 프로그램 안에서는 풀 수 없습니다.</p></div>
    <div class="card"><h2>데이터 완전 초기화</h2><p>모든 프로젝트, 균주, 일정, 원고, 분류 정보, 커맨드 노트와 설정을 지우고 처음 상태로 되돌립니다.</p>
      <button class="danger" data-act="wipeAll" style="border-color:var(--bad);border-width:2px">데이터 완전 초기화</button>
      <p class="hint">두 번 확인한 뒤 실행됩니다. 직전 상태는 backups 폴더에 db-before-wipe-…json으로, 첨부 파일과 참고 PDF는 _trash 폴더로 옮겨집니다. 저장된 API 키와 메일 비밀번호도 삭제됩니다.</p></div></div>${S.admin ? adminCard() : ''}`;
}

// ── 관리 기능
let adminTaps = []; 
actions.adminTap = () => {
  const now = Date.now(); adminTaps = adminTaps.filter((t) => now - t < 3000); adminTaps.push(now);
  if (adminTaps.length < 5) return; adminTaps = [];
  if (S.admin) { S.admin = false; render(); return toast('관리자 모드를 종료했습니다.'); }
  openModal(`<h2>관리자 확인</h2><input type="password" id="admPw" style="width:100%" autocomplete="off" placeholder="관리자 코드"><div class="row" style="justify-content:flex-end;margin-top:12px"><button data-act="closeModal">취소</button><button class="pri" data-act="adminEnter">확인</button></div>`);
  const i = $('#admPw'); i.focus(); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') actions.adminEnter(); });
};
let adminFails = 0;
actions.adminEnter = async () => {
  if (adminFails >= 5) { closeModal(); return; }
  const pw = $('#admPw').value;
  const stored = S.cfg.admin || ADMIN_DEFAULT;
  let ok;
  if (!stored) { // no admin code set yet (public build): the first code entered becomes the code
    if (pw.length < 4) { closeModal(); return toast(tEN() ? 'Choose an admin code of 4 characters or more.' : '관리자 코드는 4자 이상으로 정하세요.', true); }
    await ipc('cfg_setAdmin', await kdf(pw, 'tm-admin-v1')); S.cfg.admin = await kdf(pw, 'tm-admin-v1'); ok = true;
  } else ok = (await kdf(pw, 'tm-admin-v1')) === stored;
  closeModal(); if (!ok) { adminFails++; return; }
  adminFails = 0; S.admin = true; go({ view: 'settings' }); $('#main').scrollTop = $('#main').scrollHeight; toast('관리자 모드');
};
function adminCard() {
  const d = S.db; const b = S.ui.baks;
  if (!b) ipc('bak_list').then((l) => { S.ui.baks = l; if (S.admin && S.route.view === 'settings') render(); }).catch(() => { S.ui.baks = []; });
  return `<div class="card" style="margin-top:16px;border:2px solid #d9822b"><div class="row between"><h2 style="margin:0">관리자 전용 <span class="badge new">ADMIN</span></h2><button data-act="adminExit">관리자 모드 종료</button></div>
    <div class="grid g2" style="margin-top:10px"><div>
      <h3 style="margin-top:0">진단 정보</h3><ul class="kv"><li><b>버전</b><span>${esc(S.cfg.version)}</span></li><li><b>데이터 폴더</b><span>${esc(S.cfg.dataDir)}</span></li><li><b>PC 설정 위치</b><span>${esc(S.cfg.userData)}</span></li>
        <li><b>기록 수</b><span>프로젝트 ${d.projects.length} · 균주 ${d.strains.length} · 일정 ${d.events.length} · 분류군 ${d.watch.length} · 커맨드 ${d.snippets.length}</span></li><li><b>누적 토큰</b><span>${Number(d.settings.tokens || 0).toLocaleString()}</span></li></ul>
      <h3>제작 · 저작권 표기</h3><p class="small mute">저작권 문구는 관리자 모드에서만 [화면 색상] 카드 아래에서 고칠 수 있습니다.</p>
      <h3>기본 Taxonomy 데이터</h3><button data-act="seed">내장된 균주 데이터(${window.TM_SEED ? window.TM_SEED.strains.length : 0}주) 불러오기</button><p class="small mute">일반 사용자는 빈 상태로 시작하며 이 데이터를 불러올 수 없습니다.</p>
      <h3>잠금 비밀번호 강제 해제</h3><button class="danger" data-act="adminUnlock" ${d.settings.lock ? '' : 'disabled'}>비밀번호 잠금 제거</button>
      <h3>관리자 코드 변경 (이 PC)</h3><div class="row"><input type="password" id="admNew" autocomplete="off" placeholder="새 코드 (4자 이상)"><button data-act="adminCode">변경</button>${S.cfg.admin ? '<button data-act="adminCodeReset">기본 코드로</button>' : ''}</div>
      <p class="small mute">변경한 코드는 이 PC에만 적용됩니다. 코드를 정하지 않았다면 관리자 확인 창에 처음 입력한 코드가 이 PC의 코드가 됩니다.</p></div>
    <div><h3 style="margin-top:0">데이터 내보내기 · 가져오기</h3><div class="row"><button data-act="adminExport">전체 데이터(JSON) 내보내기</button></div>
      <h3>백업에서 복원</h3>${(b || []).length ? `<div style="max-height:300px;overflow:auto"><table class="t"><tr><th>백업 파일</th><th>시각</th><th class="c">크기</th><th></th></tr>${b.map((x) => `<tr><td class="small">${esc(x.name)}</td><td class="small">${fmtTs(x.mtime)}</td><td class="c small">${Math.round(x.size / 1024)} KB</td><td><button class="sm" data-act="adminRestore" data-n="${esc(x.name)}">복원</button></td></tr>`).join('')}</table></div>` : '<p class="mute small">백업이 없습니다.</p>'}
      <p class="small mute">복원하면 현재 데이터는 backups 폴더에 db-before-restore-…json으로 보존됩니다.</p></div></div></div>`;
}
actions.adminExit = () => { S.admin = false; render(); };
actions.adminUnlock = () => { if (!S.admin || !confirm('비밀번호 잠금을 제거할까요?')) return; S.db.settings.lock = null; touch(); render(); toast('잠금을 제거했습니다.'); };
actions.adminCode = async () => { if (!S.admin) return; const v = $('#admNew').value; if (v.length < 4) return toast('4자 이상으로 입력하세요.', true); await ipc('cfg_setAdmin', await kdf(v, 'tm-admin-v1')); S.cfg = await ipc('cfg_get'); render(); toast('관리자 코드를 변경했습니다.'); };
actions.adminCodeReset = async () => { if (!S.admin) return; await ipc('cfg_setAdmin', ''); S.cfg = await ipc('cfg_get'); render(); toast('기본 코드로 되돌렸습니다.'); };
actions.adminExport = async () => { if (!S.admin) return; const f = await ipc('file_saveText', `TaxonomyManager_export_${today()}.json`, JSON.stringify(S.db, null, 1), 'json'); if (f) toast('저장했습니다: ' + f); };
actions.adminRestore = async (el) => {
  if (!S.admin || !confirm(`백업 "${el.dataset.n}"으로 되돌릴까요?\n현재 데이터는 backups 폴더에 보존됩니다.`)) return;
  clearTimeout(saveTimer); const db = await ipc('bak_restore', el.dataset.n); S.db = migrate(db); S.ui.baks = null; applyTheme(); await saveNow(); render(); toast('백업에서 복원했습니다.');
};
