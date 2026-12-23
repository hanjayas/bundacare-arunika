#!/usr/bin/env python3
"""Assemble BundaCare v1.1 assets/index.html from mockup v2 (mode terpisah)
+ Arunika Group/Saweria about card + APK adaptations (migration, share export,
file-chooser import support, back handler, escaped user input, embedded fonts)."""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / 'src-html' / 'original-v2.html').read_text()

def replace_once(old, new, label):
    global html
    count = html.count(old)
    if count != 1:
        sys.exit(f'FAIL {label}: found {count} occurrences')
    html = html.replace(old, new, 1)
    print(f'ok {label}')

# --- Branding ---
replace_once(
    '<title>BundaCare — Native Siklus Haid &amp; Pendamping Kehamilan</title>',
    '<title>BundaCare Arunika — Siklus Haid &amp; Pendamping Kehamilan</title>\n'
    '  <meta name="description" content="BundaCare Arunika — pencatat siklus haid dan pendamping kehamilan. Data tersimpan lokal di perangkat." />',
    'title+meta')
replace_once(
    '<div id="rail-mode-subtitle" style="font-size: 0.72rem; color: var(--text-muted);">Pendamping Kehamilan</div>',
    '<div id="rail-mode-subtitle" style="font-size: 0.72rem; color: var(--text-muted);">Pendamping Kehamilan</div>\n'
    '          <div style="font-size: 0.68rem; font-weight: 800; color: var(--amber-primary);">by Arunika Group</div>',
    'rail credit')

# --- Embedded fonts (offline, no CDN) ---
fonts = (ROOT / 'tools' / 'fonts-embedded.css').read_text()
replace_once('  <style>\n    /* ===', '  <style>\n' + fonts + '\n    /* ===', 'embedded fonts')
replace_once(
    '--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;',
    '--font-sans: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;',
    'font sans')
replace_once(
    '--font-serif: Georgia, "Times New Roman", Times, serif;',
    '--font-serif: "Playfair Display", Georgia, "Times New Roman", Times, serif;',
    'font serif')

# --- Header: settings gear (mobile pregnancy mode had no settings access) + shorter subline ---
gear = '''          <button onclick="navigateView('shared-settings')" class="icon-btn" aria-label="Pengaturan">
            <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button onclick="toggleTheme()" class="icon-btn" aria-label="Ganti Tema">'''
replace_once('<button onclick="toggleTheme()" class="icon-btn" aria-label="Ganti Tema">', gear, 'header settings gear')
replace_once(
    """      document.getElementById('header-subline').textContent = isPreg
        ? `Mode Kehamilan • ${formatIndoDate(new Date(), true)}`
        : `Mode Siklus Haid • ${formatIndoDate(new Date(), true)}`;""",
    "      document.getElementById('header-subline').textContent = formatIndoDate(new Date(), true);",
    'header subline')

# --- Compact mobile header so greeting fits beside mode switch + gear + theme ---
polish = (ROOT / 'fragments' / 'visual-polish.css').read_text()
replace_once(
    '  </style>',
    polish + '''    @media (max-width: 480px) {
      .native-app-bar { padding-left: 12px; padding-right: 12px; gap: 7px; }
      .app-bar-left { gap: 8px; }
      .logo-badge { width: 34px; height: 34px; border-radius: 11px; }
      .app-bar-title { font-size: 0.98rem; }
      .app-bar-actions { gap: 6px; }
      .mode-seg-btn { padding: 6px 8px; font-size: 0.72rem; }
      .icon-btn { width: 34px; height: 34px; border-radius: 11px; }
    }
  </style>''',
    'visual polish + compact mobile header')

# --- About Arunika Group + Saweria in settings ---
about = (ROOT / 'fragments' / 'about-v2.html').read_text()
replace_once(
    '            </div>\n          </div>\n        </div>\n\n      </main>',
    '            </div>\n          </div>\n' + about + '        </div>\n\n      </main>',
    'about arunika+saweria')

