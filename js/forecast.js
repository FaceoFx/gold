(function(global) {
    'use strict';

    function ema(values, period) {
        if (!values || values.length === 0) return [];
        const k = 2 / (period + 1);
        const result = new Array(values.length);
        let sum = 0;
        let count = 0;
        
        for (let i = 0; i < values.length; i++) {
            sum += values[i];
            count++;
            if (count < period) {
                result[i] = sum / count;
            } else if (count === period) {
                result[i] = sum / period;
            } else {
                result[i] = values[i] * k + result[i - 1] * (1 - k);
            }
        }
        return result;
    }

    function calcRSI(values, period = 14) {
        if (!values || values.length <= period) return 50;
        let gains = 0;
        let losses = 0;

        for (let i = 1; i <= period; i++) {
            const diff = values[i] - values[i - 1];
            if (diff >= 0) gains += diff;
            else losses -= diff;
        }

        let avgGain = gains / period;
        let avgLoss = losses / period;

        for (let i = period + 1; i < values.length; i++) {
            const diff = values[i] - values[i - 1];
            if (diff >= 0) {
                avgGain = (avgGain * (period - 1) + diff) / period;
                avgLoss = (avgLoss * (period - 1)) / period;
            } else {
                avgGain = (avgGain * (period - 1)) / period;
                avgLoss = (avgLoss * (period - 1) - diff) / period;
            }
        }

        if (avgLoss === 0) return 100;
        const rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    }

    function historySpanMs() {
        if (!global.S || !global.S.history || global.S.history.length < 2) return 0;
        const first = global.S.history[0];
        const last = global.S.history[global.S.history.length - 1];
        const t1 = first.t ? Number(first.t) : (first.time ? new Date(first.time).getTime() : 0);
        const t2 = last.t ? Number(last.t) : (last.time ? new Date(last.time).getTime() : 0);
        if (t1 && t2 && t2 > t1) return t2 - t1;
        return global.S.history.length * 60 * 1000;
    }

    function realizedMovePctFromHistory(prices) {
        if (!prices || prices.length < 2) return 0;
        const first = prices[0];
        const last = prices[prices.length - 1];
        if (!first || first === 0) return 0;
        return ((last - first) / first) * 100;
    }

    function calculatePrediction() {
        const history = global.S && global.S.history ? global.S.history : [];
        const lastPt = history.length > 0 ? history[history.length - 1] : null;
        const lastPtPrice = lastPt ? (lastPt.p !== undefined ? lastPt.p : lastPt.price) : 0;
        const currentPrice = (global.S && (global.S.gold || global.S.currentPrice)) || lastPtPrice || 0;

        const spanMin = historySpanMs() / (60 * 1000);
        if (history.length < 8 || spanMin < 45 || currentPrice <= 0) {
            return {
                direction: 'neutral',
                directionAr: 'حيادي / قيد جمع البيانات',
                arrow: '⟷',
                sign: '---',
                expectedSAR: currentPrice > 0 ? (currentPrice * 3.75).toFixed(2) : '0.00',
                target21: currentPrice > 0 ? currentPrice.toFixed(2) : '0.00',
                targetXau: currentPrice > 0 ? currentPrice.toFixed(2) : '0.00',
                probability: 50,
                score: 0,
                dataLabel: 'جاري تراكم البيانات (تحت 45 دقيقة)',
                reasons: ['سجل البيانات قيد الاكتمال، يرجى الانتظار لحين اكتمال المدة الزمنية المطلوبة.'],
                stable: false
            };
        }

        const prices = history.map(h => (h.p !== undefined ? Number(h.p) : Number(h.price))).filter(p => !isNaN(p) && p > 0);
        const ema8Arr = ema(prices, 8);
        const ema21Arr = ema(prices, 21);
        const lastEma8 = ema8Arr[ema8Arr.length - 1];
        const lastEma21 = ema21Arr[ema21Arr.length - 1];

        const rsi = calcRSI(prices, 14);

        const len = prices.length;
        const p1h = len >= 4 ? prices[len - 4] : prices[0];
        const p4h = len >= 16 ? prices[len - 16] : prices[0];
        const mom1h = ((currentPrice - p1h) / p1h) * 100;
        const mom4h = ((currentPrice - p4h) / p4h) * 100;
        const sessionMove = realizedMovePctFromHistory(prices);

        let score = 0;
        const reasons = [];

        if (lastEma8 > lastEma21) {
            score += 2;
            reasons.appendSafe ? reasons.appendSafe('متوسط الحركة السريع (EMA8) أعلى من البطيء (EMA21) دلالة على صعود.') : reasons.push('متوسط الحركة السريع (EMA8) أعلى من البطيء (EMA21) دلالة على صعود.');
        } else if (lastEma8 < lastEma21) {
            score -= 2;
            reasons.push('متوسط الحركة السريع (EMA8) أدنى من البطيء (EMA21) دلالة على هبوط.');
        }

        if (mom1h > 0.02) {
            score += 1.5;
            reasons.push('العزم خلال الساعة الأخيرة إيجابي يدعم الاتجاه الصاعد.');
        } else if (mom1h < -0.02) {
            score -= 1.5;
            reasons.push('العزم خلال الساعة الأخيرة سلبي يضغط على الأسعار.');
        }

        if (mom4h > 0.05) {
            score += 1.5;
            reasons.push('العزم خلال الـ 4 ساعات الماضية يعكس استقراراً إيجابياً.');
        } else if (mom4h < -0.05) {
            score -= 1.5;
            reasons.push('العزم خلال الـ 4 ساعات الماضية يعكس ضغوطاً سلبية.');
        }

        if (rsi > 58 && rsi < 80) {
            score += 1;
            reasons.push(`مؤشر القوة النسبية RSI عند ${rsi.toFixed(1)} يشير لزخم شراء قوي.`);
        } else if (rsi < 42 && rsi > 20) {
            score -= 1;
            reasons.push(`مؤشر القوة النسبية RSI عند ${rsi.toFixed(1)} يشير لضغط بيعي.`);
        } else if (rsi >= 80) {
            score -= 0.5;
            reasons.push(`مؤشر القوة النسبية RSI عند ${rsi.toFixed(1)} في مناطق تشبع شرائي (حذر).`);
        } else if (rsi <= 20) {
            score += 0.5;
            reasons.push(`مؤشر القوة النسبية RSI عند ${rsi.toFixed(1)} في مناطق تشبع بيعي (فرصة ارتداد).`);
        }

        if (sessionMove > 0.1) {
            score += 1;
            reasons.push('حركة الجلسة الحالية تسير في اتجاه صاعد واضح.');
        } else if (sessionMove < -0.1) {
            score -= 1;
            reasons.push('حركة الجلسة الحالية تسير في اتجاه هابط واضح.');
        }

        let direction = 'neutral';
        let directionAr = 'حيادي';
        let arrow = '⟷';
        let sign = '=';

        if (score >= 2.0) {
            direction = 'up';
            directionAr = 'صاعد (إيجابي)';
            arrow = '▲';
            sign = '+';
        } else if (score <= -2.0) {
            direction = 'dn';
            directionAr = 'هابط (سلبي)';
            arrow = '▼';
            sign = '-';
        } else {
            direction = 'neutral';
            directionAr = 'حيادي / تذبذب عرضي';
            arrow = '⟷';
            sign = '=';
        }

        let prob = 50 + Math.min(Math.abs(score) * 7.5, 42);
        prob = Math.max(50, Math.min(94, Math.round(prob)));

        const targetOffset = currentPrice * 0.0035;
        const targetXau = direction === 'up' ? currentPrice + targetOffset : (direction === 'dn' ? currentPrice - targetOffset : currentPrice);
        const expectedSAR = (targetXau * 3.75).toFixed(2);
        const target21 = lastEma21.toFixed(2);

        const storageKey = '_goldForecastLockedV22';
        let lockedData = null;
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) lockedData = JSON.parse(raw);
        } catch (e) {}

        const now = Date.now();
        let stable = true;

        if (lockedData && lockedData.timestamp) {
            const elapsed = now - lockedData.timestamp;
            const fifteenMinutes = 15 * 60 * 1000;
            const priceChangePct = Math.abs((currentPrice - lockedData.price) / lockedData.price) * 100;
            const directionFlipped = lockedData.direction !== direction && lockedData.direction !== 'neutral' && direction !== 'neutral';

            if (elapsed < fifteenMinutes && priceChangePct < 0.18 && !directionFlipped) {
                direction = lockedData.direction;
                directionAr = lockedData.directionAr;
                arrow = lockedData.arrow;
                sign = lockedData.sign;
                prob = lockedData.probability;
                score = lockedData.score;
                stable = true;
            } else {
                try {
                    localStorage.setItem(storageKey, JSON.stringify({
                        timestamp: now,
                        price: currentPrice,
                        direction,
                        directionAr,
                        arrow,
                        sign,
                        probability: prob,
                        score
                    }));
                } catch (e) {}
                stable = false;
            }
        } else {
            try {
                localStorage.setItem(storageKey, JSON.stringify({
                    timestamp: now,
                    price: currentPrice,
                    direction,
                    directionAr,
                    arrow,
                    sign,
                    probability: prob,
                    score
                }));
            } catch (e) {}
            stable = false;
        }

        if (reasons.length === 0) {
            reasons.push('التحركات الحالية ضمن النطاق الطبيعي دون إشارات حاسمة.');
        }

        return {
            direction,
            directionAr,
            arrow,
            sign,
            expectedSAR,
            target21,
            targetXau: Number(targetXau || currentPrice || 0).toFixed(2),
            probability: prob,
            score,
            dataLabel: `بناءً على ${history.length} نقطة بيانات (عينة ${spanMin.toFixed(0)} دقيقة)`,
            reasons,
            stable
        };
    }

    function renderForecastCard(pred) {
        if (!pred) pred = calculatePrediction();
        const dirClass = pred.direction === 'up' ? 'up' : (pred.direction === 'dn' ? 'dn' : 'neutral');
        
        let reasonsHtml = '';
        if (pred.reasons && pred.reasons.length > 0) {
            reasonsHtml = pred.reasons.map(r => {
                const isPos = /صاعد|صعود|إيجابي|شراء|ارتداد/.test(r);
                const isNeg = /هابط|هبوط|سلبي|بيعي|ضغط|حذر/.test(r);
                const dotCls = isPos ? 'pos' : isNeg ? 'neg' : 'neu';
                return `<div class="fc14-reason-item"><span class="fc14-reason-dot ${dotCls}"></span><span>${r}</span></div>`;
            }).join('');
        }

        const curKey = (global.S && global.S.cur) || 'SAR';
        const curObj = (global.CURRENCIES && global.CURRENCIES[curKey]) || { rate: 3.75, symbol: 'ر.س', dec: 2 };
        const curRate = curObj.rate || 3.75;
        const curSym = curObj.symbol || 'ر.س';
        const target21Local = global.gramPrice ? global.gramPrice(Number(pred.targetXau || 0), curKey, 21 / 24) : 0;
        const ema21Local = global.gramPrice ? global.gramPrice(Number(pred.target21 || 0), curKey, 21 / 24) : 0;
        const targetOzLocal = Number(pred.targetXau || 0) * curRate;

        return `
            <div class="forecast-card-v14 ${dirClass}">
                <div class="fc14-head">
                    <span class="fc14-title">التوقع الذكي (24 ساعة)</span>
                    <span class="fc14-badge ${dirClass}">${pred.arrow} ${pred.directionAr}</span>
                </div>
                <div class="fc14-main">
                    <div class="fc14-metric">
                        <span class="fc14-label">هدف جرام عيار 21</span>
                        <span class="fc14-val">${global.fmt ? global.fmt(target21Local, curKey) : target21Local.toFixed(2) + ' ' + curSym}</span>
                    </div>
                    <div class="fc14-metric">
                        <span class="fc14-label">هدف الأونصة (${curKey})</span>
                        <span class="fc14-val">${global.fmt ? global.fmt(targetOzLocal, curKey) : targetOzLocal.toFixed(2) + ' ' + curSym}</span>
                    </div>
                    <div class="fc14-metric">
                        <span class="fc14-label">متوسط EMA21 (عيار 21)</span>
                        <span class="fc14-val">${global.fmt ? global.fmt(ema21Local, curKey) : ema21Local.toFixed(2) + ' ' + curSym}</span>
                    </div>
                </div>
                <div class="fc14-prob">
                    <div class="fc14-prob-text">
                        <span>نسبة الثقة والترجيح</span>
                        <strong>${pred.probability}%</strong>
                    </div>
                    <div class="fc14-meter">
                        <div class="fc14-meter-fill ${dirClass}" style="width: ${pred.probability}%;"></div>
                    </div>
                </div>
                <div class="fc14-reasons">
                    <span class="fc14-reasons-title">${pred.dataLabel}</span>
                    <div class="fc14-reasons-list">${reasonsHtml}</div>
                </div>
                <div class="fc14-disclaimer">
                    التوقع تحليلي مبني على المؤشرات الفنية وليس توصية شراء أو بيع
                </div>
            </div>
        `;
    }

    function getSaudiMarketStatus() {
        let now;
        try {
            const options = { timeZone: 'Asia/Riyadh', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' };
            const formatter = new Intl.DateTimeFormat('en-US', options);
            const parts = formatter.formatToParts(new Date());
            const partMap = {};
            parts.forEach(p => partMap[p.type] = p.value);
            
            const year = parseInt(partMap.year, 10);
            const month = parseInt(partMap.month, 10) - 1;
            const day = parseInt(partMap.day, 10);
            const hour = parseInt(partMap.hour, 10);
            const minute = parseInt(partMap.minute, 10);
            const second = parseInt(partMap.second, 10);
            
            const formatterDay = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', weekday: 'long' });
            const weekdayName = formatterDay.format(new Date());
            
            let dayIndex = 0;
            const daysMap = { 'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3, 'Thursday': 4, 'Friday': 5, 'Saturday': 6 };
            dayIndex = daysMap[weekdayName] !== undefined ? daysMap[weekdayName] : 0;

            const totalMin = hour * 60 + minute;
            
            let isOpen = false;
            if (dayIndex >= 1 && dayIndex <= 4) {
                if (dayIndex === 1 && totalMin < 60) isOpen = false;
                else isOpen = true;
            } else if (dayIndex === 5) {
                if (totalMin < 0) isOpen = true;
                else isOpen = false;
            } else if (dayIndex === 5 || dayIndex === 6 || dayIndex === 0) {
                isOpen = false;
            }

            const arDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
            const arDayName = arDays[dayIndex] || weekdayName;
            const h12 = (hour % 12) || 12;
            const ampm = hour >= 12 ? 'م' : 'ص';
            const timeAr = `${arDayName} · ${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} ${ampm} (الرياض)`;
            const nowSecOfDay = hour * 3600 + minute * 60 + second;

            if (isOpen) {
                const daysToFri = (5 - dayIndex + 7) % 7;
                const diffSec = Math.max(0, daysToFri * 86400 - nowSecOfDay);
                const days = Math.floor(diffSec / 86400);
                const hours = Math.floor((diffSec % 86400) / 3600);
                const minutes = Math.floor((diffSec % 3600) / 60);
                const seconds = diffSec % 60;
                const totalWeekSec = (4 * 86400) - 3600;
                const elapsedSec = Math.max(0, ((dayIndex - 1) * 86400 + nowSecOfDay) - 3600);
                const progress = Math.min(100, Math.max(0, (elapsedSec / totalWeekSec) * 100));

                return {
                    isOpen: true,
                    statusText: 'بورصة الذهب مفتوحة الآن',
                    countdownLabel: 'المتبقي على إغلاق البورصة (الجمعة 12:00 ص)',
                    statusClass: 'market-open',
                    timeString: timeAr,
                    countdown: { days, hours, minutes, seconds },
                    progress: progress.toFixed(1)
                };
            } else {
                // Next open is Monday 01:00 AM (dayIndex = 1, sec = 3600)
                let diffSec = 0;
                if (dayIndex === 1 && nowSecOfDay < 3600) {
                    diffSec = 3600 - nowSecOfDay;
                } else {
                    const daysToMon = (1 - dayIndex + 7) % 7 || 7;
                    diffSec = Math.max(0, daysToMon * 86400 - nowSecOfDay + 3600);
                }
                const days = Math.floor(diffSec / 86400);
                const hours = Math.floor((diffSec % 86400) / 3600);
                const minutes = Math.floor((diffSec % 3600) / 60);
                const seconds = diffSec % 60;
                const weekendTotalSec = 49 * 3600; // Fri 00:00 -> Mon 01:00
                const closedProgress = Math.min(100, Math.max(0, ((weekendTotalSec - diffSec) / weekendTotalSec) * 100));

                return {
                    isOpen: false,
                    statusText: 'البورصة مغلقة (عطلة نهاية الأسبوع)',
                    countdownLabel: 'المتبقي على افتتاح البورصة (الاثنين 1:00 ص)',
                    statusClass: 'market-closed',
                    timeString: timeAr,
                    countdown: { days, hours, minutes, seconds },
                    progress: closedProgress.toFixed(1)
                };
            }
        } catch (e) {
            const d = new Date();
            return {
                isOpen: true,
                statusText: 'بورصة الذهب مفتوحة',
                countdownLabel: 'توقيت البورصة العالمية',
                statusClass: 'market-open',
                timeString: d.toLocaleTimeString('ar-SA'),
                countdown: { days: 0, hours: 0, minutes: 0, seconds: 0 },
                progress: 50
            };
        }
    }

    function renderMarketStatusCard() {
        const m = getSaudiMarketStatus();
        return `
            <div class="market-status-card ${m.statusClass}">
                <div class="msc-head">
                    <div class="msc-head-right">
                        <span class="msc-dot"></span>
                        <span class="msc-title">${m.statusText}</span>
                    </div>
                    <span class="msc-clock">${m.timeString}</span>
                </div>
                <div class="msc-sub-label">${m.countdownLabel || ''}</div>
                <div class="msc-body">
                    <div class="msc-countdown">
                        <div class="msc-box">
                            <span class="msc-num">${m.countdown.days}</span>
                            <span class="msc-lbl">أيام</span>
                        </div>
                        <div class="msc-box">
                            <span class="msc-num">${String(m.countdown.hours).padStart(2, '0')}</span>
                            <span class="msc-lbl">ساعات</span>
                        </div>
                        <div class="msc-box">
                            <span class="msc-num">${String(m.countdown.minutes).padStart(2, '0')}</span>
                            <span class="msc-lbl">دقيقة</span>
                        </div>
                        <div class="msc-box">
                            <span class="msc-num">${String(m.countdown.seconds).padStart(2, '0')}</span>
                            <span class="msc-lbl">ثانية</span>
                        </div>
                    </div>
                </div>
                <div class="msc-progress-wrap">
                    <div class="msc-progress-bar" style="width: ${m.progress}%;"></div>
                </div>
            </div>
        `;
    }

    global.ForecastModule = {
        ema,
        calcRSI,
        historySpanMs,
        realizedMovePctFromHistory,
        calculatePrediction,
        renderForecastCard,
        getSaudiMarketStatus,
        renderMarketStatusCard
    };

    Object.assign(global, global.ForecastModule);

})(window);