'use strict';
// ───────────────────────── AI 호출, 프롬프트, 규칙 기반 원고 검사

const AI_RULES = `당신은 세균 계통분류학(bacterial systematics) 논문을 심사·편집하는 전문가입니다.
규칙:
1. 제공된 실험 데이터와 원고, 그리고 (검색이 켜진 경우) 실제로 확인한 출처만 근거로 삼습니다. 확인되지 않은 수치, 논문, 서지 정보, accession 번호를 만들어내지 않습니다. 근거가 없으면 "확인 필요"라고 적습니다.
2. 피드백과 설명은 한국어로, 원고 문장 초안은 영어 학술 문체로 작성합니다.
3. 영어 초안에서 방법과 결과는 과거형, 일반적 사실과 종 기재문(description/protologue)은 현재형으로 씁니다.
4. 문장 교정에 그치지 않고 논리적 비약, 근거 부족, 데이터와 서술의 불일치를 지적합니다.
5. 감탄사와 불필요한 수식어를 쓰지 않습니다.`;

function aiCfg() { const a = S.db.settings.ai; return { provider: a.provider, model: a.provider === 'claude' ? a.claudeModel : a.provider === 'openai' ? a.openaiModel : a.geminiModel, useSearch: !!a.useSearch }; }

async function runAI(o) {
  const c = aiCfg();
  const r = await ipc('ai_call', { provider: c.provider, model: c.model, system: o.system || AI_RULES, messages: o.messages, json: !!o.json, useSearch: o.useSearch == null ? false : o.useSearch, pdfs: o.pdfs || [], images: o.images || [], projectId: o.projectId || '' });
  S.db.settings.tokens = (S.db.settings.tokens || 0) + (r.usage.total || 0);
  S.lastUsage = r.usage; touch(); paintTokens();
  return r;
}
function paintTokens() {
  const el = $('#tokState'); if (!el) return;
  const u = S.lastUsage;
  el.textContent = `${tEN() ? 'Tokens' : '토큰 누적'} ${Number(S.db.settings.tokens || 0).toLocaleString()}` + (u ? ` · ${tEN() ? 'last' : '최근'} ${u.total.toLocaleString()}` : '');
}
function parseJson(text) {
  let t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch { /* 본문 중 JSON 블록 탐색 */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* fallthrough */ } }
  throw new Error('AI 응답을 해석하지 못했습니다. 다시 시도하거나 모델을 바꿔 보세요.');
}

// 프로젝트의 실험 데이터를 AI에 넘길 구조로 정리
function projectData(p) {
  const sts = strainsOf(p.id);
  const sym = (v) => (v === '+' ? '+' : v === 'w' ? 'w' : v === '-' ? '-' : 'na');
  return {
    project: p.name, genus: p.genus || '', higherTaxa: p.higher || '', isolationSource: p.isolation || '', targetJournal: p.targetJournal || '',
    majorFattyAcidThresholdPct: p.faMajor,
    strains: sts.map((s) => {
      const filled = (group, names) => (Object.keys(s[group]).length ? Object.fromEntries(names.map((n, i) => [n, sym(s[group][i])])) : 'not entered');
      return {
        role: s.type === 'novel' ? 'novel strain (this study)' : 'reference type strain', strain: s.strainId, taxon: s.taxon || '', valuesTakenFromLiterature: Object.keys(s.prov || {}),
        reclassificationProposed: s.reclass ? (s.reclassNote || 'yes') : 'no',
        data: Object.fromEntries(Object.entries(s.data).filter(([, v]) => v !== '' && v != null)),
        hydrolysis: filled('hydro', HYDRO), api20NE_enzymes: filled('apiEnz', API_ENZ), api20NE_assimilation: filled('apiAssim', API_ASSIM),
        fattyAcidsPct: Object.fromEntries(p.fa.filter((f) => f.name && f.vals[s.id]).map((f) => [f.name, f.vals[s.id]])),
        interactionGenes_PhycoInteract: s.pi ? piForAI(s) : 'not analysed',
        checklist: Object.fromEntries(ALL_ITEMS.map((i) => [i.key, (s.checklist[i.key] || {}).status || 'todo'])),
      };
    }),
  };
}
const ctxBlock = (p, withMs) => `[실험 데이터(JSON)]\n${JSON.stringify(projectData(p), null, 1)}\n` + (withMs && p.ms.text ? `\n[원고 전문]\n${p.ms.text}\n` : '');

