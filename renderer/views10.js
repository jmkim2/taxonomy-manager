'use strict';
// ───────────────────────── 화면 10: Taxonomy 학술지 정보 (IF · ISSN · 링크)

// 초기값: ISSN·링크는 확인된 값, IF는 wos-journal.info(비공식)에서 가져온 값으로 JCR 연도 표기가 없음
const JOURNAL_SEED = [
  ['International Journal of Systematic and Evolutionary Microbiology (IJSEM)', 'Int J Syst Evol Microbiol', '1466-5026', '1466-5034', '2.3', '25.7', '', 'https://www.microbiologyresearch.org/content/journal/ijsem'],
  ['Systematic and Applied Microbiology', 'Syst Appl Microbiol', '0723-2020', '1618-0984', '3.2', '', '', 'https://www.sciencedirect.com/journal/systematic-and-applied-microbiology'],
  ['Journal of Microbiology', 'J Microbiol', '1225-8873', '1976-3794', '3.8', '', '', 'https://link.springer.com/journal/12275'],
  ['Journal of Microbiology and Biotechnology', 'J Microbiol Biotechnol', '1017-7825', '1738-8872', '3.4', '', '', 'https://www.jmb.or.kr'],
  ['Antonie van Leeuwenhoek', 'Antonie Van Leeuwenhoek', '0003-6072', '1572-9699', '2.0', '', '', 'https://link.springer.com/journal/10482'],
  ['Current Microbiology', 'Curr Microbiol', '0343-8651', '1432-0991', '2.8', '', '', 'https://link.springer.com/journal/284'],
  ['Archives of Microbiology', 'Arch Microbiol', '0302-8933', '1432-072X', '3.4', '', '', 'https://link.springer.com/journal/203'],
  ['Frontiers in Microbiology', 'Front Microbiol', '', '1664-302X', '5.8', '', '', 'https://www.frontiersin.org/journals/microbiology'],
].map(([name, abbr, issn, eissn, jif, pct, rank, url]) => ({ name, abbr, issn, eissn, if: jif, ifPct: pct, ifRank: rank, year: '', src: 'wos-journal.info (JCR 연도 미표기)', checked: '2026-12-29', url }));
function journalList() { if (!Array.isArray(S.db.settings.journalInfo)) S.db.settings.journalInfo = JSON.parse(JSON.stringify(JOURNAL_SEED)); return S.db.settings.journalInfo; }
const jbind = (i, k) => `data-b="journal|${i}|${k}"`;

