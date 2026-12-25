(function () {
  'use strict';

  let countdownInterval = null;

  window.addEventListener('DOMContentLoaded', async () => {
    initTheme();

    if (S.cur) {
      const csel = document.getElementById('csel');
      if (csel) csel.value = S.cur;
    }

    bindUIEvents();
    if (typeof window.initPwaInstall === 'function') window.initPwaInstall();
    if (typeof window.startMarketClock === 'function') window.startMarketClock();

    // Support PWA manifest shortcut deep links (#calc, #bullion, #portfolio)
    const hash = (window.location.hash || '').replace('#', '').toLowerCase();
    if (hash === 'calc') switchTab('silver');
    else if (hash === 'bullion') switchTab('bullion');
    else if (hash === 'portfolio') switchTab('portfolio');

    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('./sw.js');
      } catch (err) {
        console.warn('Service worker registration failed:', err);
      }
    }

    await fetchPrices();
  });

  window.startTimer = function () {
    if (countdownInterval) clearInterval(countdownInterval);
    S.timerSec = 30;
    updateRing();

    countdownInterval = setInterval(() => {
      S.timerSec--;
      if (S.timerSec <= 0) {
        S.timerSec = 30;
        fetchPrices();
      }
      updateRing();
    }, 1000);
  };

  window.updateRing = function () {
    const ringNum = document.getElementById('ringNum');
    const ringCompact = document.getElementById('ringCompact');
    const progressDeg = ((30 - S.timerSec) / 30) * 360 + 'deg';

    if (ringNum) {
      ringNum.textContent = S.timerSec;
      ringNum.style.setProperty('--prog', progressDeg);
    }
    if (ringCompact) {
      const pct = ((S.timerSec || 0) / 30) * 100;
      const offset = Math.max(0, Math.min(100, 100 - pct));
      ringCompact.style.strokeDashoffset = `${offset}`;
      ringCompact.style.setProperty('--prog', progressDeg);
    }
  };

  window.manualRefresh = function () {
    if (S.isRefreshing) return;
    if (countdownInterval) clearInterval(countdownInterval);
    fetchPrices();
  };

  window.changeCurrency = function (newCur) {
    if (!CURRENCIES[newCur]) return;
    S.cur = newCur;
    try {
      localStorage.setItem('_gCur', newCur);
    } catch (e) {}
    renderAll();
  };

  window.switchTab = function (targetTab) {
    S.tab = targetTab;
    const tabIds = ['gram', 'buysell', 'bullion', 'silver', 'portfolio'];

    tabIds.forEach((t) => {
      const btn = document.getElementById(`tab-${t}`);
      const view = document.getElementById(`view-${t}`);
      const isActive = t === targetTab;

      if (btn) {
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
      if (view) {
        view.classList.toggle('active', isActive);
        if (isActive) {
          view.removeAttribute('hidden');
        } else {
          view.setAttribute('hidden', 'true');
        }
      }
    });

    document.querySelectorAll('#mobileDock .dock-btn').forEach((d) => {
      d.classList.toggle('active', d.getAttribute('data-dock') === targetTab);
    });

    if (targetTab === 'bullion' && typeof renderBullionTab === 'function') {
      renderBullionTab();
    }
    if (targetTab === 'portfolio' && typeof renderPortfolio === 'function') {
      renderPortfolio();
    }
  };

  window.bindUIEvents = function () {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        if (typeof toggleTheme === 'function') toggleTheme();
      });
    }

    const csel = document.getElementById('csel');
    if (csel) {
      csel.addEventListener('change', (e) => {
        changeCurrency(e.target.value);
      });
    }

    const tabIds = ['gram', 'buysell', 'bullion', 'silver', 'portfolio'];
    tabIds.forEach((t) => {
      const btn = document.getElementById(`tab-${t}`);
      if (btn) {
        btn.addEventListener('click', () => switchTab(t));
      }
    });

    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => manualRefresh());
    }

    const calcModeBuy = document.getElementById('calcModeBuy');
    const calcModeSell = document.getElementById('calcModeSell');

    if (calcModeBuy && calcModeSell) {
      calcModeBuy.addEventListener('click', () => {
        S.calcMode = 'buy';
        calcModeBuy.classList.add('active');
        calcModeSell.classList.remove('active');
        if (typeof calcGold === 'function') calcGold();
      });

      calcModeSell.addEventListener('click', () => {
        S.calcMode = 'sell';
        calcModeSell.classList.add('active');
        calcModeBuy.classList.remove('active');
        if (typeof calcGold === 'function') calcGold();
      });
    }

    const calcInputs = [
      'calcKarat',
      'calcNoFee',
      'calcFee',
      'calcGrams',
      'calcVatToggle'
    ];
    calcInputs.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        const evt = el.type === 'checkbox' ? 'change' : 'input';
        el.addEventListener(evt, () => {
          if (typeof calcGold === 'function') calcGold();
        });
      }
    });

    document.querySelectorAll('.calc-preset').forEach((presetBtn) => {
      presetBtn.addEventListener('click', (e) => {
        const val = e.currentTarget.getAttribute('data-grams');
        const gramsInput = document.getElementById('calcGrams');
        if (gramsInput && val !== null) {
          gramsInput.value = val;
          if (typeof calcGold === 'function') calcGold();
        }
      });
    });

    const calcShareBtn = document.getElementById('calcShareBtn');
    if (calcShareBtn) {
      calcShareBtn.addEventListener('click', () => {
        if (typeof shareCalcResult === 'function') shareCalcResult();
      });
    }

    const addAlertBtn = document.getElementById('addAlertBtn');
    const alertForm = document.getElementById('alertForm');

    if (addAlertBtn && typeof addAlert === 'function') {
      addAlertBtn.addEventListener('click', (e) => {
        e.preventDefault();
        addAlert();
      });
    }

    if (alertForm && typeof addAlert === 'function') {
      alertForm.addEventListener('submit', (e) => {
        e.preventDefault();
        addAlert();
      });
    }
  };

  window.fetchPrices = async function () {
    if (S.isRefreshing) return;
    S.isRefreshing = true;

    if (!S.initialized) {
      try {
        const cachedGold = localStorage.getItem('_gp');
        const cachedSilver = localStorage.getItem('_sp');
        if (cachedGold) {
          const parsed = parseFloat(cachedGold);
          if (!isNaN(parsed) && parsed > 100) {
            S.gold = parsed;
            S.dataSource = 'آخر سعر محفوظ';
            S.initialized = true;
          }
        }
        if (cachedSilver) {
          const parsedS = parseFloat(cachedSilver);
          if (!isNaN(parsedS) && parsedS > 0) {
            S.silver = parsedS;
          }
        }
        if (typeof updateHistory === 'function') {
          await updateHistory();
        }
        // Reconcile 24h session change against real market history if API didn't provide it or cache was stale (>5%)
        if (Array.isArray(S.history) && S.history.length >= 2) {
          const curPct = Math.abs(S.goldChangePct || 0);
          if (curPct < 0.0001 || curPct > 5) {
            const cutoff24 = Date.now() - 24 * 3600000;
            const h24 = S.history.filter(x => x && x.p > 100 && x.t >= cutoff24);
            const basePt = h24.length >= 2 ? h24[0] : S.history[0];
            if (basePt && basePt.p > 100) {
              S.goldChange = S.gold - basePt.p;
              S.goldChangePct = (S.goldChange / basePt.p) * 100;
            }
          }
        }
        renderAll();
      } catch (e) {}
    }

    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) refreshBtn.classList.add('spinning');

    const liveText = document.getElementById('liveText');
    if (liveText) {
      const liveLabel = liveText.querySelector('.live-label') || liveText;
      liveLabel.textContent = 'تحديث...';
    }

    try {
      const [goldRes, fxRes] = await Promise.allSettled([
        typeof fetchGoldPrice === 'function' ? fetchGoldPrice() : Promise.reject('No fetchGoldPrice'),
        typeof fetchFxRates === 'function' ? fetchFxRates() : Promise.reject('No fetchFxRates')
      ]);

      if (fxRes.status === 'fulfilled' && fxRes.value) {
        const rates = fxRes.value;
        Object.keys(rates).forEach((code) => {
          if (CURRENCIES[code] && code !== 'SAR' && code !== 'USD') {
            const val = parseFloat(rates[code]);
            if (!isNaN(val) && val > 0) {
              CURRENCIES[code].rate = val;
            }
          }
        });
      }

      let goldData = null;
      if (goldRes.status === 'fulfilled') {
        goldData = goldRes.value;
      }

      if (goldData && goldData.gold && goldData.gold > 100) {
        S.prevGold = S.gold;
        S.gold = goldData.gold;
        if (goldData.silver && goldData.silver > 0) {
          S.silver = goldData.silver;
        }
        if (goldData.change !== undefined) S.goldChange = goldData.change;
        if (goldData.changePct !== undefined) S.goldChangePct = goldData.changePct;
        if (goldData.src) S.dataSource = goldData.src;
        S.lastUpdate = new Date();

        try {
          localStorage.setItem('_gp', S.gold);
          localStorage.setItem('_sp', S.silver);
        } catch (e) {}

        if (typeof saveLocalHistory === 'function') {
          saveLocalHistory(S.gold);
        }
        if (typeof updateHistory === 'function') {
          await updateHistory();
        }
        // Reconcile 24h session change against real market history if API didn't provide it or cache was stale (>5%)
        if (Array.isArray(S.history) && S.history.length >= 2) {
          const curPct = Math.abs(S.goldChangePct || 0);
          if (curPct < 0.0001 || curPct > 5) {
            const cutoff24 = Date.now() - 24 * 3600000;
            const h24 = S.history.filter(x => x && x.p > 100 && x.t >= cutoff24);
            const basePt = h24.length >= 2 ? h24[0] : S.history[0];
            if (basePt && basePt.p > 100) {
              S.goldChange = S.gold - basePt.p;
              S.goldChangePct = (S.goldChange / basePt.p) * 100;
            }
          }
        }
        if (typeof checkFirebaseSave === 'function') {
          checkFirebaseSave();
        }
        if (typeof checkAlerts === 'function') {
          checkAlerts(S.gold);
        }

        S.initialized = true;
        renderAll();
        if (typeof hideErr === 'function') hideErr();

        if (liveText) {
          const liveLabel = liveText.querySelector('.live-label') || liveText;
          liveLabel.textContent = 'مباشر';
        }

        startTimer();
      } else {
        throw new Error('Invalid gold data returned');
      }
    } catch (err) {
      console.warn('Fetch prices error:', err);
      if (!S.initialized) {
        if (typeof showFatalLoadError === 'function') {
          showFatalLoadError(err.message || 'تعطل الاتصال بالخادم');
        } else if (typeof showErr === 'function') {
          showErr('تعذر جلب الأسعار، يرجى المحاولة لاحقاً');
        }
      } else {
        if (typeof showErr === 'function') {
          showErr('فشل التحديث، يتم عرض آخر أسعار مسجلة');
        }
        if (liveText) {
          const liveLabel = liveText.querySelector('.live-label') || liveText;
          liveLabel.textContent = 'غير متصل';
        }
        startTimer();
      }
    } finally {
      S.isRefreshing = false;
      if (refreshBtn) refreshBtn.classList.remove('spinning');
    }
  };
})();