async function aiReview(p) {
  const r = await runAI({ json: true, projectId: p.id, messages: [{ role: 'user', text: `${ctxBlock(p, true)}
위 원고를 실험 데이터와 대조하여 검수하십시오. 다음을 찾습니다: (1) 데이터와 원고 수치·결과의 불일치, (2) 원고 내부의 불일치(본문-표-기재문 간 수치, 균주명, accession, 기탁번호), (3) 오타·표기 오류(학명 이탤릭 대상, 단위, 약어 정의, type strain 표기), (4) 논리적 비약이나 근거가 부족한 주장, (5) 누락된 필수 정보.
데이터에 'not entered'인 항목은 불일치로 보고하지 말고 필요 시 '누락'으로만 언급합니다.
JSON만 출력: {"summary":"전체 평가 3~5문장","issues":[{"type":"불일치|오타|논리|형식|누락","severity":"high|mid|low","location":"원고의 해당 구절(짧게, 원문 그대로)","problem":"무엇이 문제인지","suggestion":"수정 제안"}]}` }] });
  return parseJson(r.text);
}

async function aiJournal(p, useSearch) {
  const list = S.db.settings.journals.join('\n- ');
  const r = await runAI({ json: !useSearch, useSearch, projectId: p.id, messages: [{ role: 'user', text: `${ctxBlock(p, true)}
이 연구(초고와 데이터)의 수준과 범위를 평가하고, 아래 후보 중 투고에 적합한 학술지를 추천하십시오. 신종 기재 외에 유전체·기능·생태 분석의 깊이, 데이터 완결성, 재분류 제안 여부를 근거로 삼습니다. Impact factor 등 변동되는 수치는 ${useSearch ? '검색으로 확인한 경우에만 출처와 함께 적고, 확인하지 못했으면' : ''} 적지 않습니다.
후보:
- ${list}
JSON만 출력: {"level":"초고 수준 평가 3~5문장","strengths":["..."],"weaknesses":["보완 시 상위 저널이 가능한 지점 포함"],"journals":[{"name":"후보 목록의 이름 그대로","fit":"높음|보통|낮음","rationale":"근거"}],"recommended":"가장 적합한 1곳의 이름"}` }] });
  const j = parseJson(r.text); j.sources = r.sources; j.ts = Date.now(); return j;
}

const DRAFT_SECTIONS = [
  ['title', 'Title · Running title'],
  ['abstract', 'Abstract'],
  ['intro', 'Introduction'],
  ['mm_isolation', 'M&M — Isolation of bacterial strains'],
  ['mm_phylo', 'M&M — 16S rRNA phylogeny · Genome analyses'],
  ['mm_pheno', 'M&M — Phenotypic · Biochemical · Chemotaxonomic'],
  ['res_16s', 'Results — 16S rRNA gene phylogeny'],
  ['res_genome', 'Results — Genome-based phylogeny · relatedness · features'],
  ['res_pheno', 'Results — Phenotypic and biochemical characteristics'],
  ['res_chemo', 'Results — Chemotaxonomic characteristics'],
  ['res_interaction', 'Results — Genes associated with interactions with algal hosts (PhycoInteract)'],
  ['conclusion', 'Taxonomic conclusion'],
  ['description', 'Description of novel taxa (protologue)'],
  ['tables', 'Table titles · footnotes'],
];
async function aiDraft(p, secKey, extra, pdfs, useSearch) {
  const secName = (DRAFT_SECTIONS.find((s) => s[0] === secKey) || [])[1];
  const r = await runAI({ json: !useSearch, useSearch, pdfs, projectId: p.id, messages: [{ role: 'user', text: `${ctxBlock(p, !!p.ms.text)}
대상 학술지: ${p.targetJournal || '(미지정)'}
작성할 섹션: ${secName}
${pdfs.length ? '첨부된 PDF는 대상 학술지에 실린 논문입니다. 섹션 구성, 소제목 형식, 인용 표기, 약어와 수치 표기 방식을 이 논문들에 맞추되 문장을 그대로 가져오지 않습니다.' : '참고 PDF가 없으므로 대상 학술지의 일반적인 형식을 따르되, 형식상 확신할 수 없는 부분은 notes에 적습니다.'}
${extra ? '추가 지시: ' + extra : ''}
작성 원칙: 제공된 데이터에 있는 값만 사용합니다. 데이터가 없거나 'not entered'인 항목은 본문에 [데이터 필요: 항목명]으로 표시합니다. 참고문헌이 필요한 자리는 [REF] 로 표시하고 서지 정보를 지어내지 않습니다. 기존 원고가 있으면 그 내용과 모순되지 않게 씁니다. 이 섹션 하나만 작성합니다.
JSON만 출력: {"english":"섹션 초안(영어)","korean":"한국어 번역","notes":"데이터 공백, 확인이 필요한 사항, 형식상 주의점"}` }] });
  const j = parseJson(r.text); j.ts = Date.now(); j.sources = r.sources; return j;
}