# --- State: normalize + migrate v1.0 data ---
migration_js = '''    function normalizeState(s) {
      const base = defaultCleanState();
      const out = { ...base, ...(s && typeof s === 'object' ? s : {}) };
      ['contractions', 'kickSessions', 'usgSchedules', 'hospitalBag'].forEach(k => {
        if (!Array.isArray(out[k])) out[k] = base[k];
      });
      if (!out.periodLogs || typeof out.periodLogs !== 'object' || Array.isArray(out.periodLogs)) out.periodLogs = {};
      if (out.mode !== 'period') out.mode = 'pregnancy';
      if (out.theme !== 'dark') out.theme = 'light';
      return out;
    }

    // Migrasi data BundaCare v1.0 (skema lama) agar tidak hilang saat update ke v1.1.
    function migrateLegacyV1() {
      try {
        const raw = localStorage.getItem('bundacare-state-v1');
        if (!raw) return null;
        const old = JSON.parse(raw);
        if (!old || typeof old !== 'object') return null;
        const periodLogs = {};
        Object.entries(old.calendarEvents || {}).forEach(([iso, ev]) => {
          periodLogs[iso] = { flow: 'Tidak Ada', mood: '', symptoms: [],
            note: [ev && ev.type, ev && ev.note].filter(Boolean).join(': ') };
        });
        Object.entries(old.dailyLogs || {}).forEach(([iso, log]) => {
          const cur = periodLogs[iso] || { flow: 'Tidak Ada', mood: '', symptoms: [], note: '' };
          if (log && log.mood) cur.mood = log.mood;
          if (log && log.symptoms) cur.symptoms = [log.symptoms];
          const extra = [
            log && log.weight ? `BB ${log.weight} kg` : '',
            log && (log.bpSys || log.bpDia) ? `Tensi ${log.bpSys || '—'}/${log.bpDia || '—'}` : ''
          ].filter(Boolean).join(' • ');
          cur.note = [cur.note, extra].filter(Boolean).join(' • ');
          periodLogs[iso] = cur;
        });
        return normalizeState({
          theme: old.theme,
          mode: old.mode,
          activeView: old.mode === 'period' ? 'period-home' : 'preg-home',
          userName: old.userName || 'Bunda',
          hphtDate: old.lmpDate || '',
          cycleLength: old.cycleLength || 28,
          periodLength: old.periodLength || 5,
          previewWeek: null,
          activeContractionStart: old.activeContractionStart != null ? old.activeContractionStart : null,
          contractions: old.contractions || [],
          activeKickSession: old.activeKickSession || null,
          kickSessions: old.kickSessions || [],
          periodLogs,
          usgSchedules: (old.reminders || []).map(r => ({
            id: r.id, date: r.date, title: r.title, note: r.time ? `Jam ${r.time}` : ''
          })),
          hospitalBag: (old.hospitalBag && old.hospitalBag.length) ? old.hospitalBag : undefined
        });
      } catch (e) {
        return null;
      }
    }

    function loadAppState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return normalizeState(JSON.parse(raw));
        const migrated = migrateLegacyV1();
        if (migrated) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
        return defaultCleanState();
      } catch (e) {
        return defaultCleanState();
      }
    }'''
old_load = '''    function loadAppState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultCleanState();
        return { ...defaultCleanState(), ...JSON.parse(raw) };
      } catch (e) {
        return defaultCleanState();
      }
    }'''
replace_once(old_load, migration_js, 'state normalize+migration')
replace_once(
    '          state = { ...defaultCleanState(), ...data };',
    '          state = normalizeState(data);',
    'import normalize')

# --- Escape user input rendered via innerHTML ---
replace_once(
    '    function getPregnancyStats() {',
    '''    function escHtml(text) {
      return String(text == null ? '' : text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function getPregnancyStats() {''',
    'escHtml helper')
for old, new, label in [
    ('<div style="font-weight: 800; font-size: 0.88rem; margin-top: 4px;">${u.title}</div>',
     '<div style="font-weight: 800; font-size: 0.88rem; margin-top: 4px;">${escHtml(u.title)}</div>', 'escape usg title'),
    ('${u.note ? `<div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">${u.note}</div>` : \'\'}',
     '${u.note ? `<div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">${escHtml(u.note)}</div>` : \'\'}', 'escape usg note'),
    ("${b.done ? 'text-decoration: line-through; opacity: 0.55;' : ''}\">${b.text}</span>",
     "${b.done ? 'text-decoration: line-through; opacity: 0.55;' : ''}\">${escHtml(b.text)}</span>", 'escape bag text'),
    ('"${item.note}"', '"${escHtml(item.note)}"', 'escape period note'),
    ("item.flow && item.flow !== 'Tidak Ada' ? `Aliran: ${item.flow}` : ''",
     "item.flow && item.flow !== 'Tidak Ada' ? `Aliran: ${escHtml(item.flow)}` : ''", 'escape flow'),
    ("item.mood ? `Mood: ${item.mood}` : ''",
     "item.mood ? `Mood: ${escHtml(item.mood)}` : ''", 'escape mood'),
    ('...(item.symptoms || [])',
     '...(item.symptoms || []).map(s => escHtml(s))', 'escape symptoms'),
]:
    replace_once(old, new, label)

