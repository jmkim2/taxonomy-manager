// Taxonomy Manager — main process
// 데이터 저장(파일), 첨부 관리, 외부 조회(LPSN·PubMed), AI API 호출, 연구실 공유 폴더 처리를 담당한다.
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { pathToFileURL } = require('url');

const SMOKE = !!process.env.TM_SMOKE;
if (process.env.TM_USERDATA) app.setPath('userData', process.env.TM_USERDATA);

protocol.registerSchemesAsPrivileged([
  { scheme: 'tm', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let win = null;
let cfg = { dataDir: '', keys: {}, admin: '' };
const cfgPath = () => path.join(app.getPath('userData'), 'config.json');

function loadCfg() {
  try { cfg = Object.assign({ dataDir: '', keys: {} }, JSON.parse(fs.readFileSync(cfgPath(), 'utf8'))); } catch { /* 첫 실행 */ }
}
function saveCfg() {
  fs.mkdirSync(path.dirname(cfgPath()), { recursive: true });
  fs.writeFileSync(cfgPath(), JSON.stringify(cfg, null, 2));
}
function getKey(provider) {
  const v = cfg.keys[provider];
  if (!v) return '';
  try {
    if (v.enc) return safeStorage.decryptString(Buffer.from(v.data, 'base64'));
    return Buffer.from(v.data, 'base64').toString('utf8');
  } catch { return ''; }
}
function setKey(provider, key) {
  if (!key) { delete cfg.keys[provider]; saveCfg(); return; }
  if (safeStorage.isEncryptionAvailable()) cfg.keys[provider] = { enc: true, data: safeStorage.encryptString(key).toString('base64') };
  else cfg.keys[provider] = { enc: false, data: Buffer.from(key, 'utf8').toString('base64') };
  saveCfg();
}

const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';
const needDir = () => { if (!cfg.dataDir) throw new Error('데이터 폴더가 설정되지 않았습니다.'); return cfg.dataDir; };
function inside(base, target) {
  const rel = path.relative(base, target);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}
async function ensureDirs() {
  const d = needDir();
  for (const s of ['', 'attachments', 'refs', 'backups', '_trash']) await fsp.mkdir(path.join(d, s), { recursive: true });
}

// ---------------------------------------------------------------- DB
let lastMtime = 0;
const dbFile = () => path.join(needDir(), 'db.json');

async function dbLoad() {
  await ensureDirs();
  try {
    const txt = await fsp.readFile(dbFile(), 'utf8');
    lastMtime = (await fsp.stat(dbFile())).mtimeMs;
    return { db: JSON.parse(txt), existed: true };
  } catch (e) {
    if (e.code === 'ENOENT') return { db: null, existed: false };
    // 손상된 경우: 원본을 보존하고 알린다
    const bad = path.join(needDir(), 'backups', `db-unreadable-${Date.now()}.json`);
    try { await fsp.copyFile(dbFile(), bad); } catch { /* ignore */ }
    throw new Error('db.json을 읽을 수 없습니다. 원본을 backups 폴더에 보존했습니다: ' + e.message);
  }
}

async function dbSave(db) {
  await ensureDirs();
  const f = dbFile();
  let conflict = null;
  try {
    const st = await fsp.stat(f);
    // 다른 PC(동기화)에서 파일이 바뀐 경우: 덮어쓰기 전에 그 버전을 보존
    if (lastMtime && st.mtimeMs > lastMtime + 1500) {
      conflict = path.join(needDir(), 'backups', `db-conflict-${stamp()}.json`);
      await fsp.copyFile(f, conflict);
    }
    // 하루 1회 자동 백업 (최근 30개 유지)
    const daily = path.join(needDir(), 'backups', `db-${stamp().slice(0, 10)}.json`);
    if (!fs.existsSync(daily)) {
      await fsp.copyFile(f, daily);
      const olds = (await fsp.readdir(path.join(needDir(), 'backups'))).filter((n) => /^db-\d{4}-\d\d-\d\d\.json$/.test(n)).sort();
      for (const n of olds.slice(0, Math.max(0, olds.length - 30))) await fsp.rm(path.join(needDir(), 'backups', n), { force: true });
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error(e); }
  const tmp = f + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(db));
  await fsp.rename(tmp, f);
  lastMtime = (await fsp.stat(f)).mtimeMs;
  return { ok: true, conflict };
}
const stamp = () => {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

// ---------------------------------------------------------------- 첨부
async function uniqueTarget(dir, name) {
  await fsp.mkdir(dir, { recursive: true });
  const ext = path.extname(name); const base = path.basename(name, ext);
  let n = safeName(base) + ext.toLowerCase(); let i = 1;
  while (fs.existsSync(path.join(dir, n))) n = `${safeName(base)}_${i++}${ext.toLowerCase()}`;
  return n;
}
async function attAddFile(ownerId, srcPath) {
  const dir = path.join(needDir(), 'attachments', safeName(ownerId));
  const name = await uniqueTarget(dir, path.basename(srcPath));
  await fsp.copyFile(srcPath, path.join(dir, name));
  const st = await fsp.stat(path.join(dir, name));
  return { file: name, name: path.basename(srcPath), size: st.size };
}

// ---------------------------------------------------------------- AI
async function httpJson(url, opts = {}, timeoutMs = 300000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await net.fetch(url, Object.assign({}, opts, { signal: ac.signal }));
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    if (!res.ok) {
      const msg = (json && (json.error && (json.error.message || json.error.type))) || text.slice(0, 300);
      throw new Error(`HTTP ${res.status}: ${msg}`);
    }
    return json != null ? json : text;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('요청 시간이 초과되었습니다.');
    throw e;
  } finally { clearTimeout(t); }
}

async function readPdfs(projectId, names) {
  const out = [];
  for (const n of names || []) {
    const p = path.join(needDir(), 'refs', safeName(projectId), n);
    if (!inside(path.join(needDir(), 'refs'), p)) continue;
    try { out.push({ name: n, data: (await fsp.readFile(p)).toString('base64') }); } catch { /* 누락 파일은 건너뜀 */ }
  }
  return out;
}

async function aiCall(o) {
  const provider = ['claude', 'openai'].includes(o.provider) ? o.provider : 'gemini';
  const key = getKey(provider);
  if (!key) throw new Error(`${{ claude: 'Claude(Anthropic)', openai: 'GPT(OpenAI)', gemini: 'Gemini' }[provider]} API 키가 설정되지 않았습니다. [설정]에서 입력하세요.`);
  const pdfs = await readPdfs(o.projectId, o.pdfs);
  const msgs = (o.messages || []).filter((m) => m && m.text);
  if (!msgs.length) throw new Error('보낼 내용이 없습니다.');

  if (provider === 'gemini') {
    const contents = msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] }));
    const last = contents[contents.length - 1];
    pdfs.forEach((p) => last.parts.push({ inlineData: { mimeType: 'application/pdf', data: p.data } }));
    (o.images || []).forEach((im) => last.parts.push({ inlineData: { mimeType: im.mime, data: im.data } }));
    const body = { contents, generationConfig: { temperature: 0.2 } };
    if (o.system) body.systemInstruction = { parts: [{ text: o.system }] };
    if (o.useSearch) body.tools = [{ google_search: {} }];
    else if (o.json) body.generationConfig.responseMimeType = 'application/json';
    const r = await httpJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(o.model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
    });
    const cand = (r.candidates || [])[0];
    if (!cand) throw new Error('응답이 비어 있습니다' + (r.promptFeedback ? ` (${JSON.stringify(r.promptFeedback)})` : ''));
    const text = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
    const chunks = (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
    const sources = chunks.filter((c) => c.web).map((c) => ({ url: c.web.uri, title: c.web.title || c.web.uri }));
    const u = r.usageMetadata || {};
    return { text, sources, usage: { in: u.promptTokenCount || 0, out: u.candidatesTokenCount || 0, total: u.totalTokenCount || 0 } };
  }

  if (provider === 'openai') { // OpenAI Responses API
    const input = msgs.map((m) => (m.role === 'assistant' ? { role: 'assistant', content: [{ type: 'output_text', text: m.text }] } : { role: 'user', content: [{ type: 'input_text', text: m.text }] }));
    const lastU = input[input.length - 1];
    pdfs.forEach((p) => lastU.content.unshift({ type: 'input_file', filename: p.name, file_data: `data:application/pdf;base64,${p.data}` }));
    (o.images || []).forEach((im) => lastU.content.unshift({ type: 'input_image', image_url: `data:${im.mime};base64,${im.data}` }));
    const body = { model: o.model, input };
    if (o.system) body.instructions = o.system;
    if (o.useSearch) body.tools = [{ type: 'web_search' }];
    const r = await httpJson('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
    let text = ''; const sources = [];
    for (const item of r.output || []) if (item.type === 'message') for (const c of item.content || []) if (c.type === 'output_text') {
      text += c.text || '';
      for (const a of c.annotations || []) if (a.url) sources.push({ url: a.url, title: a.title || a.url });
    }
    if (!text) throw new Error('응답이 비어 있습니다' + (r.status ? ` (${r.status})` : ''));
    const u = r.usage || {}; const seen = new Set();
    return { text, sources: sources.filter((x) => !seen.has(x.url) && seen.add(x.url)).slice(0, 20), usage: { in: u.input_tokens || 0, out: u.output_tokens || 0, total: u.total_tokens || (u.input_tokens || 0) + (u.output_tokens || 0) } };
  }

  // Claude (Anthropic Messages API)
  const messages = msgs.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: [{ type: 'text', text: m.text }] }));
  const last = messages[messages.length - 1];
  pdfs.forEach((p) => last.content.unshift({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.data } }));
  (o.images || []).forEach((im) => last.content.unshift({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.data } }));
  const body = { model: o.model, max_tokens: 8000, messages };
  if (o.system) body.system = o.system;
  if (o.useSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
  let text = ''; const sources = []; const usage = { in: 0, out: 0, total: 0 };
  for (let turn = 0; turn < 4; turn++) {
    const r = await httpJson('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body),
    });
    for (const b of r.content || []) {
      if (b.type === 'text') {
        text += b.text;
        for (const c of b.citations || []) if (c.url) sources.push({ url: c.url, title: c.title || c.url });
      } else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
        for (const c of b.content) if (c.url) sources.push({ url: c.url, title: c.title || c.url });
      }
    }
    usage.in += (r.usage && r.usage.input_tokens) || 0; usage.out += (r.usage && r.usage.output_tokens) || 0;
    if (r.stop_reason !== 'pause_turn') break;
    body.messages = body.messages.concat([{ role: 'assistant', content: r.content }]);
  }
  usage.total = usage.in + usage.out;
  const seen = new Set();
  return { text, usage, sources: sources.filter((s) => !seen.has(s.url) && seen.add(s.url)).slice(0, 20) };
}

