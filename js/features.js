(function() {
  'use strict';

  // --- 1. BUY ZONE GAUGE ---
  window.renderBuyZoneGauge = function() {
    const slot = document.getElementById('buyZoneSlot');
    if (!slot || !window.S) return;

    const stats = typeof window.getChartStats === 'function' ? window.getChartStats() : null;
    const cur = window.S.cur || 'SAR';
    const unit = window.S.chartUnit || 'g24';
    
    let low = stats ? stats.low : 0;
    let high = stats ? stats.high : 0;
    let current = 0;

    const curObj = (window.CURRENCIES && window.CURRENCIES[cur]) || { rate: 3.75 };
    if (unit === 'oz') {
      current = window.S.gold ? window.S.gold * curObj.rate : 0;
    } else if (unit === 'g21') {
      current = window.S.gold ? window.gramPrice(window.S.gold, cur, 21 / 24) : 0;
    } else {
      current = window.S.gold ? window.gramPrice(window.S.gold, cur, 1) : 0;
    }

    if (!stats || high <= low) {
      low = current * 0.95;
      high = current * 1.05;
    }

    let pos = 50;
    if (high > low) {
      pos = ((current - low) / (high - low)) * 100;
    }
    pos = Math.max(0, Math.min(100, pos));

    let zoneClass = 'mid';
    let zoneText = 'نطاق سعري متوازن';
    let zoneIcon = '⚖️';

    if (pos <= 33) {
      zoneClass = 'buy';
      zoneText = 'قريب من القاع · فرصة شراء';
      zoneIcon = '🟢';
    } else if (pos >= 67) {
      zoneClass = 'sell';
      zoneText = 'قريب من القمة · جني أرباح';
      zoneIcon = '🔴';
    }

    const fmt = window.fmt || ((v) => v);

    slot.innerHTML = `
      <div class="buy-zone-card card">
        <div class="bz-header flex justify-between align-center mb-3">
          <span class="text-secondary font-sm">مؤشر نطاق الشراء والبيع (المجال 24 ساعة)</span>
          <span class="bz-pill ${zoneClass}">${zoneIcon} ${zoneText}</span>
        </div>
        <div class="bz-track-wrapper mb-3">
          <div class="bz-bar">
            <div class="bz-pin" style="left: ${pos}%;"></div>
          </div>
          <div class="bz-labels flex justify-between font-xs text-secondary mt-1">
            <span>قاع: ${fmt(low, cur)}</span>
            <span>الحالي: ${fmt(current, cur)}</span>
            <span>قمة: ${fmt(high, cur)}</span>
          </div>
        </div>
      </div>
    `;
  };

  // --- 2. PORTFOLIO & ZAKAT ---
  const PORT_KEY = '_goldPortfolioV1';

  function getPortfolio() {
    try {
      const data = localStorage.getItem(PORT_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  function savePortfolio(items) {
    try {
      localStorage.setItem(PORT_KEY, JSON.stringify(items));
    } catch (e) {}
  }

  function getZakatState() {
    try {
      const raw = localStorage.getItem('_goldZakatStateV1');
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { cash: 0, debt: 0, cal: 'hijri' };
  }

  function saveZakatState(st) {
    try { localStorage.setItem('_goldZakatStateV1', JSON.stringify(st)); } catch (_) {}
  }

  window.setZakatCalendar = function(cal) {
    const st = getZakatState();
    st.cal = cal === 'greg' ? 'greg' : 'hijri';
    saveZakatState(st);
    const hBtn = document.getElementById('zakatCalHijri');
    const gBtn = document.getElementById('zakatCalGreg');
    if (hBtn) hBtn.classList.toggle('active', st.cal === 'hijri');
    if (gBtn) gBtn.classList.toggle('active', st.cal === 'greg');
    window.renderPortfolio();
  };

  window.updateZakatCash = function() {
    const st = getZakatState();
    const cashEl = document.getElementById('zakatCash');
    const debtEl = document.getElementById('zakatDebt');
    st.cash = cashEl ? Math.max(0, parseFloat(cashEl.value) || 0) : st.cash;
    st.debt = debtEl ? Math.max(0, parseFloat(debtEl.value) || 0) : st.debt;
    saveZakatState(st);
    window.renderPortfolio();
  };

  window.copyZakatSummary = function() {
    const el = document.getElementById('zakatSummaryCopyText');
    const txt = el ? el.value : '';
    if (txt && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        if (typeof window.showToast === 'function') window.showToast('تم نسخ تفاصيل حساب الزكاة ✓', 'success');
      });
    }
  };

  window.renderPortfolio = function() {
    const summarySlot = document.getElementById('portfolioSummary');
    const listSlot = document.getElementById('portfolioList');
    if (!window.S) return;

    const items = getPortfolio();
    const zState = getZakatState();
    const cur = window.S.cur || 'SAR';
    const fmt = window.fmt || ((v) => v);
    const g24Price = window.S.gold ? window.gramPrice(window.S.gold, cur, 1) : 0;
    const nisabGrams = 85;
    const nisabValue = nisabGrams * g24Price;
    const zakatRate = zState.cal === 'greg' ? 0.02577 : 0.025;
    const zakatRateLabel = zState.cal === 'greg' ? '2.577% (ميلادي)' : '2.5% (هجري)';

    // Sync inputs without overwriting active typing
    const cashEl = document.getElementById('zakatCash');
    const debtEl = document.getElementById('zakatDebt');
    if (cashEl && document.activeElement !== cashEl) cashEl.value = zState.cash || '';
    if (debtEl && document.activeElement !== debtEl) debtEl.value = zState.debt || '';
    const hBtn = document.getElementById('zakatCalHijri');
    const gBtn = document.getElementById('zakatCalGreg');
    if (hBtn) hBtn.classList.toggle('active', zState.cal !== 'greg');
    if (gBtn) gBtn.classList.toggle('active', zState.cal === 'greg');

    let totalGoldVal = 0;
    let totalCost = 0;
    let total24kGrams = 0;

    const karatPurities = { '24': 1.0, '22': 22 / 24, '21': 21 / 24, '18': 18 / 24 };

    const renderedItemsHtml = items.map((item) => {
      const grams = Number(item.grams) || 0;
      const buyPrice = Number(item.buyPrice) || 0;
      const karat = String(item.karat || '24');
      const purity = karatPurities[karat] || 1.0;

      const curGramPrice = window.S.gold ? window.gramPrice(window.S.gold, cur, purity) : 0;
      const curVal = curGramPrice * grams;
      const cost = buyPrice > 0 ? buyPrice * grams : 0;
      const pl = buyPrice > 0 ? (curVal - cost) : 0;
      const plPercent = cost > 0 ? (pl / cost) * 100 : 0;

      totalGoldVal += curVal;
      totalCost += cost;
      total24kGrams += grams * purity;

      const plClass = pl >= 0 ? 'text-success' : 'text-coral';
      const plSign = pl >= 0 ? '+' : '';

      return `
        <div class="portfolio-item-card">
          <div class="pi-info">
            <div class="font-bold">عيار ${karat} · <span class="font-mono">${grams}</span> جرام</div>
            <div class="font-xs text-secondary">${buyPrice > 0 ? `سعر الشراء: ${fmt(buyPrice, cur)} / ج` : `مكافئ عيار 24: ${(grams * purity).toFixed(2)} ج`}</div>
          </div>
          <div class="pi-values text-end">
            <div class="font-bold font-mono">${fmt(curVal, cur)}</div>
            ${buyPrice > 0 ? `<div class="font-xs font-mono ${plClass}">${plSign}${fmt(pl, cur)} (${plSign}${plPercent.toFixed(1)}%)</div>` : ''}
          </div>
          <button type="button" class="btn-icon-del" onclick="window.deleteHolding('${item.id}')" title="حذف">✕</button>
        </div>
      `;
    }).join('');

    const totalPl = totalCost > 0 ? (totalGoldVal - totalCost) : 0;
    const totalPlPercent = totalCost > 0 ? (totalPl / totalCost) * 100 : 0;
    const totalPlClass = totalPl >= 0 ? 'text-success' : 'text-coral';
    const totalPlSign = totalPl >= 0 ? '+' : '';

    const netCash = (zState.cash || 0) - (zState.debt || 0);
    const zakatBase = Math.max(0, totalGoldVal + netCash);
    const nisabPct = nisabValue > 0 ? Math.min(100, (zakatBase / nisabValue) * 100) : 0;
    const meetsNisab = nisabValue > 0 && zakatBase >= nisabValue;
    const zakatDue = meetsNisab ? zakatBase * zakatRate : 0;
    const remainingVal = Math.max(0, nisabValue - zakatBase);
    const remainingGrams24 = g24Price > 0 ? (remainingVal / g24Price) : 85;

    const copyText = `📜 ملخص حساب زكاة الذهب والمال\n• قيمة الذهب: ${fmt(totalGoldVal, cur)} (${total24kGrams.toFixed(2)} جم عيار 24)\n• النقود: ${fmt(zState.cash || 0, cur)} | الديون: ${fmt(zState.debt || 0, cur)}\n• إجمالي الوعاء الزكوي: ${fmt(zakatBase, cur)}\n• النصاب الشرعي اليوم (85 جم عيار 24): ${fmt(nisabValue, cur)}\n• الحالة: ${meetsNisab ? `بلغ النصاب — الزكاة الواجبة (${zakatRateLabel}): ${fmt(zakatDue, cur)}` : `لم يبلغ النصاب بعد (المتبقي ${fmt(remainingVal, cur)})`}\n🌐 https://faceofx.github.io/gold/`;

    const zakatStatusHtml = meetsNisab ? `
      <div class="zakat-result-box due">
        <div class="zr-top">
          <span class="zr-badge due">✓ بلغ النصاب الشرعي</span>
          <button type="button" class="zr-copy-btn" onclick="window.copyZakatSummary()">نسخ التقرير</button>
        </div>
        <div class="zr-main">
          <span class="zr-lbl">الزكاة الواجبة (${zakatRateLabel})</span>
          <strong class="zr-amount font-mono">${fmt(zakatDue, cur)}</strong>
        </div>
        <div class="zr-meta">من إجمالي الوعاء الزكوي: <span class="font-mono">${fmt(zakatBase, cur)}</span> (بعد مرور الحول)</div>
      </div>
    ` : `
      <div class="zakat-result-box pending">
        <div class="zr-top">
          <span class="zr-badge pending">لم يبلغ النصاب بعد (${nisabPct.toFixed(0)}%)</span>
          <span class="zr-nisab-val font-mono">النصاب: ${fmt(nisabValue, cur)}</span>
        </div>
        <div class="zr-progress"><div class="zr-progress-fill" style="width:${nisabPct.toFixed(1)}%"></div></div>
        <div class="zr-meta">المتبقي لبلوغ النصاب: <strong class="font-mono">${fmt(remainingVal, cur)}</strong> (ما يعادل <strong class="font-mono">${remainingGrams24.toFixed(2)} جرام</strong> عيار 24)</div>
      </div>
    `;

    if (summarySlot) {
      summarySlot.innerHTML = `
        <div class="portfolio-summary-card">
          <div class="nisab-today-bar">
            <span>نصاب الزكاة اليوم (85 جرام عيار 24)</span>
            <strong class="font-mono">${fmt(nisabValue, cur)}</strong>
          </div>
          <div class="port-kpis-grid">
            <div class="port-kpi">
              <span>إجمالي قيمة الذهب</span>
              <strong class="font-mono">${fmt(totalGoldVal, cur)}</strong>
              <small>${total24kGrams.toFixed(2)} جم عيار 24</small>
            </div>
            <div class="port-kpi">
              <span>إجمالي الوعاء الزكوي</span>
              <strong class="font-mono">${fmt(zakatBase, cur)}</strong>
              <small>${totalCost > 0 ? `<span class="${totalPlClass}">ربح/خسارة: ${totalPlSign}${totalPlPercent.toFixed(1)}%</span>` : 'الذهب + النقود − الديون'}</small>
            </div>
          </div>
          ${zakatStatusHtml}
          <textarea id="zakatSummaryCopyText" hidden>${copyText}</textarea>
        </div>
      `;
    }

    if (listSlot) {
      listSlot.innerHTML = items.length > 0 ? renderedItemsHtml : '<div class="empty-port-msg">لا توجد مقتنيات ذهب مضافة بعد — أضف ذهبك أو أدخل أموالك النقدية لحساب الزكاة بدقة.</div>';
    }
  };

  window.addHolding = function() {
    const karatEl = document.getElementById('portKarat');
    const gramsEl = document.getElementById('portGrams');
    const buyPriceEl = document.getElementById('portBuyPrice');

    if (!karatEl || !gramsEl || !buyPriceEl) return;

    const grams = parseFloat(gramsEl.value);
    const buyPrice = parseFloat(buyPriceEl.value);
    const karat = karatEl.value;

    if (isNaN(grams) || grams <= 0) {
      if (typeof window.showToast === 'function') {
        window.showToast('الرجاء إدخال عدد جرامات صحيح أكبر من صفر', 'error');
      }
      return;
    }

    const items = getPortfolio();
    const newItem = {
      id: 'h_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      karat: karat,
      grams: grams,
      buyPrice: isNaN(buyPrice) ? 0 : buyPrice
    };

    items.push(newItem);
    savePortfolio(items);

    gramsEl.value = '';
    buyPriceEl.value = '';

    window.renderPortfolio();

    if (typeof window.showToast === 'function') {
      window.showToast('تمت إضافة الذهب إلى محفظتك ✓', 'success');
    }
  };

  window.deleteHolding = function(id) {
    let items = getPortfolio();
    items = items.filter(item => item.id !== id);
    savePortfolio(items);
    window.renderPortfolio();
    if (typeof window.showToast === 'function') {
      window.showToast('تم حذف العنصر بنجاح', 'success');
    }
  };

  // --- 3. GENERATE SHARE CARD (with instant luxury preview modal) ---
  window.generateShareCard = async function() {
    if (!window.S || !window.S.gold) {
      if (typeof window.showToast === 'function') window.showToast('يرجى انتظار تحميل الأسعار أولاً', 'error');
      return;
    }

    const cur = window.S.cur || 'SAR';
    const curObj = (window.CURRENCIES && window.CURRENCIES[cur]) || { rate: 3.75, symbol: 'ر.س', name: 'ريال سعودي', dec: 2 };
    const fmt = window.fmt || ((v) => `${Number(v).toFixed(2)} ${curObj.symbol}`);
    const g24 = window.gramPrice(window.S.gold, cur, 1);
    const g22 = window.gramPrice(window.S.gold, cur, 22 / 24);
    const g21 = window.gramPrice(window.S.gold, cur, 21 / 24);
    const g18 = window.gramPrice(window.S.gold, cur, 18 / 24);
    const ozLocal = window.S.gold * curObj.rate;
    const silGram = window.S.silver ? window.gramPrice(window.S.silver, cur, 1) : null;

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Deep obsidian-emerald gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, '#071114');
    bgGrad.addColorStop(0.5, '#0f1f24');
    bgGrad.addColorStop(1, '#081012');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle top gold glow
    const glow = ctx.createRadialGradient(540, 260, 40, 540, 260, 520);
    glow.addColorStop(0, 'rgba(214, 167, 70, 0.22)');
    glow.addColorStop(1, 'rgba(214, 167, 70, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1350);

    // Gold border frame
    ctx.strokeStyle = '#d6a746';
    ctx.lineWidth = 6;
    ctx.strokeRect(30, 30, 1020, 1290);
    ctx.strokeStyle = 'rgba(255, 215, 122, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, 992, 1262);

    // Header Title
    ctx.fillStyle = '#ffd77a';
    ctx.font = 'bold 52px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('بورصة الذهب بالمنطقة الشرقية', 540, 130);

    // Date & Time
    const now = new Date();
    const dateStr = now.toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    ctx.fillStyle = '#b8c7bd';
    ctx.font = '30px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
    ctx.fillText(`${dateStr}  ·  ${timeStr}  ·  ${curObj.name}`, 540, 192);

    // Highlight Box: 24K & Ounce
    ctx.fillStyle = 'rgba(214, 167, 70, 0.13)';
    ctx.fillRect(80, 240, 920, 230);
    ctx.strokeStyle = '#ffd77a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(80, 240, 920, 230);

    ctx.fillStyle = '#b8c7bd';
    ctx.font = '30px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
    ctx.fillText('سعر جرام الذهب عيار 24', 540, 302);

    ctx.fillStyle = '#fff0bd';
    ctx.font = 'bold 74px "IBM Plex Mono", Arial, sans-serif';
    ctx.fillText(fmt(g24, cur), 540, 386);

    ctx.fillStyle = '#ffd77a';
    ctx.font = '28px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
    ctx.fillText(`سعر الأونصة: ${fmt(ozLocal, cur)}`, 540, 442);

    // Rows for Karats & Silver
    const rows = [
      { label: 'عيار 22 (نقاوة 916)', val: fmt(g22, cur) },
      { label: 'عيار 21 (نقاوة 875)', val: fmt(g21, cur) },
      { label: 'عيار 18 (نقاوة 750)', val: fmt(g18, cur) },
      { label: silGram ? 'الفضة النقية (عيار 999 / جرام)' : 'سبيكة 10 جرام (عيار 24)', val: silGram ? fmt(silGram, cur) : fmt(g24 * 10, cur) }
    ];

    let startY = 515;
    rows.forEach((row) => {
      ctx.fillStyle = 'rgba(15, 27, 31, 0.9)';
      ctx.fillRect(80, startY, 920, 118);
      ctx.strokeStyle = 'rgba(255, 215, 122, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(80, startY, 920, 118);

      ctx.fillStyle = '#f7fbf5';
      ctx.font = 'bold 34px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(row.label, 950, startY + 72);

      ctx.fillStyle = '#ffd77a';
      ctx.font = 'bold 40px "IBM Plex Mono", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.val, 130, startY + 72);

      startY += 142;
    });

    // Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8c7bd';
    ctx.font = '28px "IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
    ctx.fillText('faceofx.github.io/gold  ·  تصميم وتنفيذ شريف الديب', 540, 1225);

    const dataUrl = canvas.toDataURL('image/png');
    const textSummary = `🏆 أسعار الذهب اليوم (${curObj.name})\n• عيار 24: ${fmt(g24, cur)}\n• عيار 22: ${fmt(g22, cur)}\n• عيار 21: ${fmt(g21, cur)}\n• عيار 18: ${fmt(g18, cur)}\n• الأونصة: ${fmt(ozLocal, cur)}\n🌐 https://faceofx.github.io/gold/`;

    // Show luxury instant preview modal
    let modal = document.getElementById('shareCardModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'shareCardModal';
    modal.className = 'share-modal-backdrop';
    modal.innerHTML = `
      <div class="share-modal-box" role="dialog" aria-modal="true" aria-label="مشاركة صورة الأسعار">
        <div class="share-modal-head">
          <strong>بطاقة أسعار الذهب اليوم</strong>
          <button type="button" class="share-modal-close" aria-label="إغلاق">✕</button>
        </div>
        <div class="share-modal-preview">
          <img src="${dataUrl}" alt="أسعار الذهب اليوم" />
        </div>
        <div class="share-modal-actions">
          <a href="${dataUrl}" download="gold-prices-today.png" class="btn-primary share-dl-btn">تحميل الصورة (PNG)</a>
          <button type="button" class="btn-primary share-copy-img-btn">نسخ الصورة</button>
          <button type="button" class="btn-secondary share-wa-btn">مشاركة واتساب</button>
          <button type="button" class="btn-secondary share-copy-btn">نسخ النص</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    modal.querySelector('.share-modal-close').onclick = closeModal;
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    modal.querySelector('.share-copy-img-btn').onclick = async () => {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          if (typeof window.showToast === 'function') window.showToast('تم نسخ الصورة! يمكنك لصقها الآن في أي مكان ✓', 'success');
          return;
        }
      } catch (e) {
        console.warn('Image clipboard failed:', e);
      }
      // Graceful fallback if browser blocks image clipboard
      if (typeof window.showToast === 'function') window.showToast('المتصفح لا يدعم نسخ الصور مباشرة — استخدم تحميل الصورة', 'info');
    };

    modal.querySelector('.share-copy-btn').onclick = () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textSummary).then(() => {
          if (typeof window.showToast === 'function') window.showToast('تم نسخ الأسعار للواتساب ✓', 'success');
        });
      }
    };

    modal.querySelector('.share-wa-btn').onclick = async () => {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'gold-prices-today.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'أسعار الذهب اليوم', text: textSummary });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
      // Always open WhatsApp share directly on PC/browsers where file share isn't supported
      window.open('https://wa.me/?text=' + encodeURIComponent(textSummary), '_blank', 'noopener');
    };
  };

  // --- 4. MARKET CLOCK ---
  let clockInterval = null;

  window.startMarketClock = function() {
    if (clockInterval) return;
    clockInterval = setInterval(() => {
      const slot = document.getElementById('marketStatusSlot');
      if (slot && typeof window.renderMarketStatusCard === 'function') {
        slot.innerHTML = window.renderMarketStatusCard();
      }
    }, 1000);
  };

  // --- 5. PWA INSTALL ---
  let deferredPrompt = null;

  window.initPwaInstall = function() {
    const installBar = document.getElementById('pwaInstallBar');
    const installBtn = document.getElementById('pwaInstallBtn');
    const dismissBtn = document.getElementById('pwaDismissBtn');
    const installText = document.getElementById('pwaInstallText');

    if (!installBar) return;

    const dismissed = localStorage.getItem('_pwaDismissed') === '1';
    if (dismissed) {
      installBar.style.display = 'none';
      return;
    }

    // iOS Detection
    const isIos = /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
    const isInStandaloneMode = ('standalone' in window.navigator) && (window.navigator.standalone);

    if (isIos && !isInStandaloneMode) {
      if (installText) {
        installText.innerHTML = 'لتثبيت التطبيق على آيفون: اضغط على زر المشاركة ⎋ ثم اختر "إضافة إلى الشاشة الرئيسية" (+)';
      }
      installBar.style.display = 'flex';
      if (installBtn) installBtn.style.display = 'none';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBar.style.display = 'flex';
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') {
            installBar.style.display = 'none';
          }
          deferredPrompt = null;
        }
      });
    }

    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        localStorage.setItem('_pwaDismissed', '1');
        installBar.style.display = 'none';
      });
    }
  };

  // Auto-init market clock once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.startMarketClock();
      window.initPwaInstall();
    });
  } else {
    window.startMarketClock();
    window.initPwaInstall();
  }

})();
// === Phase 3: 7-Day Price Comparison Strip (v52) ===
(function () {
  let _fb7dCache = null;
  let _fb7dFetchedAt = 0;

  window.renderWeekComparison = async function () {
    const slot = document.getElementById('weekCompareSlot');
    if (!slot || !window.S || !window.S.gold) return;

    const c = window.S.cur || 'SAR';
    const now = Date.now();
    const cur24 = window.gramPrice(window.S.gold, c, 1);

    let pts = Array.isArray(window.S.history) ? window.S.history.filter(x => x && x.p > 100) : [];
    if ((!_fb7dCache || now - _fb7dFetchedAt > 10 * 60 * 1000) && typeof window.GoldAPI === 'object' && typeof window.loadFirebaseHistory === 'function') {
      try {
        const fb = await window.loadFirebaseHistory(7);
        if (fb && fb.length >= 4) {
          _fb7dCache = fb;
          _fb7dFetchedAt = now;
        }
      } catch (_) {}
    }
    if (_fb7dCache && _fb7dCache.length >= 4) {
      pts = [..._fb7dCache, ...pts].sort((a, b) => a.t - b.t);
    }

    const p24h = pts.find(x => x.t >= now - 26 * 3600000) || pts[0];
    const p7d = pts[0];

    const calcDelta = (basePt) => {
      if (!basePt || !basePt.p) return { diff: 0, pct: 0, cls: 'nt', sign: '' };
      const base24 = window.gramPrice(basePt.p, c, 1);
      const diff = cur24 - base24;
      const pct = base24 > 0 ? (diff / base24) * 100 : 0;
      const cls = diff > 0.005 ? 'up' : diff < -0.005 ? 'dn' : 'nt';
      const sign = diff > 0.005 ? '+' : '';
      return { diff, pct, cls, sign };
    };

    const d24 = calcDelta(p24h);
    const d7 = calcDelta(p7d);
    const prices24 = pts.map(x => window.gramPrice(x.p, c, 1));
    const hi = prices24.length ? Math.max(...prices24) : cur24;
    const lo = prices24.length ? Math.min(...prices24) : cur24;
    const spanDays = pts.length >= 2 ? Math.max(1, Math.round((pts[pts.length - 1].t - pts[0].t) / 86400000)) : 2;

    slot.innerHTML = `
      <div class="week-compare-strip">
        <div class="wc-card">
          <span class="wc-lbl">تغير 24 ساعة (عيار 24)</span>
          <span class="wc-val font-mono ${d24.cls}">${d24.sign}${d24.pct.toFixed(2)}%</span>
          <span class="wc-sub font-mono">${d24.sign}${window.fmt(d24.diff, c)}</span>
        </div>
        <div class="wc-card">
          <span class="wc-lbl">تغير ${spanDays} أيام</span>
          <span class="wc-val font-mono ${d7.cls}">${d7.sign}${d7.pct.toFixed(2)}%</span>
          <span class="wc-sub font-mono">${d7.sign}${window.fmt(d7.diff, c)}</span>
        </div>
        <div class="wc-card">
          <span class="wc-lbl">نطاق ${spanDays} أيام</span>
          <span class="wc-val font-mono wc-gold">${window.fmt(hi, c)}</span>
          <span class="wc-sub font-mono">الأدنى: ${window.fmt(lo, c)}</span>
        </div>
      </div>
    `;
  };
})();