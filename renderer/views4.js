'use strict';
// ───────────────────────── 화면 4: 프로젝트별 분류 정보, 주요 링크, 도움말, 설정 초기화

// 프로젝트의 분류군(속)에 연결된 분류 정보 · 신규 논문
function pWatch(p) {
  const g = (p.genus || '').trim();
  const mine = () => S.db.watch.filter((w) => w.projectId === p.id || (g && w.taxon.toLowerCase() === g.toLowerCase()));
  if (g && !mine().length) { // 대상 속이 있으면 자동 등록 후 조회
    const w = { id: uid('w'), projectId: p.id, rank: 'genus', taxon: g, term: taxTerm(g), lpsn: [], papers: [], seen: [], lastCheck: 0 };
    S.db.watch.push(w); touch();
    if (!S.cfg.smoke) refreshWatch(w).then(() => { if (S.route.view === 'project' && S.ui.projTab === 'watch') render(); });
  }
  const note = g ? '' : '<div class="note">이 프로젝트에는 대상 속(Genus)이 지정되지 않았습니다. [정보 · 균주] 탭에서 속을 입력하면 자동으로 등록되고, 아래에서 분류군을 직접 추가할 수도 있습니다 (예: top-hit 균주가 속한 속이나 과).</div>';
  return note + watchView(mine(), p.id);
}

