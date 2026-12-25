(function() {
    'use strict';

    window.initTheme = function() {
        const theme = localStorage.getItem('_goldTheme') || 'dark';
        if (theme === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        updateThemeMeta(theme);
    };

    window.toggleTheme = function() {
        const current = localStorage.getItem('_goldTheme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        localStorage.setItem('_goldTheme', next);
        if (next === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        updateThemeMeta(next);
        if (window.drawGoldChart) {
            window.drawGoldChart();
        }
    };

    function updateThemeMeta(theme) {
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }
        meta.content = theme === 'light' ? '#f8fafc' : '#0b0f19';
    }

    window.showToast = function(msg, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
            <span class="toast-msg">${escapeHtml(msg)}</span>
        `;
        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-fade');
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    };

    window.showErr = function(msg) {
        const errBox = document.getElementById('errBox');
        const heroCard = document.getElementById('heroCard');
        if (errBox) {
            errBox.textContent = msg;
            errBox.removeAttribute('hidden');
        }
        if (heroCard) {
            heroCard.style.opacity = '0.4';
            heroCard.style.pointerEvents = 'none';
        }
    };

    window.hideErr = function() {
        const errBox = document.getElementById('errBox');
        const heroCard = document.getElementById('heroCard');
        if (errBox) {
            errBox.textContent = '';
            errBox.setAttribute('hidden', '');
        }
        if (heroCard) {
            heroCard.style.opacity = '1';
            heroCard.style.pointerEvents = '';
        }
    };

    window.showFatalLoadError = function(msg) {
        const mainContent = document.getElementById('mainContent');
        if (mainContent) {
            mainContent.style.display = 'none';
        }
        window.showErr(msg);
        const errBox = document.getElementById('errBox');
        if (errBox) {
            errBox.style.padding = '40px';
            errBox.style.fontSize = '1.1rem';
            errBox.style.textAlign = 'center';
        }
    };

    window.renderHero = function() {
        const heroCard = document.getElementById('heroCard');
        if (!heroCard) return;

        const curObj = window.CURRENCIES[window.S.cur] || window.CURRENCIES['SAR'];
        const ounceLocal = window.S.gold * curObj.rate;
        const gram24Local = window.gramPrice(window.S.gold, window.S.cur, 1);
        const gram21Local = window.gramPrice(window.S.gold, window.S.cur, 21 / 24);
        const diffGram24 = (window.S.goldChange || 0) * (curObj.rate / window.OZ);
        const changeClass = window.S.goldChange > 0 ? 'up' : window.S.goldChange < 0 ? 'dn' : 'nt';
        const changeSign = window.S.goldChange > 0 ? '+' : '';
        const tickClass = window.S.prevGold !== null ? (window.S.gold > window.S.prevGold ? 'price-tick-up' : window.S.gold < window.S.prevGold ? 'price-tick-dn' : '') : '';

        heroCard.innerHTML = `
            <div class="hero-top">
                <div class="hero-title-group">
                    <span class="hero-label">سعر جرام الذهب عيار 24 (${curObj.name})</span>
                    <span class="badge ${changeClass}">${changeSign}${diffGram24.toFixed(curObj.dec || 2)} ${curObj.symbol} (${changeSign}${(window.S.goldChangePct || 0).toFixed(2)}%)</span>
                </div>
            </div>
            <div class="hero-price-wrap ${tickClass}">
                <div class="hero-price">${window.fmt(gram24Local, window.S.cur)}</div>
                <div class="hero-subprice">عيار 21: <strong>${window.fmt(gram21Local, window.S.cur)}</strong> · الأونصة: <strong>${window.fmt(ounceLocal, window.S.cur)}</strong></div>
            </div>
            <div class="chart-box">
                <div class="chart-toolbar">
                    <div class="chart-timeframes" id="chartTimeframes">
                        <button class="${window.S.chartHours === 6 ? 'active' : ''}" onclick="setChartTimeframe(6)">6س</button>
                        <button class="${window.S.chartHours === 12 ? 'active' : ''}" onclick="setChartTimeframe(12)">12س</button>
                        <button class="${window.S.chartHours === 24 ? 'active' : ''}" onclick="setChartTimeframe(24)">24س</button>
                        <button class="${window.S.chartHours === 48 ? 'active' : ''}" onclick="setChartTimeframe(48)">48س</button>
                    </div>
                    <div class="chart-units" id="chartUnits">
                        <button class="${window.S.chartUnit === 'g24' ? 'active' : ''}" onclick="setChartUnit('g24')">جرام 24</button>
                        <button class="${window.S.chartUnit === 'g21' ? 'active' : ''}" onclick="setChartUnit('g21')">جرام 21</button>
                        <button class="${window.S.chartUnit === 'oz' ? 'active' : ''}" onclick="setChartUnit('oz')">أونصة (${curObj.symbol})</button>
                    </div>
                </div>
                <div class="chart-canvas-wrap">
                    <canvas id="goldChart"></canvas>
                    <div id="chartTooltip" class="chart-tooltip" hidden></div>
                </div>
                <div class="chart-micro-row">
                    <div class="chart-stats-mini" id="chartStatsMini">
                        <span>الأعلى: <strong id="statHigh">--</strong></span>
                        <span>الأدنى: <strong id="statLow">--</strong></span>
                    </div>
                    <div class="chart-source-chip" id="chartSourceChip">${window.cleanChartSourceLabel ? window.cleanChartSourceLabel(window.S.chartSource) : window.S.chartSource}</div>
                </div>
            </div>
            <div class="timer-ring-compact">
                <div class="timer-right-group">
                    <div class="timer-ring-svg-wrap">
                        <span class="timer-orbit" aria-hidden="true"></span>
                        <svg class="ring-svg" viewBox="0 0 36 36">
                            <defs>
                                <linearGradient id="timerGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#fff6c9"/>
                                    <stop offset="50%" stop-color="#ffd77a"/>
                                    <stop offset="100%" stop-color="#d6a746"/>
                                </linearGradient>
                            </defs>
                            <path class="ring-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            <path id="ringCompact" class="ring-fill" stroke="url(#timerGoldGrad)" stroke-dasharray="100, 100" stroke-dashoffset="0" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        </svg>
                        <span id="ringNum" class="ring-num">${window.S.timerSec}</span>
                    </div>
                    <div class="timer-info">
                        <span class="timer-text">تحديث تلقائي كل 30 ثانية</span>
                        <span class="timer-sub">آخر تحديث: ${window.S.lastUpdate ? window.S.lastUpdate.toLocaleTimeString('ar-SA', {hour:'2-digit', minute:'2-digit', second:'2-digit'}) : 'الآن'}</span>
                    </div>
                </div>
                <div class="timer-meta-left">
                    <span class="timer-src-pill" title="مصدر السعر المباشر"><span class="timer-src-dot"></span>${escapeHtml(window.S.dataSource || 'بث مباشر')}</span>
                    <button type="button" class="timer-quick-btn" onclick="manualRefresh()" title="تحديث فوري" aria-label="تحديث فوري">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                        <span>تحديث</span>
                    </button>
                </div>
            </div>
        `;

        if (window.getChartStats) {
            const stats = window.getChartStats();
            const statHigh = document.getElementById('statHigh');
            const statLow = document.getElementById('statLow');
            if (statHigh) statHigh.textContent = stats.high ? window.fmt(stats.high, window.S.cur) : '--';
            if (statLow) statLow.textContent = stats.low ? window.fmt(stats.low, window.S.cur) : '--';
        }

        if (window.drawGoldChart) {
            window.drawGoldChart();
        }
        if (window.bindGoldChartEvents) {
            const canvasEl = document.getElementById('goldChart');
            if (canvasEl) window.bindGoldChartEvents(canvasEl);
        }

        const marketSlot = document.getElementById('marketStatusSlot');
        if (marketSlot && window.renderMarketStatusCard) {
            marketSlot.innerHTML = window.renderMarketStatusCard();
        }

        const forecastSlot = document.getElementById('forecastSlot');
        if (forecastSlot && window.renderForecastCard && window.calculatePrediction) {
            forecastSlot.innerHTML = window.renderForecastCard(window.calculatePrediction());
        }
    };

    window.renderKarats = function() {
        const tbody = document.querySelector('#karatRows tbody');
        if (tbody) {
            tbody.innerHTML = window.KARATS.map(k => {
                const price = window.gramPrice(window.S.gold, window.S.cur, k.purity);
                const change = window.S.goldChangePct;
                const changeClass = change > 0 ? 'up' : change < 0 ? 'dn' : 'nt';
                const sign = change > 0 ? '+' : '';
                return `
                    <tr>
                        <td>
                            <div class="karat-name-cell">
                                <span class="karat-badge ${k.cls}">${k.ar}</span>
                                <span class="karat-purity">${k.fine}</span>
                            </div>
                        </td>
                        <td class="price-cell font-mono">${window.fmt(price, window.S.cur)}</td>
                        <td class="change-cell ${changeClass}">${sign}${change.toFixed(2)}%</td>
                    </tr>
                `;
            }).join('');
        }

        const silverCard = document.getElementById('silverCard');
        if (silverCard) {
            if (window.S.silver !== null && window.S.silver > 0) {
                const silverGram = window.gramPrice(window.S.silver, window.S.cur, 1);
                const curObj = window.CURRENCIES[window.S.cur] || window.CURRENCIES['USD'];
                const silverOzLocal = window.S.silver * curObj.rate;
                silverCard.innerHTML = `
                    <div class="silver-inner">
                        <div class="silver-header">
                            <span class="silver-title">سعر الفضة (999 عيار نقاء)</span>
                            <span class="badge nt">استثماري</span>
                        </div>
                        <div class="silver-prices">
                            <div class="silver-item">
                                <span class="s-lbl">جرام</span>
                                <span class="s-val font-mono">${window.fmt(silverGram, window.S.cur)}</span>
                            </div>
                            <div class="silver-item">
                                <span class="s-lbl">أونصة</span>
                                <span class="s-val font-mono">${window.fmt(silverOzLocal, window.S.cur)}</span>
                            </div>
                        </div>
                    </div>
                `;
            } else {
                silverCard.innerHTML = `
                    <div class="silver-inner">
                        <div class="silver-header">
                            <span class="silver-title">سعر الفضة</span>
                            <span class="badge nt">غير متاح حالياً</span>
                        </div>
                    </div>
                `;
            }
        }

        const bullionGrid = document.getElementById('bullionGrid');
        if (bullionGrid) {
            bullionGrid.innerHTML = window.BULLION.map(b => {
                const price = window.gramPrice(window.S.gold, window.S.cur, b.purity) * b.grams;
                return `
                    <div class="bullion-card">
                        <div class="bullion-info">
                            <span class="bullion-name">${escapeHtml(b.name)}</span>
                            <span class="bullion-sub">${escapeHtml(b.sub)}</span>
                        </div>
                        <div class="bullion-price font-mono">${window.fmt(price, window.S.cur)}</div>
                    </div>
                `;
            }).join('');
        }
    };

    window.updateShopSpread = function() {
        const buyEl = document.getElementById('shopBuySpread');
        const sellEl = document.getElementById('shopSellSpread');
        const buyVal = buyEl ? Math.max(0, parseFloat(buyEl.value) || 0) : 10;
        const sellVal = sellEl ? Math.max(0, parseFloat(sellEl.value) || 0) : 5;
        try {
            localStorage.setItem('_shopBuySpread', String(buyVal));
            localStorage.setItem('_shopSellSpread', String(sellVal));
        } catch (_) {}
        window.renderBuySell();
    };

    window.renderBuySell = function() {
        const tbody = document.querySelector('#bsRows tbody');
        if (!tbody) return;

        const savedBuy = parseFloat(localStorage.getItem('_shopBuySpread'));
        const savedSell = parseFloat(localStorage.getItem('_shopSellSpread'));
        const buySpreadSAR = isNaN(savedBuy) ? 10 : savedBuy;
        const sellSpreadSAR = isNaN(savedSell) ? 5 : savedSell;

        const buyEl = document.getElementById('shopBuySpread');
        const sellEl = document.getElementById('shopSellSpread');
        if (buyEl && document.activeElement !== buyEl) buyEl.value = buySpreadSAR;
        if (sellEl && document.activeElement !== sellEl) sellEl.value = sellSpreadSAR;

        const curObj = window.CURRENCIES[window.S.cur] || window.CURRENCIES['SAR'];
        const sarRate = window.CURRENCIES['SAR'] ? window.CURRENCIES['SAR'].rate : 3.75;
        const conversionFactor = curObj.rate / sarRate;

        tbody.innerHTML = window.KARATS.map(k => {
            const baseGram = window.gramPrice(window.S.gold, window.S.cur, k.purity);
            const buyPrice = baseGram + (buySpreadSAR * conversionFactor);
            const sellPrice = Math.max(0, baseGram - (sellSpreadSAR * conversionFactor));

            return `
                <tr>
                    <td><span class="karat-badge ${k.cls}">${k.ar}</span></td>
                    <td class="font-mono text-success">${window.fmt(buyPrice, window.S.cur)}</td>
                    <td class="font-mono text-danger">${window.fmt(sellPrice, window.S.cur)}</td>
                </tr>
            `;
        }).join('');
    };

    window.calcGold = function() {
        const karatEl = document.getElementById('calcKarat');
        const noFeeEl = document.getElementById('calcNoFee');
        const feeEl = document.getElementById('calcFee');
        const feeRow = document.getElementById('calcFeeRow');
        const gramsEl = document.getElementById('calcGrams');
        const vatToggleEl = document.getElementById('calcVatToggle');
        const totalEl = document.getElementById('calcTotal');
        const breakdownEl = document.getElementById('calcBreakdown');
        const zakatNoteEl = document.getElementById('calcZakatNote');

        if (!karatEl || !gramsEl || !totalEl) return;

        const karatVal = parseInt(karatEl.value, 10) || 21;
        const karatObj = window.KARATS.find(k => k.k === karatVal) || window.KARATS[2]; // default 21k
        const grams = parseFloat(gramsEl.value) || 0;
        const noFee = noFeeEl ? noFeeEl.checked : false;
        const isSell = window.S.calcMode === 'sell';

        if (feeRow) {
            if (noFee || isSell) {
                feeRow.style.opacity = '0.4';
                feeRow.style.pointerEvents = 'none';
            } else {
                feeRow.style.opacity = '1';
                feeRow.style.pointerEvents = '';
            }
        }

        const curObj = window.CURRENCIES[window.S.cur] || window.CURRENCIES['USD'];
        const sarRate = window.CURRENCIES['SAR'] ? window.CURRENCIES['SAR'].rate : 3.75;
        const conversionFactor = curObj.rate / sarRate;

        const baseGramPrice = window.gramPrice(window.S.gold, window.S.cur, karatObj.purity);
        let effectiveGramPrice = baseGramPrice;

        if (isSell) {
            effectiveGramPrice = Math.max(0, baseGramPrice - (5 * conversionFactor));
        } else {
            effectiveGramPrice = baseGramPrice + (10 * conversionFactor);
        }

        const goldValue = effectiveGramPrice * grams;

        let workmanshipFee = 0;
        if (!isSell && !noFee && feeEl) {
            const feePerGramSAR = parseFloat(feeEl.value) || 0;
            workmanshipFee = feePerGramSAR * conversionFactor * grams;
        }

        let subtotal = goldValue + workmanshipFee;
        let vatAmount = 0;

        if (!isSell && vatToggleEl && vatToggleEl.checked) {
            vatAmount = subtotal * 0.15;
        }

        const grandTotal = subtotal + vatAmount;

        totalEl.textContent = window.fmt(grandTotal, window.S.cur);

        if (breakdownEl) {
            breakdownEl.innerHTML = `
                <div class="calc-breakdown-item"><span>سعر الذهب الخام:</span> <span class="font-mono">${window.fmt(goldValue, window.S.cur)}</span></div>
                ${!isSell && !noFee ? `<div class="calc-breakdown-item"><span>أجور المصنعية:</span> <span class="font-mono">${window.fmt(workmanshipFee, window.S.cur)}</span></div>` : ''}
                ${!isSell && vatToggleEl && vatToggleEl.checked ? `<div class="calc-breakdown-item"><span>ضريبة القيمة المضافة (15%):</span> <span class="font-mono">${window.fmt(vatAmount, window.S.cur)}</span></div>` : ''}
            `;
        }

        if (zakatNoteEl) {
            const equivalent24kGrams = grams * (karatObj.purity);
            const nisab = 85;
            if (equivalent24kGrams >= nisab) {
                const zakatDue = grandTotal * 0.025;
                zakatNoteEl.innerHTML = `<span>بلغ الذهب النصاب (85 جرام عيار 24). الزكاة الواجبة: <strong class="font-mono text-accent">${window.fmt(zakatDue, window.S.cur)}</strong> (2.5%)</span>`;
            } else {
                const remaining = nisab - equivalent24kGrams;
                zakatNoteEl.innerHTML = `<span>لم يبلغ الذهب النصاب. المتبقي للوصول إلى النصاب (85 جرام عيار 24): <strong class="font-mono">${remaining.toFixed(2)} جرام</strong></span>`;
            }
        }
    };

    window.shareCalcResult = function() {
        const karatEl = document.getElementById('calcKarat');
        const gramsEl = document.getElementById('calcGrams');
        const totalEl = document.getElementById('calcTotal');
        if (!karatEl || !gramsEl || !totalEl) return;

        const karatVal = parseInt(karatEl.value, 10) || 21;
        const karatObj = window.KARATS.find(k => k.k === karatVal) || window.KARATS[2];
        const grams = gramsEl.value;
        const total = totalEl.textContent;
        const modeText = window.S.calcMode === 'sell' ? 'بيع' : 'شراء';

        const text = `حاسبة الذهب (${modeText}):\nالوزن: ${grams} جرام\nالعيار: ${karatObj.ar}\nالإجمالي التقريبي: ${total}\nعبر منصة FaceoFx Gold`;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                window.showToast('تم نسخ نتيجة الحساب إلى الحافظة', 'success');
            }).catch(() => {
                window.showToast('تعذر النسخ إلى الحافظة', 'error');
            });
        } else {
            window.showToast('ميزة النسخ غير مدعومة في متصفحك', 'error');
        }
    };

    window.renderAlerts = function() {
        const listEl = document.getElementById('alertsList');
        if (!listEl) return;

        const alerts = window.S.alerts || [];
        if (alerts.length === 0) {
            listEl.innerHTML = `<div class="empty-alerts">لا توجد تنبيهات نشطة حالياً. أضف تنبيهك الأول بالأعلى.</div>`;
            return;
        }

        listEl.innerHTML = alerts.map(a => `
            <div class="alert-item ${a.triggered ? 'triggered' : ''}">
                <div class="alert-info">
                    <span class="alert-type-badge">${a.type === 'oz' ? 'أونصة دولار' : 'جرام عيار 21'}</span>
                    <span class="alert-dir">${a.dir === 'above' ? 'أعلى من' : 'أقل من'}</span>
                    <span class="alert-price font-mono">$${a.price.toLocaleString('en-US')}</span>
                    ${a.triggered ? '<span class="badge up">تم التنبيه</span>' : ''}
                </div>
                <button class="btn-icon-del" onclick="deleteAlert('${a.id}')" title="حذف التنبيه">✕</button>
            </div>
        `).join('');
    };

    window.addAlert = function() {
        const typeEl = document.getElementById('alertTargetType');
        const dirEl = document.getElementById('alertDirection');
        const priceEl = document.getElementById('alertPrice');
        if (!typeEl || !dirEl || !priceEl) return;

        const price = parseFloat(priceEl.value);
        if (isNaN(price) || price <= 0) {
            window.showToast('الرجاء إدخال سعر صحيح للتنبيه', 'error');
            return;
        }

        const newAlert = {
            id: 'alt_' + Math.random().toString(36).substr(2, 9),
            type: typeEl.value,
            dir: dirEl.value,
            price: price,
            triggered: false
        };

        if (!window.S.alerts) window.S.alerts = [];
        window.S.alerts.push(newAlert);
        saveAlerts();
        window.renderAlerts();
        window.showToast('تم إضافة التنبيه بنجاح', 'success');
        priceEl.value = '';

        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
    };

    window.deleteAlert = function(id) {
        if (!window.S.alerts) return;
        window.S.alerts = window.S.alerts.filter(a => a.id !== id);
        saveAlerts();
        window.renderAlerts();
        window.showToast('تم حذف التنبيه', 'info');
    };

    window.checkAlerts = function(goldUsd) {
        if (!window.S.alerts || window.S.alerts.length === 0) return;

        let g21Usd = window.gramPrice(goldUsd, 'USD', window.KARATS[1].purity);
        let updated = false;

        window.S.alerts.forEach(a => {
            if (a.triggered) return;
            const targetVal = a.type === 'oz' ? goldUsd : g21Usd;
            let fired = false;

            if (a.dir === 'above' && targetVal >= a.price) {
                fired = true;
            } else if (a.dir === 'below' && targetVal <= a.price) {
                fired = true;
            }

            if (fired) {
                a.triggered = true;
                updated = true;
                const msg = `تنبيه الذهب: وصل السعر المستهدف ($${a.price})! السعر الحالي: $${targetVal.toFixed(2)}`;
                window.showToast(msg, 'success');

                if (window.Notification && Notification.permission === 'granted') {
                    try {
                        new Notification('FaceoFx Gold Alert', { body: msg, icon: 'favicon.ico' });
                    } catch (e) {
                        console.error(e);
                    }
                }
            }
        });

        if (updated) {
            saveAlerts();
            window.renderAlerts();
        }
    };

    function saveAlerts() {
        try {
            localStorage.setItem('_goldAlertsV1', JSON.stringify(window.S.alerts || []));
        } catch (e) {
            console.error(e);
        }
    }

    window.renderMeta = function() {
        const lastRow = document.getElementById('lastRow');
        const lastTxt = document.getElementById('lastTxt');
        const srcTxt = document.getElementById('srcTxt');

        if (lastRow) lastRow.style.display = 'flex';
        if (lastTxt) lastTxt.textContent = new Date().toLocaleTimeString('ar-SA', {hour: '2-digit', minute:'2-digit', second:'2-digit'});
        if (srcTxt) srcTxt.textContent = window.S.dataSource || 'المصدر الرسمي';
    };

    window.renderTicker = function() {
        const track = document.getElementById('tickerTrack');
        if (!track || !window.S.gold) return;
        const c = window.S.cur;
        const curObj = window.CURRENCIES[c] || window.CURRENCIES.SAR;
        const g24 = window.gramPrice(window.S.gold, c, 1);
        const g22 = window.gramPrice(window.S.gold, c, 22 / 24);
        const g21 = window.gramPrice(window.S.gold, c, 21 / 24);
        const g18 = window.gramPrice(window.S.gold, c, 18 / 24);
        const ozLocal = window.S.gold * curObj.rate;
        const pct = window.S.goldChangePct || 0;
        const dirCls = pct > 0 ? 'up' : pct < 0 ? 'dn' : 'nt';
        const sign = pct > 0 ? '+' : '';
        const ratio = (window.S.silver && window.S.silver > 0) ? (window.S.gold / window.S.silver).toFixed(1) : null;

        const items = [
            `<span class="ticker-item"><b>عيار 24</b> <span class="font-mono">${window.fmt(g24, c)}</span> <em class="${dirCls}">${sign}${pct.toFixed(2)}%</em></span>`,
            `<span class="ticker-item"><b>عيار 22</b> <span class="font-mono">${window.fmt(g22, c)}</span></span>`,
            `<span class="ticker-item"><b>عيار 21</b> <span class="font-mono">${window.fmt(g21, c)}</span></span>`,
            `<span class="ticker-item"><b>عيار 18</b> <span class="font-mono">${window.fmt(g18, c)}</span></span>`,
            `<span class="ticker-item"><b>الأونصة</b> <span class="font-mono">${window.fmt(ozLocal, c)}</span></span>`
        ];
        if (window.S.silver && window.S.silver > 0) {
            items.push(`<span class="ticker-item"><b>الفضة 999</b> <span class="font-mono">${window.fmt(window.gramPrice(window.S.silver, c, 1), c)}</span></span>`);
        }
        if (ratio) {
            items.push(`<span class="ticker-item"><b>نسبة الذهب/الفضة</b> <span class="font-mono">${ratio}x</span></span>`);
        }
        const chunk = items.join('<span class="ticker-sep">◆</span>');
        track.innerHTML = `<div class="ticker-group">${chunk}</div><div class="ticker-group" aria-hidden="true">${chunk}</div>`;
    };

    window.renderBullionTab = function() {
        const ratioEl = document.getElementById('gsRatioCard');
        const gridEl = document.getElementById('fullBullionGrid');
        if (!window.S.gold) return;
        const c = window.S.cur;

        if (ratioEl) {
            if (window.S.silver && window.S.silver > 0) {
                const ratio = (window.S.gold / window.S.silver);
                const hint = ratio >= 80 ? 'الفضة رخيصة نسبياً مقارنة بالذهب' : ratio <= 65 ? 'الذهب جذاب نسبياً مقارنة بالفضة' : 'نسبة متوازنة تاريخياً';
                ratioEl.innerHTML = `
                    <div class="gs-ratio-top">
                        <div>
                            <div class="gs-ratio-title">نسبة الذهب إلى الفضة (Gold/Silver Ratio)</div>
                            <div class="gs-ratio-sub">${hint}</div>
                        </div>
                        <div class="gs-ratio-val font-mono">${ratio.toFixed(1)}x</div>
                    </div>
                    <div class="gs-ratio-foot">أونصة ذهب واحدة تعادل <strong>${ratio.toFixed(1)}</strong> أونصة فضة</div>
                `;
            } else {
                ratioEl.innerHTML = `<div class="gs-ratio-top"><div class="gs-ratio-title">السبائك والعملات الذهبية</div><div class="gs-ratio-val font-mono">24K · 21K</div></div>`;
            }
        }

        if (gridEl) {
            const units = [
                { name: 'سبيكة 1 جرام', sub: 'عيار 24 · 999.9', g: 1, p: 1, tag: 'سبيكة' },
                { name: 'سبيكة 5 جرام', sub: 'عيار 24 · 999.9', g: 5, p: 1, tag: 'سبيكة' },
                { name: 'سبيكة 10 جرام', sub: 'عيار 24 · 999.9', g: 10, p: 1, tag: 'الأكثر طلباً' },
                { name: 'تولة ذهب (11.66g)', sub: 'عيار 24 · 999.9', g: 11.6638, p: 1, tag: 'تولة' },
                { name: 'أونصة (31.1g)', sub: 'عيار 24 · 999.9', g: 31.1035, p: 1, tag: 'عالمي' },
                { name: 'سبيكة 50 جرام', sub: 'عيار 24 · 999.9', g: 50, p: 1, tag: 'استثمار' },
                { name: 'سبيكة 100 جرام', sub: 'عيار 24 · 999.9', g: 100, p: 1, tag: 'استثمار' },
                { name: 'سبيكة 1 كيلو', sub: 'عيار 24 · 999.9', g: 1000, p: 1, tag: 'كيلو' },
                { name: 'جنيه ذهب (8g)', sub: 'عيار 21 · 875', g: 8, p: 21 / 24, tag: 'عملة' },
                { name: 'نصف جنيه (4g)', sub: 'عيار 21 · 875', g: 4, p: 21 / 24, tag: 'عملة' }
            ];
            gridEl.innerHTML = units.map(u => {
                const price = window.gramPrice(window.S.gold, c, u.p) * u.g;
                return `
                    <div class="bullion-card">
                        <div class="bullion-info">
                            <span class="bullion-name">${u.name}</span>
                            <span class="bullion-sub">${u.sub}</span>
                        </div>
                        <div class="bullion-price font-mono">${window.fmt(price, c)}</div>
                    </div>
                `;
            }).join('');
        }
    };

    window.renderAll = function() {
        const mainContent = document.getElementById('mainContent');
        if (mainContent) {
            mainContent.style.display = '';
        }
        window.renderTicker();
        window.renderHero();
        if (typeof window.renderBuyZoneGauge === 'function') window.renderBuyZoneGauge();
        if (typeof window.renderWeekComparison === 'function') window.renderWeekComparison();
        window.renderKarats();
        window.renderBuySell();
        window.renderBullionTab();
        if (typeof window.renderPortfolio === 'function') window.renderPortfolio();
        window.calcGold();
        window.renderMeta();
    };

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    try {
        const savedAlerts = localStorage.getItem('_goldAlertsV1');
        if (savedAlerts) {
            window.S.alerts = JSON.parse(savedAlerts);
        }
    } catch (e) {
        window.S.alerts = [];
    }

    window.initTheme();

})();