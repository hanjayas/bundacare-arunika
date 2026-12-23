    // --- 2. PERHITUNGAN KEHAMILAN & SIKLUS ---
    function calculatePregnancyStats() {
      const lmp = parseISODate(appState.lmpDate) || new Date();
      const totalDays = Math.max(0, diffDays(lmp, new Date()));
      const weeks = Math.floor(totalDays / 7);
      const days = totalDays % 7;
      const edd = addDays(lmp, 280);
      const remainingDays = 280 - totalDays;
      const trimester = weeks < 14 ? 1 : (weeks < 28 ? 2 : 3);
      const progressPct = Math.min(100, Math.round((totalDays / 280) * 100));
      return { lmp, totalDays, weeks, days, edd, remainingDays, trimester, progressPct };
    }

    function calculatePeriodStats() {
      const lmp = parseISODate(appState.lmpDate) || new Date();
      const cycle = Math.min(45, Math.max(21, Number(appState.cycleLength) || 28));
      const periodLen = Math.min(10, Math.max(2, Number(appState.periodLength) || 5));
      const elapsed = diffDays(lmp, new Date());
      const cycleIndex = elapsed >= 0 ? Math.floor(elapsed / cycle) : -1;
      const cycleStart = addDays(lmp, cycleIndex * cycle);
      const cycleDay = elapsed >= 0 ? (elapsed % cycle) + 1 : 1;
      const nextPeriod = addDays(cycleStart, cycle);
      // Ovulasi = hari ke-(cycle-14) siklus berjalan (mis. hari ke-14 pada siklus 28 hari),
      // konsisten dengan penanda kalender di dateStatus().
      const ovulation = addDays(cycleStart, cycle - 15);
      const fertileStart = addDays(ovulation, -5);
      const fertileEnd = addDays(ovulation, 1);
      const daysToNext = diffDays(new Date(), nextPeriod);
      let phase = 'Fase folikular';
      if (cycleDay <= periodLen) phase = 'Sedang haid';
      else if (diffDays(fertileStart, new Date()) >= 0 && diffDays(new Date(), fertileEnd) >= 0) phase = 'Masa subur';
      else if (cycleDay > cycle - 14) phase = 'Fase luteal (menjelang haid)';
      return { lmp, cycle, periodLen, cycleDay, nextPeriod, ovulation, fertileStart, fertileEnd, daysToNext, phase };
    }

    function cycleDayForDate(dateObj) {
      const lmp = parseISODate(appState.lmpDate);
      if (!lmp) return null;
      const cycle = Math.min(45, Math.max(21, Number(appState.cycleLength) || 28));
      const elapsed = diffDays(lmp, dateObj);
      return ((elapsed % cycle) + cycle) % cycle + 1;
    }

    function dateStatus(dateObj) {
      const cycle = Math.min(45, Math.max(21, Number(appState.cycleLength) || 28));
      const periodLen = Math.min(10, Math.max(2, Number(appState.periodLength) || 5));
      const cd = cycleDayForDate(dateObj);
      if (cd === null) return 'normal';
      const ovulationDay = cycle - 14;
      if (cd <= periodLen) return 'period';
      if (cd === ovulationDay) return 'ovulation';
      if (cd >= ovulationDay - 5 && cd <= ovulationDay + 1) return 'fertile';
      return 'normal';
    }

    // --- 3. MODE & DASHBOARD ---
    const MODE_ACTIVE = 'bg-blush-500 text-white shadow-soft';
    const MODE_IDLE = 'text-charcoal-700 dark:text-blush-200/80 hover:bg-blush-100 dark:hover:bg-charcoal-800';
    const MODE_TOP_ACTIVE = 'bg-white dark:bg-charcoal-900 text-blush-600 dark:text-blush-300 shadow-sm';
    const MODE_TOP_IDLE = 'text-charcoal-700/70 dark:text-blush-200/60';

    function paintModeButton(id, active, top) {
      const el = document.getElementById(id);
      if (!el) return;
      const act = top ? MODE_TOP_ACTIVE : MODE_ACTIVE;
      const idle = top ? MODE_TOP_IDLE : MODE_IDLE;
      el.classList.remove(...act.split(' '), ...idle.split(' '));
      el.classList.add(...(active ? act : idle).split(' '));
    }

    function setAppMode(mode) {
      appState.mode = mode === 'period' ? 'period' : 'pregnancy';
      saveState();
      updateModeUI();
      showToast(appState.mode === 'pregnancy' ? 'Mode Pendamping Kehamilan aktif.' : 'Mode Siklus Haid aktif.');
    }

    function updateModeUI() {
      const preg = appState.mode !== 'period';
      paintModeButton('side-mode-preg', preg, false);
      paintModeButton('side-mode-period', !preg, false);
      paintModeButton('top-mode-preg', preg, true);
      paintModeButton('top-mode-period', !preg, true);
      const label = document.getElementById('settings-mode-label');
      if (label) label.textContent = preg ? 'Pendamping Kehamilan' : 'Siklus Haid';
      const pregCard = document.getElementById('home-pregnancy-card');
      const weeklyCard = document.getElementById('home-weekly-card');
      const periodCard = document.getElementById('home-period-card');
      if (pregCard) pregCard.classList.toggle('hidden', !preg);
      if (weeklyCard) weeklyCard.classList.toggle('hidden', !preg);
      if (periodCard) periodCard.classList.toggle('hidden', preg);
      updatePregnancyDashboard();
      updatePeriodDashboard();
      updateKickQuickWidgets();
      updateContractionButtonsUI();
    }

    function updatePeriodDashboard() {
      const s = calculatePeriodStats();
      const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      set('period-cycle-day', s.cycleDay);
      set('period-phase-label', s.phase + ' • siklus ' + s.cycle + ' hari, haid ±' + s.periodLen + ' hari');
      set('period-next-display', formatDateIndo(s.nextPeriod, true));
      set('period-countdown-display', s.daysToNext > 0 ? s.daysToNext + ' hari lagi' : (s.daysToNext === 0 ? 'Hari ini' : 'Terlambat ' + Math.abs(s.daysToNext) + ' hari'));
      set('period-fertile-display', formatDateIndo(s.fertileStart) + ' – ' + formatDateIndo(s.fertileEnd));
      set('period-ovulation-display', formatDateIndo(s.ovulation, true));
    }

    // --- 4. PERKEMBANGAN JANIN PER MINGGU (perkiraan umum) ---
    const WEEKLY_DATA = {
      4: ['Biji wijen', '±0,1 cm', '<1 gram', 'Embrio baru menempel di dinding rahim. Mulai konsumsi asam folat dan hindari rokok/alkohol ya, Bunda.'],
      5: ['Biji wijen', '±0,2 cm', '<1 gram', 'Tabung saraf yang akan jadi otak dan sumsum tulang belakang mulai terbentuk.'],
      6: ['Kacang polong', '±0,6 cm', '<1 gram', 'Jantung kecil mulai berdetak dan bakal wajah mulai terbentuk.'],
      7: ['Blueberry', '±1,3 cm', '±1 gram', 'Otak berkembang cepat, bakal lengan dan kaki mulai tampak.'],
      8: ['Raspberry', '±1,6 cm', '±1 gram', 'Jari-jari mulai terbentuk dan organ utama mulai berkembang.'],
      9: ['Anggur', '±2,3 cm', '±2 gram', 'Embrio resmi disebut janin; ekor embrionik sudah hilang.'],
      10: ['Stroberi', '±3,1 cm', '±4 gram', 'Organ vital sudah terbentuk dan mulai berfungsi; siku bisa menekuk.'],
      11: ['Jeruk nipis kecil', '±4,1 cm', '±7 gram', 'Kepala masih besar dibanding badan; bakal gigi mulai terbentuk.'],
      12: ['Buah plum', '±5,4 cm', '±14 gram', 'Refleks mulai muncul dan usus bergerak ke rongga perut. Akhir trimester 1 sudah dekat.'],
      13: ['Lemon', '±7,4 cm', '±23 gram', 'Sidik jari mulai terbentuk; janin bisa membuka-menutup mulut.'],
      14: ['Persik', '±8,7 cm', '±43 gram', 'Janin mulai membuat ekspresi wajah dan bisa mengisap jempol.'],
      15: ['Apel', '±10,1 cm', '±70 gram', 'Janin bisa merasakan cahaya dari luar perut Bunda.'],
      16: ['Alpukat', '±11,6 cm', '±100 gram', 'Mata mulai bisa bergerak dan telinga mendekati posisi akhirnya.'],
      17: ['Buah pir', '±13 cm', '±140 gram', 'Kerangka mulai mengeras dari tulang rawan menjadi tulang.'],
      18: ['Paprika', '±14,2 cm', '±190 gram', 'Janin mulai bisa mendengar suara; sebagian Bunda mulai merasakan gerakan halus.'],
      19: ['Mangga', '±15,3 cm', '±240 gram', 'Lapisan pelindung vernix mulai melapisi kulit janin.'],
      20: ['Pisang', '±25,7 cm', '±300 gram', 'Setengah perjalanan! Jadwal USG anatomi biasanya di sekitar minggu ini.'],
      21: ['Wortel', '±26,7 cm', '±360 gram', 'Gerakan janin makin terasa; pola tidur-bangun mulai terbentuk.'],
      22: ['Pepaya kecil', '±27,8 cm', '±430 gram', 'Bibir dan alis makin jelas; mata sudah terbentuk walau kelopak masih tertutup.'],
      23: ['Mangga besar', '±28,9 cm', '±500 gram', 'Paru-paru berkembang; janin bisa mendengar suara Bunda lebih jelas.'],
      24: ['Jagung', '±30 cm', '±600 gram', 'Batas viabilitas; tes gula darah kehamilan biasanya dilakukan sekitar minggu ini.'],
      25: ['Kembang kol', '±34,6 cm', '±660 gram', 'Janin merespons suara dengan gerakan; lemak tubuh mulai bertambah.'],
      26: ['Selada', '±35,6 cm', '±760 gram', 'Mata mulai bisa membuka; paru-paru memproduksi surfaktan.'],
      27: ['Kubis kecil', '±36,6 cm', '±875 gram', 'Janin tidur dan bangun dalam siklus teratur. Akhir trimester 2.'],
      28: ['Terong', '±37,6 cm', '±1.000 gram', 'Trimester 3 dimulai. Mulai pantau pola gerakan bayi dengan metode hitung 10 gerakan.'],
      29: ['Labu kecil', '±38,6 cm', '±1.150 gram', 'Otot dan paru-paru terus matang; tendangan terasa makin kuat.'],
      30: ['Kubis', '±39,9 cm', '±1.320 gram', 'Otak membentuk lipatan; janin bisa membedakan terang dan gelap.'],
      31: ['Kelapa', '±41,1 cm', '±1.500 gram', 'Sistem saraf makin matang dan janin memproses rangsangan lebih baik.'],
      32: ['Kale / sayur besar', '±42,4 cm', '±1.700 gram', 'Janin berlatih bernapas; mulai siapkan tas bersalin dari sekarang.'],
      33: ['Nanas', '±43,7 cm', '±1.920 gram', 'Tulang mengeras kecuali tengkorak yang tetap lentur untuk persalinan.'],
      34: ['Melon kecil', '±45 cm', '±2.150 gram', 'Sistem saraf pusat dan paru-paru makin matang.'],
      35: ['Melon', '±46,2 cm', '±2.380 gram', 'Ginjal sudah berfungsi penuh; ruang gerak makin sempit, gerakan jadi dorongan dan gulungan.'],
      36: ['Selada romaine', '±47,4 cm', '±2.620 gram', 'Janin umumnya mulai turun ke panggul; kontrol kehamilan makin sering.'],
      37: ['Daun bawang besar', '±48,6 cm', '±2.860 gram', 'Dianggap cukup bulan awal; paru-paru hampir matang sepenuhnya.'],
      38: ['Labu besar', '±49,8 cm', '±3.080 gram', 'Janin berlatih menggenggam; lemak tubuh terus bertambah.'],
      39: ['Semangka kecil', '±50,7 cm', '±3.290 gram', 'Cukup bulan penuh. Waspadai tanda persalinan: kontraksi teratur, pecah ketuban, flek darah.'],
      40: ['Semangka', '±51,2 cm', '±3.460 gram', 'Hari perkiraan lahir tiba. Tetap pantau gerakan bayi dan kontrol sesuai jadwal dokter/bidan.']
    };

    function renderWeekly3DViewer(week) {
      const w = Math.min(40, Math.max(4, Math.round(week) || 4));
      const data = WEEKLY_DATA[w];
      const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      set('weekly-week-label', 'Minggu ke-' + w + (appState.previewWeek !== null && appState.previewWeek !== undefined ? ' (pratinjau)' : ''));
      set('weekly-fruit-label', 'Sebesar ' + data[0].toLowerCase());
      set('weekly-size-label', 'Panjang ' + data[1] + ' • Berat ' + data[2] + ' (perkiraan)');
      set('weekly-note-label', data[3]);
      const slider = document.getElementById('weekly-slider');
      if (slider && Number(slider.value) !== w) slider.value = w;
    }

    function previewWeeklyWeek(value) {
      appState.previewWeek = Number(value);
      renderWeekly3DViewer(appState.previewWeek);
    }

    function resetWeeklyPreview() {
      appState.previewWeek = null;
      saveState();
      updatePregnancyDashboard();
    }

    // --- 5. PENGATURAN, CADANGAN & RESET ---
    function loadSettingsForm() {
      const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
      setVal('setting-name', appState.userName || '');
      setVal('setting-lmp', appState.lmpDate || '');
      setVal('setting-cycle-len', appState.cycleLength || 28);
      setVal('setting-period-len', appState.periodLength || 5);
    }

    function saveSettingsForm() {
      const name = document.getElementById('setting-name').value.trim();
      const lmp = document.getElementById('setting-lmp').value;
      const cycle = Number(document.getElementById('setting-cycle-len').value);
      const periodLen = Number(document.getElementById('setting-period-len').value);
      if (!lmp || !parseISODate(lmp)) { showToast('Tanggal HPHT belum diisi dengan benar.', 'error'); return; }
      if (diffDays(parseISODate(lmp), new Date()) < 0) { showToast('Tanggal HPHT tidak boleh di masa depan.', 'error'); return; }
      appState.userName = name || 'Bunda Cantik';
      appState.lmpDate = lmp;
      appState.cycleLength = Math.min(45, Math.max(21, cycle || 28));
      appState.periodLength = Math.min(10, Math.max(2, periodLen || 5));
      appState.previewWeek = null;
      saveState();
      loadSettingsForm();
      updateHeaderGreeting();
      updateModeUI();
      renderCalendar();
      renderKicksTab();
      showToast('Data tersimpan. Perhitungan sudah diperbarui.');
    }

    function copyBackupJSON() {
      const text = JSON.stringify(appState, null, 2);
      const done = () => showToast('Cadangan data JSON tersalin. Simpan di tempat aman ya, Bunda.');
      if (window.AndroidBridge && AndroidBridge.copyText) {
        AndroidBridge.copyText(text);
        done();
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    }

    function fallbackCopy(text, done) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { showToast('Gagal menyalin otomatis di perangkat ini.', 'error'); }
      document.body.removeChild(ta);
    }

    function resetAllAppData() {
      showConfirm('Reset Semua Data?', 'Semua catatan haid, kehamilan, kontraksi, gerakan bayi, jurnal, dan pengingat akan dihapus dari perangkat ini.', () => {
        appState = JSON.parse(JSON.stringify(defaultState));
        appState.lmpDate = getDefaultLMP();
        appState.reminders = [];
        saveState();
        loadSettingsForm();
        applyTheme();
        updateHeaderGreeting();
        updateModeUI();
        renderContractions();
        renderKicksTab();
        renderGuideTab();
        renderCalendar();
        renderReminders();
        showToast('Data sudah direset ke pengaturan awal.');
      });
    }

    function toggleBagItem(id) {
      const item = appState.hospitalBag.find(i => i.id === id);
      if (!item) return;
      item.done = !item.done;
      saveState();
      renderGuideTab();
    }

    // --- 6. KONTRAKSI ---
    function quickToggleContraction() {
      const now = Date.now();
      if (!appState.activeContractionStart) {
        appState.activeContractionStart = now;
        saveState();
        startContractionTicker();
        updateContractionButtonsUI();
        showToast('Kontraksi dimulai. Tarik napas perlahan ya, Bunda.');
      } else {
        const start = appState.activeContractionStart;
        const durationSec = Math.max(1, Math.round((now - start) / 1000));
        const prev = appState.contractions[0];
        const intervalSec = prev ? Math.round((start - prev.startTime) / 1000) : null;
        appState.contractions.unshift({ id: now, startTime: start, endTime: now, durationSec, intervalSec });
        appState.activeContractionStart = null;
        saveState();
        stopContractionTicker();
        renderContractions();
        updateContractionButtonsUI();
        showToast('Kontraksi tercatat: ' + formatDuration(durationSec) + (intervalSec ? ', jarak ' + formatDuration(intervalSec) + ' dari sebelumnya.' : '.'));
      }
    }

    function startContractionTicker() {
      if (timerInterval) clearInterval(timerInterval);
      const tick = () => {
        if (!appState.activeContractionStart) return;
        const elapsed = Math.floor((Date.now() - appState.activeContractionStart) / 1000);
        const display = document.getElementById('contraction-timer-display');
        if (display) display.textContent = formatClockMMSS(elapsed);
        const sub = document.getElementById('quick-contraction-sub');
        if (sub) sub.textContent = 'Kontraksi berjalan ' + formatClockMMSS(elapsed) + ' — tekan tombol saat reda.';
      };
      tick();
      timerInterval = setInterval(tick, 500);
    }

    function stopContractionTicker() {
      if (timerInterval) clearInterval(timerInterval);
      timerInterval = null;
      const display = document.getElementById('contraction-timer-display');
      if (display) display.textContent = '00:00';
    }

    function updateContractionButtonsUI() {
      const active = !!appState.activeContractionStart;
      const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      set('quick-btn-text', active ? 'Kontraksi Reda (Simpan)' : 'Mulai Kontraksi');
      set('contraction-toggle-text', active ? 'Kontraksi Reda (Simpan)' : 'Mulai Kontraksi');
      set('quick-contraction-badge', active ? 'Kontraksi sedang berjalan' : 'Persalinan & Aturan 5-1-1');
      set('contraction-status', active ? 'Kontraksi sedang berjalan…' : 'Siap mencatat');
      if (!active) set('quick-contraction-sub', 'Perut terasa mengencang? Catat durasi & jarak kontraksi secara real-time.');
      const dot = document.getElementById('quick-pulse-dot');
      if (dot) dot.classList.toggle('animate-ping', active);
      const sideBadge = document.getElementById('side-contraction-badge');
      if (sideBadge) sideBadge.classList.toggle('hidden', !active);
      const mobDot = document.getElementById('mob-contraction-dot');
      if (mobDot) mobDot.classList.toggle('hidden', !active);
      const toggleBtn = document.getElementById('contraction-toggle-btn');
      if (toggleBtn) {
        toggleBtn.classList.toggle('bg-sage-500', active);
        toggleBtn.classList.toggle('hover:bg-sage-600', active);
        toggleBtn.classList.toggle('bg-blush-500', !active);
        toggleBtn.classList.toggle('hover:bg-blush-600', !active);
      }
    }

    function renderContractions() {
      const list = document.getElementById('contraction-list');
      const items = appState.contractions || [];
      const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      set('contraction-stat-count', items.length);
      if (items.length === 0) {
        set('contraction-stat-duration', '—');
        set('contraction-stat-interval', '—');
        set('contraction-analysis', 'Belum ada kontraksi tercatat.');
        if (list) list.innerHTML = '<p class="text-xs text-charcoal-700/60 dark:text-blush-200/60 text-center py-6">Riwayat kontraksi akan muncul di sini.</p>';
        return;
      }
      const recent = items.slice(0, 6);
      const avgDur = Math.round(recent.reduce((a, c) => a + c.durationSec, 0) / recent.length);
      const intervals = recent.map(c => c.intervalSec).filter(v => v !== null && v !== undefined);
      const avgInt = intervals.length ? Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length) : null;
      set('contraction-stat-duration', formatDuration(avgDur));
      set('contraction-stat-interval', avgInt ? formatDuration(avgInt) : '—');
      const spanSec = items.length > 1 ? Math.round((items[0].startTime - items[Math.min(items.length - 1, 11)].startTime) / 1000) : 0;
      let analysis = 'Rata-rata ' + recent.length + ' kontraksi terakhir: durasi ' + formatDuration(avgDur) + (avgInt ? ', jarak ' + formatDuration(avgInt) : '') + '.';
      if (avgInt && avgInt <= 330 && avgDur >= 55 && spanSec >= 3300) {
        analysis = 'Pola sudah mendekati aturan 5-1-1. Segera hubungi dokter/bidan atau berangkat ke fasilitas kesehatan ya, Bunda.';
      }
      set('contraction-analysis', analysis);
      if (list) {
        list.innerHTML = items.map(c => {
          const d = new Date(c.startTime);
          const time = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
          return '<div class="flex items-center gap-3 p-3.5 rounded-2xl bg-blush-50/80 dark:bg-charcoal-800/70 border border-blush-200/50 dark:border-charcoal-700">'
            + '<div class="flex-1 min-w-0"><span class="font-bold text-sm text-charcoal-800 dark:text-white block">' + formatDateIndo(d) + ' • ' + time + '</span>'
            + '<span class="text-xs text-charcoal-700/70 dark:text-blush-200/60">Durasi ' + formatDuration(c.durationSec) + (c.intervalSec ? ' • jarak ' + formatDuration(c.intervalSec) : ' • kontraksi pertama') + '</span></div>'
            + '<button onclick="deleteContraction(' + c.id + ')" class="text-charcoal-700/50 hover:text-red-500 p-1" aria-label="Hapus kontraksi">✕</button></div>';
        }).join('');
      }
    }

    function deleteContraction(id) {
      appState.contractions = appState.contractions.filter(c => c.id !== id);
      saveState();
      renderContractions();
    }

    function clearContractions() {
      if (!appState.contractions.length && !appState.activeContractionStart) return;
      showConfirm('Hapus Riwayat Kontraksi?', 'Semua catatan kontraksi akan dihapus dari perangkat ini.', () => {
        appState.contractions = [];
        appState.activeContractionStart = null;
        stopContractionTicker();
        saveState();
        renderContractions();
        updateContractionButtonsUI();
        showToast('Riwayat kontraksi dihapus.');
      });
    }