async function aiChat(p, question, opts) {
  const sys = `${AI_RULES}\n\n다음은 사용자가 진행 중인 분류학 프로젝트입니다. 이 자료를 바탕으로 질문에 답하고 토론합니다.\n${ctxBlock(p, opts.withMs)}`;
  const hist = p.chat.slice(-12).map((m) => ({ role: m.role, text: m.text }));
  return runAI({ system: sys, useSearch: opts.useSearch, projectId: p.id, messages: hist.concat([{ role: 'user', text: question }]) });
}

async function aiTaxonSummary(w) {
  const snap = (w.lpsn || [])[0];
  const snapTxt = snap ? `[앱이 ${fmtTs(snap.ts)}에 LPSN 페이지에서 읽은 내용]\n${JSON.stringify({ fields: snap.fields, children: snap.children }, null, 1)}` : '(LPSN 스냅샷 없음)';
  const papers = (w.papers || []).slice(0, 25).map((x) => `- ${x.pubdate} | ${x.journal} | ${x.title} (PMID ${x.pmid})`).join('\n');
  return runAI({ useSearch: true, messages: [{ role: 'user', text: `${w.rank} ${w.taxon}의 현재 분류학적 현황을 정리하십시오.
${snapTxt}
[PubMed 최근 논문 목록]
${papers || '(없음)'}
웹 검색으로 LPSN(lpsn.dsmz.de)과 최근 문헌을 확인하여 다음을 한국어로 정리합니다: (1) 명명자·연도·type species·상위 분류군, (2) validly published 종 수와 확인 기준일, (3) 최근 2년 내 신종 기재·재분류·emendation, (4) 이 분류군의 일반적 표현형·화학분류학적 특징(quinone, 주요 지방산, polar lipid, G+C 범위)과 그 출처, (5) 신종 기재 시 비교해야 할 근연종 선정에 관한 조언.
확인하지 못한 항목은 '확인 필요'로 적고, 사실마다 출처를 밝힙니다.` }] });
}

