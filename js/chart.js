(function () {
  let rafId = null;
  function getCanvas() { return document.getElementById('goldChart'); }
  function getWrap(c) { return c && c.parentElement ? c.parentElement.closest('.chart-canvas-wrap') : null; }
  function getTooltip() { return document.getElementById('chartTooltip'); }

  function ctxSize(c) {
    const dpr = window.devicePixelRatio || 1;
    const wrap = getWrap(c);
    const w = Math.max(120, Math.floor((wrap ? wrap.clientWidth : c.clientWidth) || 300));
    const h = Math.max(80, Math.floor((wrap ? wrap.clientHeight : c.clientHeight) || 148));
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = '100%';
    c.style.height = '100%';
    return dpr;
  }

  function getChartPoints() {
    const hours = S.chartHours || 48;
    const cutoff = Date.now() - hours * 3600000;
    const pts = (S.history || [])
      .filter(function (h) { return h.t >= cutoff; })
      .sort(function (a, b) { return a.t - b.t; });
    const unit = S.chartUnit || 'g24';
    const curObj = CURRENCIES[S.cur] || CURRENCIES.SAR;
    const rate = curObj ? curObj.rate : 3.75;
    const sym = (curObj && curObj.symbol) || S.cur;
    return pts.map(function (h) {
      let price = h.p * rate;
      let label = sym;
      if (unit === 'g24') {
        price = gramPrice(h.p, S.cur, 1);
      } else if (unit === 'g21') {
        price = gramPrice(h.p, S.cur, 21 / 24);
      }
      return { t: h.t, p: price, label: label };
    });
  }

  function fmtPrice(v) {
    return Number(v || 0).toFixed(2);
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function getChartStats() {
    const pts = getChartPoints();
    if (!pts.length) {
      return { high: 0, low: 0, avg: 0, source: '-', changeLabel: '-', diff: 0, pct: 0 };
    }
    const prices = pts.map(function (p) { return p.p; });
    const high = Math.max.apply(null, prices);
    const low = Math.min.apply(null, prices);
    const avg = prices.reduce(function (a, b) { return a + b; }, 0) / prices.length;
    const first = pts[0].p;
    const last = pts[pts.length - 1].p;
    const diff = last - first;
    const pct = first ? (diff / first) * 100 : 0;
    const changeLabel = (diff >= 0 ? '+' : '') + diff.toFixed(2) + ' (' + pct.toFixed(2) + '%)';
    return { high: high, low: low, avg: avg, source: S.cur || '-', changeLabel: changeLabel, diff: diff, pct: pct };
  }

  function getChartDiff() {
    const pts = getChartPoints();
    if (pts.length < 2) {
      return { high: 0, low: 0, avg: 0, source: '-', changeLabel: '-', diff: 0, pct: 0 };
    }
    const prices = pts.map(function (p) { return p.p; });
    const high = Math.max.apply(null, prices);
    const low = Math.min.apply(null, prices);
    const avg = prices.reduce(function (a, b) { return a + b; }, 0) / prices.length;
    const first = pts[0].p;
    const last = pts[pts.length - 1].p;
    const diff = last - first;
    const pct = first ? (diff / first) * 100 : 0;
    const changeLabel = (diff >= 0 ? '+' : '') + diff.toFixed(2) + ' (' + pct.toFixed(2) + '%)';
    return { high: high, low: low, avg: avg, source: S.cur || '-', changeLabel: changeLabel, diff: diff, pct: pct };
  }

  function setActiveButtons(container, activeValue) {
    if (!container) return;
    container.querySelectorAll('button').forEach(function (btn) {
      if (btn.dataset.value === String(activeValue)) {
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  function setChartTimeframe(hours) {
    S.chartHours = hours;
    setActiveButtons(document.getElementById('chartTimeframes'), hours);
    drawGoldChart();
    renderChartStats();
  }

  function setChartUnit(unit) {
    S.chartUnit = unit;
    setActiveButtons(document.getElementById('chartUnits'), unit);
    drawGoldChart();
    renderChartStats();
  }

  function renderChartStats() {
    const stats = getChartStats();
    const el = document.getElementById('chartStats');
    if (el) {
      el.innerHTML =
        '<span class="stat-high">' + fmtPrice(stats.high) + '</span>' +
        '<span class="stat-low">' + fmtPrice(stats.low) + '</span>' +
        '<span class="stat-avg">' + fmtPrice(stats.avg) + '</span>' +
        '<span class="stat-diff ' + (stats.diff >= 0 ? 'up' : 'down') + '">' + stats.changeLabel + '</span>';
    }
  }

  function drawGoldChart() {
    const canvas = getCanvas();
    const wrap = getWrap(canvas);
    const tooltip = getTooltip();
    if (!canvas) return;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(function () {
      const dpr = ctxSize(canvas);
      const c = canvas.getContext('2d');
      c.save();
      c.scale(dpr, dpr);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      c.clearRect(0, 0, w, h);

      const pts = getChartPoints();
      if (pts.length < 2) {
        c.restore();
        return;
      }

      const pad = 24;
      const plotW = w - pad * 2;
      const plotH = h - pad * 2;
      const xs = pts.map(function (p, i) { return pad + (i / (pts.length - 1)) * plotW; });
      const prices = pts.map(function (p) { return p.p; });
      const minP = Math.min.apply(null, prices);
      const maxP = Math.max.apply(null, prices);
      const range = maxP - minP || 1;
      const ys = prices.map(function (p) { return pad + plotH - ((p - minP) / range) * plotH; });

      const trendUp = pts[pts.length - 1].p >= pts[0].p;
      const lineColor = trendUp ? '#3ee6a6' : '#ff6f7e';

      const grad = c.createLinearGradient(0, pad, 0, pad + plotH);
      grad.addColorStop(0, trendUp ? 'rgba(62,230,166,0.25)' : 'rgba(255,111,126,0.25)');
      grad.addColorStop(1, trendUp ? 'rgba(62,230,166,0.02)' : 'rgba(255,111,126,0.02)');

      c.beginPath();
      c.moveTo(xs[0], ys[0]);
      for (let i = 1; i < xs.length; i++) {
        const xc = (xs[i - 1] + xs[i]) / 2;
        const yc = (ys[i - 1] + ys[i]) / 2;
        c.quadraticCurveTo(xs[i - 1], ys[i - 1], xc, yc);
      }
      c.quadraticCurveTo(xs[xs.length - 1], ys[xs.length - 1], xs[xs.length - 1], ys[xs.length - 1]);
      c.lineTo(xs[xs.length - 1], pad + plotH);
      c.lineTo(xs[0], pad + plotH);
      c.closePath();
      c.fillStyle = grad;
      c.fill();

      c.beginPath();
      c.moveTo(xs[0], ys[0]);
      for (let i = 1; i < xs.length; i++) {
        const xc = (xs[i - 1] + xs[i]) / 2;
        const yc = (ys[i - 1] + ys[i]) / 2;
        c.quadraticCurveTo(xs[i - 1], ys[i - 1], xc, yc);
      }
      c.quadraticCurveTo(xs[xs.length - 1], ys[xs.length - 1], xs[xs.length - 1], ys[xs.length - 1]);
      c.strokeStyle = lineColor;
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke();

      c.setLineDash([4, 4]);
      c.strokeStyle = 'rgba(0,0,0,0.15)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(xs[0], ys[0]);
      c.lineTo(xs[xs.length - 1], ys[0]);
      c.stroke();
      c.setLineDash([]);

      if (S._chartHoverIdx != null && S._chartHoverIdx >= 0 && S._chartHoverIdx < pts.length) {
        const hi = S._chartHoverIdx;
        const hx = xs[hi];
        const hy = ys[hi];

        c.strokeStyle = 'rgba(255,215,122,0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(hx, pad);
        c.lineTo(hx, pad + plotH);
        c.stroke();

        c.fillStyle = '#ffffff';
        c.strokeStyle = lineColor;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(hx, hy, 5, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        const glowGrad = c.createRadialGradient(hx, hy, 1, hx, hy, 10);
        glowGrad.addColorStop(0, 'rgba(255,215,122,0.5)');
        glowGrad.addColorStop(1, 'rgba(255,215,122,0)');
        c.fillStyle = glowGrad;
        c.beginPath();
        c.arc(hx, hy, 10, 0, Math.PI * 2);
        c.fill();

        if (tooltip) {
          tooltip.hidden = false;
          tooltip.textContent = fmtTime(pts[hi].t) + '  ' + fmtPrice(pts[hi].p) + ' ' + pts[hi].label;
          tooltip.style.display = 'block';
          const rect = wrap ? wrap.getBoundingClientRect() : canvas.getBoundingClientRect();
          const tRect = tooltip.getBoundingClientRect();
          let left = hx + 12;
          let top = hy - tRect.height / 2;
          if (left + tRect.width > rect.width - 8) left = hx - tRect.width - 12;
          if (top < 4) top = 4;
          if (top + tRect.height > rect.height - 4) top = rect.height - tRect.height - 4;
          tooltip.style.left = left + 'px';
          tooltip.style.top = top + 'px';
        }
      } else if (tooltip) {
        tooltip.hidden = true;
        tooltip.style.display = 'none';
      }

      const lastX = xs[xs.length - 1];
      const lastY = ys[ys.length - 1];
      const liveGrad = c.createRadialGradient(lastX, lastY, 1, lastX, lastY, 12);
      liveGrad.addColorStop(0, '#ffd77a');
      liveGrad.addColorStop(1, 'rgba(255,215,122,0)');
      c.fillStyle = liveGrad;
      c.beginPath();
      c.arc(lastX, lastY, 12, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd77a';
      c.beginPath();
      c.arc(lastX, lastY, 4, 0, Math.PI * 2);
      c.fill();

      c.restore();
    });
  }

  function nearestIdx(x) {
    const canvas = getCanvas();
    const pts = getChartPoints();
    if (!pts.length || !canvas) return null;
    const pad = 24;
    const w = canvas.width / (window.devicePixelRatio || 1);
    const plotW = w - pad * 2;
    let best = 0;
    let bestDist = Math.abs(xsAt(0) - x);
    function xsAt(i) { return pad + (i / (pts.length - 1)) * plotW; }
    for (let i = 1; i < pts.length; i++) {
      const d = Math.abs(xsAt(i) - x);
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
  }

  function bindGoldChartEvents(el) {
    const target = el || getCanvas();
    if (!target || target.dataset.bound === '1') return;
    target.dataset.bound = '1';
    function getPos(ev) {
      const rect = target.getBoundingClientRect();
      let cx, cy;
      if (ev.touches && ev.touches.length) {
        cx = ev.touches[0].clientX - rect.left;
        cy = ev.touches[0].clientY - rect.top;
      } else if (ev.changedTouches && ev.changedTouches.length) {
        cx = ev.changedTouches[0].clientX - rect.left;
        cy = ev.changedTouches[0].clientY - rect.top;
      } else {
        cx = ev.clientX - rect.left;
        cy = ev.clientY - rect.top;
      }
      return { x: cx, y: cy };
    }
    function onMove(ev) {
      const pos = getPos(ev);
      const idx = nearestIdx(pos.x);
      if (idx != null) {
        S._chartHoverIdx = idx;
        drawGoldChart();
      }
    }
    function onLeave() {
      S._chartHoverIdx = null;
      drawGoldChart();
    }
    target.addEventListener('mousemove', onMove);
    target.addEventListener('mouseleave', onLeave);
    target.addEventListener('touchstart', function (ev) { ev.preventDefault(); onMove(ev); }, { passive: false });
    target.addEventListener('touchmove', function (ev) { ev.preventDefault(); onMove(ev); }, { passive: false });
    target.addEventListener('touchend', onLeave);
  }

  window.getChartPoints = getChartPoints;
  window.getChartStats = getChartStats;
  window.getChartDiff = getChartDiff;
  window.setChartTimeframe = setChartTimeframe;
  window.setChartUnit = setChartUnit;
  window.drawGoldChart = drawGoldChart;
  window.bindGoldChartEvents = bindGoldChartEvents;

  let _resizeTO = null;
  window.addEventListener('resize', function () {
    clearTimeout(_resizeTO);
    _resizeTO = setTimeout(drawGoldChart, 120);
  });
})();