# --- Future HPHT validation ---
replace_once(
    """      if (!val) {
        showToast('Pilih tanggal terlebih dahulu.');
        return;
      }""",
    """      if (!val) {
        showToast('Pilih tanggal terlebih dahulu.');
        return;
      }
      if (parseISO(val) > new Date()) {
        showToast('Tanggal HPHT tidak boleh di masa depan.');
        return;
      }""",
    'quick date validation')
replace_once(
    "      state.hphtDate = document.getElementById('set-hpht-in').value;",
    """      const hphtVal = document.getElementById('set-hpht-in').value;
      if (hphtVal && parseISO(hphtVal) > new Date()) {
        showToast('Tanggal HPHT tidak boleh di masa depan.');
        return;
      }
      state.hphtDate = hphtVal;""",
    'settings date validation')

# --- Export via Android share sheet inside APK (blob download does not work in WebView) ---
old_export = '''    function exportBackupJSON() {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });'''
new_export = '''    function exportBackupJSON() {
      const jsonText = JSON.stringify(state, null, 2);
      if (window.AndroidBridge && AndroidBridge.shareText) {
        AndroidBridge.shareText('BundaCare_Backup_' + toISO(new Date()) + '.json', jsonText);
        showToast('Pilih aplikasi untuk menyimpan cadangan JSON.');
        return;
      }
      const blob = new Blob([jsonText], { type: 'application/json' });'''
replace_once(old_export, new_export, 'export via share')

# --- Android back button behaviour ---
replace_once(
    "    window.addEventListener('DOMContentLoaded', () => {",
    '''    // Tombol kembali Android: tutup modal dulu, lalu kembali ke beranda mode aktif.
    window.__bundacareBack = function () {
      const dialog = document.getElementById('dialog-modal');
      if (dialog && dialog.classList.contains('open')) {
        dialog.classList.remove('open');
        dialogConfirmFn = null;
        return true;
      }
      const research = document.getElementById('research-modal');
      if (research && research.classList.contains('open')) {
        research.classList.remove('open');
        return true;
      }
      const homeView = state.mode === 'period' ? 'period-home' : 'preg-home';
      if (state.activeView !== homeView) {
        navigateView(homeView);
        return true;
      }
      return false;
    };

    window.addEventListener('DOMContentLoaded', () => {''',
    'back handler')

# ================= v1.3: performa ringan + fitur saran sebelumnya =================

# Fonts: variable-font duplicates -> keep one face per family with weight range
import re as _re
_faces = _re.findall(r'@font-face \{.*?\}', html, _re.S)
_keep = []
for _f in _faces:
    if "'Playfair Display'" in _f and 'font-style: normal' in _f and 'font-weight: 700' in _f:
        _keep.append(_f.replace('font-weight: 700', 'font-weight: 600 700'))
    elif "'Plus Jakarta Sans'" in _f and 'font-weight: 400' in _f:
        _keep.append(_f.replace('font-weight: 400', 'font-weight: 400 700'))
if len(_faces) == 7 and len(_keep) == 2:
    for _f in _faces:
        html = html.replace(_f, '', 1)
    html = html.replace('  <style>\n', '  <style>\n' + '\n'.join(_keep) + '\n', 1)
    print('ok fonts deduped 7 -> 2 variable faces')
else:
    sys.exit(f'FAIL font dedupe faces={len(_faces)} keep={len(_keep)}')

# Modal backdrop blur is expensive on entry GPUs; keep dim only
replace_once('      backdrop-filter: blur(4px);\n', '', 'modal blur removed')

# Agenda: add time input (for reminder) + health journal card
replace_once(
    '''                <div class="grid-2-equal" style="gap: 8px;">
                  <input type="date" id="usg-date-in" class="form-input" />
                  <input type="text" id="usg-title-in" class="form-input" placeholder="Contoh: USG Trimester 3" />
                </div>''',
    '''                <div class="grid-2-equal" style="gap: 8px;">
                  <input type="date" id="usg-date-in" class="form-input" />
                  <input type="time" id="usg-time-in" class="form-input" value="09:00" aria-label="Jam kontrol" />
                </div>
                <input type="text" id="usg-title-in" class="form-input" placeholder="Contoh: USG Trimester 3" />''',
    'agenda time input')
health = (ROOT / 'fragments' / 'health-journal.html').read_text()
replace_once(
    '              </div>\n            </div>\n          </section>\n\n        </div>\n\n        <!-- =================================================================\n             MODE B:',
    '              </div>\n            </div>\n' + health + '          </section>\n\n        </div>\n\n        <!-- =================================================================\n             MODE B:',
    'health journal card')

