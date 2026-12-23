
    /* =====================================================================
       9. FITUR v1.3 — jurnal kesehatan, laporan dokter, prediksi adaptif,
          pengingat notifikasi, onboarding, PIN, tema sistem, getar halus
       ===================================================================== */
    function haptic(ms) {
      try {
        if (window.AndroidBridge && AndroidBridge.vibrate) AndroidBridge.vibrate(ms || 18);
        else if (navigator.vibrate) navigator.vibrate(ms || 18);
      } catch (e) { /* abaikan */ }
    }

    /* --- Prediksi siklus adaptif dari riwayat haid asli --- */
    function periodStartDates() {
      const flowDays = Object.keys(state.periodLogs || {})
        .filter(iso => state.periodLogs[iso] && state.periodLogs[iso].flow && state.periodLogs[iso].flow !== 'Tidak Ada')
        .sort();
      const starts = [];
      flowDays.forEach(iso => {
        const d = parseISO(iso);
        const prev = starts[starts.length - 1];
        if (!prev || (d - prev) / 86400000 > (Number(state.periodLength) || 5) + 3) starts.push(d);
      });
      const hpht = parseISO(state.hphtDate);
      if (hpht && !starts.some(d => Math.abs((d - hpht) / 86400000) <= 3)) starts.push(hpht);
      return starts.sort((a, b) => a - b);
    }

    function adaptiveCycleInfo() {
      const starts = periodStartDates();
      const intervals = [];
      for (let i = 1; i < starts.length; i++) {
        const gap = Math.round((starts[i] - starts[i - 1]) / 86400000);
        if (gap >= 15 && gap <= 60) intervals.push(gap);
      }
      const recent = intervals.slice(-6);
      if (!recent.length) return { adaptive: false, length: Number(state.cycleLength) || 28, samples: 0, variability: 0 };
      const avg = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
      return {
        adaptive: true,
        length: Math.min(45, Math.max(20, avg)),
        samples: recent.length,
        variability: Math.max(...recent) - Math.min(...recent)
      };
    }

    /* --- Jurnal kesehatan kehamilan (BB & tensi) --- */
    function ensureHealthLogs() { if (!Array.isArray(state.healthLogs)) state.healthLogs = []; }
    function addHealthLog() {
      ensureHealthLogs();
      const date = document.getElementById('health-date-in').value || toISO(new Date());
      const weight = parseFloat(document.getElementById('health-weight-in').value);
      const sys = parseInt(document.getElementById('health-sys-in').value, 10);
      const dia = parseInt(document.getElementById('health-dia-in').value, 10);
      const note = document.getElementById('health-note-in').value.trim();
      if (!weight && !sys && !dia && !note) {
        showToast('Isi minimal berat badan, tensi, atau catatan.');
        return;
      }
      if ((sys && !dia) || (!sys && dia)) {
        showToast('Tensi diisi sepasang ya, Bunda (atas & bawah).');
        return;
      }
      state.healthLogs.push({
        id: Date.now(), date,
        weight: weight || null, sys: sys || null, dia: dia || null, note
      });
      state.healthLogs.sort((a, b) => a.date.localeCompare(b.date));
      ['health-weight-in', 'health-sys-in', 'health-dia-in', 'health-note-in'].forEach(id => {
        document.getElementById(id).value = '';
      });
      haptic(16);
      saveAppState();
      renderPregnancyViews();
      showToast('Catatan kesehatan tersimpan.');
    }

    function deleteHealthLog(id) {
      ensureHealthLogs();
      state.healthLogs = state.healthLogs.filter(h => h.id !== id);
      saveAppState();
      renderPregnancyViews();
    }

    function renderHealthJournal() {
      const listEl = document.getElementById('health-list');
      const chartEl = document.getElementById('health-chart');
      if (!listEl || !chartEl) return;
      ensureHealthLogs();
      const dateIn = document.getElementById('health-date-in');
      if (dateIn && !dateIn.value) dateIn.value = toISO(new Date());
      const logs = [...state.healthLogs].sort((a, b) => b.date.localeCompare(a.date));

      const withWeight = [...state.healthLogs].filter(h => h.weight).slice(-8);
      if (withWeight.length >= 2) {
        const weights = withWeight.map(h => h.weight);
        const min = Math.min(...weights), max = Math.max(...weights);
        const span = Math.max(1, max - min);
        chartEl.innerHTML = `
          <div style="font-size: 0.72rem; font-weight: 800; color: var(--text-muted); margin-bottom: 6px;">TREN BERAT BADAN (KG)</div>
          <div style="display: flex; align-items: flex-end; gap: 7px; height: 76px;">
            ${withWeight.map(h => {
              const pct = 22 + Math.round(((h.weight - min) / span) * 78);
              const d = parseISO(h.date);
              return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px;">
                <span class="tabular-nums" style="font-size: 0.66rem; font-weight: 800; color: var(--sage-primary);">${h.weight}</span>
                <div style="width: 100%; max-width: 30px; height: ${pct}%; border-radius: 8px 8px 3px 3px; background: linear-gradient(180deg, #7FB89B, #4E8669);"></div>
                <span style="font-size: 0.62rem; color: var(--text-muted);">${d.getDate()}/${d.getMonth() + 1}</span>
              </div>`;
            }).join('')}
          </div>`;
      } else {
        chartEl.innerHTML = '';
      }

      listEl.innerHTML = !logs.length
        ? `<div style="text-align: center; padding: 16px; font-size: 0.78rem; color: var(--text-muted);">Belum ada catatan BB/tensi. Catat hasil kontrol pertama Bunda di atas.</div>`
        : logs.map(h => `
          <div class="list-item">
            <div>
              <strong style="font-size: 0.84rem;">${formatIndoDate(parseISO(h.date), true)}</strong>
              <div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">
                ${[h.weight ? `BB <strong>${h.weight} kg</strong>` : '',
                   h.sys ? `Tensi <strong>${h.sys}/${h.dia}</strong>` : '',
                   h.note ? escHtml(h.note) : ''].filter(Boolean).join(' • ')}
              </div>
            </div>
            <button onclick="deleteHealthLog(${h.id})" class="icon-btn" style="width: 34px; height: 34px;">✕</button>
          </div>`).join('');
    }

    /* --- Laporan ringkas untuk dokter/bidan --- */
    function buildDoctorReport() {
      const p = getPregnancyStats();
      const lines = [];
      lines.push('LAPORAN BUNDACARE — by Arunika Group');
      lines.push(`Nama: ${state.userName || 'Bunda'}`);
      lines.push(`Tanggal laporan: ${formatIndoDate(new Date())}`);
      if (p.hasDate) {
        lines.push(`HPHT: ${formatIndoDate(p.hpht)}`);
        lines.push(`Usia kehamilan: ${p.weeks} minggu ${p.days} hari (Trimester ${p.trimester})`);
        lines.push(`Perkiraan lahir (HPL): ${formatIndoDate(p.edd)}`);
      }
      ensureHealthLogs();
      const health = [...state.healthLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
      if (health.length) {
        lines.push('', 'Jurnal BB & tensi terakhir:');
        health.forEach(h => lines.push(`- ${formatIndoDate(parseISO(h.date), true)}: ${[
          h.weight ? `BB ${h.weight} kg` : '', h.sys ? `tensi ${h.sys}/${h.dia}` : '', h.note || ''
        ].filter(Boolean).join(', ')}`));
      }
      if (state.kickSessions.length) {
        const full = state.kickSessions.filter(s => s.count >= 10);
        lines.push('', `Gerakan bayi: ${state.kickSessions.length} sesi tercatat` +
          (full.length ? `, rata-rata 10 gerakan dalam ${Math.round(full.reduce((a, s) => a + s.durationSec, 0) / full.length / 60)} menit` : ''));
        state.kickSessions.slice(0, 3).forEach(s => lines.push(
          `- ${formatIndoDate(new Date(s.startTime), true)}: ${s.count} gerakan dalam ${fmtDuration(s.durationSec)} (minggu ke-${s.gestWeek})`));
      }
      if (state.contractions.length) {
        lines.push('', `Kontraksi tercatat: ${state.contractions.length}x, terakhir ${formatIndoDate(new Date(state.contractions[0].startTime), true)} durasi ${fmtDuration(state.contractions[0].durationSec)}`);
      }
      const upcoming = state.usgSchedules.filter(u => u.date >= toISO(new Date())).slice(0, 3);
      if (upcoming.length) {
        lines.push('', 'Jadwal kontrol berikutnya:');
        upcoming.forEach(u => lines.push(`- ${formatIndoDate(parseISO(u.date), true)}${u.time ? ' jam ' + u.time : ''}: ${u.title}${u.note ? ' (' + u.note + ')' : ''}`));
      }
      lines.push('', 'Dibuat dengan BundaCare by Arunika Group — alat bantu pencatatan, bukan pengganti saran medis.');
      return lines.join('\n');
    }

    function shareDoctorReport() {
      const text = buildDoctorReport();
      if (window.AndroidBridge && AndroidBridge.shareReport) {
        AndroidBridge.shareReport('Laporan BundaCare', text);
        return;
      }
      if (navigator.share) { navigator.share({ title: 'Laporan BundaCare', text }).catch(() => {}); return; }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => showToast('Laporan disalin, siap ditempel ke WhatsApp.'));
      }
    }

    /* --- Pengingat notifikasi (disinkronkan ke Android) --- */
    let reminderSyncTimer = null;
    function syncReminders() {
      if (!window.AndroidBridge || !AndroidBridge.syncReminders) return;
      clearTimeout(reminderSyncTimer);
      reminderSyncTimer = setTimeout(() => {
        const r = state.reminders || {};
        const daily = [];
        const once = [];
        const parseTime = (t, fallback) => {
          const parts = String(t || fallback).split(':').map(Number);
          return { hour: parts[0] || 0, minute: parts[1] || 0 };
        };
        if (r.vitaminEnabled) {
          const t = parseTime(r.vitaminTime, '08:00');
          daily.push({ id: 101, title: 'Waktunya vitamin, Bunda', body: 'Jangan lupa vitamin kehamilannya ya, Bunda.', hour: t.hour, minute: t.minute });
        }
        const p = getPregnancyStats();
        if (r.kickEnabled && p.hasDate && p.weeks >= 28) {
          const t = parseTime(r.kickTime, '19:00');
          daily.push({ id: 102, title: 'Hitung gerakan bayi', body: 'Luangkan waktu menghitung 10 gerakan si kecil hari ini.', hour: t.hour, minute: t.minute });
        }
        if (r.agendaEnabled !== false) {
          state.usgSchedules.forEach(u => {
            const d = parseISO(u.date);
            if (!d) return;
            const t = parseTime(u.time, '09:00');
            d.setHours(t.hour, t.minute, 0, 0);
            if (d.getTime() > Date.now()) {
              once.push({ id: 1000 + (Math.abs(u.id) % 8000), title: 'Jadwal kontrol hari ini', body: u.title + (u.note ? ' — ' + u.note : ''), epochMillis: d.getTime() });
            }
          });
        }
        try { AndroidBridge.syncReminders(JSON.stringify({ daily, once })); } catch (e) { /* abaikan */ }
      }, 350);
    }
    window.__syncReminders = syncReminders;

    function saveReminderSettings() {
      state.reminders = {
        vitaminEnabled: document.getElementById('rem-vitamin-on').checked,
        vitaminTime: document.getElementById('rem-vitamin-time').value || '08:00',
        kickEnabled: document.getElementById('rem-kick-on').checked,
        kickTime: document.getElementById('rem-kick-time').value || '19:00',
        agendaEnabled: document.getElementById('rem-agenda-on').checked
      };
      saveAppState();
      if ((state.reminders.vitaminEnabled || state.reminders.kickEnabled) &&
          window.AndroidBridge && AndroidBridge.requestNotificationPermission) {
        AndroidBridge.requestNotificationPermission();
      }
      showToast('Pengingat disimpan.');
    }

    function renderExtraSettings() {
      const r = state.reminders || {};
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
      const setVal = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
      set('rem-vitamin-on', r.vitaminEnabled);
      set('rem-kick-on', r.kickEnabled);
      set('rem-agenda-on', r.agendaEnabled !== false);
      setVal('rem-vitamin-time', r.vitaminTime);
      setVal('rem-kick-time', r.kickTime);
      setVal('theme-select', state.theme || 'light');
      const hasPin = !!state.pinHash;
      const label = document.getElementById('pin-label');
      if (label) label.textContent = hasPin ? 'PIN aktif — masukkan PIN baru untuk mengganti' : 'PIN Kunci Aplikasi (4–6 angka)';
      const removeBtn = document.getElementById('pin-remove-btn');
      if (removeBtn) removeBtn.style.display = hasPin ? '' : 'none';
    }

    /* --- Tema: terang / gelap / sistem --- */
    function resolvedDark() {
      if (state.theme === 'dark') return true;
      if (state.theme === 'system') return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      return false;
    }
    function setThemeChoice(choice) {
      state.theme = choice;
      saveAppState();
      applyTheme();
      showToast(choice === 'system' ? 'Tema mengikuti sistem HP.' : (choice === 'dark' ? 'Tema gelap aktif.' : 'Tema terang aktif.'));
    }

    /* --- PIN kunci aplikasi --- */
    function hashPin(pin) {
      let h1 = 0x811c9dc5, h2 = 0x01000193;
      const text = 'bundacare-arunika:' + pin;
      for (let i = 0; i < text.length; i++) {
        h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193);
        h2 = Math.imul(h2 + text.charCodeAt(i), 0x85ebca6b);
      }
      return (h1 >>> 0).toString(16) + '-' + (h2 >>> 0).toString(16);
    }
    function savePin() {
      const pin = document.getElementById('pin-in').value.trim();
      if (!/^\d{4,6}$/.test(pin)) {
        showToast('PIN harus 4–6 angka.');
        return;
      }
      state.pinHash = hashPin(pin);
      document.getElementById('pin-in').value = '';
      saveAppState();
      renderExtraSettings();
      showToast('PIN terpasang. Aplikasi terkunci tiap dibuka.');
    }
    function removePin() {
      openDialog('Hapus PIN?', 'Aplikasi tidak akan terkunci lagi saat dibuka.', () => {
        state.pinHash = '';
        saveAppState();
        renderExtraSettings();
        showToast('PIN dihapus.');
      });
    }
    function unlockPin() {
      const pin = document.getElementById('pin-unlock-in').value.trim();
      if (hashPin(pin) === state.pinHash) {
        document.getElementById('pin-lock-modal').classList.remove('open');
        document.getElementById('pin-unlock-in').value = '';
        haptic(14);
        maybeShowOnboarding();
      } else {
        showToast('PIN salah, coba lagi ya Bunda.');
        haptic(60);
      }
    }

    /* --- Onboarding pertama kali --- */
    let onboardingMode = 'pregnancy';
    function pickOnboardingMode(mode) {
      onboardingMode = mode;
      document.getElementById('onb-mode-preg').classList.toggle('active', mode === 'pregnancy');
      document.getElementById('onb-mode-period').classList.toggle('active', mode === 'period');
      document.getElementById('onb-mode-period').classList.toggle('period-theme', mode === 'period');
    }
    function maybeShowOnboarding() {
      if (!state.onboarded) {
        document.getElementById('onboarding-modal').classList.add('open');
      }
    }
    function finishOnboarding() {
      const name = document.getElementById('onb-name').value.trim();
      const hpht = document.getElementById('onb-hpht').value;
      if (hpht && parseISO(hpht) > new Date()) {
        showToast('Tanggal HPHT tidak boleh di masa depan.');
        return;
      }
      if (name) state.userName = name;
      if (hpht) state.hphtDate = hpht;
      state.mode = onboardingMode;
      state.activeView = onboardingMode === 'period' ? 'period-home' : 'preg-home';
      state.onboarded = true;
      saveAppState();
      document.getElementById('onboarding-modal').classList.remove('open');
      renderAll();
      showToast(`Selamat datang, ${state.userName}!`);
    }

    /* --- Update ringan khusus penghitung gerakan (tanpa render ulang semua) --- */
    function updateKickUI() {
      const kCnt = state.activeKickSession ? state.activeKickSession.count : 0;
      const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      setText('home-kick-badge', `${kCnt} / 10`);
      setText('home-kick-btn-txt', kCnt > 0 ? `+1 Gerakan (${kCnt}/10)` : '+1 Gerakan Bayi');
      setText('kick-counter-big', `${kCnt} / 10`);
      setText('kick-status-pill', kCnt > 0 ? `Berjalan (${kCnt}/10)` : 'Siap Menghitung');
      renderNavigationBars();
    }

    /* --- Widget layar utama: sinkronisasi & aksi tertunda --- */
    let widgetSyncTimer = null;
    function syncWidgetState() {
      if (!window.AndroidBridge || !AndroidBridge.syncWidgetState) return;
      clearTimeout(widgetSyncTimer);
      widgetSyncTimer = setTimeout(() => {
        const p = getPregnancyStats();
        try {
          AndroidBridge.syncWidgetState(JSON.stringify({
            kickCount: state.activeKickSession ? state.activeKickSession.count : 0,
            gestWeek: p.hasDate ? p.weeks : 0,
            contractionActive: state.activeContractionStart !== null,
            contractionStart: state.activeContractionStart || 0
          }));
        } catch (e) { /* abaikan */ }
      }, 250);
    }
    window.__syncWidget = syncWidgetState;

    function consumeWidgetActions() {
      if (!window.AndroidBridge || !AndroidBridge.consumeWidgetActions) return;
      let data = null;
      try { data = JSON.parse(AndroidBridge.consumeWidgetActions()); } catch (e) { return; }
      if (!data) return;
      let changed = false;
      const kicks = Math.min(10, Number(data.pendingKicks) || 0);
      for (let i = 0; i < kicks; i++) { recordKick(); changed = true; }
      (data.pendingContractions || []).forEach(epoch => {
        toggleContractionTimer(Number(epoch) || Date.now());
        changed = true;
      });
      if (changed) {
        renderAll();
        showToast('Catatan dari widget sudah masuk ke BundaCare.');
      }
      syncWidgetState();
    }
    window.__consumeWidgetActions = consumeWidgetActions;

    /* --- Adopsi lokal ala Flo: pola tubuh, BBT, perimenopause, pil KB --- */
    function ensurePillLogs() { if (!state.pillLogs || typeof state.pillLogs !== 'object') state.pillLogs = {}; }

    function togglePillToday() {
      ensurePillLogs();
      const today = toISO(new Date());
      if (state.pillLogs[today]) delete state.pillLogs[today];
      else state.pillLogs[today] = true;
      haptic(14);
      saveAppState();
      renderPillCard();
      showToast(state.pillLogs[today] ? 'Pil KB hari ini tercatat. Bagus, Bunda!' : 'Tanda pil KB hari ini dibatalkan.');
    }

    function renderPillCard() {
      const status = document.getElementById('pill-status');
      const btn = document.getElementById('pill-btn');
      if (!status || !btn) return;
      ensurePillLogs();
      const today = toISO(new Date());
      const taken = !!state.pillLogs[today];
      let streak = 0;
      const cursor = new Date();
      if (!taken) cursor.setDate(cursor.getDate() - 1);
      while (state.pillLogs[toISO(cursor)]) { streak++; cursor.setDate(cursor.getDate() - 1); }
      status.textContent = taken
        ? `Sudah diminum hari ini${streak > 1 ? ` • ${streak} hari beruntun` : ''}.`
        : `Belum ditandai hari ini${streak ? ` • kemarin tercatat, ${streak} hari beruntun` : ''}.`;
      btn.textContent = taken ? 'Batalkan Tanda' : 'Sudah Minum Pil';
      btn.className = taken ? 'btn-secondary' : 'btn-sage';
      btn.style.minHeight = '42px';
    }

    const PERI_SYMPTOMS = ['Hot Flashes', 'Keringat Malam', 'Sulit Tidur', 'Vagina Kering',
      'Jantung Berdebar', 'Kabut Otak', 'Kesemutan', 'Mudah Marah', 'Cemas', 'Kelelahan'];

    function renderFloInsights() {
      const patternsEl = document.getElementById('flo-patterns');
      const chartEl = document.getElementById('flo-bbt-chart');
      const periEl = document.getElementById('flo-peri-score');
      if (!patternsEl || !chartEl || !periEl) return;
      const entries = Object.entries(state.periodLogs || {}).sort((a, b) => a[0].localeCompare(b[0]));

      const symCount = {}, moodCount = {};
      entries.forEach(([, e]) => {
        (e.symptoms || []).forEach(s => { symCount[s] = (symCount[s] || 0) + 1; });
        if (e.mood) moodCount[e.mood] = (moodCount[e.mood] || 0) + 1;
      });
      const top = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5);
      const chipRow = (items, empty) => items.length
        ? `<div class="chip-row">${items.map(([name, n]) =>
            `<span class="chip selected" style="cursor: default;">${escHtml(name)} ×${n}</span>`).join('')}</div>`
        : `<div style="font-size: 0.76rem; color: var(--text-muted);">${empty}</div>`;

      const lhPositive = entries.filter(([, e]) => e.lh === 'Positif').slice(-1)[0];
      patternsEl.innerHTML = `
        <div><div class="form-label" style="margin-bottom: 6px;">Gejala Tersering</div>
          ${chipRow(top(symCount), 'Belum ada gejala tercatat. Isi di Kalender & Catat ya, Bunda.')}</div>
        <div><div class="form-label" style="margin-bottom: 6px;">Mood Tersering</div>
          ${chipRow(top(moodCount), 'Belum ada mood tercatat.')}</div>
        ${lhPositive ? `<div class="card-soft" style="font-size: 0.78rem;">Tes LH positif terakhir: <strong>${formatIndoDate(parseISO(lhPositive[0]), true)}</strong> — ovulasi biasanya 24–36 jam setelahnya.</div>` : ''}`;

      const bbtEntries = entries.filter(([, e]) => e.bbt).slice(-14);
      if (bbtEntries.length >= 2) {
        const vals = bbtEntries.map(([, e]) => Number(e.bbt));
        const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(0.3, max - min);
        chartEl.innerHTML = `
          <div class="form-label" style="margin-bottom: 6px;">Suhu Basal Terakhir (°C) — kenaikan menetap menandakan ovulasi sudah lewat</div>
          <div style="display: flex; align-items: flex-end; gap: 5px; height: 72px;">
            ${bbtEntries.map(([iso, e]) => {
              const pct = 18 + Math.round(((Number(e.bbt) - min) / span) * 82);
              const d = parseISO(iso);
              return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 3px;">
                <span class="tabular-nums" style="font-size: 0.6rem; font-weight: 800; color: var(--rose-primary);">${Number(e.bbt).toFixed(1)}</span>
                <div style="width: 100%; max-width: 22px; height: ${pct}%; border-radius: 7px 7px 3px 3px; background: linear-gradient(180deg, #F093A8, #C24E66);"></div>
                <span style="font-size: 0.58rem; color: var(--text-muted);">${d.getDate()}/${d.getMonth() + 1}</span>
              </div>`;
            }).join('')}
          </div>`;
      } else {
        chartEl.innerHTML = `<div style="font-size: 0.76rem; color: var(--text-muted);">Catat suhu basal (BBT) tiap pagi di Kalender & Catat untuk melihat grafik ovulasi.</div>`;
      }

      const cutoff = toISO(new Date(Date.now() - 30 * 86400000));
      let periHits = 0;
      const periDetail = {};
      entries.filter(([iso]) => iso >= cutoff).forEach(([, e]) => {
        const all = [...(e.symptoms || []), e.mood || ''];
        PERI_SYMPTOMS.forEach(s => { if (all.includes(s)) { periHits++; periDetail[s] = (periDetail[s] || 0) + 1; } });
      });
      const score = Math.min(100, periHits * 6);
      const label = score === 0 ? 'Tidak terdeteksi' : score < 30 ? 'Ringan' : score < 60 ? 'Sedang' : 'Cukup tinggi';
      periEl.innerHTML = `
        <div style="display: flex; align-items: baseline; gap: 10px;">
          <span class="font-serif tabular-nums" style="font-size: 2.2rem; font-weight: 700; color: var(--sage-primary);">${score}</span>
          <span class="badge sage">${label}</span>
        </div>
        <div class="progress-track" style="margin: 8px 0 10px;">
          <div class="progress-fill" style="width: ${score}%; background: linear-gradient(90deg, #7FB89B, #3F7260);"></div>
        </div>
        ${chipRow(top(periDetail), 'Tidak ada gejala perimenopause tercatat 30 hari terakhir.')}`;
    }
