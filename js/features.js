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

    if (unit === 'oz') {
      current = window.S.gold ? window.S.gold.oz : 0;
    } else if (unit === 'g21') {
      current = window.S.gold ? window.S.gold.g21 : 0;
    } else {
      current = window.S.gold ? window.S.gold.g24 : 0;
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

  window.renderPortfolio = function() {
    const summarySlot = document.getElementById('portfolioSummary');
    const listSlot = document.getElementById('portfolioList');
    if (!window.S) return;

    const items = getPortfolio();
    const cur = window.S.cur || 'SAR';
    const fmt = window.fmt || ((v) => v);

    let totalVal = 0;
    let totalCost = 0;
    let total24kGrams = 0;

    const karatPurities = {
      '24': 1.0,
      '22': 22 / 24,
      '21': 21 / 24,
      '18': 18 / 24,
      '14': 14 / 24,
      '9': 9 / 24
    };

    const renderedItemsHtml = items.map((item) => {
      const grams = Number(item.grams) || 0;
      const buyPrice = Number(item.buyPrice) || 0;
      const karat = String(item.karat || '24');
      const purity = karatPurities[karat] || 1.0;

      const gramPriceFn = window.gramPrice || ((gold, c, p) => (gold ? gold.g24 * p : 0));
      const curGramPrice = gramPriceFn(window.S.gold, cur, purity);
      const curVal = curGramPrice * grams;
      const cost = buyPrice * grams;
      const pl = curVal - cost;
      const plPercent = cost > 0 ? (pl / cost) * 100 : 0;

      totalVal += curVal;
      totalCost += cost;
      total24kGrams += grams * purity;

      const plClass = pl >= 0 ? 'text-emerald' : 'text-coral';
      const plSign = pl >= 0 ? '+' : '';

      return `
        <div class="portfolio-item-card card mb-2 flex justify-between align-center">
          <div class="pi-info">
            <div class="font-bold">عيار ${karat} · ${grams} جرام</div>
            <div class="font-xs text-secondary">سعر الشراء: ${fmt(buyPrice, cur)} / جرام</div>
          </div>
          <div class="pi-values text-end">
            <div class="font-bold">${fmt(curVal, cur)}</div>
            <div class="font-xs ${plClass}">${plSign}${fmt(pl, cur)} (${plSign}${plPercent.toFixed(1)}%)</div>
          </div>
          <button class="btn-icon text-coral" onclick="window.deleteHolding('${item.id}')" title="حذف">🗑️</button>
        </div>
      `;
    }).join('');

    const totalPl = totalVal - totalCost;
    const totalPlPercent = totalCost > 0 ? (totalPl / totalCost) * 100 : 0;
    const totalPlClass = totalPl >= 0 ? 'text-emerald' : 'text-coral';
    const totalPlSign = totalPl >= 0 ? '+' : '';

    let zakatHtml = '';
    if (total24kGrams >= 85) {
      const zakatAmount = total24kGrams * 0.025 * (window.S.gold ? window.S.gold.g24 : 0);
      zakatHtml = `
        <div class="zakat-box alert alert-success mt-3">
          <strong>🟢 تجب في مالك الزكاة:</strong> بلغ وزن الذهب المكافئ (عيار 24) ${total24kGrams.toFixed(2)} جرام (أكثر من نصاب 85 جرام). قيمة الزكاة الواجبة (2.5%): <strong>${fmt(zakatAmount, cur)}</strong>
        </div>
      `;
    } else {
      const remaining = 85 - total24kGrams;
      zakatHtml = `
        <div class="zakat-box alert alert-info mt-3">
          <strong>ℹ️ لم يبلغ النصاب بعد:</strong> إجمالي الذهب المكافئ ${total24kGrams.toFixed(2)} جرام. يتبقى على نصاب الزكاة (85 جرام عيار 24): <strong>${remaining.toFixed(2)} جرام</strong>.
        </div>
      `;
    }

    if (summarySlot) {
      summarySlot.innerHTML = `
        <div class="portfolio-summary-card card mb-4">
          <div class="grid grid-cols-2 gap-3 mb-3">
            <div>
              <span class="text-secondary font-xs">إجمالي القيمة الحالية</span>
              <div class="font-lg font-bold">${fmt(totalVal, cur)}</div>
            </div>
            <div>
              <span class="text-secondary font-xs">إجمالي الربح / الخسارة</span>
              <div class="font-lg font-bold ${totalPlClass}">${totalPlSign}${fmt(totalPl, cur)} (${totalPlSign}${totalPlPercent.toFixed(1)}%)</div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3 pt-2 border-t">
            <div>
              <span class="text-secondary font-xs">الوزن المكافئ (عيار 24)</span>
              <div class="font-bold">${total24kGrams.toFixed(2)} جرام</div>
            </div>
            <div>
              <span class="text-secondary font-xs">إجمالي التكلفة</span>
              <div class="font-bold">${fmt(totalCost, cur)}</div>
            </div>
          </div>
          ${zakatHtml}
        </div>
      `;
    }

    if (listSlot) {
      listSlot.innerHTML = items.length > 0 ? renderedItemsHtml : '<div class="text-center text-secondary py-4">لا توجد مقتنيات مضافة بعد. أضف استثماراتك لمتابعتها هنا.</div>';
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

  // --- 3. GENERATE SHARE CARD ---
  window.generateShareCard = async function() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, '#0d1117');
    bgGrad.addColorStop(0.5, '#161b22');
    bgGrad.addColorStop(1, '#0b0e14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Gold border frame
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.strokeRect(30, 30, 1020, 1290);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 996, 1266);

    // Header Title
    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('بورصة الذهب بالمنطقة الشرقية', 540, 130);

    // Riyadh Date & Time
    const now = new Date();
    const dateStr = now.toLocaleDateString('ar-SA', { calendar: 'gregorian', year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    ctx.fillStyle = '#8b949e';
    ctx.font = '32px Arial, sans-serif';
    ctx.fillText(`${dateStr}  ·  ${timeStr}`, 540, 190);

    const gold = window.S && window.S.gold ? window.S.gold : { g24: 0, g22: 0, g21: 0, g18: 0, oz: 0 };
    const cur = window.S && window.S.cur ? window.S.cur : 'SAR';
    const fmt = window.fmt || ((v) => v);

    // Highlight Box: 24K & Ounce
    ctx.fillStyle = 'rgba(212, 175, 55, 0.1)';
    ctx.fillRect(80, 240, 920, 220);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 240, 920, 220);

    ctx.fillStyle = '#8b949e';
    ctx.font = '28px Arial, sans-serif';
    ctx.fillText('سعر جرام عيار 24 الأساسي', 540, 300);

    ctx.fillStyle = '#f0f6fc';
    ctx.font = 'bold 56px Arial, sans-serif';
    ctx.fillText(fmt(gold.g24, cur), 540, 370);

    ctx.fillStyle = '#d4af37';
    ctx.font = '24px Arial, sans-serif';
    ctx.fillText(`أوقية الذهب: ${fmt(gold.oz, cur)}`, 540, 425);

    // Rows for Karats & Silver
    const rows = [
      { label: 'سعر جرام الذهب عيار 22', val: fmt(gold.g22, cur) },
      { label: 'سعر جرام الذهب عيار 21', val: fmt(gold.g21, cur) },
      { label: 'سعر جرام الذهب عيار 18', val: fmt(gold.g18, cur) },
      { label: 'فضة نقية (عيار 999) - أوقية', val: fmt(gold.oz * 0.013, cur) }
    ];

    let startY = 510;
    rows.forEach((row) => {
      ctx.fillStyle = 'rgba(22, 27, 34, 0.8)';
      ctx.fillRect(80, startY, 920, 110);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(80, startY, 920, 110);

      ctx.fillStyle = '#c9d1d9';
      ctx.font = '32px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(row.label, 940, startY + 68);

      ctx.fillStyle = '#d4af37';
      ctx.font = 'bold 36px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.val, 140, startY + 68);

      startY += 135;
    });

    // Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b949e';
    ctx.font = '28px Arial, sans-serif';
    ctx.fillText('faceofx.github.io/gold  ·  تصميم وتنفيذ شريف الديب', 540, 1230);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'gold-prices-today.png', { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'أسعار الذهب اليوم',
            text: 'بورصة الذهب بالمنطقة الشرقية'
          });
          if (typeof window.showToast === 'function') {
            window.showToast('تمت مشاركة البطاقة بنجاح ✓', 'success');
          }
          return;
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
      }

      // Fallback download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'gold-prices-today.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      if (typeof window.showToast === 'function') {
        window.showToast('تم حفظ صورة الأسعار للمشاركة ✓', 'success');
      }
    }, 'image/png');
  };

  // --- 4. MARKET CLOCK ---
  let clockInterval = null;

  window.startMarketClock = function() {
    if (clockInterval) return;
    clockInterval = setInterval(() => {
      if (typeof window.renderMarketStatusCard === 'function') {
        window.renderMarketStatusCard();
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