# Settings extra (reminders/theme/PIN/report) before About card
extra = (ROOT / 'fragments' / 'settings-extra.html').read_text()
replace_once(
    '          <!-- TENTANG APLIKASI: ARUNIKA GROUP & SAWERIA -->',
    extra + '\n          <!-- TENTANG APLIKASI: ARUNIKA GROUP & SAWERIA -->',
    'settings extra')

# Onboarding + PIN overlays
overlays = (ROOT / 'fragments' / 'overlays.html').read_text()
replace_once('  <div id="toast-stack" class="toast-stack"></div>',
             overlays + '  <div id="toast-stack" class="toast-stack"></div>', 'overlays')

# Adaptive-cycle note in insights
replace_once(
    '                <div id="future-cycles-list"',
    '                <div id="ins-adaptive-note" style="font-size: 0.74rem; color: var(--text-muted);"></div>\n                <div id="future-cycles-list"',
    'adaptive note slot')

# State defaults for v1.3 fields (fresh install + normalized loads)
replace_once(
    '        hospitalBag: JSON.parse(JSON.stringify(DEFAULT_BAG))',
    """        hospitalBag: JSON.parse(JSON.stringify(DEFAULT_BAG)),
        healthLogs: [],
        reminders: { vitaminEnabled: false, vitaminTime: '08:00', kickEnabled: false, kickTime: '19:00', agendaEnabled: true },
        onboarded: false,
        pinHash: ''""",
    'clean state v13 fields')
replace_once(
    "      if (!out.periodLogs || typeof out.periodLogs !== 'object' || Array.isArray(out.periodLogs)) out.periodLogs = {};",
    """      if (!out.periodLogs || typeof out.periodLogs !== 'object' || Array.isArray(out.periodLogs)) out.periodLogs = {};
      if (!Array.isArray(out.healthLogs)) out.healthLogs = [];
      if (!out.reminders || typeof out.reminders !== 'object') out.reminders = {};
      out.reminders = { vitaminEnabled: false, vitaminTime: '08:00', kickEnabled: false, kickTime: '19:00', agendaEnabled: true, ...out.reminders };
      out.onboarded = !!out.onboarded;
      if (typeof out.pinHash !== 'string') out.pinHash = '';""",
    'state v13 defaults')
replace_once("      if (out.theme !== 'dark') out.theme = 'light';",
             "      if (out.theme !== 'dark' && out.theme !== 'system') out.theme = 'light';",
             'theme system allowed')
replace_once('          hospitalBag: (old.hospitalBag && old.hospitalBag.length) ? old.hospitalBag : undefined',
             '          hospitalBag: (old.hospitalBag && old.hospitalBag.length) ? old.hospitalBag : undefined,\n          onboarded: true',
             'migration onboarded')

# Reminder sync hook on every save (debounced inside syncReminders)
replace_once(
    """    function saveAppState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        showToast('Gagal menyimpan ke penyimpanan lokal.');
      }
    }""",
    """    function saveAppState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        showToast('Gagal menyimpan ke penyimpanan lokal.');
      }
      if (window.__syncReminders) window.__syncReminders();
      if (window.__syncWidget) window.__syncWidget();
    }""",
    'save sync hook')

# Adaptive cycle length in period stats + insights
replace_once(
    '      const cycleLen = Number(state.cycleLength) || 28;',
    '      const cycleInfo = adaptiveCycleInfo();\n      const cycleLen = cycleInfo.length;',
    'adaptive cycle stats')
replace_once(
    """      return {
        hasDate: true, start, cycleLen, periodLen, cycleDay: modDay, phase,""",
    """      return {
        hasDate: true, start, cycleLen, periodLen, cycleDay: modDay, phase, cycleInfo,""",
    'adaptive cycle return')
replace_once(
    "      document.getElementById('ins-cycle-len').textContent = `${state.cycleLength || 28} Hari`;",
    """      document.getElementById('ins-cycle-len').textContent = `${per.cycleLen} Hari`;
      document.getElementById('ins-adaptive-note').textContent = per.cycleInfo && per.cycleInfo.adaptive
        ? `Prediksi adaptif dari ${per.cycleInfo.samples} siklus asli Bunda (variasi ${per.cycleInfo.variability} hari). Makin rajin mencatat haid, makin akurat.`
        : 'Prediksi memakai panjang siklus di Pengaturan. Catat hari pertama haid tiap siklus agar prediksi jadi adaptif otomatis.';
      document.getElementById('per-cycle-len-pill').textContent = `Siklus ${per.cycleLen} Hari${per.cycleInfo && per.cycleInfo.adaptive ? ' (adaptif)' : ''}`;""",
    'adaptive insights text')

