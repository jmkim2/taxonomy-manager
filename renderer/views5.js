'use strict';
// ───────────────────────── 화면 5: 커맨드 노트, 색상 테마, 이메일 알림, 중복 경고, 저작권 표시

// ── 중복 경고: 이름이 같은 프로젝트, 같은 균주 번호, 같은 분류군
function dupBanner(onlyPid) {
  const msgs = [];
  const byName = {}; S.db.projects.forEach((p) => (byName[p.name.trim().toLowerCase()] = byName[p.name.trim().toLowerCase()] || []).push(p));
  for (const list of Object.values(byName)) {
    if (list.length < 2 || (onlyPid && !list.some((p) => p.id === onlyPid))) continue;
    const sig = (p) => strainsOf(p.id).map((s) => s.strainId.trim().toLowerCase()).sort().join('|');
    const same = list.every((p) => sig(p) === sig(list[0]));
    msgs.push(tEN() ? `${list.length} projects share the name "${esc(list[0].name)}"${same ? ' — <b>their strains are identical too.</b> Delete one of them.' : ' — give them names that tell them apart.'}` : `이름이 같은 프로젝트가 ${list.length}개 있습니다: "${esc(list[0].name)}"${same ? ' — <b>균주 구성까지 완전히 같습니다.</b> 하나를 삭제하세요.' : ' — 이름을 구분되게 바꾸는 것이 좋습니다.'}`);
  }
  if (!onlyPid) {
    const byId = {}; S.db.strains.filter((s) => s.strainId.trim()).forEach((s) => (byId[s.strainId.trim().toLowerCase()] = byId[s.strainId.trim().toLowerCase()] || []).push(s));
    for (const list of Object.values(byId)) if (list.length > 1 && list.filter((s) => s.type === 'novel').length > 1) msgs.push(`균주 번호 "${esc(list[0].strainId)}"가 신종 후보로 ${list.length}번 등록되어 있습니다 (${list.map((s) => esc((project(s.projectId) || {}).name || '')).join(', ')}).`);
    const byT = {}; S.db.watch.forEach((w) => (byT[w.rank + ':' + w.taxon.trim().toLowerCase()] = byT[w.rank + ':' + w.taxon.trim().toLowerCase()] || []).push(w));
    for (const list of Object.values(byT)) if (list.length > 1) msgs.push(`분류군 "${esc(list[0].taxon)}"이 ${list.length}번 등록되어 있습니다. [분류 정보 · 신규 논문]에서 하나를 삭제하세요.`);
  }
  return msgs.length ? `<div class="note" style="font-size:13.5px"><b>중복 경고</b><br>${msgs.join('<br>')}</div>` : '';
}

