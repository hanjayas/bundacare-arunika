    // --- 0. HELPERS, STATE & FORMAT ---
    const STORAGE_KEY = 'bundacare-state-v1';
    let currentTab = 'home';
    let confirmCallback = null;
    let toastTimer = null;

    function pad2(n) { return String(n).padStart(2, '0'); }

    function toISODate(dateObj) {
      return dateObj.getFullYear() + '-' + pad2(dateObj.getMonth() + 1) + '-' + pad2(dateObj.getDate());
    }

    function parseISODate(iso) {
      if (!iso) return null;
      const parts = String(iso).split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return null;
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function startOfDay(dateObj) {
      return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    }

    function addDays(dateObj, days) {
      const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
      d.setDate(d.getDate() + days);
      return d;
    }

    function diffDays(fromDate, toDate) {
      return Math.round((startOfDay(toDate) - startOfDay(fromDate)) / 86400000);
    }

    function getDefaultLMP() {
      // Contoh awal 12 minggu lalu; Bunda bisa mengubahnya di Pengaturan.
      return toISODate(addDays(new Date(), -84));
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return JSON.parse(JSON.stringify(defaultState));
        const saved = JSON.parse(raw);
        const merged = Object.assign(JSON.parse(JSON.stringify(defaultState)), saved);
        if (!Array.isArray(merged.contractions)) merged.contractions = [];
        if (!Array.isArray(merged.kickSessions)) merged.kickSessions = [];
        if (!Array.isArray(merged.hospitalBag) || merged.hospitalBag.length === 0) merged.hospitalBag = JSON.parse(JSON.stringify(defaultState.hospitalBag));
        if (!merged.calendarEvents || typeof merged.calendarEvents !== 'object') merged.calendarEvents = {};
        if (!merged.dailyLogs || typeof merged.dailyLogs !== 'object') merged.dailyLogs = {};
        if (!Array.isArray(merged.reminders)) merged.reminders = [];
        return merged;
      } catch (e) {
        return JSON.parse(JSON.stringify(defaultState));
      }
    }

    function saveState() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { /* penyimpanan penuh/nonaktif */ }
    }

    const MONTHS_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const DAYS_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

    function formatDateIndo(dateObj, withDay) {
      if (!dateObj || isNaN(dateObj)) return '—';
      const base = dateObj.getDate() + ' ' + MONTHS_ID[dateObj.getMonth()] + ' ' + dateObj.getFullYear();
      return withDay ? DAYS_ID[dateObj.getDay()] + ', ' + base : base;
    }

    function formatClockMMSS(totalSec) {
      totalSec = Math.max(0, Math.floor(totalSec));
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      return h > 0 ? h + ':' + pad2(m) + ':' + pad2(s) : pad2(m) + ':' + pad2(s);
    }

    function formatDuration(totalSec) {
      totalSec = Math.max(0, Math.round(totalSec));
      if (totalSec < 60) return totalSec + ' detik';
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      if (m < 60) return s > 0 ? m + ' mnt ' + s + ' dtk' : m + ' menit';
      const h = Math.floor(m / 60);
      const rm = m % 60;
      return rm > 0 ? h + ' jam ' + rm + ' mnt' : h + ' jam';
    }

    function escapeHtml(text) {
      return String(text == null ? '' : text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function showToast(message, type) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      container.innerHTML = '';
      const toast = document.createElement('div');
      toast.className = type === 'error'
        ? 'pointer-events-auto px-4 py-3 rounded-2xl bg-red-500 text-white text-xs sm:text-sm font-semibold shadow-2xl'
        : 'pointer-events-auto px-4 py-3 rounded-2xl bg-charcoal-800 dark:bg-white text-white dark:text-charcoal-900 text-xs sm:text-sm font-semibold shadow-2xl border border-white/10';
      toast.textContent = message;
      container.appendChild(toast);
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { container.innerHTML = ''; }, 3600);
    }

    function showConfirm(title, desc, onOk) {
      document.getElementById('confirm-title').textContent = title;
      document.getElementById('confirm-desc').textContent = desc;
      confirmCallback = onOk;
      const modal = document.getElementById('confirm-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeConfirm() {
      const modal = document.getElementById('confirm-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      confirmCallback = null;
    }

    // --- 1. TEMA, SAPAAN & NAVIGASI ---
    function applyTheme() {
      const dark = appState.theme === 'dark';
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.classList.toggle('light', !dark);
      const label = document.getElementById('sidebar-theme-label');
      if (label) label.textContent = dark ? 'Gelap' : 'Terang';
    }

    function toggleTheme() {
      appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    }

    function updateHeaderGreeting() {
      const h = new Date().getHours();
      const greet = h < 11 ? 'Selamat pagi' : (h < 15 ? 'Selamat siang' : (h < 19 ? 'Selamat sore' : 'Selamat malam'));
      const name = (appState.userName || 'Bunda Cantik').trim() || 'Bunda Cantik';
      document.getElementById('header-greeting').textContent = greet + ', ' + name;
      document.getElementById('header-date').textContent = formatDateIndo(new Date(), true);
    }

    const NAV_ACTIVE = 'bg-blush-100 dark:bg-charcoal-800 text-blush-600 dark:text-blush-300';
    const NAV_IDLE = 'text-charcoal-700 dark:text-blush-200/80 hover:bg-blush-50 dark:hover:bg-charcoal-800/60';
    const MOB_ACTIVE = 'bg-blush-100 dark:bg-charcoal-800 text-blush-600 dark:text-blush-300';
    const MOB_IDLE = 'text-charcoal-700/70 dark:text-blush-200/60';

    function paintNavButtons() {
      document.querySelectorAll('.nav-btn').forEach(btn => {
        const active = btn.getAttribute('data-tab') === currentTab;
        btn.classList.remove(...NAV_ACTIVE.split(' '), ...NAV_IDLE.split(' '));
        btn.classList.add(...(active ? NAV_ACTIVE : NAV_IDLE).split(' '));
      });
      document.querySelectorAll('.mob-nav-btn').forEach(btn => {
        const active = btn.getAttribute('data-tab') === currentTab;
        btn.classList.remove(...MOB_ACTIVE.split(' '), ...MOB_IDLE.split(' '));
        btn.classList.add(...(active ? MOB_ACTIVE : MOB_IDLE).split(' '));
      });
    }