async function aiModels(provider) {
  const key = getKey(provider);
  if (!key) throw new Error('API 키가 설정되지 않았습니다.');
  if (provider === 'gemini') {
    const r = await httpJson('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }, 30000);
    return (r.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
  }
  if (provider === 'openai') {
    const r = await httpJson('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${key}` } }, 30000);
    return (r.data || []).map((m) => m.id).filter((id) => /^(gpt|o\d|chatgpt)/i.test(id)).sort().reverse();
  }
  const r = await httpJson('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } }, 30000);
  return (r.data || []).map((m) => m.id);
}

// ---------------------------------------------------------------- LPSN (공개 페이지를 숨김 창으로 열어 읽음)
function lpsnExtract() {
  const text = document.body ? document.body.innerText : '';
  const lines = text.split('\n').map((s) => s.trim());
  const fields = {};
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Z][A-Za-z0-9 ,()/-]{2,45}):\s*(.*)$/);
    if (!m) continue;
    let v = m[2];
    if (!v) { let j = i + 1; while (j < lines.length && !lines[j]) j++; v = lines[j] || ''; }
    if (!(m[1] in fields)) fields[m[1]] = v.slice(0, 700);
  }
  const children = [];
  const seen = {};
  document.querySelectorAll('tr').forEach((tr) => {
    const a = tr.querySelector('a[href*="/species/"], a[href*="/subspecies/"], a[href*="/genus/"]');
    if (!a) return;
    const cells = Array.prototype.map.call(tr.querySelectorAll('td'), (td) => td.innerText.trim().replace(/\s+/g, ' '));
    if (cells.length < 2 || seen[cells[0]]) return;
    seen[cells[0]] = 1;
    children.push({ name: cells[0], href: a.href, nomenclatural: cells[1] || '', taxonomic: cells[2] || '' });
  });
  const h1 = document.querySelector('h1');
  return { title: document.title, h1: h1 ? h1.innerText.trim() : '', fields, children, textLen: text.length };
}
async function lpsnFetch(rank, name) {
  const r = ['genus', 'family', 'species', 'order', 'class', 'phylum'].includes(rank) ? rank : 'genus';
  const slug = String(name || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  if (!slug) throw new Error('분류군 이름이 비어 있습니다.');
  const url = `https://lpsn.dsmz.de/${r}/${slug}`;
  const w = new BrowserWindow({ show: false, width: 1100, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'lpsn' } });
  try {
    await Promise.race([
      w.loadURL(url),
      new Promise((_, rej) => setTimeout(() => rej(new Error('LPSN 응답 시간이 초과되었습니다.')), 45000)),
    ]);
    const data = await w.webContents.executeJavaScript(`(${lpsnExtract.toString()})()`);
    if (!data.textLen || /not found|404|error/i.test(data.title || '')) throw new Error(`LPSN에서 "${name}" (${r}) 페이지를 찾지 못했습니다.`);
    return Object.assign({ url, ts: Date.now() }, data);
  } finally { if (!w.isDestroyed()) w.destroy(); }
}