# Render hooks: health journal + extra settings
replace_once(
    "      document.getElementById('set-count-period').textContent = `${Object.keys(state.periodLogs).length} hari`;",
    "      document.getElementById('set-count-period').textContent = `${Object.keys(state.periodLogs).length} hari`;\n      if (typeof renderExtraSettings === 'function') renderExtraSettings();",
    'render extra settings hook')
replace_once(
    """          </label>
          <button onclick="deleteBagItem(${b.id})" style="color: var(--text-subtle); padding: 4px;">✕</button>
        </div>
      `).join('');
    }""",
    """          </label>
          <button onclick="deleteBagItem(${b.id})" style="color: var(--text-subtle); padding: 4px;">✕</button>
        </div>
      `).join('');
      if (typeof renderHealthJournal === 'function') renderHealthJournal();
    }""",
    'render health hook')

# Agenda time stored + shown
replace_once(
    "      const note = document.getElementById('usg-note-in').value.trim();",
    "      const note = document.getElementById('usg-note-in').value.trim();\n      const time = document.getElementById('usg-time-in').value || '09:00';",
    'agenda time read')
replace_once(
    '      state.usgSchedules.push({ id: Date.now(), date, title, note });',
    '      state.usgSchedules.push({ id: Date.now(), date, time, title, note });',
    'agenda time store')
replace_once(
    '<span class="badge">${formatIndoDate(parseISO(u.date), true)}</span>',
    '<span class="badge">${formatIndoDate(parseISO(u.date), true)}${u.time ? \' • \' + escHtml(u.time) : \'\'}</span>',
    'agenda time badge')

# Perf: partial kick update + haptics; contraction start partial
replace_once(
    """      state.activeKickSession.count += 1;
      state.activeKickSession.taps.push(now);
      const count = state.activeKickSession.count;

      saveAppState();
      renderAll();""",
    """      state.activeKickSession.count += 1;
      state.activeKickSession.taps.push(now);
      const count = state.activeKickSession.count;
      haptic(16);

      saveAppState();
      updateKickUI();""",
    'kick partial render')
replace_once(
    """        state.contractions.unshift({ id: now, startTime, endTime: now, durationSec, intervalSec });""",
    """        haptic(24);
        state.contractions.unshift({ id: now, startTime, endTime: now, durationSec, intervalSec });""",
    'contraction haptic')

# Theme cycle light -> dark -> system, resolved in applyTheme
replace_once(
    """    function toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveAppState();
      applyTheme();
    }""",
    """    function toggleTheme() {
      state.theme = state.theme === 'light' ? 'dark' : (state.theme === 'dark' ? 'system' : 'light');
      saveAppState();
      applyTheme();
      showToast(state.theme === 'system' ? 'Tema mengikuti sistem HP.' : (state.theme === 'dark' ? 'Tema gelap aktif.' : 'Tema terang aktif.'));
    }""",
    'theme cycle')
replace_once(
    "      const isDark = state.theme === 'dark';",
    "      const isDark = typeof resolvedDark === 'function' ? resolvedDark() : state.theme === 'dark';",
    'theme resolved')
replace_once(
    "      document.getElementById('rail-theme-badge').textContent = isDark ? 'Gelap' : 'Terang';",
    "      document.getElementById('rail-theme-badge').textContent = state.theme === 'system' ? 'Sistem' : (isDark ? 'Gelap' : 'Terang');",
    'theme badge')

# Perf: nav re-render only when signature changes
replace_once(
    """    function renderNavigationBars() {
      const routes = MODE_ROUTES[state.mode];
      const isPeriod = state.mode === 'period';""",
    """    let lastNavSig = '';
    function renderNavigationBars() {
      const routes = MODE_ROUTES[state.mode];
      const isPeriod = state.mode === 'period';
      const navSig = [state.mode, state.activeView,
        state.activeKickSession ? state.activeKickSession.count : -1,
        state.activeContractionStart !== null ? 1 : 0].join('|');
      if (navSig === lastNavSig) return;
      lastNavSig = navSig;""",
    'nav signature cache')

# Perf: settings form only re-rendered when settings is open
replace_once(
    """      if (isPreg) renderPregnancyViews();
      else renderPeriodViews();

      renderSettingsView();""",
    """      if (isPreg) renderPregnancyViews();
      else renderPeriodViews();

      if (isSettings) renderSettingsView();""",
    'settings render gate')

# View-enter animation only on navigation
replace_once(
    """    function navigateView(viewId) {
      state.activeView = viewId;
      saveAppState();
      document.getElementById('native-scroll-body').scrollTop = 0;
      renderAll();
    }""",
    """    function navigateView(viewId) {
      state.activeView = viewId;
      saveAppState();
      document.getElementById('native-scroll-body').scrollTop = 0;
      renderAll();
      const target = viewId === 'shared-settings'
        ? document.getElementById('mode-settings-root')
        : document.getElementById('view-' + viewId);
      if (target) {
        target.classList.remove('view-enter');
        void target.offsetWidth;
        target.classList.add('view-enter');
      }
    }""",
    'navigate view-enter')