function vJournals() {
  const js = journalList();
  const cell = (i, k, w, ph) => `<td><input ${jbind(i, k)} value="${esc(js[i][k] || '')}" style="width:${w}" placeholder="${esc(ph || '')}"></td>`;
  return `<h2 class="sect">Taxonomy 학술지 정보</h2>
    <p class="sub">투고 저널을 고를 때 쓰는 지표입니다. 칸을 눌러 직접 고칠 수 있습니다.</p>
    <div class="card"><div class="row between" style="margin-bottom:10px"><div class="row"><button class="pri" data-act="jrnLookup">AI로 IF 최신값 조회 (웹 검색)</button><button data-act="jrnAdd">＋ 학술지 추가</button><button data-act="jrnReset">기본 목록으로</button></div>
      <span class="small mute">[설정]의 후보 학술지 목록과 PubMed 검색식에도 쓰입니다</span></div>
      <div style="overflow-x:auto"><table class="t" id="jrnTbl"><tr><th style="min-width:230px">학술지</th><th class="c">IF</th><th class="c">IF 백분위</th><th class="c">IF Rank</th><th class="c">기준 연도</th><th>ISSN (print)</th><th>eISSN</th><th>링크</th><th>출처 · 확인</th><th></th></tr>
      ${js.map((j, i) => `<tr><td><b>${esc(j.name)}</b><div class="small mute">${esc(j.abbr || '')}</div></td>
        ${cell(i, 'if', '60px', '2.3')}${cell(i, 'ifPct', '66px', '25.7')}${cell(i, 'ifRank', '80px', '45/161')}${cell(i, 'year', '66px', '2025')}
        ${cell(i, 'issn', '100px', '0000-0000')}${cell(i, 'eissn', '100px', '0000-0000')}
        <td><a class="x small" data-act="ext" data-url="${esc(j.url)}">열기 ↗</a><br><input ${jbind(i, 'url')} value="${esc(j.url || '')}" style="width:150px" class="small"></td>
        <td class="small mute">${esc(j.src || '')}${j.checked ? `<br>${esc(j.checked)}` : ''}</td>
        <td><button class="sm danger" data-act="jrnDel" data-i="${i}">삭제</button></td></tr>`).join('')}</table></div>
      <div class="note" style="margin-top:10px"><b>IF 값 확인 필요.</b> Impact Factor는 Clarivate Journal Citation Reports(JCR)의 유료 자료이고 해마다 바뀝니다. 기본값은 비공식 집계 사이트(wos-journal.info)에서 가져온 것으로 <b>어느 해 JCR인지 표기가 없습니다</b>. 투고 전에는 소속 기관 JCR에서 직접 확인하고 기준 연도와 함께 적어 두세요. IF 백분위는 해당 분야에서 상위 몇 %인지, IF Rank는 분야 내 순위(예: 45/161)입니다.</div></div>`;
}
actions.jrnAdd = () => { journalList().push({ name: '새 학술지', abbr: '', issn: '', eissn: '', if: '', ifPct: '', ifRank: '', year: '', src: '직접 입력', checked: today(), url: 'https://' }); touch(); render(); };
actions.jrnDel = (el) => { const j = journalList()[Number(el.dataset.i)]; if (!confirm(`"${j.name}"을(를) 목록에서 지울까요?`)) return; journalList().splice(Number(el.dataset.i), 1); touch(); render(); };
actions.jrnReset = () => { if (!confirm('직접 고친 내용을 지우고 기본 목록으로 되돌릴까요?')) return; S.db.settings.journalInfo = JSON.parse(JSON.stringify(JOURNAL_SEED)); touch(); render(); };
actions.jrnLookup = async (el) => {
  const js = journalList();
  await withBusy(el, async () => {
    const r = await runAI({ useSearch: true, messages: [{ role: 'user', text: `다음 학술지의 가장 최근 Journal Citation Reports(JCR) 지표를 웹 검색으로 확인하십시오.
${js.map((j, i) => `${i}. ${j.name}${j.issn ? ` (ISSN ${j.issn})` : ''}`).join('\n')}
각 학술지에 대해 Journal Impact Factor, 해당 분야 백분위(JIF Percentile), 분야 내 순위(예: 45/161 in MICROBIOLOGY), 그 값이 어느 해 JCR인지, 그리고 확인한 출처를 적습니다.
규칙: 실제로 열어 확인한 출처의 값만 적습니다. 확인하지 못한 항목은 그 필드를 빈 문자열로 둡니다. 기억에 의존해 수치를 만들지 않습니다. 출처마다 값이 다르면 가장 공식적인 것(출판사 또는 Clarivate)을 택하고 src에 적습니다.
JSON만 출력: {"items":[{"i":0,"if":"2.3","ifPct":"25.7","ifRank":"45/161","year":"2025","src":"출처(사이트 이름)","note":"주의할 점"}]}` }] });
    const j = parseJson(r.text);
    S.ui.jrn = { items: j.items || [], sources: r.sources };
  });
  const { items, sources } = S.ui.jrn;
  openModal(`<h2 style="font-size:19px">IF 조회 결과</h2>${srcHtml(sources)}
    <table class="t" style="margin-top:8px"><tr><th style="width:36px"></th><th>학술지</th><th class="c">IF</th><th class="c">백분위</th><th class="c">Rank</th><th class="c">연도</th><th>출처 · 주의</th></tr>
    ${items.map((x, n) => { const j = js[x.i] || {}; const changed = String(j.if || '') !== String(x.if || '');
      return `<tr><td class="c">${x.if ? `<input type="checkbox" class="jrnSel" value="${n}" checked>` : ''}</td><td>${esc(j.name || '?')}<div class="small mute">현재 ${esc(j.if || '-')}${j.year ? ` (${esc(j.year)})` : ''}</div></td>
      <td class="c"><b>${esc(x.if || '-')}</b>${changed && x.if ? ' <span class="badge warn">변경</span>' : ''}</td><td class="c">${esc(x.ifPct || '-')}</td><td class="c">${esc(x.ifRank || '-')}</td><td class="c">${esc(x.year || '<span class="badge bad">미확인</span>')}</td><td class="small mute">${esc(x.src || '')}${x.note ? `<br>${esc(x.note)}` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="mute">확인된 값이 없습니다.</td></tr>'}</table>
    <p class="hint">검색 결과는 비공식 집계 사이트일 수 있습니다. 기준 연도가 미확인인 값은 특히 JCR에서 다시 확인하세요.</p>
    <div class="row" style="justify-content:flex-end"><button data-act="closeModal">취소</button><button class="pri" data-act="jrnApply">선택한 값 반영</button></div>`, true);
};
actions.jrnApply = () => {
  const { items } = S.ui.jrn; const js = journalList(); let n = 0;
  for (const el of $$('.jrnSel:checked')) {
    const x = items[Number(el.value)]; const j = js[x.i]; if (!j) continue;
    Object.assign(j, { if: x.if || j.if, ifPct: x.ifPct || '', ifRank: x.ifRank || '', year: x.year || '', src: x.src || 'AI 웹 검색', checked: today() }); n++;
  }
  S.ui.jrn = null; touch(); closeModal(); render(); toast(`${n}개 학술지의 IF 정보를 갱신했습니다.`);
};
