// Softwear Lab — Brother KH-930 + KR-850 Stitch Library App

(function () {
  'use strict';

  const STITCHES = Array.isArray(window.STITCH_LIBRARY_DATA) ? window.STITCH_LIBRARY_DATA : [];

  const I18N = {
    en: {
      hubLink: 'softwear.lab',
      heroTitle: 'Brother KH-930 + KR-850 Stitch Library',
      heroSubtitle: 'Original-electronics stitch recipes, SVG texture swatches, technical bed diagrams, and downloadable 1-bit KH-930 charts.',
      filterAll: 'All',
      filterDouble: 'Double-Bed (KR-850)',
      filterSingle: 'Single-Bed (KH-930)',
      filterChart: '1-Bit Charts',
      searchPlaceholder: 'Search stitch, ROM #, tuck, rib...',
      emptyState: 'No stitches match your filter. Try clearing the search or switching categories.',
      resetFilters: 'Reset filters',
      openGuide: 'Open guide →',
      badgeChart: '1-bit PNG',
      tabSwatch: 'Swatch Square',
      tabChart: '1-Bit Chart SVG',
      tabDiagram: 'Bed Diagram SVG',
      dlPng: 'Download 1-Bit PNG',
      dlRepeatPng: '4×4 Repeat PNG',
      dlSvg: 'Download SVG',
      copiedToast: 'Downloaded',
    },
    pl: {
      hubLink: 'softwear.lab',
      heroTitle: 'Biblioteka ściegów Brother KH-930 + KR-850',
      heroSubtitle: 'Przepisy dla oryginalnej elektroniki KH-930, próbki SVG, schematy ustawień płyt i pliki 1-bit PNG do wgrania na maszynę.',
      filterAll: 'Wszystkie',
      filterDouble: 'Dwupłytowe (KR-850)',
      filterSingle: 'Jednopłytowe (KH-930)',
      filterChart: 'Schematy 1-bit',
      searchPlaceholder: 'Szukaj ściegu, nr ROM, tuck, rib...',
      emptyState: 'Brak ściegów pasujących do filtra. Wyczyść wyszukiwanie lub zmień kategorię.',
      resetFilters: 'Wyczyść filtry',
      openGuide: 'Otwórz opis →',
      badgeChart: '1-bit PNG',
      tabSwatch: 'Próbka SVG',
      tabChart: 'Schemat 1-bit SVG',
      tabDiagram: 'Diagram płyt SVG',
      dlPng: 'Pobierz 1-Bit PNG',
      dlRepeatPng: 'Raport 4×4 PNG',
      dlSvg: 'Pobierz SVG',
      copiedToast: 'Pobrano',
    },
  };

  let currentLang = 'en';
  let currentFilter = 'all';
  let currentQuery = '';
  let filteredStitches = [...STITCHES];
  let activeStitchId = null;
  let activeVisualTab = 'swatch';

  const gridEl = document.getElementById('swatch-grid');
  const emptyEl = document.getElementById('empty-state');
  const countEl = document.getElementById('stitch-count-badge');
  const searchEl = document.getElementById('stitch-search');
  const modalEl = document.getElementById('stitch-modal');
  const modalTitleEl = document.getElementById('modal-stitch-title');
  const modalSubEl = document.getElementById('modal-stitch-subtitle');
  const modalBadgesEl = document.getElementById('modal-badges');
  const visualTabsEl = document.getElementById('visual-tabs');
  const visualStageEl = document.getElementById('visual-stage');
  const downloadBarEl = document.getElementById('download-bar');
  const guidePaneEl = document.getElementById('modal-guide-content');
  const langBtn = document.getElementById('lang-toggle-btn');
  const themeBtn = document.getElementById('theme-toggle-btn');

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInlineMd(text) {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      if (href.startsWith('http://') || href.startsWith('https://')) {
        return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
      }
      return `<span>${label}</span>`;
    });
    return html;
  }

  /**
   * Lightweight, safe Markdown-to-HTML renderer for stitch guides.
   * Strips the top H1, top image embeds, and asset summary tables (shown interactively in the left visual pane).
   */
  function renderGuideMarkdown(mdText) {
    const lines = String(mdText || '').split('\n');
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let listType = null; // 'ul' | 'ol'
    let skipAssetTable = false;

    function closeList() {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (trimmed.startsWith('```')) {
        closeList();
        if (inCode) {
          out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(raw);
        continue;
      }

      // Skip top-level H1 and embedded SVG markdown images (already showcased in the visual pane)
      if (/^#\s+/.test(trimmed)) continue;
      if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed)) continue;

      // Skip the "Custom Chart & Technical Diagrams" / "Technical Diagram" / "Custom Chart & SVG Grid" asset table section header
      if (/^##\s+(Custom Chart|Technical Diagram)/i.test(trimmed)) {
        closeList();
        skipAssetTable = true;
        continue;
      }
      if (skipAssetTable) {
        if (trimmed.startsWith('|') || trimmed === '' || trimmed === '---') {
          if (trimmed === '---') skipAssetTable = false;
          continue;
        }
        if (trimmed.startsWith('## ')) {
          skipAssetTable = false;
        } else {
          skipAssetTable = false;
        }
      }

      if (trimmed === '') {
        closeList();
        continue;
      }
      if (trimmed === '---') {
        closeList();
        out.push('<hr>');
        continue;
      }
      if (trimmed.startsWith('|')) {
        // Skip raw markdown tables if any remain
        continue;
      }
      if (/^###\s+/.test(trimmed)) {
        closeList();
        out.push(`<h3>${renderInlineMd(trimmed.replace(/^###\s+/, ''))}</h3>`);
        continue;
      }
      if (/^##\s+/.test(trimmed)) {
        closeList();
        out.push(`<h2>${renderInlineMd(trimmed.replace(/^##\s+/, ''))}</h2>`);
        continue;
      }
      if (trimmed.startsWith('> ')) {
        closeList();
        out.push(`<blockquote><p>${renderInlineMd(trimmed.slice(2))}</p></blockquote>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        const itemNum = numMatch ? parseInt(numMatch[1], 10) : 1;
        const itemBody = numMatch ? numMatch[2] : trimmed;
        if (listType !== 'ol') {
          closeList();
          listType = 'ol';
          out.push(itemNum > 1 ? `<ol start="${itemNum}">` : '<ol>');
        }
        out.push(`<li>${renderInlineMd(itemBody)}</li>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        if (listType !== 'ul') {
          closeList();
          listType = 'ul';
          out.push('<ul>');
        }
        out.push(`<li>${renderInlineMd(trimmed.replace(/^[-*]\s+/, ''))}</li>`);
        continue;
      }

      closeList();
      out.push(`<p>${renderInlineMd(trimmed)}</p>`);
    }

    closeList();
    return out.join('\n');
  }

  function getStitchName(s) {
    return currentLang === 'pl' ? (s.namePl || s.name) : s.name;
  }

  function getStitchBed(s) {
    return currentLang === 'pl' ? (s.bedLabelPl || s.bedLabel) : s.bedLabel;
  }

  function getStitchSummary(s) {
    return currentLang === 'pl' ? (s.summaryPl || s.summary) : s.summary;
  }

  function matchesFilters(s) {
    if (currentFilter === 'double-bed' && s.category !== 'double-bed' && s.category !== 'both') return false;
    if (currentFilter === 'single-bed' && s.category !== 'single-bed' && s.category !== 'both') return false;
    if (currentFilter === 'electronic' && !s.hasElectronicChart) return false;

    if (currentQuery) {
      const q = currentQuery.toLowerCase();
      const hay = [
        s.name, s.namePl, s.bedLabel, s.bedLabelPl, s.technique, s.repeat,
        s.summary, s.summaryPl, ...(s.rom || []), ...(s.tags || [])
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function renderGrid() {
    filteredStitches = STITCHES.filter(matchesFilters);
    if (countEl) countEl.textContent = String(filteredStitches.length);

    if (filteredStitches.length === 0) {
      gridEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    gridEl.innerHTML = filteredStitches.map(s => {
      const romBadge = (s.rom && s.rom.length)
        ? `<span class="meta-chip accent">ROM ${escapeHtml(s.rom.slice(0, 3).join('/'))}</span>`
        : '';
      const chartCorner = s.hasElectronicChart
        ? `<span class="card-badge-corner">${escapeHtml(t('badgeChart'))}</span>`
        : '';

      return `
        <button type="button" class="stitch-card" data-stitch-id="${escapeHtml(s.id)}">
          <div class="card-swatch-stage">
            ${chartCorner}
            <img src="${escapeHtml(s.squareSvg)}" alt="${escapeHtml(getStitchName(s))} swatch" width="176" height="176" loading="lazy">
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(getStitchName(s))}</h3>
            <div class="card-meta-row">
              <span class="meta-chip">${escapeHtml(getStitchBed(s))}</span>
              ${romBadge}
            </div>
            <p class="card-summary">${escapeHtml(getStitchSummary(s))}</p>
            <div class="card-footer">
              <span>${escapeHtml(s.technique)}</span>
              <span class="card-open-hint">${escapeHtml(t('openGuide'))}</span>
            </div>
          </div>
        </button>
      `;
    }).join('');
  }

  function renderVisualStage(s) {
    const tabs = [
      { id: 'swatch', label: t('tabSwatch'), src: s.squareSvg, isSquare: true },
    ];
    if (s.chartSvg) tabs.push({ id: 'chart', label: t('tabChart'), src: s.chartSvg, isSquare: false });
    if (s.diagramSvg) tabs.push({ id: 'diagram', label: t('tabDiagram'), src: s.diagramSvg, isSquare: false });

    if (!tabs.some(tb => tb.id === activeVisualTab)) {
      activeVisualTab = 'swatch';
    }

    visualTabsEl.innerHTML = tabs.map(tb => `
      <button type="button" class="visual-tab ${tb.id === activeVisualTab ? 'active' : ''}" data-vtab="${tb.id}" role="tab" aria-selected="${tb.id === activeVisualTab}">
        ${escapeHtml(tb.label)}
      </button>
    `).join('');

    const cur = tabs.find(tb => tb.id === activeVisualTab) || tabs[0];
    visualStageEl.innerHTML = `<img src="${escapeHtml(cur.src)}" alt="${escapeHtml(getStitchName(s))} — ${escapeHtml(cur.label)}" class="${cur.isSquare ? 'swatch-large' : ''}">`;

    // Download buttons
    const dls = [];
    if (s.chartPng) {
      dls.push(`<a class="btn-primary" href="${escapeHtml(s.chartPng)}" download="${escapeHtml(s.id)}-kh930-chart.png">${escapeHtml(t('dlPng'))}</a>`);
    }
    if (s.repeatPng) {
      dls.push(`<a class="btn-secondary" href="${escapeHtml(s.repeatPng)}" download="${escapeHtml(s.id)}-repeat-4x4.png">${escapeHtml(t('dlRepeatPng'))}</a>`);
    }
    dls.push(`<a class="btn-secondary" href="${escapeHtml(cur.src)}" download="${escapeHtml(s.id)}-${escapeHtml(cur.id)}.svg">${escapeHtml(t('dlSvg'))}</a>`);
    downloadBarEl.innerHTML = dls.join('');
  }

  function openStitch(stitchId, preferredTab = 'swatch') {
    const s = STITCHES.find(item => item.id === stitchId);
    if (!s) return;
    activeStitchId = s.id;
    activeVisualTab = preferredTab;

    modalTitleEl.textContent = getStitchName(s);
    modalSubEl.textContent = getStitchSummary(s);

    const badges = [
      `<span class="meta-chip">${escapeHtml(getStitchBed(s))}</span>`,
      `<span class="meta-chip">${escapeHtml(s.technique)}</span>`,
      `<span class="meta-chip">${escapeHtml(s.repeat)}</span>`,
    ];
    if (s.hasElectronicChart) {
      badges.push(`<span class="meta-chip success">KH-930 1-Bit PNG</span>`);
    }
    modalBadgesEl.innerHTML = badges.join('');

    renderVisualStage(s);
    guidePaneEl.innerHTML = renderGuideMarkdown(s.markdown);

    if (!modalEl.open) {
      modalEl.showModal();
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('stitch', s.id);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {}
  }

  function closeModal() {
    if (modalEl.open) modalEl.close();
    activeStitchId = null;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('stitch');
      window.history.replaceState({}, '', url.toString());
    } catch (e) {}
  }

  function stepStitch(delta) {
    if (!activeStitchId || filteredStitches.length === 0) return;
    const idx = filteredStitches.findIndex(s => s.id === activeStitchId);
    const nextIdx = (idx < 0 ? 0 : (idx + delta + filteredStitches.length) % filteredStitches.length);
    openStitch(filteredStitches[nextIdx].id, 'swatch');
  }

  function applyLanguage(lang) {
    currentLang = (lang === 'pl') ? 'pl' : 'en';
    document.documentElement.lang = currentLang;
    if (langBtn) langBtn.textContent = currentLang.toUpperCase();
    try { localStorage.setItem('sl-lang', currentLang); } catch (e) {}

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    renderGrid();
    if (activeStitchId && modalEl.open) {
      openStitch(activeStitchId, activeVisualTab);
    }
  }

  function applyTheme(theme) {
    const next = (theme === 'light') ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
      sessionStorage.setItem('theme', next);
    } catch (e) {}
  }

  // Event Listeners
  gridEl.addEventListener('click', (e) => {
    const card = e.target.closest('.stitch-card');
    if (card) {
      openStitch(card.dataset.stitchId, 'swatch');
    }
  });

  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter || 'all';
      document.querySelectorAll('.filter-pill').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderGrid();
    });
  });

  searchEl.addEventListener('input', () => {
    currentQuery = searchEl.value.trim();
    renderGrid();
  });

  document.getElementById('btn-reset-filters').addEventListener('click', () => {
    currentFilter = 'all';
    currentQuery = '';
    searchEl.value = '';
    document.querySelectorAll('.filter-pill').forEach(b => {
      const active = b.dataset.filter === 'all';
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    renderGrid();
  });

  visualTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('.visual-tab');
    if (!tab || !activeStitchId) return;
    activeVisualTab = tab.dataset.vtab;
    const s = STITCHES.find(item => item.id === activeStitchId);
    if (s) renderVisualStage(s);
  });

  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-prev-stitch').addEventListener('click', () => stepStitch(-1));
  document.getElementById('btn-next-stitch').addEventListener('click', () => stepStitch(1));

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchEl && !modalEl.open) {
      e.preventDefault();
      searchEl.focus();
    } else if (modalEl.open && e.key === 'ArrowLeft') {
      stepStitch(-1);
    } else if (modalEl.open && e.key === 'ArrowRight') {
      stepStitch(1);
    }
  });

  if (langBtn) {
    langBtn.addEventListener('click', () => applyLanguage(currentLang === 'en' ? 'pl' : 'en'));
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });
  }

  function isTrustedSoftwearOrigin(origin) {
    if (origin === 'https://softwear-lab.github.io') return true;
    if (window.location.origin && window.location.origin !== 'null' && origin === window.location.origin) return true;
    if (window.location.protocol === 'file:' && origin === 'null') return true;
    const isLocal = window.location.protocol === 'file:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    return isLocal && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
  }

  // Listen for theme & language sync from softwear-lab.github.io parent hub
  window.addEventListener('message', (event) => {
    if (!isTrustedSoftwearOrigin(event.origin)) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'theme-change' && (msg.theme === 'light' || msg.theme === 'dark')) applyTheme(msg.theme);
    if (msg.type === 'lang-change' && (msg.lang === 'en' || msg.lang === 'pl')) applyLanguage(msg.lang);
  });

  // Initialize
  try {
    const savedLang = localStorage.getItem('sl-lang');
    if (savedLang === 'pl' || savedLang === 'en') currentLang = savedLang;
  } catch (e) {}
  applyLanguage(currentLang);

  // Deep link (?stitch=waffle-stitch)
  try {
    const params = new URLSearchParams(window.location.search);
    const initialStitch = params.get('stitch');
    if (initialStitch && STITCHES.some(s => s.id === initialStitch)) {
      openStitch(initialStitch, 'swatch');
    }
  } catch (e) {}
})();