# Features JS + startup (PIN lock / onboarding / reminder sync / system theme listener)
features = (ROOT / 'fragments' / 'features-v13.js').read_text()
replace_once(
    "    window.addEventListener('DOMContentLoaded', () => {",
    features + "\n    window.addEventListener('DOMContentLoaded', () => {",
    'features v13 js')
replace_once(
    """    window.addEventListener('DOMContentLoaded', () => {
      if (state.activeContractionStart !== null) startContractionClock();
      if (state.activeKickSession !== null) startKickClock();
      renderAll();
    });""",
    """    window.addEventListener('DOMContentLoaded', () => {
      if (state.activeContractionStart !== null) startContractionClock();
      if (state.activeKickSession !== null) startKickClock();
      renderAll();
      syncReminders();
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (state.theme === 'system') applyTheme();
        });
      }
      if (state.pinHash) {
        document.getElementById('pin-lock-modal').classList.add('open');
        setTimeout(() => document.getElementById('pin-unlock-in').focus(), 350);
      } else {
        maybeShowOnboarding();
      }
    });""",
    'startup v13')

replace_once(
    '''    function toggleContractionTimer() {
      const now = Date.now();''',
    '''    function toggleContractionTimer(atTime) {
      const now = atTime || Date.now();''',
    'contraction widget timestamp')
replace_once(
    '      renderAll();\n      syncReminders();',
    '      renderAll();\n      syncReminders();\n      consumeWidgetActions();\n      syncWidgetState();',
    'startup widget consume')

# ================= v1.6: adopsi fitur Flo yang aman lokal =================
_moods = ['Bahagia', 'Tenang', 'Sensitif', 'Lelah', 'Cemas', 'Sedih', 'Mudah Marah',
          'Bersemangat', 'Romantis', 'Stres', 'Percaya Diri', 'Biasa Saja']
replace_once(
    """                  <div id="per-mood-chips" class="chip-row">
                    <button type="button" onclick="pickChip('per-mood-chips', 'Bahagia')" class="chip">Bahagia</button>
                    <button type="button" onclick="pickChip('per-mood-chips', 'Tenang')" class="chip">Tenang</button>
                    <button type="button" onclick="pickChip('per-mood-chips', 'Sensitif')" class="chip">Sensitif</button>
                    <button type="button" onclick="pickChip('per-mood-chips', 'Lelah')" class="chip">Lelah</button>
                    <button type="button" onclick="pickChip('per-mood-chips', 'Cemas')" class="chip">Cemas</button>
                  </div>""",
    '                  <div id="per-mood-chips" class="chip-row">\n' +
    '\n'.join(f"                    <button type=\"button\" onclick=\"pickChip('per-mood-chips', '{m}')\" class=\"chip\">{m}</button>" for m in _moods) +
    '\n                  </div>',
    'mood library')

_sym_groups = [
    ('Nyeri', ['Kram Perut', 'Sakit Kepala', 'Migrain', 'Nyeri Payudara', 'Punggung Pegal',
               'Nyeri Panggul', 'Nyeri Sendi']),
    ('Tubuh & Pencernaan', ['Kembung', 'Mual', 'Diare', 'Sembelit', 'Jerawat', 'Kulit Berminyak',
                            'Rambut Rontok', 'Payudara Bengkak', 'Kaki Bengkak',
                            'Nafsu Makan Naik', 'Mengidam Manis', 'Mengidam Asin', 'Bercak', 'Gatal']),
    ('Energi & Tidur', ['Sulit Tidur', 'Tidur Nyenyak', 'Mengantuk', 'Energi Tinggi',
                        'Kelelahan', 'Sulit Fokus', 'Kabut Otak']),
    ('Perimenopause', ['Hot Flashes', 'Keringat Malam', 'Vagina Kering',
                       'Jantung Berdebar', 'Kesemutan']),
]
_sym_html = []
for _label, _items in _sym_groups:
    _sym_html.append(f'                    <div style="width: 100%; font-size: 0.68rem; font-weight: 800; color: var(--text-muted); margin-top: 4px;">{_label}</div>')
    _sym_html += [f'                    <button type="button" onclick="toggleChip(this)" class="chip">{s}</button>' for s in _items]
