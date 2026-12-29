'use strict';
const _confirm = window.confirm;
window.confirm = (m) => _confirm(trText(String(m)));
async function boot() {
  S.cfg = await ipc('cfg_get');
  if (!S.cfg.dataDir) { $('#side').innerHTML = ''; $('#main').innerHTML = vSetup(); return; }
  try {
    const r = await ipc('db_load');
    S.db = r.db ? migrate(r.db) : newDb();
    if (!r.db) { // 새 데이터 폴더: 기본 Taxonomy 데이터로 시작
      if (window.TM_SEED && !S.noSeed) { const seed = JSON.parse(JSON.stringify(window.TM_SEED)); seed.projects.forEach((p) => S.db.projects.push(fixProject(p))); seed.strains.forEach((s) => S.db.strains.push(fixStrain(s))); }
      await saveNow();
    }
  } catch (e) { $('#main').innerHTML = `<div class="card"><h2>데이터를 열 수 없습니다</h2><p>${esc(e.message)}</p><p>데이터 폴더: ${esc(S.cfg.dataDir)}</p></div>`; return; }
  applyTheme(); if (S.db.settings.lock && !S.cfg.smoke) { vLock(); } else render();
  loadLab().then(() => { if (S.route.view === 'lab') render(); });
  if (!S.cfg.smoke) { autoCheck().catch((e) => console.warn(e)); setInterval(() => { autoCheck().catch((e) => console.warn(e)); mailTick(); }, 60000); mailTick(); }
}
window.addEventListener('error', (e) => console.error('UNCAUGHT', e.message, e.filename, e.lineno));
window.addEventListener('unhandledrejection', (e) => console.error('UNHANDLED', e.reason && e.reason.message));
boot();