// ---------------------------------------------------------------- PubMed (NCBI E-utilities)
async function pubmedSearch(term, years) {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const common = '&tool=TaxonomyManager&retmode=json';
  const win = years ? `&reldate=${Math.round(Number(years) * 365)}&datetype=pdat` : '';
  // 누락 방지: 결과가 많으면 200건씩 끝까지(최대 600건) 받아온다
  let ids = []; let count = 0;
  for (let start = 0; start < 600; start += 200) {
    const s = await httpJson(`${base}esearch.fcgi?db=pubmed&term=${encodeURIComponent(term)}&retmax=200&retstart=${start}&sort=pub_date${win}${common}`, {}, 30000);
    const got = (s.esearchresult && s.esearchresult.idlist) || [];
    count = Number((s.esearchresult && s.esearchresult.count) || 0);
    ids = ids.concat(got);
    if (!got.length || ids.length >= count) break;
  }
  const items = [];
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const d = await httpJson(`${base}esummary.fcgi?db=pubmed&id=${part.join(',')}${common}`, {}, 30000);
    for (const id of part) {
      const x = (d.result || {})[id] || {};
      const doi = ((x.articleids || []).find((a) => a.idtype === 'doi') || {}).value || '';
      items.push({ pmid: id, title: x.title || '', journal: x.source || x.fulljournalname || '', pubdate: x.pubdate || x.epubdate || '', sortdate: x.sortpubdate || '',
        authors: (x.authors || []).slice(0, 3).map((a) => a.name).join(', ') + ((x.authors || []).length > 3 ? ' et al.' : ''), doi });
    }
  }
  items.sort((a, b) => String(b.sortdate).localeCompare(String(a.sortdate)));
  return { count, items, truncated: count > ids.length };
}