// ───────────────────────── 주요 링크
const DEFAULT_LINKS = [
  ['분류 · 명명', 'LPSN', 'https://lpsn.dsmz.de', '정식 발표 학명, type strain, 명명 상태'],
  ['분류 · 명명', 'EzBioCloud', 'https://www.ezbiocloud.net', '16S rRNA 기반 동정, top-hit 확인'],
  ['분류 · 명명', 'GTDB', 'https://gtdb.ecogenomic.org', '유전체 기반 분류 체계'],
  ['분류 · 명명', 'BacDive', 'https://bacdive.dsmz.de', '균주별 표현형 · 배양 정보'],
  ['서열 · 문헌', 'NCBI Submission Portal', 'https://submit.ncbi.nlm.nih.gov', '16S rRNA · genome GenBank 등록'],
  ['서열 · 문헌', 'NCBI BLAST', 'https://blast.ncbi.nlm.nih.gov', ''],
  ['서열 · 문헌', 'PubMed', 'https://pubmed.ncbi.nlm.nih.gov', ''],
  ['유전체 분석', 'TYGS', 'https://tygs.dsmz.de', '유전체 기반 계통 · dDDH'],
  ['유전체 분석', 'GGDC', 'https://ggdc.dsmz.de', 'digital DDH 계산'],
  ['유전체 분석', 'IMNGS', 'https://www.imngs.org', '16S 기반 환경 분포 분석'],
  ['유전체 분석', 'BlastKOALA (KEGG)', 'https://www.kegg.jp/blastkoala/', 'KEGG Orthology 기능 주석'],
  ['유전체 분석', 'dbCAN', 'https://bcb.unl.edu/dbCAN2/', 'CAZyme 주석'],
  ['유전체 분석', 'antiSMASH', 'https://antismash.secondarymetabolites.org', '이차대사산물 BGC 예측'],
  ['균주 기탁', 'KACC', 'https://genebank.rda.go.kr', '농업유전자원센터'],
  ['균주 기탁', 'KCTC', 'https://kctc.kribb.re.kr', '생물자원센터'],
  ['균주 기탁', 'JCM', 'https://jcm.brc.riken.jp', 'Japan Collection of Microorganisms'],
  ['균주 기탁', 'DSMZ', 'https://www.dsmz.de', 'German Collection of Microorganisms and Cell Cultures'],
  ['학술지', 'IJSEM', 'https://www.microbiologyresearch.org/content/journal/ijsem', ''],
  ['학술지', 'Systematic and Applied Microbiology', 'https://www.sciencedirect.com/journal/systematic-and-applied-microbiology', ''],
  ['학술지', 'Journal of Microbiology', 'https://www.jmicrobiol.or.kr', ''],
  ['학술지', 'Journal of Microbiology and Biotechnology', 'https://www.jmb.or.kr', ''],
  ['학술지', 'Antonie van Leeuwenhoek', 'https://link.springer.com/journal/10482', ''],
].map(([cat, name, url, memo]) => ({ cat, name, url, memo }));
function linkList() { if (!Array.isArray(S.db.settings.links)) S.db.settings.links = JSON.parse(JSON.stringify(DEFAULT_LINKS)); return S.db.settings.links; }
function vLinks() {
  const links = linkList(); const cats = [...new Set(links.map((l) => l.cat || '기타'))];
  return vJournals() + `<h2 class="sect" style="margin-top:26px">사이트 링크</h2><p class="sub">자주 쓰는 사이트 모음입니다. 이름을 누르면 기본 브라우저에서 열립니다. 주소가 바뀌었거나 연구실에서 쓰는 사이트가 따로 있으면 아래에서 추가·삭제하세요.</p>
    <div class="grid g2">${cats.map((c) => `<div class="card"><h2>${esc(c === '기타' && tEN() ? 'Other' : c)}</h2><ul class="plain">${links.map((l, i) => ({ l, i })).filter(({ l }) => (l.cat || '기타') === c).map(({ l, i }) => `<li class="row between"><span><a class="x linkname" data-act="ext" data-url="${esc(l.url)}">${esc(l.name)} ↗</a>${l.memo ? `<div class="small mute">${esc(l.memo)}</div>` : ''}<div class="small mute">${esc(l.url)}</div></span><button class="sm danger" data-act="linkDel" data-i="${i}">삭제</button></li>`).join('')}</ul></div>`).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>링크 추가</h2><div class="grid g4"><label class="f">분류<input id="lkCat" list="lkCats" placeholder="예: 유전체 분석"><datalist id="lkCats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label><label class="f">이름<input id="lkName" placeholder="예: CheckM2"></label><label class="f">주소 (https://)<input id="lkUrl" placeholder="예: https://github.com/chklovski/CheckM2"></label><label class="f">설명 (선택)<input id="lkMemo" placeholder="예: 유전체 completeness · contamination"></label></div>
    <div class="row"><button class="pri" data-act="linkAdd">추가</button><button data-act="linkReset">기본 목록으로 되돌리기</button></div></div>`;
}
actions.linkAdd = () => {
  const name = $('#lkName').value.trim(); const url = $('#lkUrl').value.trim();
  if (!name || !/^https:\/\/\S+$/i.test(url)) return toast('이름과 https:// 로 시작하는 주소를 입력하세요.', true);
  linkList().push({ cat: $('#lkCat').value.trim() || '기타', name, url, memo: $('#lkMemo').value.trim() }); touch(); render();
};
actions.linkDel = (el) => { const l = linkList()[Number(el.dataset.i)]; if (!confirm(`"${l.name}" 링크를 삭제할까요?`)) return; linkList().splice(Number(el.dataset.i), 1); touch(); render(); };
actions.linkReset = () => { if (!confirm('직접 추가·삭제한 내용을 지우고 기본 링크 목록으로 되돌릴까요?')) return; S.db.settings.links = JSON.parse(JSON.stringify(DEFAULT_LINKS)); touch(); render(); };

// ───────────────────────── 설정 초기화
actions.settingsReset = async () => {
  if (!confirm('설정을 처음 상태로 되돌립니다.\n\n초기화: 화면 색상, 이메일 알림(SMTP 비밀번호 포함), AI 종류·모델 ID, 후보 학술지 목록, 자동 갱신·검색 기간, 실험 계획 기본 일수, 연구실 공유 설정(동의 해제), 주요 링크, 누적 토큰\n유지: 균주·일정·원고·사진 등 모든 데이터, 데이터 폴더 위치, 사용자 이름\n\n계속할까요?')) return;
  const st = S.db.settings;
  if (st.shareConsent && st.sharedDir && S.db.user.name) { try { await ipc('share_remove', st.sharedDir, S.db.user.name); } catch (e) { console.warn(e); } }
  const keep = { lock: st.lock, copyright: st.copyright }; S.db.settings = Object.assign(newDb().settings, keep); S.lab = []; applyTheme(); await ipc('cfg_setKey', 'smtp', ''); S.cfg = await ipc('cfg_get');
  if ((S.cfg.hasKey.gemini || S.cfg.hasKey.claude || S.cfg.hasKey.openai) && confirm('이 PC에 저장된 API 키도 삭제할까요?\n[취소]를 누르면 키는 그대로 둡니다.')) { await ipc('cfg_setKey', 'gemini', ''); await ipc('cfg_setKey', 'claude', ''); await ipc('cfg_setKey', 'openai', ''); S.cfg = await ipc('cfg_get'); }
  touch(); render(); toast('설정을 초기화했습니다.');
};