// ───────────────────────── 규칙 기반 검사 (AI 없이 동작)
const normTxt = (s) => String(s || '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u00a0/g, ' ');
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function ruleCheck(p) {
  const raw = p.ms.text || ''; const out = [];
  if (!raw.trim()) return out;
  const txt = normTxt(raw);
  const L = (ko, en) => (tEN() ? en : ko);
  const add = (type, severity, location, problem, suggestion) => out.push({ id: uid('i'), src: 'rule', type, severity, location, problem, suggestion: suggestion || '', closed: false });
  const has = (s) => txt.toLowerCase().includes(normTxt(s).toLowerCase());
  const rangeOf = (v) => { const m = normTxt(v).match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/); return m ? [m[1], m[2]] : null; };
  const optOf = (v) => { const m = normTxt(v).match(/\(([^)]+)\)/); return m ? m[1].replace(/[^\d.\-]/g, '') : ''; };
  const numRe = (n) => reEsc(String(Number(n))) + '(?:\\.0)?';

  for (const s of strainsOf(p.id).filter((x) => x.type === 'novel')) {
    const id = s.strainId; if (!id) continue;
    if (!has(id)) { add('누락', 'high', id, L(`균주 ${id}가 원고에서 확인되지 않습니다.`, `Strain ${id} does not appear in the manuscript.`), L('균주 번호 표기를 확인하세요.', 'Check how the strain number is written.')); continue; }
    const all = (txt.match(new RegExp(reEsc(id) + '(?![A-Za-z0-9-])', 'g')) || []).length;
    const withT = (txt.match(new RegExp(reEsc(id) + '[Tᵀ](?![a-z])', 'g')) || []).length;
    if (all && withT) add('형식', 'low', id, L(`${id}가 type strain 표기(T) 없이 ${all}회 쓰였습니다 (T 포함 ${withT}회).`, `${id} appears ${all} time(s) without the type-strain T (${withT} with it).`), L('의도한 표기인지 확인하세요. 위첨자 T가 텍스트 추출 과정에서 빠졌을 수 있습니다.', 'Check whether that is intended — a superscript T can be lost when the text is extracted.'));
    if (s.taxon && !has(s.taxon)) add('불일치', 'high', s.taxon, L(`제안 학명 "${s.taxon}"이 원고에서 확인되지 않습니다.`, `The proposed name "${s.taxon}" does not appear in the manuscript.`), L('데이터의 학명과 원고의 철자를 대조하세요.', 'Compare the spelling in the data with the manuscript.'));
    for (const [k, nm] of [['acc16s', '16S rRNA accession'], ['accGenome', 'Genome accession'], ['kacc', 'KACC 번호'], ['cc2', '해외 기탁번호']]) {
      const v = s.data[k]; if (!v) continue;
      const head = normTxt(v).split(/[-,;\s]+(?=\d*$)/)[0].trim();
      const core = normTxt(v).match(/[A-Z]{1,6}\s?\d{3,}/);
      const probe = core ? core[0] : head;
      if (!has(probe) && !has(probe.replace(/\s/g, ''))) add('불일치', 'high', v, L(`${id}의 ${nm} "${v}"가 원고에서 확인되지 않습니다.`, `${nm} "${v}" of ${id} does not appear in the manuscript.`), L('원고의 번호가 데이터와 같은지 확인하세요.', 'Check that the number in the manuscript matches the data.'));
    }
    for (const [k, nm] of [['temp', '온도'], ['nacl', 'NaCl'], ['ph', 'pH']]) {
      const v = s.data[k]; if (!v) continue;
      const r = rangeOf(v); if (!r) continue;
      if (!new RegExp(numRe(r[0]) + '\\s*-\\s*' + numRe(r[1]) + '(?![\\d.])').test(txt)) add('불일치', 'mid', v, L(`${id}의 ${nm} 생장 범위 ${r[0]}–${r[1]}가 원고에서 확인되지 않습니다.`, `The ${nm} growth range ${r[0]}–${r[1]} of ${id} does not appear in the manuscript.`), L('원고의 범위 수치를 데이터와 대조하세요. 다른 균주와 값이 같으면 이 검사를 통과할 수 있으므로 기재문도 직접 확인하세요.', 'Compare the ranges in the manuscript with the data. A strain that shares a value with another can pass this check, so read the species description yourself.'));
      const o = optOf(v); const orr = rangeOf(o);
      if (o && orr && !new RegExp(numRe(orr[0]) + '\\s*-\\s*' + numRe(orr[1]) + '(?![\\d.])').test(txt)) add('불일치', 'mid', v, L(`${id}의 ${nm} 최적 범위 ${orr[0]}–${orr[1]}가 원고에서 확인되지 않습니다.`, `The ${nm} optimum ${orr[0]}–${orr[1]} of ${id} does not appear in the manuscript.`), L('최적 조건 수치를 데이터와 대조하세요.', 'Compare the optimum values with the data.'));
    }
    for (const [k, nm] of [['gc', 'G+C content'], ['genomeSize', 'Genome size']]) {
      const v = String(s.data[k] || '').replace(/,/g, ''); if (!v) continue;
      if (!txt.replace(/(\d),(\d{3})/g, '$1$2').includes(v)) add('불일치', 'mid', v, L(`${id}의 ${nm} ${s.data[k]}가 원고에서 확인되지 않습니다.`, `${nm} ${s.data[k]} of ${id} does not appear in the manuscript.`), '');
    }
  }
  // 표기 일반
  const dup = txt.match(/\b([A-Za-z]*[a-z][A-Za-z]*)[ \t]+\1\b/g);
  if (dup) [...new Set(dup)].slice(0, 15).forEach((d) => add('오타', 'low', d, L('같은 단어가 연속으로 반복됩니다.', 'The same word is repeated twice in a row.'), L('중복 여부를 확인하세요.', 'Check whether it is a duplicate.')));
  const nov = txt.match(/\b(?:sp|gen|comb|fam|ord)\. nov(?![.a-z])/g);
  if (nov) add('오타', 'mid', nov[0], L(`"nov" 뒤 마침표가 빠진 곳이 ${nov.length}곳 있습니다.`, `The full stop after "nov" is missing in ${nov.length} place(s).`), L('"sp. nov." 형식으로 통일하세요.', 'Write it as "sp. nov." throughout.'));
  const etal = txt.match(/\bet al(?![.a-z])/g);
  if (etal) add('오타', 'low', 'et al', L(`"et al" 뒤 마침표가 빠진 곳이 ${etal.length}곳 있습니다.`, `The full stop after "et al" is missing in ${etal.length} place(s).`), '');
  const dsp = (raw.match(/[^\s.] {2,}[^\s]/g) || []).length;
  if (dsp) add('형식', 'low', '', L(`단어 사이 이중 공백이 ${dsp}곳 있습니다.`, `There are ${dsp} double space(s) between words.`), L('찾기/바꾸기로 정리하세요.', 'Tidy them up with find and replace.'));
  const spc = (raw.match(/\s+[,;](?=\s)/g) || []).length;
  if (spc) add('형식', 'low', '', L(`쉼표·세미콜론 앞 공백이 ${spc}곳 있습니다.`, `There are ${spc} space(s) before a comma or semicolon.`), '');
  const hy = (raw.match(/\d\s?-\s?\d+(?:\.\d+)?\s?(?:°C|%|mol%)/g) || []).length;
  const en = (raw.match(/\d\s?\u2013\s?\d+(?:\.\d+)?\s?(?:°C|%|mol%)/g) || []).length;
  if (hy && en) add('형식', 'low', '', L(`수치 범위에 hyphen(-) ${hy}곳과 en dash(–) ${en}곳이 섞여 있습니다.`, `Numeric ranges use a hyphen in ${hy} place(s) and an en dash in ${en}.`), L('범위 표기는 en dash로 통일하는 것이 일반적입니다.', 'An en dash throughout is the usual convention.'));
  const degBad = (raw.match(/\d\s+°\s?C|\d\s?°\s+C|℃/g) || []).length;
  const degOk = (raw.match(/\d°C/g) || []).length;
  if (degBad && degOk) add('형식', 'low', '', L(`온도 단위 표기가 섞여 있습니다 ("25°C" 형식 ${degOk}곳, 그 외 ${degBad}곳).`, `Temperature units are written inconsistently (${degOk} as "25°C", ${degBad} otherwise).`), '');
  // 괄호 짝
  raw.split(/\n+/).forEach((para) => {
    const o = (para.match(/\(/g) || []).length, c = (para.match(/\)/g) || []).length;
    if (o !== c && para.length > 40) add('오타', 'low', para.slice(0, 70) + '…', L(`괄호 짝이 맞지 않습니다 ( 여는 괄호 ${o}, 닫는 괄호 ${c} ).`, `Unbalanced parentheses (${o} opening, ${c} closing).`), '');
  });
  // Fig./Table 인용 번호 연속성
  const seq = (re, nm) => {
    const ns = new Set(); let m; const r = new RegExp(re, 'g');
    while ((m = r.exec(txt))) { ns.add(Number(m[1])); if (m[2]) ns.add(Number(m[2])); }
    if (!ns.size) return; const mx = Math.max(...ns); const miss = [];
    for (let i = 1; i <= mx; i++) if (!ns.has(i)) miss.push(i);
    if (miss.length) add('누락', 'mid', nm, L(`${nm} 번호 중 본문에서 확인되지 않는 번호: ${miss.join(', ')} (최대 ${mx}).`, `${nm} numbers not found in the text: ${miss.join(', ')} (highest ${mx}).`), L('인용 누락이나 번호 건너뜀을 확인하세요.', 'Check for a missing citation or a skipped number.'));
  };
  seq('Figs?\\.\\s?(\\d+)(?:[A-Z])?(?:\\s?(?:and|-)\\s?(\\d+))?', 'Fig.'); seq('Figs?\\.\\s?S(\\d+)(?:\\s?(?:and|-)\\s?S(\\d+))?', 'Fig. S');
  seq('Tables?\\s(\\d+)(?:\\s?(?:and|-)\\s?(\\d+))?', 'Table'); seq('Tables?\\sS(\\d+)(?:\\s?(?:and|-)\\s?S(\\d+))?', 'Table S');
  // [n] 인용 번호
  const cited = new Set(); let cm; const cre = /\[(\d+(?:\s?[-,]\s?\d+)*)\]/g;
  while ((cm = cre.exec(txt))) cm[1].split(',').forEach((part) => { const ab = part.trim().split('-').map(Number); if (ab.length === 2 && ab[1] > ab[0] && ab[1] - ab[0] < 60) for (let i = ab[0]; i <= ab[1]; i++) cited.add(i); else cited.add(ab[0]); });
  if (cited.size > 3) { const mx = Math.max(...cited); const miss = []; for (let i = 1; i <= mx; i++) if (!cited.has(i)) miss.push(i); if (miss.length) add('누락', 'mid', '[n]', L(`본문에서 인용되지 않은 참고문헌 번호: ${miss.join(', ')} (최대 ${mx}).`, `Reference numbers never cited in the text: ${miss.join(', ')} (highest ${mx}).`), L('참고문헌 목록과 본문 인용을 대조하세요.', 'Compare the reference list with the in-text citations.')); }
  return out;
}
