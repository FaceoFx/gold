(function () {
  'use strict';

  let db = null;
  let pricesRef = null;
  let firebaseEnabled = false;

  try {
    if (typeof firebase !== 'undefined') {
      const firebaseConfig = {
        apiKey: "AIzaSyC-j_Kvjx-0_4tpZ04G6kNdsGyxa-UD-Xo",
        authDomain: "gold-price-tracker-688b8.firebaseapp.com",
        databaseURL: "https://gold-price-tracker-688b8-default-rtdb.firebaseio.com",
        projectId: "gold-price-tracker-688b8",
        storageBucket: "gold-price-tracker-688b8.firebasestorage.app",
        messagingSenderId: "777092415591",
        appId: "1:777092415591:web:61b02c8392357a923c54c2"
      };

      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      db = firebase.database();
      pricesRef = db.ref('goldPrices');
      firebaseEnabled = true;
    }
  } catch (e) {
    console.warn('Firebase initialization skipped or failed:', e);
    firebaseEnabled = false;
  }

  async function tryFetch(url, ms = 5000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        cache: 'no-store'
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }

  function parsePrice(j) {
    if (!j) return null;
    let val = null;
    let change = 0;
    let changePct = 0;

    if (typeof j.price === 'number') {
      val = j.price;
    } else if (j.gold && typeof j.gold.price === 'number') {
      val = j.gold.price;
    } else if (j.rates && typeof j.rates.XAU === 'number') {
      val = 1 / j.rates.XAU;
    } else if (j['pax-gold'] && typeof j['pax-gold'].usd === 'number') {
      val = j['pax-gold'].usd;
      if (typeof j['pax-gold'].usd_24h_change === 'number') {
        changePct = j['pax-gold'].usd_24h_change;
        change = (val * changePct) / (100 + changePct);
      }
    } else if (typeof j.usd === 'number') {
      val = j.usd;
    }

    if (val !== null && !isNaN(val)) {
      if (typeof j.ch === 'number') change = j.ch;
      if (typeof j.cp === 'number') changePct = j.cp;
      if (typeof j.change === 'number') change = j.change;
      if (typeof j.change_percent === 'number') changePct = j.change_percent;

      return {
        price: Number(val),
        change: Number(change || 0),
        changePct: Number(changePct || 0)
      };
    }
    return null;
  }

  async function fetchGoldPrice() {
    // Layer 1: Fast primary source (gold-api.com XAU) — avoids CoinGecko 429 spam unless needed
    let src = 'gold-api.com';
    let goldData = null;

    try {
      const resXau = await tryFetch('https://api.gold-api.com/price/XAU', 5500);
      goldData = parsePrice(resXau);
    } catch (e) {}

    // Non-blocking background Silver fetch (never blocks gold rendering)
    tryFetch('https://api.gold-api.com/price/XAG', 4000).then(resXag => {
      const s = parsePrice(resXag);
      if (s && s.price > 1) {
        window.S.silver = s.price;
        try { localStorage.setItem('_sp', String(s.price)); } catch (_) {}
        if (window.S.initialized && typeof window.renderKarats === 'function') window.renderKarats();
      }
    }).catch(() => {});

    // Layer 2: CoinGecko PAXG fallback (only if Layer 1 failed)
    if (!goldData) {
      try {
        const resPax = await tryFetch('https://api.coingecko.com/api/v3/simple/price?ids=pax-gold&vs_currencies=usd&include_24hr_change=true', 6200);
        goldData = parsePrice(resPax);
        if (goldData) src = 'CoinGecko PAXG';
      } catch (e) {}
    }

    // Layer 3: Same-origin Yahoo GitHub JSON fallback (always available on GitHub Pages)
    if (!goldData) {
      try {
        const repoSet = await (window.REPO_YAHOO_PRELOAD || fetchRepoYahooFast(3000));
        if (repoSet && repoSet.candles && repoSet.candles.length >= 2) {
          const pts = repoSet.candles;
          const lastP = pts[pts.length - 1].p;
          const firstP = pts[0].p;
          const ch = lastP - firstP;
          const cp = firstP > 0 ? (ch / firstP) * 100 : 0;
          goldData = { price: lastP, change: ch, changePct: cp };
          src = 'Yahoo GitHub Auto';
        }
      } catch (e) {}
    }

    // Layer 4: Firebase سريع fallback (latest hourly point from goldPrices)
    if (!goldData && firebaseEnabled && pricesRef) {
      try {
        const fbPts = await loadFirebaseHistory(3);
        if (fbPts && fbPts.length > 0) {
          const lastP = fbPts[fbPts.length - 1].p;
          const firstP = fbPts[0].p;
          const ch = lastP - firstP;
          const cp = firstP > 0 ? (ch / firstP) * 100 : 0;
          goldData = { price: lastP, change: ch, changePct: cp };
          src = 'Firebase سريع';
        }
      } catch (e) {}
    }

    if (!goldData || !goldData.price || goldData.price < 100) {
      throw new Error('Failed to fetch gold price from all providers');
    }

    // Accurate session reference: prefer real 24h/48h market history over stale localStorage _gpClose
    let ref = parseFloat(localStorage.getItem('_gpClose') || '0');
    let refTs = parseInt(localStorage.getItem('_gpCloseTs') || '0', 10);
    const now = Date.now();
    const sixHours = 6 * 60 * 60 * 1000;
    const savedLast = parseFloat(localStorage.getItem('_gp') || '0');
    const isStaleJump = ref > 100 && (Math.abs(goldData.price - ref) / ref) > 0.05;
    if (!ref || ref < 100 || now - refTs > sixHours || isStaleJump) {
      ref = (savedLast > 100 && Math.abs(goldData.price - savedLast) / savedLast <= 0.05) ? savedLast : goldData.price;
      try {
        localStorage.setItem('_gpClose', String(ref));
        localStorage.setItem('_gpCloseTs', String(now));
      } catch (_) {}
    }

    // If API didn't return change, check same-origin Yahoo history for real session delta
    let change = (goldData.change && Math.abs(goldData.change) > 0.0001) ? goldData.change : null;
    let changePct = (goldData.changePct && Math.abs(goldData.changePct) > 0.0001) ? goldData.changePct : null;
    if (change === null && window.S && Array.isArray(window.S.history) && window.S.history.length >= 2) {
      const h24 = window.S.history.filter(x => x && x.p > 100 && x.t >= now - 24 * 3600000);
      const basePt = (h24.length >= 2 ? h24[0] : window.S.history[0]);
      if (basePt && basePt.p > 100) {
        change = goldData.price - basePt.p;
        changePct = (change / basePt.p) * 100;
      }
    }
    if (change === null) {
      change = goldData.price - ref;
      changePct = ref > 0 ? (change / ref) * 100 : 0;
    }

    window._gp = goldData.price;
    window._gpClose = ref;

    return {
      gold: goldData.price,
      silver: window.S.silver || null,
      change: change,
      changePct: changePct,
      src: src,
      timestamp: now
    };
  }

  async function fetchFxRates() {
    try {
      const data = await tryFetch('https://open.er-api.com/v6/latest/USD', 4500);
      if (data && data.rates) return data.rates;
    } catch (e) {}

    try {
      const data2 = await tryFetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', 4500);
      if (data2 && data2.usd) {
        const out = {};
        Object.keys(data2.usd).forEach(k => { out[k.toUpperCase()] = data2.usd[k]; });
        return out;
      }
    } catch (e2) {}

    return null;
  }

  function cleanChartSourceLabel(src) {
    if (!src) return 'بيانات محلية';
    const s = String(src).toLowerCase();
    if (s.includes('github') || s.includes('yahoo github') || s.includes('auto')) return 'Yahoo GitHub Auto';
    if (s.includes('mirror') || s.includes('firebase')) return 'Yahoo Mirror';
    if (s.includes('سريع') || s.includes('fast')) return 'Firebase سريع';
    if (s.includes('chart') || s.includes('بناء')) return 'بناء الرسم';
    return 'بيانات محلية';
  }

  function sourceWithSavedOnce(src) {
    return cleanChartSourceLabel(src);
  }

  function saveLocalHistory(price) {
    try {
      const history = getLocalHistory();
      const now = Date.now();
      history.push({ t: now, p: Number(price) });
      const cutoff = now - 30 * 24 * 60 * 60 * 1000;
      const filtered = history.filter(item => item.t > cutoff);
      localStorage.setItem('gold_local_history', JSON.stringify(filtered));
    } catch (e) {
      console.warn('Failed to save local history:', e);
    }
  }

  function getLocalHistory() {
    try {
      const data = localStorage.getItem('gold_local_history');
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Failed to get local history:', e);
    }
    return [];
  }

  function mergeHistoryPoints(points) {
    if (!Array.isArray(points) || points.length === 0) return getLocalHistory();
    const local = getLocalHistory();
    const map = new Map();
    [...local, ...points].forEach(pt => {
      const t = Number(pt.t || pt.time || pt.timestamp);
      const p = Number(pt.p || pt.price || pt.close);
      if (!isNaN(t) && !isNaN(p)) {
        map.set(t, { t, p });
      }
    });
    const merged = Array.from(map.values()).sort((a, b) => a.t - b.t);
    try {
      localStorage.setItem('gold_local_history', JSON.stringify(merged));
    } catch (e) {}
    return merged;
  }

  function saveChartCache(data, source) {
    try {
      const cacheObj = {
        data: data,
        source: source,
        time: Date.now()
      };
      localStorage.setItem('gold_chart_cache', JSON.stringify(cacheObj));
    } catch (e) {
      console.warn('Failed to save chart cache:', e);
    }
  }

  function getChartCache() {
    try {
      const raw = localStorage.getItem('gold_chart_cache');
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn('Failed to get chart cache:', e);
    }
    return null;
  }

  function normalizeCandles(raw, source) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && Array.isArray(raw.prices)) {
      list = raw.prices;
    } else if (raw && Array.isArray(raw.candles)) {
      list = raw.candles;
    } else if (raw && Array.isArray(raw.history)) {
      list = raw.history;
    }

    const normalized = list.map(item => {
      const t = Number(item.t || item.time || item.timestamp || item.date);
      const p = Number(item.p || item.price || item.close || item.value);
      return { t: isNaN(t) ? Date.now() : t, p: isNaN(p) ? 0 : p };
    }).filter(item => item.p > 0);

    return {
      candles: normalized,
      source: cleanChartSourceLabel(source)
    };
  }

  async function fetchRepoYahooFast(ms = 2200) {
    const cb = Date.now();
    try {
      const data = await tryFetch(`data/yahoo-gold.json?cb=${cb}`, ms);
      if (data) {
        return normalizeCandles(data, 'Yahoo GitHub Auto');
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  window.REPO_YAHOO_PRELOAD = fetchRepoYahooFast(2200);

  async function fetchFirebaseYahooMirror() {
    if (!firebaseEnabled || !db) return null;
    try {
      const snapshot = await db.ref('yahooGoldMirror/latest').once('value');
      const val = snapshot.val();
      if (val) {
        return normalizeCandles(val, 'Yahoo Mirror');
      }
    } catch (e) {
      console.warn('Firebase Yahoo Mirror fetch failed:', e);
    }
    return null;
  }

  async function loadFirebaseHistory(daysBack = 3) {
    if (!firebaseEnabled || !pricesRef) return [];
    try {
      const pts = [];
      const today = new Date();
      for (let i = 0; i < daysBack; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateKey = d.toISOString().split('T')[0];
        const snap = await window.withTimeout(pricesRef.child(dateKey).once('value'), 2500, null);
        const dayData = snap && snap.val ? snap.val() : null;
        if (dayData && typeof dayData === 'object') {
          Object.keys(dayData).forEach(h => {
            const item = dayData[h];
            if (item && Number(item.price) > 100) {
              pts.push({ t: Number(item.timestamp) || Date.now(), p: Number(item.price) });
            }
          });
        }
      }
      return pts.sort((a, b) => a.t - b.t);
    } catch (e) {
      return [];
    }
  }

  async function updateHistory() {
    // 1. data/yahoo-gold.json (GitHub Actions same-origin mirror)
    try {
      const repoData = await (window.REPO_YAHOO_PRELOAD || fetchRepoYahooFast(2500));
      if (repoData && repoData.candles.length > 0) {
        const merged = window.S && window.S.gold > 100
          ? [...repoData.candles, { t: Date.now(), p: window.S.gold }]
          : repoData.candles;
        S.history = merged;
        S.chartSource = repoData.source;
        S.historyQuality = merged.length >= 8 ? 'market' : 'limited';
        saveChartCache(repoData.candles, repoData.source);
        return { candles: merged, source: repoData.source };
      }
    } catch (e) {}

    // 2. Firebase سريع (direct goldPrices history)
    try {
      const fbPts = await loadFirebaseHistory(3);
      if (fbPts && fbPts.length >= 4) {
        S.history = fbPts;
        S.chartSource = 'Firebase سريع';
        S.historyQuality = fbPts.length >= 8 ? 'market' : 'limited';
        saveChartCache(fbPts, 'Firebase سريع محفوظة');
        return { candles: fbPts, source: 'Firebase سريع' };
      }
    } catch (e) {}

    // 3. local Yahoo/Firebase cache
    const cache = getChartCache();
    if (cache && cache.data && cache.data.length > 0) {
      S.history = cache.data;
      S.chartSource = cleanChartSourceLabel(cache.source || 'Firebase سريع محفوظة');
      S.historyQuality = cache.data.length >= 8 ? 'cached_market' : 'limited';
      return {
        candles: cache.data,
        source: S.chartSource
      };
    }

    // 3. Firebase mirror
    try {
      const mirrorData = await fetchFirebaseYahooMirror();
      if (mirrorData && mirrorData.candles.length > 0) {
        S.history = mirrorData.candles;
        S.chartSource = mirrorData.source;
        S.historyQuality = mirrorData.candles.length >= 8 ? 'cached_market' : 'limited';
        saveChartCache(mirrorData.candles, mirrorData.source);
        return mirrorData;
      }
    } catch (e) {}

    // 4. local history
    const localHist = getLocalHistory();
    if (localHist.length > 0) {
      const norm = normalizeCandles(localHist, 'بيانات محلية');
      return norm;
    }

    return { candles: [], source: 'بيانات محلية' };
  }

  function checkFirebaseSave() {
    const lastSave = localStorage.getItem('gold_last_fb_save');
    const now = Date.now();
    if (!lastSave || now - Number(lastSave) > 3600000) {
      return true;
    }
    return false;
  }

  async function savePriceToFirebase(price) {
    if (!firebaseEnabled || !pricesRef) return false;
    if (!checkFirebaseSave()) return false;

    try {
      const d = new Date();
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const h = d.getUTCHours();

      const dateStr = `${yyyy}-${mm}-${dd}`;
      const payload = {
        price: Number(price),
        timestamp: Date.now()
      };

      await pricesRef.child(dateStr).child(String(h)).set(payload);
      localStorage.setItem('gold_last_fb_save', Date.now().toString());
      return true;
    } catch (e) {
      console.warn('Failed to save price to Firebase:', e);
      return false;
    }
  }

  window.GoldAPI = {
    tryFetch,
    parsePrice,
    fetchGoldPrice,
    fetchFxRates,
    cleanChartSourceLabel,
    sourceWithSavedOnce,
    saveLocalHistory,
    getLocalHistory,
    mergeHistoryPoints,
    saveChartCache,
    getChartCache,
    normalizeCandles,
    fetchRepoYahooFast,
    fetchFirebaseYahooMirror,
    updateHistory,
    checkFirebaseSave,
    savePriceToFirebase
  };

  Object.assign(window, window.GoldAPI);
})();