// ---------------------------------------------------------------- 공유 폴더
const shareFile = (dir, name) => path.join(dir, `tm_progress_${safeName(name)}.json`);

// ---------------------------------------------------------------- IPC
function handle(ch, fn) {
  ipcMain.handle(ch, async (_e, ...a) => {
    try { return { ok: true, data: await fn(...a) }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  });
}

function registerIpc() {
  handle('cfg:get', () => ({
    dataDir: cfg.dataDir, hasKey: { gemini: !!cfg.keys.gemini, claude: !!cfg.keys.claude, openai: !!cfg.keys.openai, smtp: !!cfg.keys.smtp }, version: app.getVersion(),
    admin: cfg.admin || '', userData: app.getPath('userData'), defaultDir: path.join(app.getPath('documents'), 'TaxonomyManagerData'), encrypted: safeStorage.isEncryptionAvailable(), smoke: SMOKE,
  }));
  handle('cfg:chooseDir', async () => {
    const r = await dialog.showOpenDialog(win, { title: '데이터 폴더 선택', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });
  handle('dir:choose', async (title) => {
    const r = await dialog.showOpenDialog(win, { title: title || '폴더 선택', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });
  handle('cfg:setDataDir', async (dir) => {
    if (!dir) throw new Error('폴더가 지정되지 않았습니다.');
    await fsp.mkdir(dir, { recursive: true });
    cfg.dataDir = dir; lastMtime = 0; saveCfg(); await ensureDirs();
    return cfg.dataDir;
  });
  handle('cfg:setKey', (provider, key) => { setKey(['claude', 'gemini', 'openai', 'smtp'].includes(provider) ? provider : 'gemini', String(key || '').trim()); return true; });

  handle('cfg:setAdmin', (hash) => { cfg.admin = String(hash || ''); saveCfg(); return true; });
  handle('bak:list', async () => {
    const dir = path.join(needDir(), 'backups'); const out = [];
    for (const n of (await fsp.readdir(dir)).filter((x) => /\.json$/.test(x)).sort().reverse()) { const st = await fsp.stat(path.join(dir, n)); out.push({ name: n, size: st.size, mtime: st.mtimeMs }); }
    return out;
  });
  handle('bak:restore', async (name) => {
    const src = path.join(needDir(), 'backups', path.basename(name));
    const db = JSON.parse(await fsp.readFile(src, 'utf8'));
    try { await fsp.copyFile(dbFile(), path.join(needDir(), 'backups', `db-before-restore-${stamp()}.json`)); } catch { /* 없음 */ }
    return db;
  });
  handle('db:wipe', async () => {
    // 완전 초기화: 현재 db는 backups에, 첨부·참고 PDF는 _trash로 옮긴 뒤 비운다 (파일을 영구 삭제하지 않음)
    const d = needDir(); const tag = stamp();
    try { await fsp.copyFile(dbFile(), path.join(d, 'backups', `db-before-wipe-${tag}.json`)); } catch { /* 없음 */ }
    for (const sub of ['attachments', 'refs']) {
      try { if ((await fsp.readdir(path.join(d, sub))).length) await fsp.rename(path.join(d, sub), path.join(d, '_trash', `${tag}_${sub}`)); } catch { /* 없음 */ }
    }
    await ensureDirs();
    return tag;
  });
  handle('db:load', dbLoad);
  handle('db:save', dbSave);

  handle('att:pick', async (ownerId) => {
    const r = await dialog.showOpenDialog(win, { title: '사진·자료 선택', properties: ['openFile', 'multiSelections'] });
    if (r.canceled) return [];
    const out = [];
    for (const p of r.filePaths) out.push(await attAddFile(ownerId, p));
    return out;
  });
  handle('att:addBuffer', async (ownerId, name, buf) => {
    const dir = path.join(needDir(), 'attachments', safeName(ownerId));
    const n = await uniqueTarget(dir, name || 'pasted.png');
    await fsp.writeFile(path.join(dir, n), Buffer.from(buf));
    return { file: n, name: name || n, size: Buffer.byteLength(Buffer.from(buf)) };
  });
  handle('att:remove', async (ownerId, file) => {
    const src = path.join(needDir(), 'attachments', safeName(ownerId), file);
    if (!inside(path.join(needDir(), 'attachments'), src)) throw new Error('잘못된 경로');
    const dst = path.join(needDir(), '_trash', `${stamp()}_${safeName(ownerId)}_${path.basename(file)}`);
    await fsp.rename(src, dst);
    return true;
  });
  handle('att:open', async (ownerId, file, reveal) => {
    const p = path.join(needDir(), 'attachments', safeName(ownerId), file);
    if (!inside(path.join(needDir(), 'attachments'), p)) throw new Error('잘못된 경로');
    if (reveal) shell.showItemInFolder(p); else { const err = await shell.openPath(p); if (err) throw new Error(err); }
    return true;
  });

  handle('file:importText', async () => {
    const r = await dialog.showOpenDialog(win, { title: '원고 불러오기', properties: ['openFile'], filters: [{ name: '원고', extensions: ['docx', 'txt', 'md'] }] });
    if (r.canceled) return null;
    const p = r.filePaths[0];
    if (/\.docx$/i.test(p)) {
      const mammoth = require('mammoth');
      const res = await mammoth.extractRawText({ path: p });
      return { name: path.basename(p), text: res.value };
    }
    return { name: path.basename(p), text: await fsp.readFile(p, 'utf8') };
  });
  handle('file:saveText', async (defaultName, content, ext) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: defaultName, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, content, 'utf8');
    return r.filePath;
  });

  handle('pi:pick', async (dir) => {
    let d = dir;
    if (!d) {
      const r = await dialog.showOpenDialog(win, { title: 'PhycoInteract 결과 폴더 선택 (phycointeract_out)', properties: ['openDirectory'] });
      if (r.canceled) return null;
      d = r.filePaths[0];
    }
    const want = ['pathway_summary.tsv', 'category_summary.tsv', 'function_summary.tsv', 'gene_matrix.tsv', 'gene_copies.tsv', 'kegg_module_summary.tsv', 'summary.txt'];
    const files = {}; const missing = [];
    for (const n of want) {
      try { files[n] = await fsp.readFile(path.join(d, n), 'utf8'); } catch { missing.push(n); }
    }
    if (!files['pathway_summary.tsv'] && !files['gene_matrix.tsv']) throw new Error('이 폴더에서 PhycoInteract 결과 파일(pathway_summary.tsv, gene_matrix.tsv)을 찾지 못했습니다. phycointeract_out 폴더를 선택하세요.');
    // 유전자별 locus tag: hits.tsv에서 필요한 열만 추린다 (파일이 클 수 있음)
    try {
      const txt = await fsp.readFile(path.join(d, 'hits.tsv'), 'utf8');
      const lines = txt.split(/\r?\n/); const head = (lines[0] || '').split('\t');
      const ix = (n) => head.indexOf(n);
      const [g, gn, st, id, cov, lt, ct] = ['genome', 'gene', 'status', 'identity', 'query_coverage', 'locus_tag', 'contig'].map(ix);
      const out = [];
      for (let i = 1; i < lines.length && out.length < 60000; i++) {
        const c = lines[i].split('\t'); if (c.length < 3) continue;
        out.push([c[g], c[gn], c[st], c[id], c[cov], c[lt] || '', c[ct] || ''].join('\t'));
      }
      files['hits_min.tsv'] = 'genome\tgene\tstatus\tidentity\tcoverage\tlocus_tag\tcontig\n' + out.join('\n');
    } catch { /* hits.tsv 없음 */ }
    let figures = [];
    try { figures = (await fsp.readdir(path.join(d, 'figures'))).filter((n) => /\.svg$/i.test(n)); } catch { /* 없음 */ }
    return { dir: d, files, missing, figures };
  });
  handle('pi:figure', async (dir, name) => {
    const p = path.join(dir, 'figures', path.basename(name));
    if (!inside(dir, p)) throw new Error('잘못된 경로');
    return (await fsp.readFile(p)).toString('base64');
  });
  handle('open:path', async (p) => { const err = await shell.openPath(p); if (err) throw new Error(err); return true; });
  handle('tpl:save', async () => {
    const r = await dialog.showSaveDialog(win, { title: 'Checklist 템플릿 저장', defaultPath: path.join(app.getPath('documents'), 'Taxonomy_Checklist_template.pptx'), filters: [{ name: 'PowerPoint', extensions: ['pptx'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, fs.readFileSync(path.join(__dirname, 'renderer', 'template', 'Taxonomy_Checklist_template.pptx')));
    shell.showItemInFolder(r.filePath);
    return r.filePath;
  });
  handle('mail:send', async (m) => {
    // 사용자가 [설정]에 입력한 자신의 메일 계정(SMTP)으로 알림을 보낸다
    if (!m || !m.host || !m.to) throw new Error('SMTP 서버와 받는 주소를 입력하세요.');
    const nodemailer = require('nodemailer');
    const port = Number(m.port) || 587; const pass = getKey('smtp');
    const tr = nodemailer.createTransport({ host: m.host, port, secure: port === 465, auth: m.user ? { user: m.user, pass } : undefined, connectionTimeout: 20000, greetingTimeout: 20000, socketTimeout: 30000 });
    const info = await tr.sendMail({ from: m.from || m.user || m.to, to: m.to, subject: m.subject, text: m.text });
    return { id: info.messageId, accepted: info.accepted };
  });
  handle('ppt:pick', async () => {
    const r = await dialog.showOpenDialog(win, { title: '균주 정보 PPT 선택', properties: ['openFile', 'multiSelections'], filters: [{ name: 'PowerPoint', extensions: ['pptx'] }] });
    if (r.canceled) return [];
    const { parsePptxTables } = require('./pptx.js');
    const out = [];
    for (const p of r.filePaths) out.push({ name: path.basename(p), tables: await parsePptxTables(p) });
    return out;
  });
  handle('img:pick', async () => {
    const r = await dialog.showOpenDialog(win, { title: '연구노트 사진 선택', properties: ['openFile', 'multiSelections'], filters: [{ name: '이미지', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled) return [];
    const out = [];
    for (const p of r.filePaths.slice(0, 6)) out.push({ name: path.basename(p), data: (await fsp.readFile(p)).toString('base64'), mime: /\.png$/i.test(p) ? 'image/png' : /\.webp$/i.test(p) ? 'image/webp' : 'image/jpeg' });
    return out;
  });
  handle('pdf:pick', async (projectId) => {
    const r = await dialog.showOpenDialog(win, { title: '참고 논문 PDF 선택', properties: ['openFile', 'multiSelections'], filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled) return [];
    const dir = path.join(needDir(), 'refs', safeName(projectId));
    const out = [];
    for (const p of r.filePaths) { const n = await uniqueTarget(dir, path.basename(p)); await fsp.copyFile(p, path.join(dir, n)); out.push(n); }
    return out;
  });
  handle('pdf:list', async (projectId) => {
    const dir = path.join(needDir(), 'refs', safeName(projectId));
    try { return (await fsp.readdir(dir)).filter((n) => /\.pdf$/i.test(n)); } catch { return []; }
  });
  handle('pdf:remove', async (projectId, name) => {
    const p = path.join(needDir(), 'refs', safeName(projectId), name);
    if (!inside(path.join(needDir(), 'refs'), p)) throw new Error('잘못된 경로');
    await fsp.rename(p, path.join(needDir(), '_trash', `${stamp()}_${path.basename(name)}`));
    return true;
  });

  handle('ai:call', aiCall);
  handle('ai:models', aiModels);
  handle('lpsn:fetch', lpsnFetch);
  handle('pubmed:search', pubmedSearch);

  handle('share:write', async (dir, name, payload) => {
    if (!dir || !name) throw new Error('공유 폴더와 이름이 필요합니다.');
    await fsp.mkdir(dir, { recursive: true });
    const f = shareFile(dir, name);
    await fsp.writeFile(f + '.tmp', JSON.stringify(payload, null, 1));
    await fsp.rename(f + '.tmp', f);
    return f;
  });
  handle('share:read', async (dir) => {
    if (!dir) return [];
    let names = [];
    try { names = await fsp.readdir(dir); } catch (e) { throw new Error('공유 폴더를 읽을 수 없습니다: ' + e.message); }
    const out = [];
    for (const n of names.filter((x) => /^tm_progress_.+\.json$/.test(x))) {
      try { out.push(JSON.parse(await fsp.readFile(path.join(dir, n), 'utf8'))); } catch { /* 동기화 중인 파일은 건너뜀 */ }
    }
    return out;
  });
  handle('share:remove', async (dir, name) => { if (dir && name) await fsp.rm(shareFile(dir, name), { force: true }); return true; });

  handle('open:external', async (url) => { if (/^https:\/\//i.test(url)) await shell.openExternal(url); return true; });
  handle('open:dataDir', async () => { await shell.openPath(needDir()); return true; });
}

// ---------------------------------------------------------------- window
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1100, minHeight: 700, backgroundColor: '#f4f5f7', title: 'Taxonomy Manager',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: false },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//i.test(url)) shell.openExternal(url); } });
  let closing = false;
  win.on('close', (e) => {
    if (closing) return;
    e.preventDefault(); closing = true;
    // 닫기 전에 마지막 변경을 저장
    Promise.race([win.webContents.executeJavaScript('typeof saveNow === "function" && S.db ? saveNow() : null'), new Promise((r) => setTimeout(r, 4000))])
      .catch(() => {}).finally(() => { if (!win.isDestroyed()) win.destroy(); });
  });
  if (SMOKE) { try { require('./smoke.js')(win, app); } catch (e) { console.error(e); } }
}

app.whenReady().then(() => {
  loadCfg();
  protocol.handle('tm', (req) => {
    try {
      const u = new URL(req.url);
      if (u.hostname !== 'att' || !cfg.dataDir) return new Response('not found', { status: 404 });
      const base = path.join(cfg.dataDir, 'attachments');
      const p = path.join(base, decodeURIComponent(u.pathname));
      if (!inside(base, p)) return new Response('forbidden', { status: 403 });
      return net.fetch(pathToFileURL(p).toString());
    } catch { return new Response('bad request', { status: 400 }); }
  });
  registerIpc();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