// ───────────────────────── 메뉴별 도움말
const HELP = {
  dash: ['대시보드', [
    ['무엇을 보는 화면인가', '오늘 확인해야 할 실험, 지연된 확인, 7일 이내 예정, 프로젝트별 균주 진행률을 한 화면에 모아 보여 줍니다.'],
    ['＋ 실험 추가', '프로젝트 → 균주(여러 개 가능) → 실험 항목 → 시작일 순서로 고르고 [등록]을 누릅니다. 결과 확인일은 항목별 기본 일수로 자동 채워지며 고칠 수 있습니다. 예: Anaerobic growth는 7, 14, 21일.'],
    ['균주 정보 PPT 업로드', 'Checklist 표가 들어 있는 PPT(.pptx)를 고르면 새 균주와 달라진 값을 미리 보여 줍니다. 체크한 것만 반영됩니다.'],
    ['연구노트 사진 인식', 'AI 키가 필요합니다. 사진에서 읽은 균주·항목·날짜·결과를 표로 제안하며, 확인 후 반영합니다. 손글씨는 잘못 읽힐 수 있으니 노트와 대조하세요.'],
    ['일정 체크박스', '확인을 마친 일정은 체크하면 목록에서 빠집니다. 균주 이름을 누르면 해당 균주의 체크리스트로 이동합니다.'],
    ['진행률 카드', '균주마다 큰 숫자가 완료율이고, 아래 작은 칸들이 체크리스트 항목입니다(초록 완료, 노랑 진행 중, 회색 미시작, 점선 해당 없음). 칸에 마우스를 올리면 항목 이름과 상태가 보입니다.'],
    ['Reclassification', '재분류 제안이 포함되는 균주에 체크하고 내용을 적습니다(예: Genus A → Genus B comb. nov.). AI 검수와 저널 추천에 전달됩니다.'],
  ]],
  projects: ['프로젝트 · 균주', [
    ['프로젝트란', '논문 한 편에 함께 들어갈 신종 후보 균주와 근연종(reference)의 묶음입니다. 카드를 누르면 열립니다.'],
    ['만들기', '[＋ 프로젝트]로 빈 프로젝트를 만들거나 [균주 정보 PPT 업로드]로 자동 생성합니다.'],
    ['삭제', '카드의 [삭제] 또는 프로젝트 안의 [프로젝트 삭제]를 누릅니다. 소속 균주와 일정이 함께 지워지며, 첨부 파일은 데이터 폴더에 남습니다. 전날까지의 내용은 backups 폴더의 자동 백업에서 되찾을 수 있습니다.'],
  ]],
  'project:matrix': ['현황표', [
    ['보는 법', '행은 Checklist 항목, 열은 신종 후보 균주입니다. PPT의 균주 정보 표와 같은 구성입니다.'],
    ['상태 바꾸기', '칸의 점을 누를 때마다 미시작 → 진행 중 → 완료 → 해당 없음으로 바뀝니다. "해당 없음"은 진행률 계산에서 빠집니다.'],
    ['값 고치기', '칸에 보이는 값은 균주의 [데이터] 탭에서 입력한 값입니다. 균주 이름을 누르면 이동합니다.'],
  ]],
  'project:info': ['정보 · 균주', [
    ['프로젝트 정보', '대상 속(예: Vibrio)을 입력하면 [분류 정보 · 신규 논문] 탭에 자동 등록됩니다. 대상 학술지는 초안 작성과 저널 추천에 쓰입니다.'],
    ['균주 추가', '[＋ 신종 후보]는 직접 실험하는 균주, [＋ 근연종]은 비교용 type strain입니다. 균주 번호 예: AB12-3, 학명 예: Vibrio exemplum.'],
    ['공유 제외', '"연구실 공유에 포함" 체크를 끄면 이 프로젝트는 공유되지 않습니다.'],
  ]],
  'project:watch': ['분류 정보 · 신규 논문 (프로젝트)', [
    ['자동 등록', '프로젝트의 대상 속이 자동으로 등록되어 LPSN과 PubMed를 조회합니다. 근연 속이나 과를 더 보려면 위 입력란에서 추가합니다.'],
    ['기준 날짜 변동 안내', '기준 날짜를 정하면 그 날짜의 기록과 현재를 비교해 validly published · correct name 목록이 바뀐 경우 빨간 상자로 알리고, 해당 분류군 줄을 빨갛게 표시합니다. 기준 날짜 이전의 기록이 없으면 현재 상태를 기준으로 저장합니다.'],
    ['LPSN', '초록 상자의 숫자는 validly published · correct name 인 하위 분류군 수입니다. 굵은 이름은 최근 1년 내(연도 기준) validly published 된 분류군입니다. 이전 확인 이후 추가·삭제된 이름은 노란 상자에 표시됩니다.'],
    ['Introduction 초안', '위쪽 [Introduction 초안 작성]은 이 탭의 LPSN 현황과 PubMed 논문 목록을 근거로 서론을 씁니다. 근연종 논문 PDF를 [저널 · 초안] 탭에 등록해 두면 그 논문의 수치를 인용합니다. 결과는 [저널 · 초안] 탭의 Introduction에 저장됩니다.'],
    ['PubMed', '속 이름과 신종·재분류·emendation 관련 표현을 함께 검색합니다. NEW는 지난 확인 이후 새로 나타난 논문이며 [모두 확인]으로 지웁니다. 검색식은 직접 고칠 수 있습니다.'],
    ['갱신 시각', '매일 09:00에 자동 갱신하며 [지금 갱신]으로 바로 조회할 수 있습니다.'],
  ]],
  'project:compare': ['비교 데이터', [
    ['입력', '버튼을 누를 때마다 na(자료 없음) → + → w(weak) → – 순으로 바뀝니다. 균주 사이에 결과가 다른 항목은 Diff로 표시됩니다.'],
    ['지방산', '[＋ 지방산 행]으로 행을 만들고 이름(예: C16:0, Summed feature 3)과 균주별 %를 입력합니다. 미검출은 "-", 흔적량은 "tr". Major 기준(기본 5%)을 넘으면 굵게 표시됩니다.'],
    ['주의', '입력하지 않은 칸은 na로 남아 표에도 na로 나옵니다. 근연종 값은 [논문용 표] 탭에서 보고 논문 PDF로부터 추출해 채울 수 있습니다.'],
  ]],
  'project:pub': ['논문용 표', [
    ['무엇을 만드나', '"Table 2. Differential phenotypic characteristics between strains A and B and their closely related type strains of the genus C." 형식의 표와 각주를 만듭니다. 결과가 같은 항목은 한 행으로 묶고, 모든 균주에 공통인 특성은 각주 문장으로 옮깁니다.'],
    ['① 균주와 출처', '신종 후보의 값은 직접 실험한 결과를 [데이터]와 [비교 데이터]에 입력합니다. 근연종은 [정보 · 균주]에서 추가한 뒤 [논문 PDF에서 추출 (AI)]로 보고 논문의 수치를 가져옵니다. 추출 결과는 원문 구절·위치와 함께 표로 제시되며 고른 값만 반영됩니다. "빈 칸" 숫자는 표에 na로 남는 항목 수입니다.'],
    ['인용 표기', '근연종마다 원고의 참고문헌 번호(예: [3])를 입력하면 Taxa 각주에 붙습니다.'],
    ['② 별표(*) 각주', '"같은 조건으로 직접 수행" 체크는 근연종까지 함께 시험했을 때만 켭니다. 문헌에서 가져온 값이 섞여 있으면 경고가 표시됩니다.'],
    ['Word로 옮기기', '[Table 복사]를 누른 뒤 Word에 붙여넣습니다. 표의 값과 각주 문장은 투고 전에 원자료와 대조하세요.'],
  ]],
  'project:ms': ['원고 · 검수', [
    ['원고 넣기', '[Word(.docx) · 텍스트 불러오기]로 파일을 읽거나 직접 붙여넣습니다. 원본 파일은 바뀌지 않습니다.'],
    ['규칙 검사', 'AI 없이 균주 번호, accession, 기탁번호, 생장 범위, G+C가 원고에 있는지 대조하고, 표기 오류와 Fig./Table/인용 번호 누락을 찾습니다.'],
    ['AI 검수', '데이터와 원고의 불일치, 논리적 비약, 누락을 찾습니다. API 키가 필요합니다.'],
    ['결과 처리', '확인한 항목은 [확인 완료]로 닫습니다. 두 검사 모두 틀릴 수 있으니 각 지적을 직접 확인하세요.'],
  ]],
  'project:chat': ['AI 토론', [
    ['사용법', '이 프로젝트의 데이터(와 원고)가 매 질문에 함께 전달됩니다. 예: "근연종 대비 감별 특성 문단의 약점은?"'],
    ['옵션', '"원고 포함"을 끄면 데이터만 전달되어 토큰이 줄어듭니다. "웹 검색 사용"을 켜면 최신 문헌을 찾아 출처와 함께 답합니다.'],
  ]],
  'project:draft': ['저널 · 초안', [
    ['저널 추천', '원고와 데이터를 근거로 [설정]의 후보 학술지 중 적합한 곳을 제안합니다. [선택]을 누르면 대상 학술지로 지정됩니다.'],
    ['참고 PDF', '대상 학술지에 실린 논문 PDF를 등록하면 초안의 구성과 표기를 그 논문에 맞춥니다(최대 5개 권장).'],
    ['섹션별 초안', '섹션을 고르고 [초안 작성]을 누릅니다. 데이터에 없는 값은 [데이터 필요], 문헌 자리는 [REF]로 표시됩니다. 작성된 초안은 Word용 파일로 저장할 수 있습니다.'],
  ]],
  'strain:data': ['균주 — 데이터', [
    ['입력 형식', '각 칸의 회색 글씨가 입력 예시입니다. 범위는 "10–30 (25)"처럼 범위 뒤 괄호에 최적값을 적습니다.'],
    ['어디에 쓰이나', '현황표, 논문용 표, 규칙 검사, AI 검수·초안에 그대로 쓰입니다. Hydrolysis·API 20NE·지방산은 프로젝트의 [비교 데이터]에서 입력합니다.'],
  ]],
  'project:geno': ['유전체 분석 (PhycoInteract)', [
    ['연동 방법', '리눅스에서 PhycoInteract를 실행해 만든 결과 폴더(phycointeract_out)를 [PhycoInteract 결과 폴더 불러오기]로 고르면, 결과의 게놈을 프로젝트의 균주에 한 번에 연결합니다. 속(genus) 단위로 신종 후보와 근연종을 함께 돌린 결과를 그대로 쓰면 되고, 이름이 비슷하면 자동으로 골라 둡니다.'],
    ['실행 커맨드', '[실행 커맨드 보기]에서 이 프로젝트에 맞춘 명령을 복사하거나 커맨드 노트에 저장할 수 있습니다.'],
    ['무엇을 보여 주나', '맨 위 표는 모든 균주의 범주별 검출 유전자 수를 비교합니다. 아래에서 균주를 고르면 그 균주의 기능별 완성도(core 유전자 검출 수 / 전체), 유전자별 상태와 locus tag, 완전한 KEGG 모듈을 봅니다.'],
    ['원고에 쓰기', '[이 결과로 본문 단락 작성 (AI)]을 누르면 비타민 · 질소 대사 · 생장 조절 물질 · 철 획득 · 다당류 분해 · 정착 · 병원성 순으로 Results 단락 초안을 써서 [저널 · 초안] 탭에 저장합니다. [프로젝트 비교표]는 균주 간 기능 완성도 표를 만들어 Word로 복사합니다.'],
    ['주의', '모든 값은 서열 유사도에 근거한 후보 상동유전자입니다. 기능이 확인된 것이 아니므로 원고에서는 "유전자를 가진다 / 유전적 잠재력이 있다" 수준으로 서술하세요.'],
  ]],
  'strain:check': ['균주 — 체크리스트 · 일정', [
    ['실험 시작', '[▶ 오늘 시작]은 오늘 날짜로 시작하고 결과 확인일을 자동 등록합니다. 날짜를 지정하려면 [＋ 실험 추가], 여러 항목을 한 번에 잡으려면 [여러 항목 일괄 계획]을 씁니다.'],
    ['확인 일정', '확인일 칩의 체크박스로 완료 표시, ×로 삭제, +로 추가합니다. 지연된 확인은 빨간색으로 보입니다.'],
    ['완료 처리', '결과를 오른쪽 칸에 적고 상태를 "완료"로 바꾸면 진행률에 반영됩니다. 기본 배양 기간(N)은 확인일 계산에 쓰입니다.'],
  ]],
  'strain:att': ['균주 — 사진 · 자료', [
    ['올리기', '파일을 끌어다 놓거나, 캡처한 이미지를 Ctrl+V로 붙여넣거나, [파일 선택]을 누릅니다. 파일은 데이터 폴더의 attachments에 복사됩니다.'],
    ['정리', '분류(Colony, TEM, API 20NE 등), 체크리스트 항목, 날짜, 설명을 달 수 있습니다. 위의 분류 이름을 누르면 걸러 봅니다.'],
    ['삭제', '삭제한 파일은 데이터 폴더의 _trash로 옮겨집니다.'],
  ]],
  cal: ['실험 일정', [
    ['달력', '회색은 시작, 파란색은 결과 확인, 빨간색은 지연된 확인입니다.'],
    ['일정 고치기', '일정을 누르면 완료 표시, 날짜 변경, 삭제를 할 수 있습니다.'],
    ['추가', '[＋ 실험 추가]로 균주·항목·시작일을 골라 등록합니다.'],
  ]],
  watch: ['분류 정보 · 신규 논문 (전체)', [
    ['구성', '모든 프로젝트에 등록된 분류군을 한 화면에 모아 봅니다. 프로젝트 이름을 누르면 그 프로젝트의 탭으로 이동합니다.'],
    ['LPSN · PubMed', '보는 법은 프로젝트 안의 같은 탭과 같습니다. 매일 09:00에 자동 갱신됩니다.'],
    ['AI 현황 요약', '웹 검색으로 해당 분류군의 최근 신종·재분류를 정리합니다. API 키가 필요하며 출처를 직접 확인하세요.'],
  ]],
  lab: ['연구실 공유', [
    ['논문 현황', '[＋ 논문 추가]로 준비 중·투고·심사·승인·출판 단계의 논문을 기록합니다. 상태를 바꾸면 위의 집계가 갱신되고, 공유에 동의한 경우 구성원 모두의 논문 현황이 함께 보입니다.'],
    ['시작하기', '이름을 입력하고, 연구실이 함께 쓰는 폴더(OneDrive·NAS)를 지정한 뒤 "공유에 동의"를 켭니다. 구성원 모두 같은 폴더를 지정해야 합니다.'],
    ['공유되는 것', '이름, 균주 번호, 체크리스트 상태와 진행률, 14일 이내 일정만 공유됩니다. 결과 값·사진·원고는 공유되지 않습니다.'],
    ['중단', '동의를 끄면 공유 폴더의 내 파일이 삭제됩니다.'],
  ]],
  cmds: ['커맨드 노트', [
    ['추가', '[＋ 새 커맨드]를 누르고 제목, 종류(bash · R · python), 태그, 명령어를 적어 저장합니다. 여러 줄도 그대로 보관됩니다.'],
    ['찾기 · 쓰기', '검색창에 제목·태그·내용 일부를 입력하거나 종류를 눌러 걸러 봅니다. [복사]를 누르면 명령어가 클립보드에 들어갑니다.'],
    ['접기', '제목이나 ▾ 단추를 누르면 접히고, [모두 접기] · [모두 펼치기]로 한 번에 바꿀 수 있습니다. 접힘 상태도 저장됩니다.'],
    ['저장 위치', '데이터 폴더의 db.json에 함께 저장되어 다른 PC에서도 보입니다. 연구실 공유에는 포함되지 않습니다.'],
  ]],
  links: ['주요 링크', [
    ['학술지 정보', 'Taxonomy 관련 학술지의 IF, 백분위, 순위, ISSN, 링크를 모아 둔 표입니다. 칸을 눌러 직접 고칠 수 있고, [AI로 IF 조회]를 누르면 웹 검색으로 최신 JCR 값을 찾아 제안합니다. IF는 Clarivate JCR의 유료 자료이고 해마다 바뀌므로, 투고 전에는 소속 기관의 JCR에서 직접 확인하세요.'],
    ['사용법', '이름을 누르면 기본 브라우저에서 열립니다.'],
    ['편집', '아래 [링크 추가]에서 분류·이름·주소를 넣어 추가하고, 각 줄의 [삭제]로 지웁니다. [기본 목록으로 되돌리기]로 처음 목록을 복원합니다.'],
  ]],
  settings: ['설정', [
    ['데이터 저장 위치', '모든 기록이 이 폴더에 파일로 저장됩니다. 하루 1회 자동 백업(backups)이 만들어집니다.'],
    ['AI', 'Gemini, Claude, GPT 중 하나를 고르고 API 키를 저장한 뒤 [연결 테스트]로 확인합니다. 모델 ID는 [사용 가능한 모델 조회]로 고를 수 있습니다.'],
    ['자동 갱신', '매일 09:00 LPSN·PubMed 갱신을 켜고 끄며, PubMed 검색 기간(년)을 정합니다.'],
    ['화면 색상', '메뉴·강조색·카드·진행률 막대 색을 고르면 바로 적용됩니다. 미리 만든 조합 중에서 골라도 됩니다.'],
    ['실험 알림 이메일', '받는 주소와 본인 메일 계정의 SMTP 서버·계정·앱 비밀번호를 넣고 [지금 테스트 발송]으로 확인합니다. 매일 09:00 자동 발송은 프로그램이 켜져 있을 때 동작합니다.'],
    ['균주 정보 PPT', '[Checklist 템플릿 내려받기]로 받은 표를 채워 업로드하면 균주가 만들어집니다.'],
    ['비밀번호 잠금', '프로그램을 열 때 비밀번호를 묻도록 합니다. 현재 비밀번호를 알면 변경·해제할 수 있습니다. 화면 잠금일 뿐 데이터 파일을 암호화하지는 않습니다.'],
    ['설정 초기화', '설정만 처음 상태로 되돌립니다. 균주·일정·원고 등 데이터는 지워지지 않습니다.'],
    ['데이터 완전 초기화', '모든 프로젝트·균주·일정·원고·커맨드를 지웁니다. 두 번 확인하며, 직전 상태는 backups 폴더에, 첨부 파일은 _trash 폴더에 남습니다.'],
  ]],
};
actions.help = () => {
  const r = S.route; const key = r.view === 'project' ? 'project:' + S.ui.projTab : r.view === 'strain' ? 'strain:' + S.ui.strainTab : r.view;
  const [title, items] = (EN() && typeof HELP_EN === 'object' && HELP_EN[key]) || HELP[key] || HELP.dash;
  openModal(`<div class="row between"><h2 style="font-size:20px;margin:0">? ${esc(title)} 도움말</h2><button data-act="closeModal">닫기</button></div>
    <dl class="help">${items.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
    <p class="hint">다른 화면의 도움말은 그 화면으로 이동한 뒤 오른쪽 위 [? 도움말]을 누르면 볼 수 있습니다.</p>`);
};
