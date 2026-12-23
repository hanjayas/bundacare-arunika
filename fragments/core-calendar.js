    // --- 7. KALENDER, JURNAL & PENGINGAT ---
    const CAL_BASE = 'aspect-square rounded-xl text-xs font-semibold flex flex-col items-center justify-center relative transition ';
    const CAL_VARIANTS = {
      period: 'bg-blush-500 text-white shadow-soft',
      fertile: 'bg-sage-100 dark:bg-sage-600/25 text-sage-600 dark:text-sage-200',
      ovulation: 'bg-amber-300 text-charcoal-900 shadow-soft',
      normal: 'text-charcoal-700 dark:text-blush-200/80 hover:bg-blush-50 dark:hover:bg-charcoal-800'
    };
    const STATUS_LABEL = {
      period: 'Hari haid / perkiraan haid',
      fertile: 'Masa subur (perkiraan)',
      ovulation: 'Perkiraan ovulasi — peluang hamil tertinggi',
      normal: 'Hari biasa dalam siklus'
    };

    function renderCalendar() {
      const grid = document.getElementById('cal-grid');
      const title = document.getElementById('cal-title');
      if (!grid || !title) return;
      const year = currentCalendarDate.getFullYear();
      const month = currentCalendarDate.getMonth();
      title.textContent = MONTHS_ID[month] + ' ' + year;
      const first = new Date(year, month, 1);
      const startOffset = first.getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const todayIso = toISODate(new Date());
      let html = '';
      for (let i = 0; i < startOffset; i++) html += '<span></span>';
      for (let day = 1; day <= daysInMonth; day++) {
        const dateObj = new Date(year, month, day);
        const iso = toISODate(dateObj);
        const status = dateStatus(dateObj);
        const hasNote = !!(appState.calendarEvents[iso] || appState.dailyLogs[iso]);
        let cls = CAL_BASE + CAL_VARIANTS[status];
        if (iso === selectedDateStr) cls += ' ring-2 ring-blush-500 ring-offset-1 dark:ring-offset-charcoal-900';
        if (iso === todayIso) cls += ' font-black underline underline-offset-2';
        html += '<button onclick="selectCalendarDate(\'' + iso + '\')" class="' + cls + '" aria-label="' + formatDateIndo(dateObj, true) + '">'
          + '<span>' + day + '</span>'
          + (hasNote ? '<span class="w-1.5 h-1.5 rounded-full ' + (status === 'period' || status === 'ovulation' ? 'bg-white' : 'bg-charcoal-800 dark:bg-white') + ' mt-0.5"></span>' : '<span class="w-1.5 h-1.5 mt-0.5"></span>')
          + '</button>';
      }
      grid.innerHTML = html;
      updateCalendarDetail();
      renderJournal();
    }

    function selectCalendarDate(iso) {
      selectedDateStr = iso;
      renderCalendar();
    }

    function changeCalendarMonth(delta) {
      currentCalendarDate = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + delta, 1);
      renderCalendar();
    }

    function goTodayCalendar() {
      currentCalendarDate = new Date();
      selectedDateStr = toISODate(new Date());
      renderCalendar();
    }

    function updateCalendarDetail() {
      const dateObj = parseISODate(selectedDateStr) || new Date();
      const status = dateStatus(dateObj);
      const cd = cycleDayForDate(dateObj);
      document.getElementById('cal-detail-date').textContent = formatDateIndo(dateObj, true);
      document.getElementById('cal-detail-status').textContent = STATUS_LABEL[status] + (cd ? ' • hari ke-' + cd + ' siklus' : '') + '.';
      const event = appState.calendarEvents[selectedDateStr] || {};
      const log = appState.dailyLogs[selectedDateStr] || {};
      document.getElementById('cal-note-type').value = event.type || 'Catatan';
      document.getElementById('cal-note').value = event.note || '';
      document.getElementById('cal-weight').value = log.weight || '';
      document.getElementById('cal-bp-sys').value = log.bpSys || '';
      document.getElementById('cal-bp-dia').value = log.bpDia || '';
      document.getElementById('cal-mood').value = log.mood || '';
      document.getElementById('cal-symptoms').value = log.symptoms || '';
    }

    function saveCalendarNote() {
      const type = document.getElementById('cal-note-type').value;
      const note = document.getElementById('cal-note').value.trim();
      const weight = document.getElementById('cal-weight').value.trim();
      const bpSys = document.getElementById('cal-bp-sys').value.trim();
      const bpDia = document.getElementById('cal-bp-dia').value.trim();
      const mood = document.getElementById('cal-mood').value;
      const symptoms = document.getElementById('cal-symptoms').value.trim();
      if (!note && !weight && !bpSys && !bpDia && !mood && !symptoms) {
        showToast('Isi catatan atau jurnal dulu ya, Bunda.', 'error');
        return;
      }
      if (note) appState.calendarEvents[selectedDateStr] = { type, note };
      else delete appState.calendarEvents[selectedDateStr];
      if (weight || bpSys || bpDia || mood || symptoms) {
        appState.dailyLogs[selectedDateStr] = { weight, bpSys, bpDia, mood, symptoms };
      } else {
        delete appState.dailyLogs[selectedDateStr];
      }
      saveState();
      renderCalendar();
      showToast('Catatan ' + formatDateIndo(parseISODate(selectedDateStr)) + ' tersimpan.');
    }

    function deleteCalendarNote() {
      if (!appState.calendarEvents[selectedDateStr] && !appState.dailyLogs[selectedDateStr]) return;
      showConfirm('Hapus Catatan Tanggal Ini?', 'Catatan dan jurnal pada tanggal terpilih akan dihapus.', () => {
        delete appState.calendarEvents[selectedDateStr];
        delete appState.dailyLogs[selectedDateStr];
        saveState();
        renderCalendar();
        showToast('Catatan tanggal ini dihapus.');
      });
    }

    function renderJournal() {
      const container = document.getElementById('journal-list');
      if (!container) return;
      const dates = Array.from(new Set([...Object.keys(appState.dailyLogs), ...Object.keys(appState.calendarEvents)])).sort().reverse().slice(0, 8);
      if (dates.length === 0) {
        container.innerHTML = '<p class="text-xs text-charcoal-700/60 dark:text-blush-200/60">Belum ada jurnal. Isi berat badan, tensi, mood, atau catatan di atas lalu simpan.</p>';
        return;
      }
      container.innerHTML = dates.map(iso => {
        const log = appState.dailyLogs[iso] || {};
        const event = appState.calendarEvents[iso] || {};
        const parts = [];
        if (log.weight) parts.push('BB ' + escapeHtml(log.weight) + ' kg');
        if (log.bpSys || log.bpDia) parts.push('Tensi ' + escapeHtml(log.bpSys || '—') + '/' + escapeHtml(log.bpDia || '—'));
        if (log.mood) parts.push('Mood: ' + escapeHtml(log.mood));
        if (log.symptoms) parts.push(escapeHtml(log.symptoms));
        if (event.note) parts.push('<strong>' + escapeHtml(event.type || 'Catatan') + ':</strong> ' + escapeHtml(event.note));
        return '<button onclick="selectCalendarDate(\'' + iso + '\')" class="w-full text-left p-3.5 rounded-2xl bg-blush-50/80 dark:bg-charcoal-800/70 border border-blush-200/50 dark:border-charcoal-700 hover:border-blush-400 transition">'
          + '<span class="font-bold text-xs text-charcoal-800 dark:text-white block">' + formatDateIndo(parseISODate(iso), true) + '</span>'
          + '<span class="text-xs text-charcoal-700/75 dark:text-blush-200/70 leading-relaxed block mt-0.5">' + parts.join(' • ') + '</span></button>';
      }).join('');
    }

    function renderReminders() {
      const container = document.getElementById('reminder-list');
      if (!container) return;
      const items = (appState.reminders || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      if (items.length === 0) {
        container.innerHTML = '<p class="text-xs text-charcoal-700/60 dark:text-blush-200/60">Belum ada pengingat. Tambahkan jadwal kontrol, USG, atau vitamin di atas.</p>';
        return;
      }
      const todayIso = toISODate(new Date());
      container.innerHTML = items.map(r => {
        const due = r.date < todayIso ? 'Sudah lewat' : (r.date === todayIso ? 'Hari ini!' : formatDateIndo(parseISODate(r.date), true));
        const badgeCls = r.date <= todayIso
          ? 'bg-blush-500 text-white'
          : 'bg-sage-100 dark:bg-sage-600/20 text-sage-600 dark:text-sage-200';
        return '<div class="flex items-center gap-3 p-3.5 rounded-2xl bg-blush-50/80 dark:bg-charcoal-800/70 border border-blush-200/50 dark:border-charcoal-700">'
          + '<div class="flex-1 min-w-0"><span class="font-bold text-sm text-charcoal-800 dark:text-white block truncate">' + escapeHtml(r.title) + '</span>'
          + '<span class="text-xs text-charcoal-700/70 dark:text-blush-200/60">' + formatDateIndo(parseISODate(r.date), true) + (r.time ? ' • ' + escapeHtml(r.time) : '') + '</span></div>'
          + '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold ' + badgeCls + ' shrink-0">' + due + '</span>'
          + '<button onclick="deleteReminder(' + r.id + ')" class="text-charcoal-700/50 hover:text-red-500 p-1 shrink-0" aria-label="Hapus pengingat">✕</button></div>';
      }).join('');
    }

    function addReminder() {
      const title = document.getElementById('reminder-title').value.trim();
      const date = document.getElementById('reminder-date').value;
      const time = document.getElementById('reminder-time').value;
      if (!title || !date) { showToast('Isi judul dan tanggal pengingat dulu ya.', 'error'); return; }
      if (!Array.isArray(appState.reminders)) appState.reminders = [];
      appState.reminders.push({ id: Date.now(), title, date, time });
      saveState();
      document.getElementById('reminder-title').value = '';
      renderReminders();
      showToast('Pengingat "' + title + '" tersimpan.');
    }

    function deleteReminder(id) {
      appState.reminders = (appState.reminders || []).filter(r => r.id !== id);
      saveState();
      renderReminders();
    }

    // Tombol kembali Android: tutup modal dulu, lalu kembali ke Beranda.
    window.__bundacareBack = function () {
      const confirmModal = document.getElementById('confirm-modal');
      if (confirmModal && !confirmModal.classList.contains('hidden')) { closeConfirm(); return true; }
      const researchModal = document.getElementById('research-modal');
      if (researchModal && !researchModal.classList.contains('hidden')) { closeResearchModal(); return true; }
      if (currentTab !== 'home') { switchTab('home'); return true; }
      return false;
    };