// ── 커맨드 노트
const LANGS = ['bash', 'R', 'python', '기타'];
function vCmds() {
  const u = S.ui.cmd = S.ui.cmd || { q: '', lang: '', edit: null };
  const q = u.q.trim().toLowerCase();
  const list = S.db.snippets.filter((x) => (!u.lang || x.lang === u.lang) && (!q || [x.title, x.tags, x.code, x.note].join(' ').toLowerCase().includes(q)));
  const form = (x) => `<div class="card" style="margin-bottom:14px;border:2px solid var(--accent)"><h2>${x.id ? '커맨드 수정' : '새 커맨드'}</h2>
    <div class="grid g3"><label class="f">제목<input id="snTitle" value="${esc(x.title || '')}" placeholder="예: GTDB-Tk classify_wf"></label>
    <label class="f">종류<select id="snLang">${LANGS.map((l) => `<option ${x.lang === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">태그 (쉼표로 구분)<input id="snTags" value="${esc(x.tags || '')}" placeholder="예: genome, phylogeny"></label></div>
    <label class="f">명령어 · 코드<textarea id="snCode" class="code" rows="8" spellcheck="false" placeholder="예:&#10;gtdbtk classify_wf --genome_dir genomes/ --out_dir gtdbtk_out --cpus 16 -x fasta">${esc(x.code || '')}</textarea></label>
    <label class="f">메모 (선택)<textarea id="snNote" rows="2" placeholder="예: conda activate gtdbtk-2.4 먼저 실행. 출력의 gtdbtk.bac120.summary.tsv 확인">${esc(x.note || '')}</textarea></label>
    <div class="row" style="justify-content:flex-end"><button data-act="snCancel">취소</button><button class="pri" data-act="snSave" data-id="${x.id || ''}">저장</button></div></div>`;
  return `<p class="sub">Taxonomy 분석에 쓰는 Linux · R 명령어를 적어 두고 필요할 때 복사해 씁니다. 내용은 데이터 폴더에 함께 저장됩니다.</p>
    <div class="row" style="margin-bottom:14px"><button class="pri" data-act="snNew">＋ 새 커맨드</button><button data-act="snFoldAll" data-v="0">모두 접기</button><button data-act="snFoldAll" data-v="1">모두 펼치기</button><input id="snQ" value="${esc(u.q)}" placeholder="검색: 제목 · 태그 · 내용" style="width:300px">
    <a class="x ${!u.lang ? 'badge big' : ''}" data-act="snLang" data-l="">${tEN() ? 'all' : '전체'} ${S.db.snippets.length}</a>${LANGS.map((l) => `<a class="x ${u.lang === l ? 'badge big' : ''}" data-act="snLang" data-l="${l}">${l === '기타' && tEN() ? 'other' : l} ${S.db.snippets.filter((x) => x.lang === l).length}</a>`).join('')}</div>
    ${u.edit ? form(u.edit) : ''}
    ${list.map((x) => `<div class="snip ${x.open === false ? 'closed' : ''}"><div class="sh"><button class="fold sm" data-act="snFold" data-id="${x.id}" title="${x.open === false ? '펼치기' : '접기'}">${x.open === false ? '▸' : '▾'}</button><span class="badge">${esc(x.lang)}</span><b class="grow" data-act="snFold" data-id="${x.id}" style="cursor:pointer">${esc(x.title)}</b>${(x.tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => `<span class="badge novel">${esc(t)}</span>`).join('')}
      <button class="sm pri" data-act="snCopy" data-id="${x.id}">복사</button><button class="sm" data-act="snEdit" data-id="${x.id}">수정</button><button class="sm danger" data-act="snDel" data-id="${x.id}">삭제</button></div>
      ${x.open === false ? `<div class="sn fold1">${esc(x.code.split('\n')[0].slice(0, 110))}${x.code.length > 110 || x.code.includes('\n') ? ' …' : ''}</div>` : `<pre>${esc(x.code)}</pre>${x.note ? `<div class="sn">${esc(x.note)}</div>` : ''}`}</div>`).join('') || (u.edit ? '' : '<div class="card"><p class="mute">저장된 커맨드가 없습니다. [＋ 새 커맨드]로 추가하세요.</p></div>')}`;
}
document.addEventListener('input', (e) => { if (e.target.id === 'snQ') { S.ui.cmd.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#snQ'); n.focus(); n.setSelectionRange(pos, pos); } });
actions.snNew = () => { S.ui.cmd.edit = { lang: 'bash' }; render(); $('#snTitle').focus(); };
actions.snFold = (el) => { const x = S.db.snippets.find((y) => y.id === el.dataset.id); x.open = x.open === false; touch(); render(); };
actions.snFoldAll = (el) => { const v = el.dataset.v === '1'; S.db.snippets.forEach((x) => { x.open = v; }); touch(); render(); };
actions.snCancel = () => { S.ui.cmd.edit = null; render(); };
actions.snLang = (el) => { S.ui.cmd.lang = el.dataset.l; render(); };
actions.snEdit = (el) => { S.ui.cmd.edit = Object.assign({}, S.db.snippets.find((x) => x.id === el.dataset.id)); render(); $('#main').scrollTop = 0; };
actions.snSave = (el) => {
  const title = $('#snTitle').value.trim(); const code = $('#snCode').value.replace(/\s+$/, '');
  if (!title || !code) return toast('제목과 명령어를 입력하세요.', true);
  const dup = S.db.snippets.find((x) => x.id !== el.dataset.id && x.title.trim().toLowerCase() === title.toLowerCase() && x.code === code);
  if (dup) return toast('제목과 내용이 같은 커맨드가 이미 있습니다.', true);
  const v = { title, code, lang: $('#snLang').value, tags: $('#snTags').value.trim(), note: $('#snNote').value.trim(), ts: Date.now() };
  const ex = S.db.snippets.find((x) => x.id === el.dataset.id);
  if (ex) Object.assign(ex, v); else S.db.snippets.unshift(Object.assign({ id: uid('c'), open: true }, v));
  S.ui.cmd.edit = null; touch(); render(); toast('저장했습니다.');
};
actions.snDel = (el) => { const x = S.db.snippets.find((y) => y.id === el.dataset.id); if (!confirm(`"${x.title}" 커맨드를 삭제할까요?`)) return; S.db.snippets = S.db.snippets.filter((y) => y.id !== x.id); touch(); render(); };
actions.snCopy = async (el) => { await navigator.clipboard.writeText(S.db.snippets.find((x) => x.id === el.dataset.id).code); toast('클립보드에 복사했습니다.'); };

// ── 색상 테마
const THEME_KEYS = [['side', '왼쪽 메뉴 배경', '#0f172a'], ['accent', '강조색 (버튼 · 링크 · 탭)', '#2563eb'], ['topbg', '상단 경로 표시줄 배경', '#ffffff'], ['bg', '전체 바탕', '#f5f6f8'], ['panel', '카드(박스) 배경', '#ffffff'], ['phead', '프로젝트 머리띠', '#0f172a'], ['barc', '진행률 막대 · % 숫자', '#16a34a']];
const THEME_PRESETS = { '기본': {}, '바다': { side: '#0b3954', accent: '#087e8b', phead: '#0b3954', barc: '#087e8b', bg: '#eef5f6' }, '숲': { side: '#1f3d2b', accent: '#2f6f4e', phead: '#1f3d2b', barc: '#c26a00', bg: '#f1f5ef' }, '자주': { side: '#2d1e4f', accent: '#6741a8', phead: '#2d1e4f', barc: '#1d7a4f', bg: '#f5f3f9' }, '따뜻한 회색': { side: '#3a3632', accent: '#a04a1c', phead: '#3a3632', barc: '#1d7a4f', bg: '#f6f3ee', panel: '#fffdf9', topbg: '#fffdf9' } };
function applyTheme() {
  const t = (S.db && S.db.settings.theme) || {}; const r = document.documentElement.style;
  for (const [k] of THEME_KEYS) { if (t[k]) r.setProperty('--' + k, t[k]); else r.removeProperty('--' + k); }
  if (t.accent) r.setProperty('--accent-soft', `color-mix(in srgb, ${t.accent} 12%, white)`); else r.removeProperty('--accent-soft');
}
document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.theme; if (!k) return; S.db.settings.theme[k] = e.target.value; applyTheme(); touch(); });
actions.themePreset = (el) => { S.db.settings.theme = Object.assign({}, THEME_PRESETS[el.dataset.p]); applyTheme(); touch(); render(); };

// ── 이메일 알림
function mailBody() {
  const d = dueEvents(); const t = today();
  const next = S.db.events.filter((e) => !e.done && strain(e.strainId) && e.date > t && e.date <= addDays(t, 3));
  const fmt = (arr) => arr.sort((a, b) => a.date.localeCompare(b.date)).map((e) => `  - ${e.date}  ${label(strain(e.strainId))}  ${e.title}`).join('\n') || '  (없음)';
  return { n: d.late.length + d.now.length, subject: `[Taxonomy Manager] ${t} 실험 알림 — 오늘 ${d.now.length}건, 지연 ${d.late.length}건`,
    text: `${S.db.user.name ? S.db.user.name + '님, ' : ''}${t} 실험 일정입니다.\n\n■ 지연된 확인 (${d.late.length})\n${fmt(d.late)}\n\n■ 오늘 (${d.now.length})\n${fmt(d.now)}\n\n■ 3일 이내 (${next.length})\n${fmt(next)}\n\n— Taxonomy Manager` };
}
async function sendMail(force) {
  const m = S.db.settings.mail; const b = mailBody();
  if (!force && !b.n) return false;
  await ipc('mail_send', { host: m.host.trim(), port: m.port, user: m.user.trim(), to: m.to.trim(), subject: b.subject, text: b.text });
  return true;
}
async function mailTick() { // 매일 09:00 이후 하루 한 번
  const m = S.db && S.db.settings.mail; if (!m || !m.daily || !m.to || !m.host) return;
  const now = new Date(); if (now.getHours() < 9 || m.lastDay === today()) return;
  m.lastDay = today(); touch();
  try { if (await sendMail(false)) toast('오늘 실험 알림 메일을 보냈습니다.'); } catch (e) { toast('알림 메일 발송 실패: ' + e.message, true); }
}
actions.mailTest = async (el) => { await withBusy(el, async () => { await sendMail(true); }); toast(`${S.db.settings.mail.to} 로 보냈습니다. 받은편지함(스팸함 포함)을 확인하세요.`); };
actions.mailPass = async () => { const v = $('#smtpPass').value; if (!v) return toast('비밀번호를 입력하세요.', true); await ipc('cfg_setKey', 'smtp', v); S.cfg = await ipc('cfg_get'); render(); toast('저장했습니다.'); };
actions.mailto = () => { const b = mailBody(); location.href = `mailto:${encodeURIComponent(S.db.settings.mail.to || '')}?subject=${encodeURIComponent(b.subject)}&body=${encodeURIComponent(b.text)}`; };
actions.tplSave = async () => { const f = await ipc('tpl_save'); if (f) toast('템플릿을 저장했습니다: ' + f); };

// ── 설정 화면에 추가되는 카드
function settingsExtra() {
  const st = S.db.settings; const t = st.theme; const m = st.mail;
  return `<div class="grid g2" style="margin-top:16px"><div class="card"><h2>실험 알림 이메일</h2><p class="small">지연된 확인과 오늘 일정을 메일로 보냅니다. 본인 메일 계정의 SMTP 정보가 필요합니다.</p>
      <label class="f">받는 주소${inp('settings', '', 'mail.to', 'placeholder="예: name@cau.ac.kr"')}</label>
      <div class="grid g2"><label class="f">SMTP 서버${inp('settings', '', 'mail.host', 'placeholder="예: smtp.gmail.com / smtp.naver.com"')}</label><label class="f">포트<input type="number" ${bindAttr('settings', '', 'mail.port')} value="${esc(m.port)}" placeholder="587 또는 465"></label></div>
      <label class="f">계정 (보내는 주소)${inp('settings', '', 'mail.user', 'placeholder="예: name@gmail.com"')}</label>
      <div class="f">비밀번호 ${S.cfg.hasKey.smtp ? '<span class="badge ok">저장됨</span>' : '<span class="badge warn">없음</span>'}<div class="row" style="margin-top:3px"><input type="password" id="smtpPass" class="grow" autocomplete="off" placeholder="메일 서비스의 앱 비밀번호"><button data-act="mailPass">저장</button></div></div>
      <label class="row"><input type="checkbox" ${bindAttr('settings', '', 'mail.daily')} ${m.daily ? 'checked' : ''}> 매일 09:00에 자동 발송 (지연 · 오늘 일정이 있을 때만)</label>
      <div class="row" style="margin-top:8px"><button class="pri" data-act="mailTest">지금 테스트 발송</button><button data-act="mailto">메일 앱으로 오늘 일정 열기</button></div>
      <p class="hint">Gmail · Naver는 2단계 인증 후 발급하는 "앱 비밀번호"를 써야 합니다. 비밀번호는 API 키와 같은 방식으로 이 PC에만 암호화해 저장됩니다. 자동 발송은 프로그램이 켜져 있을 때만 동작하며, 09:00에 꺼져 있었으면 그날 처음 실행할 때 보냅니다. SMTP 설정 없이 쓰려면 [메일 앱으로 오늘 일정 열기]를 누르세요.</p></div>
    <div class="card"><h2>화면 색상</h2><div class="row" style="margin-bottom:8px"><span class="small mute">미리 만든 조합:</span>${Object.keys(THEME_PRESETS).map((p) => `<button class="sm" data-act="themePreset" data-p="${p}">${p}</button>`).join('')}</div>
      ${THEME_KEYS.map(([k, n, def]) => `<div class="swatch"><input type="color" data-theme="${k}" value="${esc(t[k] || def)}"><span>${n}</span></div>`).join('')}
      <p class="hint">색을 고르면 바로 적용됩니다. [기본]을 누르면 처음 색으로 돌아갑니다. 메뉴 배경과 머리띠는 흰 글씨가 놓이므로 어두운 색을 권장합니다.</p>
      <h3>저작권 표시 (왼쪽 메뉴 하단에 작게 표시)</h3><input style="width:100%" ${S.admin ? bindAttr('settings', '', 'copyright') + ' data-rr' : 'readonly'} value="${esc(st.copyright)}"></div></div>`;
}