replace_once(
    """                  <div id="per-sym-chips" class="chip-row">
                    <button type="button" onclick="toggleChip(this)" class="chip">Kram Perut</button>
                    <button type="button" onclick="toggleChip(this)" class="chip">Sakit Kepala</button>
                    <button type="button" onclick="toggleChip(this)" class="chip">Nyeri Payudara</button>
                    <button type="button" onclick="toggleChip(this)" class="chip">Punggung Pegal</button>
                    <button type="button" onclick="toggleChip(this)" class="chip">Jerawat</button>
                  </div>""",
    '                  <div id="per-sym-chips" class="chip-row">\n' + '\n'.join(_sym_html) + '\n                  </div>',
    'symptom library')

# BBT / LH / lendir fields in daily logger
replace_once(
    """                <div class="form-group">
                  <label class="form-label">Catatan Pribadi</label>""",
    """                <div class="form-group">
                  <label class="form-label">Program Hamil — Suhu Basal, Tes LH &amp; Lendir</label>
                  <div class="grid-2-equal" style="gap: 8px;">
                    <input type="number" id="per-bbt-in" class="form-input" placeholder="Suhu basal °C (mis. 36.5)" step="0.01" min="34" max="40" />
                    <div id="per-lh-chips" class="chip-row" style="align-items: center;">
                      <button type="button" onclick="pickChip('per-lh-chips', 'LH Negatif')" class="chip">LH Negatif</button>
                      <button type="button" onclick="pickChip('per-lh-chips', 'LH Positif')" class="chip">LH Positif</button>
                    </div>
                  </div>
                  <div id="per-discharge-chips" class="chip-row" style="margin-top: 8px;">
                    <button type="button" onclick="pickChip('per-discharge-chips', 'Lendir Kering')" class="chip">Lendir Kering</button>
                    <button type="button" onclick="pickChip('per-discharge-chips', 'Lengket')" class="chip">Lengket</button>
                    <button type="button" onclick="pickChip('per-discharge-chips', 'Krim')" class="chip">Krim</button>
                    <button type="button" onclick="pickChip('per-discharge-chips', 'Basah')" class="chip">Basah</button>
                    <button type="button" onclick="pickChip('per-discharge-chips', 'Putih Telur')" class="chip">Putih Telur</button>
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Catatan Pribadi</label>""",
    'ttc fields')

# Save/load TTC fields (LH chip label carries prefix; store clean value)
replace_once(
    """      state.periodLogs[selectedCalISO] = {
        flow: flowBtn ? flowBtn.textContent : 'Tidak Ada',
        mood: moodBtn ? moodBtn.textContent : '',
        symptoms,
        note
      };""",
    """      const lhBtn = document.querySelector('#per-lh-chips .chip.selected');
      const dischargeBtn = document.querySelector('#per-discharge-chips .chip.selected');
      const bbtVal = parseFloat(document.getElementById('per-bbt-in').value);
      state.periodLogs[selectedCalISO] = {
        flow: flowBtn ? flowBtn.textContent : 'Tidak Ada',
        mood: moodBtn ? moodBtn.textContent : '',
        symptoms,
        note,
        bbt: bbtVal || null,
        lh: lhBtn ? lhBtn.textContent.replace('LH ', '') : '',
        discharge: dischargeBtn ? dischargeBtn.textContent.replace('Lendir ', '') : ''
      };""",
    'ttc save')
replace_once(
    "      document.querySelectorAll('#per-sym-chips .chip').forEach(b => b.classList.toggle('selected', (entry.symptoms || []).includes(b.textContent)));",
    """      document.querySelectorAll('#per-sym-chips .chip').forEach(b => b.classList.toggle('selected', (entry.symptoms || []).includes(b.textContent)));
      document.getElementById('per-bbt-in').value = entry.bbt || '';
      document.querySelectorAll('#per-lh-chips .chip').forEach(b => b.classList.toggle('selected', b.textContent === 'LH ' + (entry.lh || '')));
      document.querySelectorAll('#per-discharge-chips .chip').forEach(b => b.classList.toggle('selected', b.textContent.replace('Lendir ', '') === (entry.discharge || '')));""",
    'ttc load')

# Pill card on period home (after hormone guidance card close, before section end of period-home)
_pill = (ROOT / 'fragments' / 'pill-card.html').read_text()
replace_once(
    '            </div>\n          </section>\n\n          <!-- VIEW H2: KALENDER HAID & PENCATAT HARIAN -->',
    '            </div>\n' + _pill + '          </section>\n\n          <!-- VIEW H2: KALENDER HAID & PENCATAT HARIAN -->',
    'pill card placement')

# Flo insights cards at end of insights view
_flo = (ROOT / 'fragments' / 'flo-insights.html').read_text()
replace_once(
    '                <div id="period-logs-history" style="display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto;" class="native-scroll"></div>\n              </div>\n            </div>\n          </section>',
    '                <div id="period-logs-history" style="display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto;" class="native-scroll"></div>\n              </div>\n            </div>\n' + _flo + '          </section>',
    'flo insights cards')

