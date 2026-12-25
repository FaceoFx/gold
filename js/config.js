window.OZ = 31.1034768;
window.REFRESH_SEC = 30;
window.CHART_HOURS = 48;

window.KARATS = [
  { k: 24, ar: 'عيار 24', purity: 1, cls: 'k24', fine: '999.9' },
  { k: 22, ar: 'عيار 22', purity: 22 / 24, cls: 'k22', fine: '916' },
  { k: 21, ar: 'عيار 21', purity: 21 / 24, cls: 'k21', fine: '875' },
  { k: 18, ar: 'عيار 18', purity: 18 / 24, cls: 'k18', fine: '750' }
];

window.BULLION = [
  { id: 'b10', name: 'سبيكة 10 جرام', sub: 'عيار 24 · 999.9', grams: 10, purity: 1 },
  { id: 'b50', name: 'سبيكة 50 جرام', sub: 'عيار 24 · 999.9', grams: 50, purity: 1 },
  { id: 'b100', name: 'سبيكة 100 جرام', sub: 'عيار 24 · 999.9', grams: 100, purity: 1 },
  { id: 'coin8', name: 'جنيه ذهب (8 جرام)', sub: 'عيار 21 · 875', grams: 8, purity: 21 / 24 }
];

window.CURRENCIES = {
  SAR: { code: 'SAR', name: 'ريال سعودي', symbol: 'ر.س', rate: 3.75, dec: 2 },
  AED: { code: 'AED', name: 'درهم إماراتي', symbol: 'د.إ', rate: 3.6725, dec: 2 },
  KWD: { code: 'KWD', name: 'دينار كويتي', symbol: 'د.ك', rate: 0.3075, dec: 3 },
  QAR: { code: 'QAR', name: 'ريال قطري', symbol: 'ر.ق', rate: 3.64, dec: 2 },
  BHD: { code: 'BHD', name: 'دينار بحريني', symbol: 'د.ب', rate: 0.376, dec: 3 },
  OMR: { code: 'OMR', name: 'ريال عماني', symbol: 'ر.ع', rate: 0.385, dec: 3 },
  JOD: { code: 'JOD', name: 'دينار أردني', symbol: 'د.أ', rate: 0.709, dec: 3 },
  EGP: { code: 'EGP', name: 'جنيه مصري', symbol: 'ج.م', rate: 48.5, dec: 2 },
  USD: { code: 'USD', name: 'دولار أمريكي', symbol: '$', rate: 1.0, dec: 2 },
  EUR: { code: 'EUR', name: 'يورو', symbol: '€', rate: 0.92, dec: 2 },
  GBP: { code: 'GBP', name: 'جنيه إسترليني', symbol: '£', rate: 0.78, dec: 2 },
  INR: { code: 'INR', name: 'روبية هندية', symbol: '₹', rate: 83.5, dec: 2 },
  PKR: { code: 'PKR', name: 'روبية باكستانية', symbol: '₨', rate: 278.5, dec: 2 },
  TRY: { code: 'TRY', name: 'ليرة تركية', symbol: '₺', rate: 33.0, dec: 2 }
};

window.S = {
  gold: null,
  silver: null,
  prevGold: null,
  goldChange: 0,
  goldChangePct: 0,
  dataSource: '',
  cur: localStorage.getItem('_gCur') || 'SAR',
  tab: 'gram',
  chartHours: 48,
  chartUnit: 'g24',
  calcMode: 'buy',
  initialized: false,
  lastUpdate: null,
  timerSec: 30,
  timerTO: null,
  countInt: null,
  history: [],
  historyQuality: 'none',
  chartSource: '—',
  isRefreshing: false,
  alerts: (function () {
    try {
      const saved = localStorage.getItem('_goldAlertsV1');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  })()
};

window.$ = function (id) {
  return document.getElementById(id);
};

window.clamp = function (n, min, max) {
  return Math.min(Math.max(n, min), max);
};

window.withTimeout = function (promise, ms = 5000, fallback = null) {
  return new Promise(function (resolve) {
    let timer = setTimeout(function () {
      timer = null;
      resolve(fallback);
    }, ms);

    promise
      .then(function (res) {
        if (timer) {
          clearTimeout(timer);
          resolve(res);
        }
      })
      .catch(function () {
        if (timer) {
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
};

window.gramPrice = function (ozUsd, curKey, purity = 1) {
  if (!ozUsd || ozUsd <= 0) return 0;
  const c = typeof curKey === 'object' ? curKey : (window.CURRENCIES[curKey] || window.CURRENCIES.SAR);
  const rate = c ? c.rate : 1;
  return (ozUsd / window.OZ) * purity * rate;
};

window.fmt = function (v, curKey) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  const c = typeof curKey === 'object' ? curKey : (window.CURRENCIES[curKey] || window.CURRENCIES.SAR);
  const dec = c && typeof c.dec === 'number' ? c.dec : 2;
  const num = Number(v);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
  return c && c.symbol ? `${formatted} ${c.symbol}` : formatted;
};