# Pill reminder in settings + defaults + sync
replace_once(
    """              <label style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 0.84rem; font-weight: 700;">
                <span>Ingatkan jadwal kontrol / USG</span>""",
    """              <label style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 0.84rem; font-weight: 700;">
                <span>Pil KB harian</span>
                <span style="display: flex; align-items: center; gap: 8px;">
                  <input type="time" id="rem-pill-time" class="form-input" style="width: 118px; min-height: 40px;" value="21:00" onchange="saveReminderSettings()" />
                  <input type="checkbox" id="rem-pill-on" onchange="saveReminderSettings()" style="width: 20px; height: 20px; accent-color: var(--sage-primary);" />
                </span>
              </label>
              <label style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 0.84rem; font-weight: 700;">
                <span>Ingatkan jadwal kontrol / USG</span>""",
    'pill reminder settings')
html = html.replace("agendaEnabled: true, ...out.reminders",
                    "agendaEnabled: true, pillEnabled: false, pillTime: '21:00', ...out.reminders")
html = html.replace("reminders: { vitaminEnabled: false, vitaminTime: '08:00', kickEnabled: false, kickTime: '19:00', agendaEnabled: true }",
                    "reminders: { vitaminEnabled: false, vitaminTime: '08:00', kickEnabled: false, kickTime: '19:00', agendaEnabled: true, pillEnabled: false, pillTime: '21:00' },\n        pillLogs: {}")
replace_once(
    "      if (!Array.isArray(out.healthLogs)) out.healthLogs = [];",
    "      if (!Array.isArray(out.healthLogs)) out.healthLogs = [];\n      if (!out.pillLogs || typeof out.pillLogs !== 'object' || Array.isArray(out.pillLogs)) out.pillLogs = {};",
    'pill logs default')
replace_once(
    "        agendaEnabled: document.getElementById('rem-agenda-on').checked\n      };",
    "        agendaEnabled: document.getElementById('rem-agenda-on').checked,\n        pillEnabled: document.getElementById('rem-pill-on').checked,\n        pillTime: document.getElementById('rem-pill-time').value || '21:00'\n      };",
    'pill reminder save')
replace_once(
    "      set('rem-agenda-on', r.agendaEnabled !== false);",
    "      set('rem-agenda-on', r.agendaEnabled !== false);\n      set('rem-pill-on', r.pillEnabled);\n      setVal('rem-pill-time', r.pillTime);",
    'pill reminder render')
replace_once(
    "        if (r.agendaEnabled !== false) {",
    """        if (r.pillEnabled) {
          const t = parseTime(r.pillTime, '21:00');
          daily.push({ id: 103, title: 'Waktunya pil KB, Bunda', body: 'Jangan lupa pil KB hari ini ya, Bunda.', hour: t.hour, minute: t.minute });
        }
        if (r.agendaEnabled !== false) {""",
    'pill reminder sync')
replace_once(
    "      if ((state.reminders.vitaminEnabled || state.reminders.kickEnabled) &&",
    "      if ((state.reminders.vitaminEnabled || state.reminders.kickEnabled || state.reminders.pillEnabled) &&",
    'pill permission ask')

# Render hooks for pill card + flo insights at end of renderPeriodViews
replace_once(
    "      document.getElementById('set-count-period').textContent",
    "      document.getElementById('set-count-period').textContent",
    'noop anchor check')
import re as _re2
_m = _re2.search(r"(      histEl\.innerHTML = .*?\n)(    \}\n)", html, _re2.S)
if _m:
    html = html[:_m.end(1)] + "      if (typeof renderPillCard === 'function') renderPillCard();\n      if (typeof renderFloInsights === 'function') renderFloInsights();\n" + html[_m.end(1):]
    print('ok period render hooks')
else:
    sys.exit('FAIL period render hooks anchor')

# v1.7: nama resmi BundaCare Arunika di header aplikasi
replace_once(
    '<div style="font-family: var(--font-serif); font-weight: 700; font-size: 1.12rem;">BundaCare</div>',
    '<div style="font-family: var(--font-serif); font-weight: 700; font-size: 1.12rem;">BundaCare <span style="color: var(--sage-primary);">Arunika</span></div>',
    'header brand name')

for forbidden in ('cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'):
    if forbidden in html:
        sys.exit(f'FAIL still references {forbidden}')

out = ROOT / 'app/src/main/assets/index.html'
out.write_text(html)
print(f'WROTE {out} ({len(html)} bytes)')
