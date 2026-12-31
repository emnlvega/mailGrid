function toHour24(hour12, period) {
    const h = Number(hour12) % 12;
    return period === 'PM' ? h + 12 : h;
}

function fromHour24(hour24) {
    const h = Number(hour24);
    const period = h >= 12 ? 'PM' : 'AM';
    const mod = h % 12;
    const hour12 = mod === 0 ? 12 : mod;
    return { hour12, period };
}

function getScheduleHourKey(hour12, period) {
    return `${period}:${hour12}`;
}

function parseScheduleHourKey(key) {
    const [per, hStr] = String(key || '').split(':');
    const hour12 = Number(hStr);
    const period = per === 'PM' ? 'PM' : 'AM';
    if (!hour12 || Number.isNaN(hour12)) return null;
    return { hour12, period, hour24: toHour24(hour12, period) };
}

function syncPeriodToggleButtons(period) {
    document.querySelectorAll('.period-toggle-btn').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.period === period);
    });
}

function getActiveClockTarget() {
    if (APP_STATE.hoverScheduleHour) return APP_STATE.hoverScheduleHour;
    const picked = Array.from(APP_STATE.pickedScheduleHours || []);
    if (picked.length) {
        const parsed = parseScheduleHourKey(picked[picked.length - 1]);
        if (parsed) return parsed;
    }
    const fallbackPeriod = APP_STATE.schedulePeriod || 'AM';
    const fallbackHour12 = 12;
    return {
        hour12: fallbackHour12,
        period: fallbackPeriod,
        hour24: toHour24(fallbackHour12, fallbackPeriod)
    };
}


function getScheduleBatchConfig(sch = {}) {
    const rawLimit = Number(sch.batchLimit ?? sch.batchSize);
    const batchLimit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 0;
    const autoNextDay = sch.autoNextDay !== false;
    return { batchLimit, autoNextDay };
}

function extractScheduleInfoFromLogs(sch = {}, camp = null, logsList = APP_STATE.wixLogs || []) {
    const schId = String(sch._id || sch.originalScheduleId || '').trim().toLowerCase();
    const schName = String(sch.name || '').trim().toLowerCase();
    const campTitle = String((camp && camp.title) || '').trim().toLowerCase();

    const sentLogs = parseJsonArraySafe(sch.sentLogs);
    const sentEmails = new Set();
    const sentEvents = [];
    const failedEvents = [];
    const deliveredEvents = [];
    const openEvents = [];
    const clickEvents = [];
    const bounceEvents = [];
    const unsubEvents = [];
    const spamEvents = [];
    let logSentCount = 0;
    let logPendingCount;

    sentLogs.forEach(entry => {
        if (!entry || typeof entry !== 'object') return;
        const email = String(entry.email || '').trim().toLowerCase();
        const st = String(entry.status || 'sent').trim().toLowerCase();
        const date = entry.date || '';
        if (st === 'failed' || st === 'error') {
            failedEvents.push({ email, date, reason: entry.error || 'failed' });
        } else {
            if (email) sentEmails.add(email);
            sentEvents.push({ email, date, status: st });
        }
    });

    (Array.isArray(logsList) ? logsList : []).forEach(entry => {
        if (!entry || typeof entry !== 'object') return;
        const rawMsg = entry.message ?? entry.msg ?? entry.text ?? entry.log ?? entry.details ?? '';
        const text = typeof rawMsg === 'string' ? rawMsg : JSON.stringify(rawMsg);
        const lower = text.toLowerCase();
        const entrySchId = String(entry.scheduleId || '').trim().toLowerCase();

        const matchesSchedule =
            (schId && (entrySchId === schId || lower.includes(schId))) ||
            (schName && lower.includes(`webhook: ${schName}`)) ||
            (campTitle && !schName && lower.includes(campTitle.toLowerCase()));

        if (!matchesSchedule) return;

        const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        const email = emailMatch ? emailMatch[1].toLowerCase() : '';
        const date = entry.timestamp || entry.dateIso || entry.date || entry._createdDate || '';

        if (lower.includes('recibió la campaña') || lower.includes('delivered')) {
            if (email) sentEmails.add(email);
            deliveredEvents.push({ email, date, raw: text });
        } else if (lower.includes('abierto la campaña') || lower.includes('opened')) {
            openEvents.push({ email, date, raw: text });
        } else if (lower.includes('clic en un enlace') || lower.includes('clicked')) {
            clickEvents.push({ email, date, raw: text });
        } else if (lower.includes('rebote') || lower.includes('bounce') || lower.includes('bloqueo')) {
            bounceEvents.push({ email, date, raw: text });
        } else if (lower.includes('dio de baja') || lower.includes('unsub')) {
            unsubEvents.push({ email, date, raw: text });
        } else if (lower.includes('spam')) {
            spamEvents.push({ email, date, raw: text });
        } else if (lower.includes('enviados,')) {
            const m = text.match(/(\d+)\s+enviados,\s*(\d+)\s+pendientes/i);
            if (m) {
                logSentCount = Math.max(logSentCount, Number(m[1] || 0));
                logPendingCount = Number(m[2] || 0);
            }
        }
    });

    const uniqueDeliveredEmails = new Set(deliveredEvents.map(e => e.email).filter(Boolean));
    const uniqueOpenEmails = new Set(openEvents.map(e => e.email).filter(Boolean));
    const uniqueClickEmails = new Set(clickEvents.map(e => e.email).filter(Boolean));

    return {
        sentEmails,
        sentEvents,
        failedEvents,
        deliveredEvents,
        deliveredCount: deliveredEvents.length,
        uniqueDeliveredCount: uniqueDeliveredEmails.size,
        openEvents,
        opensCount: openEvents.length,
        uniqueOpensCount: uniqueOpenEmails.size,
        clickEvents,
        clicksCount: clickEvents.length,
        uniqueClicksCount: uniqueClickEmails.size,
        bounceEvents,
        unsubEvents,
        spamEvents,
        logSentCount,
        logPendingCount
    };
}

function getScheduleAudienceProgress(sch = {}) {
    if (sch && sch.recipientReport && typeof sch.recipientReport === 'object') {
        const rep = sch.recipientReport;
        const total = Number(rep.total || 0);
        const sent = Number(rep.sentCount || 0);
        const pending = Number(rep.pendingCount || 0);
        const pct = Number(rep.pct ?? (total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0));
        return { total, sent, pending, pct, logInfo: null, stats: sch.stats || null };
    }

    if (sch && sch.stats && typeof sch.stats === 'object') {
        const st = sch.stats;
        const total = Number(st.total || 0);
        const sent = Number(st.sentCount || 0);
        const pending = Number(st.pendingCount || 0);
        const pct = Number(st.pct ?? (total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0));
        return { total, sent, pending, pct, logInfo: null, stats: st };
    }

    const allSchedules = getSchedule({ includeDeleted: true });
    if (typeof buildScheduleRecipientReport === 'function') {
        const rep = buildScheduleRecipientReport(sch, APP_STATE.records.contacts || [], allSchedules);
        return {
            total: rep.total,
            sent: rep.sentCount,
            pending: rep.pendingCount,
            pct: rep.pct,
            logInfo: null,
            stats: null
        };
    }

    return { total: 0, sent: 0, pending: 0, pct: 0, logInfo: null, stats: null };
}

function syncBatchLimitWithRemaining(force = false) {
    const batchInput = document.getElementById('scheduleBatchLimitInput');
    if (!batchInput) return;
    const { dailyLimit, remaining } = getDailyQuotaFrontendSummary();
    if (dailyLimit <= 0 || !Number.isFinite(remaining)) return;
    const targetVal = String(Math.max(0, Math.floor(remaining)));
    if (force || document.activeElement !== batchInput) {
        batchInput.value = targetVal;
    }
}

function extractDailyLimitValue(res) {
    const candidates = [
        res?.dailyLimit,
        res?.limitValue,
        res?.LimitValue,
        res?.value,
        res?.limit,
        res?.item?.limitValue,
        res?.item?.dailyLimit,
        res?.data?.dailyLimit,
        res?.data?.limitValue,
        res?.settings?.limitValue,
        res?.settings?.dailyLimit
    ];
    for (const raw of candidates) {
        if (raw === undefined || raw === null || raw === '') continue;
        const num = Number(raw);
        if (Number.isFinite(num) && num >= 0) return Math.floor(num);
    }
    return null;
}

function getDateKeyInZone(rawDate, timeZone) {
    if (!rawDate) return '';
    const dt = new Date(rawDate);
    if (Number.isNaN(dt.getTime())) return '';
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(dt);
        const y = parts.find(p => p.type === 'year')?.value;
        const m = parts.find(p => p.type === 'month')?.value;
        const d = parts.find(p => p.type === 'day')?.value;
        return y && m && d ? `${y}-${m}-${d}` : '';
    } catch (_) {
        return '';
    }
}

async function loadDailyEmailLimitSetting() {
    const cacheKey = 'mailgrid_daily_email_limit';
    const overrideKey = 'mailgrid_daily_email_limit_override';
    const cachedRaw = Number(localStorage.getItem(cacheKey));
    const hasCached = Number.isFinite(cachedRaw) && cachedRaw >= 0;

    let localOverride = null;
    try {
        const parsed = JSON.parse(localStorage.getItem(overrideKey) || 'null');
        if (parsed && Number.isFinite(Number(parsed.value)) && Number(parsed.value) >= 0) {
            localOverride = { value: Math.floor(Number(parsed.value)), ts: Number(parsed.ts || 0) };
        }
    } catch (_) {}

    const token = String(
        APP_STATE.token ||
        APP_STATE.sessionToken ||
        APP_STATE.authToken ||
        localStorage.getItem('sessionToken') ||
        localStorage.getItem('token') ||
        localStorage.getItem(APP_CONFIG?.sessionStorageKey || 'mailgrid_session_token') ||
        ''
    ).trim();

    const applyValue = val => {
        APP_STATE.dailyEmailLimit = Math.floor(val);
        localStorage.setItem(cacheKey, String(APP_STATE.dailyEmailLimit));
        const input = document.getElementById('globalDailyLimitInput');
        if (input && document.activeElement !== input) input.value = String(APP_STATE.dailyEmailLimit);
        updateDailyQuotaFrontendUI();
        syncBatchLimitWithRemaining(true);
    };

    if (!token) {
        applyValue(localOverride ? localOverride.value : (hasCached ? cachedRaw : (APP_STATE.dailyEmailLimit ?? 300)));
        return;
    }

    try {
        const res = await callBackend('api', {
            entity: 'systemSettings',
            action: 'getDailyLimit',
            payload: {}
        });
        const backendVal = extractDailyLimitValue(res);
        const backendValid = backendVal !== null;
        const overrideFresh = localOverride && (Date.now() - localOverride.ts) < 24 * 60 * 60 * 1000;

        if (overrideFresh && (!backendValid || backendVal !== localOverride.value)) {
            applyValue(localOverride.value);
            return;
        }

        if (backendValid) {
            if (localOverride && backendVal === localOverride.value) {
                localStorage.removeItem(overrideKey);
            }
            applyValue(backendVal);
        } else if (hasCached) {
            applyValue(cachedRaw);
        } else {
            applyValue(APP_STATE.dailyEmailLimit ?? 300);
        }
    } catch (err) {
        applyValue(localOverride ? localOverride.value : (hasCached ? cachedRaw : (APP_STATE.dailyEmailLimit ?? 300)));
    }
}



function getQuotaMode() {
    const mode = String(APP_STATE.quotaMode || localStorage.getItem('mailgrid_quota_mode') || 'monthly').toLowerCase();
    return mode === 'daily' ? 'daily' : 'monthly';
}

function setQuotaMode(mode) {
    APP_STATE.quotaMode = mode === 'daily' ? 'daily' : 'monthly';
    localStorage.setItem('mailgrid_quota_mode', APP_STATE.quotaMode);
}

function getLocalSentInPeriodCount(mode = getQuotaMode()) {
    const now = new Date();
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Tijuana';
    const isMonthly = mode === 'monthly';

    const getPeriodKey = rawDate => {
        if (!rawDate) return '';
        const dt = new Date(rawDate);
        if (Number.isNaN(dt.getTime())) return '';
        const key = getDateKeyInZone(dt, localZone) || getDateKeyInZone(dt, 'America/Tijuana');
        return isMonthly ? key.slice(0, 7) : key;
    };

    const targetLocal = isMonthly
        ? (getDateKeyInZone(now, localZone) || '').slice(0, 7)
        : getDateKeyInZone(now, localZone);
    const targetTj = isMonthly
        ? (getDateKeyInZone(now, 'America/Tijuana') || '').slice(0, 7)
        : getDateKeyInZone(now, 'America/Tijuana');

    const seenKeys = new Set();
    let total = 0;

    const matchesPeriod = rawDate => {
        const k = getPeriodKey(rawDate);
        return (targetLocal && k === targetLocal) || (targetTj && k === targetTj);
    };

    const parseLogs = raw => {
        if (typeof raw === 'string') {
            try {
                return JSON.parse(raw || '[]');
            } catch (_) {
                return [];
            }
        }
        return Array.isArray(raw) ? raw : [];
    };

    const addFromLogs = (logs, sourceId, fallbackDate = '') => {
        const list = Array.isArray(logs) ? logs : [];
        list.forEach((entry, idx) => {
            if (!entry || typeof entry !== 'object') return;
            const status = String(entry.status || 'sent').trim().toLowerCase();
            if (status && !['sent', 'delivered'].includes(status)) return;
            const rawDate = entry.sentAt || entry.date || entry.timestamp || entry.createdAt || fallbackDate || '';
            if (!matchesPeriod(rawDate)) return;
            const count = Number(entry.count ?? entry.sentCount ?? entry.totalSent ?? 1);
            const cleanCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;
            const key = String(entry.batchId || entry.logId || entry._id || `${sourceId}:${entry.email || ''}:${rawDate}:${idx}`);
            if (seenKeys.has(key)) return;
            seenKeys.add(key);
            total += cleanCount;
        });
    };

    const allSchedules = getSchedule({ includeDeleted: true, skipActiveOverlap: false });
    allSchedules.forEach((sch, i) => {
        const fallback = sch?.__isDeleted ? (sch?.deletedAt || sch?.scheduledAt || '') : (sch?.scheduledAt || '');
        addFromLogs(parseLogs(sch?.sentLogs), sch?._id || sch?.originalScheduleId || `sch_${i}`, fallback);
    });

    const campaignLogs = Array.isArray(APP_STATE.wixCampaignLogs)
        ? APP_STATE.wixCampaignLogs
        : (Array.isArray(APP_STATE.records?.sentCampaignLogs) ? APP_STATE.records.sentCampaignLogs : []);
    campaignLogs.forEach((batch, i) => {
        if (!batch) return;
        const recipients = parseLogs(batch.recipientLogs);
        if (recipients.length) {
            addFromLogs(recipients, batch?._id || `batch_${i}`, batch?.sentAt || '');
        } else if (Number(batch.sentCount || 0) > 0) {
            addFromLogs([{
                sentAt: batch.sentAt,
                count: Number(batch.sentCount || 0)
            }], batch?._id || `batch_sum_${i}`, batch?.sentAt || '');
        }
    });

    return total;
}

function getDailyQuotaFrontendSummary() {
    const mode = getQuotaMode();
    const isMonthly = mode === 'monthly';
    const rawLimit = isMonthly
        ? Number(document.getElementById('globalMonthlyLimitInput')?.value ?? APP_STATE.monthlyEmailLimit ?? 9000)
        : Number(document.getElementById('globalDailyLimitInput')?.value ?? APP_STATE.dailyEmailLimit ?? 300);
    const limit = Number.isFinite(rawLimit) && rawLimit >= 0 ? Math.floor(rawLimit) : (isMonthly ? 9000 : 300);
    const sent = getLocalSentInPeriodCount(mode);
    const remaining = limit > 0 ? Math.max(0, limit - sent) : Infinity;
    return { mode, isMonthly, dailyLimit: limit, monthlyLimit: limit, sentToday: sent, sentInPeriod: sent, remaining };
}

async function loadQuotaLimitSettings() {
    const mode = getQuotaMode();
    const cacheKey = mode === 'monthly' ? 'mailgrid_monthly_email_limit' : 'mailgrid_daily_email_limit';
    const cachedRaw = Number(localStorage.getItem(cacheKey));
    const hasCached = Number.isFinite(cachedRaw) && cachedRaw >= 0;

    const applyValue = val => {
        if (mode === 'monthly') {
            APP_STATE.monthlyEmailLimit = Math.floor(val);
            localStorage.setItem('mailgrid_monthly_email_limit', String(APP_STATE.monthlyEmailLimit));
            const input = document.getElementById('globalMonthlyLimitInput');
            if (input && document.activeElement !== input) input.value = String(APP_STATE.monthlyEmailLimit);
        } else {
            APP_STATE.dailyEmailLimit = Math.floor(val);
            localStorage.setItem('mailgrid_daily_email_limit', String(APP_STATE.dailyEmailLimit));
            const input = document.getElementById('globalDailyLimitInput');
            if (input && document.activeElement !== input) input.value = String(APP_STATE.dailyEmailLimit);
        }
        updateDailyQuotaFrontendUI();
        syncBatchLimitWithRemaining(true);
    };

    try {
        const res = await callBackend('api', {
            entity: 'systemSettings',
            action: mode === 'monthly' ? 'getMonthlyLimit' : 'getDailyLimit',
            payload: {}
        });
        const backendVal = extractDailyLimitValue(res);
        if (backendVal !== null) {
            applyValue(backendVal);
            return;
        }
    } catch (_) {}

    applyValue(hasCached ? cachedRaw : (mode === 'monthly' ? (APP_STATE.monthlyEmailLimit ?? 9000) : (APP_STATE.dailyEmailLimit ?? 300)));
}

async function saveDailyEmailLimitSetting() {
    const mode = getQuotaMode();
    const isMonthly = mode === 'monthly';
    const input = document.getElementById(isMonthly ? 'globalMonthlyLimitInput' : 'globalDailyLimitInput');
    const raw = Number(input?.value);
    const cleanVal = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : (isMonthly ? 9000 : 300);
    try {
        const res = await callBackend('api', {
            entity: 'systemSettings',
            action: isMonthly ? 'setMonthlyLimit' : 'setDailyLimit',
            payload: isMonthly
                ? { monthlyLimit: cleanVal, limitValue: cleanVal }
                : { dailyLimit: cleanVal, limitValue: cleanVal }
        });
        const backendSaved = extractDailyLimitValue(res);
        const savedLimit = backendSaved !== null ? backendSaved : cleanVal;
        if (isMonthly) {
            APP_STATE.monthlyEmailLimit = savedLimit;
            localStorage.setItem('mailgrid_monthly_email_limit', String(savedLimit));
        } else {
            APP_STATE.dailyEmailLimit = savedLimit;
            localStorage.setItem('mailgrid_daily_email_limit', String(savedLimit));
        }
        if (input) input.value = String(savedLimit);
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        if (batchInput) batchInput.value = String(savedLimit);
        updateDailyQuotaFrontendUI();
        notifyStatus(`Límite ${isMonthly ? 'mensual' : 'diario'} guardado: ${savedLimit === 0 ? 'Ilimitado' : savedLimit}`);
    } catch (err) {
        notifyStatus('ERROR');
    }
}

function updateDailyQuotaFrontendUI() {
    const { isMonthly, dailyLimit, sentInPeriod, remaining } = getDailyQuotaFrontendSummary();
    const remEl = document.getElementById('dailyLimitRemainingLabel');
    const modeLabelEl = document.getElementById('quotaModeLabel');
    const toggleBtn = document.getElementById('quotaModeToggleBtn');

    if (modeLabelEl) modeLabelEl.textContent = isMonthly ? 'Limite mensual' : 'Limite diario';
    if (toggleBtn) toggleBtn.textContent = isMonthly ? 'Mes' : 'Día';
    if (remEl) {
        remEl.textContent = dailyLimit > 0 ? `${remaining}/` : '∞/';
        remEl.title = `Enviados en el ${isMonthly ? 'mes' : 'día'}: ${sentInPeriod} · Restantes: ${dailyLimit > 0 ? remaining : 'ilimitado'}`;
    }

    const activeInputId = isMonthly ? 'globalMonthlyLimitInput' : 'globalDailyLimitInput';
    const input = document.getElementById(activeInputId);
    if (input && document.activeElement !== input) {
        input.value = String(dailyLimit);
    }

    syncBatchLimitWithRemaining(false);

    const batchInput = document.getElementById('scheduleBatchLimitInput');
    const warnEl = document.getElementById('scheduleBatchQuotaWarning');
    if (!batchInput || !warnEl) return;

    const batchVal = Number(batchInput.value);
    if (!Number.isFinite(batchVal) || batchVal <= 0 || dailyLimit <= 0) {
        warnEl.textContent = '';
        warnEl.classList.add('hidden-view');
        return;
    }

    const cleanBatch = Math.floor(batchVal);
    if (cleanBatch > remaining) {
        const overflow = cleanBatch - remaining;
        warnEl.textContent = `Solo se enviarán ${remaining} en este ${isMonthly ? 'mes' : 'día'}; ${overflow} pasarán al siguiente momento disponible.`;
        warnEl.classList.remove('hidden-view');
    } else {
        warnEl.textContent = '';
        warnEl.classList.add('hidden-view');
    }
}


const SCHEDULE_FIELD_HELP = {
    name: {
        title: 'Nombre del schedule',
        summary: 'Etiqueta para identificar este envío en el calendario y en los registros. Si lo dejas vacío, se asigna uno automático.',
        effect: 'Te ayuda a ubicarlo rápido al revisar el historial.',
        demoType: 'name'
    },
    categories: {
        title: 'Categorías destino',
        summary: 'Filtra qué contactos activos recibirán el correo. Los bloqueados e inactivos nunca entran.',
        effect: 'Solo se consideran los contactos que coincidan con las categorías elegidas.',
        demoType: 'categories'
    },
    days: {
        title: 'Días de la semana',
        summary: 'Elige el día base de la semana seleccionada. Si queda lote pendiente, pasa al día siguiente.',
        effect: 'Define cuándo toca el envío y reubica lo que no alcanzó a salir.',
        demoType: 'days'
    },
    batch: {
        title: 'Límite por lote',
        summary: 'Tope máximo de correos para este envío en una tanda. También respeta el límite diario global.',
        effect: 'Evita exceder tu cupo disponible en un solo turno.',
        demoType: 'batch'
    },
    campaign: {
        title: 'Campaña',
        summary: 'Plantilla y asunto que se enviarán. El remitente sale de la empresa seleccionada.',
        effect: 'Prepara el contenido y el enlace de baja para cada destinatario.',
        demoType: 'campaign'
    },
    hours: {
        title: 'Horas del día',
        summary: 'Hora exacta en que el envío queda listo para salir.',
        effect: 'Respeta la franja elegida y conserva la hora si el pendiente pasa de día.',
        demoType: 'hours'
    }
};

function closeScheduleFieldHelpModal() {
    const existing = document.getElementById('scheduleFieldHelpModal');
    if (existing) existing.remove();
    document.removeEventListener('pointerdown', handleScheduleHelpOutsideClick, true);
    document.removeEventListener('keydown', handleScheduleHelpEscKey);
}

function handleScheduleHelpOutsideClick(ev) {
    const modal = document.getElementById('scheduleFieldHelpModal');
    if (!modal) return;
    if (ev.target.closest('#scheduleFieldHelpModal') || ev.target.closest('.schedule-help-btn')) return;
    closeScheduleFieldHelpModal();
}

function handleScheduleHelpEscKey(ev) {
    if (ev.key === 'Escape') closeScheduleFieldHelpModal();
}

function buildScheduleHelpDemo(type) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;padding:0.45rem;border-radius:6px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);';

    if (type === 'name') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">Lote Lunes · Promo SolarK</span>';
    } else if (type === 'categories') {
        wrap.innerHTML = '<div style="display:flex;gap:0.3rem;flex-wrap:wrap;"><span class="mono-tag" style="border-color:#34d399;color:#34d399;">Clientes</span><span class="mono-tag" style="opacity:0.45;">Bloqueados (excluido)</span></div>';
    } else if (type === 'days') {
        wrap.innerHTML = '<div style="display:flex;gap:0.25rem;"><button type="button" class="grid-cell-btn is-picked" style="padding:0.15rem 0.35rem;pointer-events:none;">L</button><button type="button" class="grid-cell-btn" style="padding:0.15rem 0.35rem;pointer-events:none;">M</button><button type="button" class="grid-cell-btn" style="padding:0.15rem 0.35rem;pointer-events:none;">+1d</button></div>';
    } else if (type === 'batch') {
        wrap.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:0.7rem;" class="mono-tag"><span>Lote: 100</span><span>Diario: 300</span></div><div style="height:6px;border-radius:999px;background:rgba(148,163,184,0.2);overflow:hidden;"><div style="width:33%;height:100%;background:#34d399;"></div></div>';
    } else if (type === 'campaign') {
        wrap.innerHTML = '<div style="display:flex;align-items:center;gap:0.35rem;"><span class="company-dot" style="--company-color:#ffce03;"></span><span class="mono-tag">Asunto + HTML</span></div>';
    } else {
        wrap.innerHTML = '<div style="display:flex;gap:0.25rem;"><button type="button" class="grid-cell-btn is-picked" style="padding:0.15rem 0.35rem;pointer-events:none;">9:00am</button><button type="button" class="grid-cell-btn" style="padding:0.15rem 0.35rem;pointer-events:none;">PM</button></div>';
    }
    return wrap;
}

function openScheduleFieldHelpModal(key, anchorBtn) {
    const info = SCHEDULE_FIELD_HELP[key];
    if (!info || !anchorBtn) return;

    const prevKey = document.getElementById('scheduleFieldHelpModal')?.dataset.helpKey;
    closeScheduleFieldHelpModal();
    if (prevKey === key) return;

    const modal = document.createElement('div');
    modal.id = 'scheduleFieldHelpModal';
    modal.dataset.helpKey = key;
    modal.style.cssText = 'position:fixed;z-index:2147483647;width:270px;max-width:calc(100vw - 16px);padding:0.65rem 0.72rem;border-radius:8px;background:#0b111a;border:1px solid rgba(148,163,184,0.38);box-shadow:0 14px 32px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:0.42rem;';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.4rem;';

    const title = document.createElement('strong');
    title.textContent = info.title;
    title.style.cssText = 'font-size:0.82rem;color:var(--text-main);';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-danger-sm';
    closeBtn.setAttribute('aria-label', 'Cerrar ayuda');
    closeBtn.style.cssText = 'padding:0.12rem 0.35rem;font-size:0.72rem;';
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    closeBtn.addEventListener('click', closeScheduleFieldHelpModal);

    head.appendChild(title);
    head.appendChild(closeBtn);

    const p1 = document.createElement('p');
    p1.textContent = info.summary;
    p1.style.cssText = 'margin:0;font-size:0.74rem;line-height:1.35;color:var(--text-main);';

    const p2 = document.createElement('p');
    p2.textContent = info.effect;
    p2.style.cssText = 'margin:0;font-size:0.7rem;line-height:1.3;color:var(--text-muted);';

    modal.appendChild(head);
    modal.appendChild(p1);
    modal.appendChild(buildScheduleHelpDemo(info.demoType));
    modal.appendChild(p2);

    document.body.appendChild(modal);

    const rect = anchorBtn.getBoundingClientRect();
    const mRect = modal.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - mRect.width - 8));
    const top = Math.max(8, Math.min(rect.top, window.innerHeight - mRect.height - 8));
    modal.style.left = `${Math.round(left)}px`;
    modal.style.top = `${Math.round(top)}px`;

    requestAnimationFrame(() => {
        document.addEventListener('pointerdown', handleScheduleHelpOutsideClick, true);
        document.addEventListener('keydown', handleScheduleHelpEscKey);
    });
}

function createScheduleHelpButton(key, labelText) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'schedule-help-btn';
    btn.dataset.helpKey = key;
    btn.setAttribute('aria-label', `Información sobre ${labelText}`);
    btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--text-muted);cursor:pointer;flex-shrink:0;';

    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-circle-info';
    icon.style.pointerEvents = 'auto';
    btn.appendChild(icon);

    btn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const rect = icon.getBoundingClientRect();
        const insideIcon =
            ev.clientX >= rect.left &&
            ev.clientX <= rect.right &&
            ev.clientY >= rect.top &&
            ev.clientY <= rect.bottom;
        if (!insideIcon) return;
        openScheduleFieldHelpModal(key, icon);
    });
    return btn;
}

function attachScheduleFieldHelpIcons() {
    const pairs = [
        { key: 'name', label: document.querySelector('#scheduleNameFieldWrap > label') },
        { key: 'categories', label: document.getElementById('scheduleCategoryChips')?.closest('.compact-field')?.querySelector(':scope > label') },
        { key: 'days', label: document.getElementById('scheduleDayGrid')?.closest('.compact-field, .schedule-days-pane')?.querySelector(':scope > label') },
        { key: 'batch', label: document.querySelector('#scheduleBatchControlsRow label[for="scheduleBatchLimitInput"]') },
        { key: 'campaign', label: document.getElementById('scheduleCampaignGrid')?.closest('.compact-field')?.querySelector(':scope > label') },
        { key: 'hours', label: document.getElementById('scheduleHourGrid')?.closest('.compact-field')?.querySelector(':scope > label') }
    ];

    pairs.forEach(({ key, label }) => {
        if (!label || label.querySelector('.schedule-help-btn')) return;
        const text = String(label.textContent || '').trim();
        label.style.display = 'inline-flex';
        label.style.alignItems = 'center';
        label.style.justifyContent = 'flex-start';
        label.style.gap = '0.3rem';
        label.style.width = 'auto';
        label.appendChild(createScheduleHelpButton(key, text));
    });
}

function ensureScheduleBatchControls() {
    const mode = getQuotaMode();
    const isMonthly = mode === 'monthly';
    const defaultLimit = String(isMonthly ? (APP_STATE.monthlyEmailLimit ?? 9000) : (APP_STATE.dailyEmailLimit ?? 300));
    const panel = document.querySelector('#section-schedules .compact-panel');

    document.getElementById('scheduleRecurringTotalBox')?.remove();

    const dailyBoxHtml = `
        <div id="scheduleTopDailyLimitBox" style="display:inline-flex;align-items:center;gap:0.2rem;max-width:230px;margin-left:auto;">
            <span id="quotaModeLabel" class="mono-tag" style="white-space:nowrap;font-size:0.65rem;margin-right:0.2rem;">${isMonthly ? 'Limite mensual' : 'Limite diario'}</span>
            <button type="button" id="quotaModeToggleBtn" class="btn-teal btn-sm" style="padding:0.1rem 0.35rem;font-size:0.65rem;">${isMonthly ? 'Mes' : 'Día'}</button>
            <span id="dailyLimitRemainingLabel" class="mono-tag" style="font-size:0.74rem;color:var(--text-muted);line-height:1;">${defaultLimit}/</span>
            <input type="number" id="${isMonthly ? 'globalMonthlyLimitInput' : 'globalDailyLimitInput'}" class="grid-input" min="0" step="50" value="${defaultLimit}" style="width:64px;padding:0.15rem 0.1rem;font-size:0.74rem;background:transparent;border:none;box-shadow:none;color:var(--text-muted);">
        </div>
    `;

    if (panel && !document.getElementById('scheduleTopDailyLimitBox')) {
        const tempWrap = document.createElement('div');
        tempWrap.innerHTML = dailyBoxHtml.trim();
        const dailyBox = tempWrap.firstElementChild;
        const recurringEl = Array.from(panel.querySelectorAll('*')).find(el =>
            String(el.textContent || '').trim().toUpperCase() === 'RECURRING WEEK'
        );
        if (recurringEl) {
            recurringEl.replaceWith(dailyBox);
        } else {
            const headerRow = panel.querySelector('.compact-panel-header, .panel-header, h2, h3');
            if (headerRow) headerRow.appendChild(dailyBox);
        }

        const topLimitInput = document.getElementById(isMonthly ? 'globalMonthlyLimitInput' : 'globalDailyLimitInput');
        if (topLimitInput) {
            topLimitInput.addEventListener('change', saveDailyEmailLimitSetting);
            topLimitInput.addEventListener('blur', saveDailyEmailLimitSetting);
            topLimitInput.addEventListener('input', updateDailyQuotaFrontendUI);
        }

        document.getElementById('quotaModeToggleBtn')?.addEventListener('click', async () => {
            setQuotaMode(getQuotaMode() === 'monthly' ? 'daily' : 'monthly');
            document.getElementById('scheduleTopDailyLimitBox')?.remove();
            ensureScheduleBatchControls();
            await loadQuotaLimitSettings();
        });
    }

    const sideTarget =
        document.getElementById('scheduleDayGrid')?.closest('.schedule-days-pane') ||
        document.getElementById('scheduleCategoryChips')?.closest('div') ||
        panel;

    if (sideTarget && !document.getElementById('scheduleBatchControlsRow')) {
        const row = document.createElement('div');
        row.id = 'scheduleBatchControlsRow';
        row.className = 'compact-field';
        row.style.cssText = 'display:grid;grid-template-columns:max-content;gap:0.35rem;align-items:end;margin:0.55rem 0;';
        row.innerHTML = `
            <div style="width:140px;">
                <label for="scheduleBatchLimitInput">Límite por lote</label>
                <input type="number" id="scheduleBatchLimitInput" class="grid-input" min="0" step="10" value="${defaultLimit}" placeholder="300" style="width:100%;">
            </div>
            <div id="scheduleBatchQuotaWarning" class="mono-tag hidden-view" style="grid-column:1 / -1;color:#fde68a;font-size:0.7rem;"></div>
        `;
        const hourWrap = document.getElementById('scheduleHourGrid')?.closest('.hours-ampm-row') || document.getElementById('scheduleHourGrid');
        if (hourWrap && hourWrap.parentElement === sideTarget) {
            sideTarget.insertBefore(row, hourWrap);
        } else {
            sideTarget.appendChild(row);
        }

        const batchInput = document.getElementById('scheduleBatchLimitInput');
        if (batchInput) {
            batchInput.addEventListener('input', updateDailyQuotaFrontendUI);
            batchInput.addEventListener('change', updateDailyQuotaFrontendUI);
        }
    }

    attachScheduleFieldHelpIcons();
    updateDailyQuotaFrontendUI();
}

function computeCampaignProgressStats(matchedContacts = [], sentLogs = []) {
    const total = Array.isArray(matchedContacts) ? matchedContacts.length : 0;
    const sentSet = new Set(
        (Array.isArray(sentLogs) ? sentLogs : [])
            .filter(l => !l.status || ['sent', 'delivered'].includes(String(l.status).toLowerCase()))
            .map(l => String(l.email || '').trim().toLowerCase())
            .filter(Boolean)
    );
    let sentCount = 0;
    matchedContacts.forEach(c => {
        const em = String(c.email || '').trim().toLowerCase();
        if (em && sentSet.has(em)) sentCount++;
    });
    const pendingCount = Math.max(0, total - sentCount);
    const pct = total > 0 ? Math.min(100, Math.round((sentCount / total) * 100)) : 0;
    return { total, sentCount, pendingCount, pct };
}

function updateClockHandsVisual(clockBox) {
    if (!clockBox) return;
    const target = getActiveClockTarget();
    const hourDeg = ((target.hour12 % 12) / 12) * 360;
    const minDeg = 0;

    const dial = clockBox.querySelector('.schedule-large-clock-dial');
    const radius = dial ? dial.clientWidth / 2 : 92;
    const hourLen = Math.max(28, Math.round(radius * 0.56));
    const minLen = Math.max(40, Math.round(radius * 0.78));

    const hourHand = clockBox.querySelector('.schedule-large-hour-hand');
    const minHand = clockBox.querySelector('.schedule-large-min-hand');
    const readout = clockBox.querySelector('.schedule-large-clock-readout');

    if (hourHand) {
        hourHand.style.height = `${hourLen}px`;
        hourHand.style.width = '3px';
        hourHand.style.transform = `translate(-50%, -100%) rotate(${hourDeg}deg)`;
    }
    if (minHand) {
        minHand.style.height = `${minLen}px`;
        minHand.style.width = '2px';
        minHand.style.transform = `translate(-50%, -100%) rotate(${minDeg}deg)`;
    }
    if (readout) {
        readout.textContent = `${target.hour12}:00 ${target.period}`;
    }

    clockBox.querySelectorAll('.schedule-clock-num').forEach(btn => {
        const hVal = Number(btn.dataset.hour12);
        const key = getScheduleHourKey(hVal, target.period);
        btn.classList.toggle('is-picked', APP_STATE.pickedScheduleHours.has(key));
        btn.classList.toggle('is-hovered', hVal === target.hour12);
    });
}

function isSameCalendarDate(a, b) {
    if (!(a instanceof Date) || !(b instanceof Date)) return false;
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function getScheduleCreationTime(sch = {}) {
    const rawCreated = sch._createdDate || sch.createdAt || sch.createdDate;
    const createdMs = rawCreated ? new Date(rawCreated).getTime() : NaN;
    if (!Number.isNaN(createdMs)) return createdMs;
    const schedMs = sch.scheduledAt ? new Date(sch.scheduledAt).getTime() : NaN;
    return Number.isNaN(schedMs) ? 0 : schedMs;
}

function ensureTodayScheduleDaySelected() {
    if (APP_STATE.hasUserTouchedScheduleDays) return;
    if (APP_STATE.pickedScheduleDays && APP_STATE.pickedScheduleDays.size > 0) return;
    const todayCode = new Date().getDay();
    APP_STATE.pickedScheduleDays = new Set([todayCode]);
}

function createLargeScheduleClockElement() {
    const clockBox = document.createElement('div');
    clockBox.id = 'scheduleLargeClockBox';
    clockBox.className = 'schedule-large-clock-box';

    const dial = document.createElement('div');
    dial.className = 'schedule-large-clock-dial';

    for (let h = 1; h <= 12; h++) {
        const angleDeg = (h % 12) * 30;
        const rad = ((angleDeg - 90) * Math.PI) / 180;
        const radiusPct = 37;
        const xPct = 50 + Math.cos(rad) * radiusPct;
        const yPct = 50 + Math.sin(rad) * radiusPct;

        const numBtn = document.createElement('button');
        numBtn.type = 'button';
        numBtn.className = 'schedule-clock-num';
        numBtn.dataset.hour12 = String(h);
        numBtn.style.left = `${xPct}%`;
        numBtn.style.top = `${yPct}%`;
        numBtn.textContent = String(h);

        numBtn.addEventListener('mouseenter', () => {
            const p = APP_STATE.schedulePeriod || 'AM';
            APP_STATE.hoverScheduleHour = { hour12: h, period: p, hour24: toHour24(h, p) };
            updateClockHandsVisual(clockBox);
        });

        numBtn.addEventListener('click', ev => {
            ev.preventDefault();
            ev.stopPropagation();
            const p = APP_STATE.schedulePeriod || 'AM';
            const snappedHour12 = Math.round(h);
            const key = getScheduleHourKey(snappedHour12, p);
            const mode = APP_STATE.pickedScheduleHours.has(key) ? 'remove' : 'add';
            togglePickedItem(APP_STATE.pickedScheduleHours, key, mode);
        });

        dial.appendChild(numBtn);
    }

    const hourHand = document.createElement('span');
    hourHand.className = 'schedule-large-hand schedule-large-hour-hand';

    const minHand = document.createElement('span');
    minHand.className = 'schedule-large-hand schedule-large-min-hand';

    const centerAnchor = document.createElement('div');
    centerAnchor.style.position = 'absolute';
    centerAnchor.style.inset = '0';
    centerAnchor.style.display = 'flex';
    centerAnchor.style.alignItems = 'center';
    centerAnchor.style.justifyContent = 'center';
    centerAnchor.style.pointerEvents = 'none';
    centerAnchor.style.zIndex = '4';

    const centerPill = document.createElement('div');
    centerPill.className = 'schedule-clock-center-pill';
    centerPill.style.pointerEvents = 'auto';
    centerPill.style.width = 'max-content';
    centerPill.style.display = 'inline-flex';
    centerPill.style.alignItems = 'center';
    centerPill.style.justifyContent = 'center';
    centerPill.style.gap = '2px';
    centerPill.style.padding = '2px';
    centerPill.style.margin = '0';
    centerPill.style.borderRadius = '7px';
    centerPill.style.background = 'rgba(10, 15, 22, 0.94)';
    centerPill.style.border = '1px solid rgba(148, 163, 184, 0.25)';

    const amBtn = document.createElement('button');
    amBtn.type = 'button';
    amBtn.dataset.periodBtn = 'AM';
    amBtn.textContent = 'AM';
    amBtn.style.padding = '2px 6px';
    amBtn.style.margin = '0';
    amBtn.style.borderRadius = '5px';
    amBtn.style.border = 'none';
    amBtn.style.fontSize = '0.62rem';
    amBtn.style.fontWeight = '700';
    amBtn.style.lineHeight = '1.1';
    amBtn.style.cursor = 'pointer';

    const pmBtn = document.createElement('button');
    pmBtn.type = 'button';
    pmBtn.dataset.periodBtn = 'PM';
    pmBtn.textContent = 'PM';
    pmBtn.style.padding = '2px 6px';
    pmBtn.style.margin = '0';
    pmBtn.style.borderRadius = '5px';
    pmBtn.style.border = 'none';
    pmBtn.style.fontSize = '0.62rem';
    pmBtn.style.fontWeight = '700';
    pmBtn.style.lineHeight = '1.1';
    pmBtn.style.cursor = 'pointer';

    const syncCenterPillState = () => {
        const activeP = APP_STATE.schedulePeriod || 'AM';
        const isAm = activeP === 'AM';
        amBtn.style.background = isAm ? '#e2e8f0' : 'transparent';
        amBtn.style.color = isAm ? '#090d14' : '#94a3b8';
        pmBtn.style.background = !isAm ? '#e2e8f0' : 'transparent';
        pmBtn.style.color = !isAm ? '#090d14' : '#94a3b8';
    };

    amBtn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        setSchedulePeriod('AM');
        syncCenterPillState();
    });

    pmBtn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        setSchedulePeriod('PM');
        syncCenterPillState();
    });

    centerPill.appendChild(amBtn);
    centerPill.appendChild(pmBtn);
    centerAnchor.appendChild(centerPill);
    syncCenterPillState();

    dial.appendChild(hourHand);
    dial.appendChild(minHand);
    dial.appendChild(centerAnchor);

    dial.addEventListener('mousemove', ev => {
        if (ev.target.closest('.schedule-clock-center-pill')) return;
        const rect = dial.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = ev.clientX - cx;
        const dy = ev.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) return;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        if (deg < 0) deg += 360;
        const snappedSlot = Math.round(deg / 30) % 12;
        const snappedHour12 = snappedSlot === 0 ? 12 : snappedSlot;
        const p = APP_STATE.schedulePeriod || 'AM';
        APP_STATE.hoverScheduleHour = {
            hour12: snappedHour12,
            period: p,
            hour24: toHour24(snappedHour12, p)
        };
        updateClockHandsVisual(clockBox);
    });

    dial.addEventListener('mouseleave', () => {
        APP_STATE.hoverScheduleHour = null;
        updateClockHandsVisual(clockBox);
    });

    dial.addEventListener('click', ev => {
        if (ev.target.closest('.schedule-clock-num') || ev.target.closest('.schedule-clock-center-pill')) return;
        const rect = dial.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = ev.clientX - cx;
        const dy = ev.clientY - cy;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        if (deg < 0) deg += 360;
        const snappedSlot = Math.round(deg / 30) % 12;
        const snappedHour12 = snappedSlot === 0 ? 12 : snappedSlot;
        const p = APP_STATE.schedulePeriod || 'AM';
        const key = getScheduleHourKey(snappedHour12, p);
        const mode = APP_STATE.pickedScheduleHours.has(key) ? 'remove' : 'add';
        togglePickedItem(APP_STATE.pickedScheduleHours, key, mode);
    });

    const readout = document.createElement('div');
    readout.className = 'schedule-large-clock-readout';

    clockBox.appendChild(dial);
    clockBox.appendChild(readout);
    return clockBox;
}

function syncHoursClockAndPeriodLayout(hourWrap) {
    const hoursRow = hourWrap?.closest('.hours-ampm-row');
    if (!hoursRow) return;

    const periodToggle = hoursRow.querySelector('.period-toggle-vertical');
    if (periodToggle) {
        periodToggle.style.display = 'none';
    }

    let clockBox = document.getElementById('scheduleLargeClockBox');
    if (!clockBox) {
        clockBox = createLargeScheduleClockElement();
    }

    const activeP = APP_STATE.schedulePeriod || 'AM';
    const isAm = activeP === 'AM';
    const amBtn = clockBox.querySelector('[data-period-btn="AM"]');
    const pmBtn = clockBox.querySelector('[data-period-btn="PM"]');
    if (amBtn && pmBtn) {
        amBtn.style.background = isAm ? '#e2e8f0' : 'transparent';
        amBtn.style.color = isAm ? '#090d14' : '#94a3b8';
        pmBtn.style.background = !isAm ? '#e2e8f0' : 'transparent';
        pmBtn.style.color = !isAm ? '#090d14' : '#94a3b8';
    }

    const dialSize = 184;
    const dial = clockBox.querySelector('.schedule-large-clock-dial');
    if (dial) {
        dial.style.width = `${dialSize}px`;
        dial.style.height = `${dialSize}px`;
    }

    const hoursField = hoursRow.closest('.compact-field');
    const hoursLabel = hoursField?.querySelector('label');
    if (hoursLabel) {
        hoursLabel.style.display = 'block';
        hoursLabel.style.width = `${dialSize}px`;
        hoursLabel.style.textAlign = 'center';
    }

    hoursRow.style.display = 'grid';
    hoursRow.style.gridTemplateColumns = `${dialSize}px minmax(0, 1fr)`;
    hoursRow.style.alignItems = 'center';
    hoursRow.style.justifyItems = 'start';
    hoursRow.style.gap = '0.9rem';
    hoursRow.style.width = '100%';

    if (clockBox.parentElement !== hoursRow || hoursRow.firstElementChild !== clockBox) {
        hoursRow.prepend(clockBox);
    }

    hourWrap.style.display = 'grid';
    hourWrap.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    hourWrap.style.gap = '0.32rem';
    hourWrap.style.width = '100%';
    hourWrap.style.maxWidth = '245px';
    hourWrap.style.minWidth = '0';

    updateClockHandsVisual(clockBox);
}

function relocateScheduleActionsBelowDays(dayWrap) {
    const daysPane = dayWrap?.closest('.schedule-days-pane');
    const panel = document.querySelector('#section-schedules .compact-panel');
    const actionsRow = panel?.querySelector('.compact-actions');
    if (!daysPane || !actionsRow) return;

    const targetParent = document.getElementById('scheduleLeftCol') || daysPane;
    actionsRow.style.cssText = 'display:flex;flex-wrap:nowrap;align-items:center;gap:0.5rem;margin-top:auto;padding-top:0.45rem;width:100%;';

    const saveBtn = document.getElementById('saveScheduleButton');
    const resetBtn = document.getElementById('resetScheduleButton');
    if (saveBtn) {
        saveBtn.style.flex = '1 1 auto';
        saveBtn.style.minHeight = '40px';
        saveBtn.style.fontWeight = '700';
    }
    if (resetBtn) {
        resetBtn.style.flex = '0 0 auto';
        resetBtn.style.minHeight = '40px';
    }

    if (actionsRow.parentElement !== targetParent) {
        targetParent.appendChild(actionsRow);
    }
}

function positionCampaignHoverPreview(btn, previewEl) {
    const rect = btn.getBoundingClientRect();
    const previewWidth = 340;
    const previewHeight = 240;
    const gap = 12;
    let left = rect.right + gap;
    if (left + previewWidth > window.innerWidth - 14) {
        left = Math.max(14, rect.left - previewWidth - gap);
    }
    let top = rect.top - 8;
    if (top + previewHeight > window.innerHeight - 14) {
        top = Math.max(14, window.innerHeight - previewHeight - 14);
    }
    previewEl.style.left = `${left}px`;
    previewEl.style.top = `${top}px`;
}

function hideCampaignHoverPreview() {
    const existing = document.getElementById('scheduleCampaignHoverPreview');
    if (existing) existing.remove();
}

function showCampaignHoverPreview(btn, camp) {
    hideCampaignHoverPreview();
    const comp = getCompanyMeta(camp.company);
    const previewEl = document.createElement('div');
    previewEl.id = 'scheduleCampaignHoverPreview';
    previewEl.className = 'campaign-hover-preview';
    previewEl.style.setProperty('--camp-accent', camp.color || '#34d399');

    const header = document.createElement('div');
    header.className = 'campaign-hover-preview-head';

    const dot = document.createElement('span');
    dot.className = 'campaign-choice-dot';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'campaign-hover-preview-title';
    titleSpan.textContent = camp.title || 'Sin asunto';

    const badge = document.createElement('span');
    badge.className = 'campaign-hover-preview-badge';
    badge.textContent = comp.label;

    header.appendChild(dot);
    header.appendChild(titleSpan);
    header.appendChild(badge);

    const frameWrap = document.createElement('div');
    frameWrap.className = 'campaign-hover-preview-body';

    const frame = document.createElement('iframe');
    frame.className = 'campaign-hover-preview-frame';
    frame.setAttribute('sandbox', '');
    frame.srcdoc = camp.htmlContent || '<p style="font-family:sans-serif;color:#64748b;padding:14px;margin:0;">Sin contenido HTML</p>';

    frameWrap.appendChild(frame);
    previewEl.appendChild(header);
    previewEl.appendChild(frameWrap);
    document.body.appendChild(previewEl);
    positionCampaignHoverPreview(btn, previewEl);
}

function setSchedulePeriod(period) {
    const nextPeriod = period === 'PM' ? 'PM' : 'AM';
    APP_STATE.schedulePeriod = nextPeriod;

    if (APP_STATE.pickedScheduleHours instanceof Set && APP_STATE.pickedScheduleHours.size) {
        const migrated = new Set();
        APP_STATE.pickedScheduleHours.forEach(key => {
            const parsed = parseScheduleHourKey(key);
            if (parsed) {
                migrated.add(getScheduleHourKey(parsed.hour12, nextPeriod));
            }
        });
        APP_STATE.pickedScheduleHours = migrated;
    }

    if (APP_STATE.hoverScheduleHour) {
        APP_STATE.hoverScheduleHour = {
            ...APP_STATE.hoverScheduleHour,
            period: nextPeriod,
            hour24: toHour24(APP_STATE.hoverScheduleHour.hour12, nextPeriod)
        };
    }
    syncPeriodToggleButtons(nextPeriod);
    renderScheduleSelectors();
}

function setSelectedScheduleCampaign(campaignId) {
    const input = document.getElementById('scheduleCampaignSelect');
    if (input) input.value = campaignId || '';
    renderScheduleCampaignPicker();
    updateScheduleValidationBanner();
}

function countActiveContactsForCategories(catIds) {
    const contacts = APP_STATE.records.contacts || [];
    const active = contacts.filter(c => c.active !== false);
    if (!catIds || !catIds.length) return active.length;
    const allowed = new Set(catIds.map(String));
    return active.filter(c => {
        const ids = getContactCategoryIds(c);
        for (const id of ids) {
            if (allowed.has(String(id))) return true;
        }
        return false;
    }).length;
}

function updateScheduleValidationBanner() {
    const banner = document.getElementById('scheduleValidationBanner');
    if (!banner) return;

    const campaignId = document.getElementById('scheduleCampaignSelect')?.value;
    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    const catIds = Array.from(APP_STATE.pickedScheduleCategories);
    const warnings = [];

    if (!camp) {
        warnings.push('No hay campaña seleccionada.');
    } else {
        if (!String(camp.title || '').trim()) warnings.push('La campaña no tiene asunto.');
        if (!String(camp.htmlContent || '').trim()) warnings.push('La campaña no tiene contenido HTML.');
    }

    const activeCount = countActiveContactsForCategories(catIds);
    if (activeCount === 0) {
        warnings.push(catIds.length ? 'Las categorías seleccionadas no tienen contactos activos.' : 'No hay contactos activos.');
    }

    if (!warnings.length) {
        banner.classList.add('hidden-view');
        banner.textContent = '';
    } else {
        banner.classList.remove('hidden-view');
        banner.textContent = `Validación: ${warnings.join(' · ')} (${activeCount} contactos activos)`;
    }
}

function renderScheduleCampaignPicker() {
    const grid = document.getElementById('scheduleCampaignGrid');
    const input = document.getElementById('scheduleCampaignSelect');
    if (!grid || !input) return;

    const campaigns = APP_STATE.records.campaigns || [];
    const pagerId = 'scheduleCampaignPager';
    document.getElementById(pagerId)?.remove();

    if (!campaigns.length) {
        grid.innerHTML = '<span class="mono-tag">No hay campañas guardadas</span>';
        grid.dataset.renderedSig = '';
        input.value = '';
        updateScheduleValidationBanner();
        return;
    }

    if (!input.value || !campaigns.some(c => c._id === input.value)) {
        input.value = campaigns[0]._id;
    }

    const pageSize = 12;
    const totalPages = Math.max(1, Math.ceil(campaigns.length / pageSize));
    const selectedIdx = Math.max(0, campaigns.findIndex(c => c._id === input.value));
    const currentPage = Math.min(
        totalPages - 1,
        Math.max(0, Number.isInteger(APP_STATE.scheduleCampaignPage) ? APP_STATE.scheduleCampaignPage : Math.floor(selectedIdx / pageSize))
    );
    APP_STATE.scheduleCampaignPage = currentPage;

    const startIdx = currentPage * pageSize;
    const pageCampaigns = campaigns.slice(startIdx, startIdx + pageSize);

    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(195px, 1fr))';
    grid.style.gap = '0.45rem';
    grid.style.width = '100%';

    const sig = `${currentPage}/${totalPages}|` + pageCampaigns
        .map(c => `${c._id}:${c.color || ''}:${c.company || ''}:${c.title || ''}:${computeContentHash(c.htmlContent || '')}`)
        .join('|');

    if (grid.dataset.renderedSig !== sig || grid.children.length !== pageCampaigns.length) {
        grid.dataset.renderedSig = sig;
        grid.innerHTML = '';

        pageCampaigns.forEach(camp => {
            const accent = camp.color || '#34d399';
            const comp = getCompanyMeta(camp.company);
            const backdropHtml = buildCampaignBackdropHtml(camp.htmlContent, accent);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'campaign-choice-card';
            btn.dataset.campaignId = camp._id;
            btn.style.setProperty('--camp-accent', accent);
            btn.style.position = 'relative';
            btn.style.overflow = 'hidden';
            btn.style.minHeight = '54px';
            btn.style.padding = '0.55rem 0.65rem';
            if (input.value === camp._id) btn.classList.add('is-picked');

            if (backdropHtml) {
                btn.insertAdjacentHTML('afterbegin', backdropHtml);
            }

            const left = document.createElement('span');
            left.className = 'campaign-choice-left';
            left.style.position = 'relative';
            left.style.zIndex = '1';

            const dot = document.createElement('span');
            dot.className = 'campaign-choice-dot';

            const title = document.createElement('span');
            title.className = 'campaign-choice-title';
            title.textContent = camp.title || 'Sin asunto';

            left.appendChild(dot);
            left.appendChild(title);

            const compDot = document.createElement('span');
            compDot.className = 'company-dot';
            compDot.style.setProperty('--company-color', comp.color);
            compDot.style.position = 'relative';
            compDot.style.zIndex = '1';

            btn.appendChild(left);
            btn.appendChild(compDot);

            btn.addEventListener('click', () => {
                setSelectedScheduleCampaign(camp._id);
            });

            grid.appendChild(btn);
        });
    } else {
        grid.querySelectorAll('.campaign-choice-card').forEach(btn => {
            btn.classList.toggle('is-picked', btn.dataset.campaignId === input.value);
        });
    }

    if (totalPages > 1) {
        const pager = document.createElement('div');
        pager.id = pagerId;
        pager.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:0.35rem;margin-top:0.45rem;flex-wrap:wrap;';

        const makeBtn = (label, targetPage, disabled) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'grid-cell-btn';
            b.textContent = label;
            b.disabled = disabled;
            b.style.padding = '0.24rem 0.5rem';
            b.style.fontSize = '0.75rem';
            if (!disabled) {
                b.addEventListener('click', () => {
                    APP_STATE.scheduleCampaignPage = targetPage;
                    renderScheduleCampaignPicker();
                });
            }
            return b;
        };

        if (totalPages > 2) {
            pager.appendChild(makeBtn('«', 0, currentPage === 0));
        }
        pager.appendChild(makeBtn('‹', currentPage - 1, currentPage === 0));

        const info = document.createElement('span');
        info.className = 'mono-tag';
        info.textContent = `${currentPage + 1} / ${totalPages}`;
        pager.appendChild(info);

        pager.appendChild(makeBtn('›', currentPage + 1, currentPage >= totalPages - 1));
        if (totalPages > 2) {
            pager.appendChild(makeBtn('»', totalPages - 1, currentPage >= totalPages - 1));
        }

        grid.insertAdjacentElement('afterend', pager);
    }

    updateScheduleValidationBanner();
}



function populateFormValues(entity, record) {
    if (entity === 'campaigns' && record) {
        const idEl = document.getElementById(RECORD_MODELS.campaigns.formIds._id);
        const titleEl = document.getElementById(RECORD_MODELS.campaigns.formIds.title);
        const colorEl = document.getElementById(RECORD_MODELS.campaigns.formIds.color);
        const htmlEl = document.getElementById(RECORD_MODELS.campaigns.formIds.htmlContent);

        if (idEl) idEl.value = record._id || '';
        if (titleEl) titleEl.value = record.title || '';
        if (colorEl) colorEl.value = record.color || '#34d399';
        setSelectedCompany(record.company || 'grupo6');
        refreshAllColorPresets();

        if (htmlEl) htmlEl.value = record.htmlContent || '';
        loadBlocksFromHtml(record.htmlContent || '');
        return;
    }

    if (entity === 'schedules' && record) {
        ensureScheduleNameInput();
        ensureScheduleBatchControls();
        const idInput = document.getElementById('scheduleIdInput');
        if (idInput) idInput.value = record._id || '';
        const nameInput = document.getElementById('scheduleNameInput');
        if (nameInput) nameInput.value = record.name || '';

        const campaigns = APP_STATE.records.campaigns || [];
        const matchedCamp = campaigns.find(c => String(c._id) === String(record.campaignId || ''));
        const resolvedCampaignId = matchedCamp ? matchedCamp._id : (record.campaignId || '');
        const sel = document.getElementById('scheduleCampaignSelect');
        if (sel) sel.value = resolvedCampaignId;

        let parsedCats = [];
        try {
            parsedCats = Array.isArray(record.categoryIds)
                ? record.categoryIds
                : JSON.parse(record.categoryIds || '[]');
        } catch (e) {
            parsedCats = [];
        }
        APP_STATE.pickedScheduleCategories = new Set(parsedCats.map(String));

        const dt = new Date(record.scheduledAt);
        if (!Number.isNaN(dt.getTime())) {
            const baseMonday = getWeekMonday(0);
            const recordMonday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
            const dayOfWeek = recordMonday.getDay();
            const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
            recordMonday.setDate(recordMonday.getDate() + diffToMon);
            const weekIdx = Math.round((recordMonday.getTime() - baseMonday.getTime()) / (7 * 24 * 60 * 60 * 1000));
            APP_STATE.weekOffset = Number.isFinite(weekIdx) ? weekIdx : 0;
            APP_STATE.hasUserTouchedScheduleDays = true;
            APP_STATE.pickedScheduleDays = new Set([dt.getDay()]);

            const h24 = dt.getHours();
            const period = h24 >= 12 ? 'PM' : 'AM';
            const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
            APP_STATE.schedulePeriod = period;
            APP_STATE.pickedScheduleHours = new Set([getScheduleHourKey(h12, period)]);
        }

        const dailyDefault = Number(document.getElementById('globalDailyLimitInput')?.value ?? APP_STATE.dailyEmailLimit ?? 300);
        const batchCfg = getScheduleBatchConfig(record);
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        if (batchInput) batchInput.value = String(batchCfg.batchLimit > 0 ? batchCfg.batchLimit : dailyDefault);

        switchSectionView('schedules');
        renderScheduleCampaignPicker();
        if (sel && resolvedCampaignId) sel.value = resolvedCampaignId;
        renderScheduleSelectors();
        renderWeeklyTimeline();
        syncTestButtonVisibility();
    }
}

function ensureScheduleNameInput() {
    const existingInput = document.getElementById('scheduleNameInput');
    if (existingInput) {
        const existingWrap = existingInput.closest('.compact-field');
        if (existingWrap) {
            existingWrap.style.maxWidth = '320px';
            existingWrap.style.width = '100%';
        }
        attachScheduleFieldHelpIcons();
        return existingInput;
    }

    const campaignIdInput = document.getElementById('scheduleCampaignIdInput') || document.getElementById('scheduleIdInput');
    const panel = campaignIdInput ? campaignIdInput.closest('.compact-panel, .grid-panel') : document.getElementById('section-schedules');
    if (!panel) return null;

    const wrap = document.createElement('div');
    wrap.className = 'compact-field';
    wrap.id = 'scheduleNameFieldWrap';
    wrap.style.maxWidth = '320px';
    wrap.style.width = '100%';

    const label = document.createElement('label');
    label.setAttribute('for', 'scheduleNameInput');
    label.textContent = 'Nombre del schedule';

    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'scheduleNameInput';
    input.className = 'grid-input';
    input.placeholder = 'Ej. Lote Lunes Mañana';

    wrap.appendChild(label);
    wrap.appendChild(input);

    const anchor = document.getElementById('scheduleCampaignGrid')?.closest('.compact-field') || panel.firstElementChild;
    if (anchor && anchor.parentNode === panel) {
        anchor.insertAdjacentElement('afterend', wrap);
    } else {
        panel.prepend(wrap);
    }

    attachScheduleFieldHelpIcons();
    return input;
}

function resetFormValues(entity) {
    if (entity === 'schedules') {
        ensureScheduleNameInput();
        ensureScheduleBatchControls();
        const idInput = document.getElementById('scheduleIdInput');
        if (idInput) idInput.value = '';
        const nameInput = document.getElementById('scheduleNameInput');
        if (nameInput) nameInput.value = '';
        const sel = document.getElementById('scheduleCampaignSelect');
        if (sel) sel.value = '';
        APP_STATE.pickedScheduleCategories = new Set();
        APP_STATE.pickedScheduleDays = new Set();
        APP_STATE.pickedScheduleHours = new Set();
        renderScheduleCampaignPicker();
        renderScheduleSelectors();
        syncBatchLimitWithRemaining(true);
        updateDailyQuotaFrontendUI();
        updateScheduleTestButtonVisibility();
    }
}

function getWeekMonday(offset = 0) {
    const now = new Date();
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const weekShift = Number(offset || 0) * 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + weekShift, 0, 0, 0, 0);
}

function getFailedScheduleEmails(sch) {
    if (!sch || !sch.sentLogs) return [];
    let parsed = sch.sentLogs;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch (err) {
            return [];
        }
    }
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const emails = [];
    parsed.forEach(entry => {
        if (!entry || typeof entry !== 'object') return;
        const status = String(entry.status || '').trim().toLowerCase();
        const email = String(entry.email || '').trim();
        if (!email) return;
        if (status !== 'sent' && status !== 'delivered') {
            const key = email.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                emails.push(email);
            }
        }
    });
    return emails;
}

function getBaseWeekMonday() {
    return getWeekMonday(0);
}

function togglePickedItem(setRef, key, forceMode = null) {
    if (setRef === APP_STATE.pickedScheduleDays || setRef === APP_STATE.pickedScheduleHours) {
        const alreadyOnlyThis = setRef.size === 1 && setRef.has(key);
        setRef.clear();
        if (!alreadyOnlyThis && forceMode !== 'remove') {
            setRef.add(key);
        }
        renderScheduleSelectors();
        updateScheduleValidationBanner();
        return;
    }
    const mode = forceMode || (setRef.has(key) ? 'remove' : 'add');
    if (mode === 'add') setRef.add(key);
    else setRef.delete(key);
    renderScheduleSelectors();
    updateScheduleValidationBanner();
}

function renderDayHeaderBadge(dayDate) {
    const dayNumText = String(dayDate.getDate()).padStart(2, '0');
    return `<div class="schedule-day-date-badge"><i class="fa-regular fa-calendar"></i><span>${dayNumText}</span></div>`;
}

function renderScheduleSelectors() {
    ensureScheduleBatchControls();
    ensureScheduleNameInput();
    ensureTodayScheduleDaySelected();
    const catWrap = document.getElementById('scheduleCategoryChips');
    const dayWrap = document.getElementById('scheduleDayGrid');
    const hourWrap = document.getElementById('scheduleHourGrid');
    if (!catWrap || !dayWrap || !hourWrap) return;

    if (!APP_STATE.pickedScheduleHours || !APP_STATE.pickedScheduleHours.size) {
        const now = new Date();
        const hasMinutesOrSeconds = now.getMinutes() > 0 || now.getSeconds() > 0 || now.getMilliseconds() > 0;
        const nextHour24 = (now.getHours() + (hasMinutesOrSeconds ? 1 : 0)) % 24;
        const nextInfo = fromHour24(nextHour24);
        APP_STATE.schedulePeriod = nextInfo.period;
        APP_STATE.pickedScheduleHours = new Set([getScheduleHourKey(nextInfo.hour12, nextInfo.period)]);
        syncPeriodToggleButtons(nextInfo.period);
    }

    catWrap.className = 'csv-category-grid schedule-category-grid-compact';
    catWrap.style.display = 'grid';
    catWrap.style.gridTemplateColumns = 'repeat(auto-fill, minmax(140px, 1fr))';
    catWrap.style.gap = '0.35rem';
    catWrap.style.width = '100%';
    catWrap.style.minWidth = '0';
    catWrap.style.margin = '0';
    catWrap.innerHTML = '';

    const contacts = APP_STATE.records.contacts || [];
    const activeContacts = contacts.filter(c => c.active !== false);
    const categories = (APP_STATE.records.categories || []).filter(cat => {
        const catId = String(cat._id || '').trim();
        const catNameLower = String(cat.name || '').trim().toLowerCase();
        return catId !== '7938425d-b392-46d5-939c-02bdb475671a' && catNameLower !== 'bloqueados' && catNameLower !== 'blocked';
    });

    if (!categories.length) {
        const emptyTag = document.createElement('span');
        emptyTag.className = 'mono-tag';
        emptyTag.style.gridColumn = '1 / -1';
        emptyTag.textContent = 'No hay categorías disponibles';
        catWrap.appendChild(emptyTag);
    }

    categories.forEach(cat => {
        const catColor = cat.color || '#5aa9d6';
        const matchedCount = activeContacts.filter(c => {
            const ids = getContactCategoryIds(c);
            return ids.has(cat._id);
        }).length;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'category-mini-card';
        btn.style.setProperty('--cat-color', catColor);
        if (APP_STATE.pickedScheduleCategories.has(cat._id)) btn.classList.add('is-picked');

        btn.innerHTML = `
            <span class="category-mini-top">
                <span class="category-mini-dot"></span>
                <span class="category-mini-title">${escapeHtmlBasic(cat.name || 'Sin nombre')}</span>
            </span>
            <span class="category-mini-footer">
                <span class="category-mini-meta">${matchedCount} activos</span>
            </span>
        `;

        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            const mode = APP_STATE.pickedScheduleCategories.has(cat._id) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedCat', mode };
            togglePickedItem(APP_STATE.pickedScheduleCategories, cat._id, mode);
        });
        btn.addEventListener('mouseenter', () => {
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedCat') {
                togglePickedItem(APP_STATE.pickedScheduleCategories, cat._id, APP_STATE.dragSelect.mode);
            }
        });
        catWrap.appendChild(btn);
    });

    const monday = getWeekMonday(APP_STATE.weekOffset || 0);
    const todayDate = new Date();
    const days = [
        { code: 1, short: 'L', full: 'Lunes', offset: 0 },
        { code: 2, short: 'M', full: 'Martes', offset: 1 },
        { code: 3, short: 'X', full: 'Miércoles', offset: 2 },
        { code: 4, short: 'J', full: 'Jueves', offset: 3 },
        { code: 5, short: 'V', full: 'Viernes', offset: 4 },
        { code: 6, short: 'S', full: 'Sábado', offset: 5 },
        { code: 0, short: 'D', full: 'Domingo', offset: 6 }
    ];
    dayWrap.style.display = 'grid';
    dayWrap.style.gridTemplateColumns = 'repeat(7, minmax(0, 1fr))';
    dayWrap.style.gap = '0.35rem';
    dayWrap.style.width = '100%';
    dayWrap.innerHTML = '';
    days.forEach(d => {
        const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d.offset);
        const isExactToday = isSameCalendarDate(dayDate, todayDate);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn schedule-day-square';
        btn.style.width = '100%';
        btn.style.maxWidth = 'none';
        if (isExactToday) {
            btn.classList.add('is-today-marker');
            btn.style.boxShadow = 'inset 0 0 0 1px rgba(255, 255, 255, 0.28)';
        }
        btn.innerHTML = `${renderDayHeaderBadge(dayDate)}<span class="schedule-day-letter">${d.short}</span><span class="schedule-day-full">${d.full}</span>`;
        if (APP_STATE.pickedScheduleDays.has(d.code)) btn.classList.add('is-picked');
        btn.addEventListener('click', ev => {
            ev.preventDefault();
            APP_STATE.hasUserTouchedScheduleDays = true;
            const mode = APP_STATE.pickedScheduleDays.has(d.code) ? 'remove' : 'add';
            togglePickedItem(APP_STATE.pickedScheduleDays, d.code, mode);
        });
        dayWrap.appendChild(btn);
    });

    const panel = document.querySelector('#section-schedules .compact-panel');
    const nameField = document.getElementById('scheduleNameFieldWrap');
    const campaignField = document.getElementById('scheduleCampaignGrid')?.closest('.compact-field');
    const daysPane = dayWrap.closest('.schedule-days-pane');
    const hoursField = hourWrap.closest('.compact-field');
    const batchRow = document.getElementById('scheduleBatchControlsRow');

    if (panel && daysPane && hoursField) {
        let layoutGrid = document.getElementById('scheduleTwoColLayout');
        if (!layoutGrid) {
            layoutGrid = document.createElement('div');
            layoutGrid.id = 'scheduleTwoColLayout';
            panel.appendChild(layoutGrid);
        }
        layoutGrid.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:1.1rem;align-items:stretch;width:100%;';

        let leftCol = document.getElementById('scheduleLeftCol');
        let rightCol = document.getElementById('scheduleRightCol');
        if (!leftCol) {
            leftCol = document.createElement('div');
            leftCol.id = 'scheduleLeftCol';
            layoutGrid.appendChild(leftCol);
        }
        if (!rightCol) {
            rightCol = document.createElement('div');
            rightCol.id = 'scheduleRightCol';
            layoutGrid.appendChild(rightCol);
        }
        leftCol.style.cssText = 'display:flex;flex-direction:column;gap:0.65rem;min-width:0;width:100%;';
        rightCol.style.cssText = 'display:flex;flex-direction:column;gap:0.75rem;min-width:0;width:100%;';

        const catField = catWrap.closest('.compact-field');
        if (nameField) {
            nameField.style.maxWidth = '100%';
            if (nameField.parentElement !== leftCol) leftCol.appendChild(nameField);
        }
        if (catField) {
            catField.style.display = 'flex';
            catField.style.flexDirection = 'column';
            catField.style.gap = '0.35rem';
            catField.style.width = '100%';
            catField.style.minWidth = '0';
            if (catField.parentElement !== leftCol) leftCol.appendChild(catField);
        }
        if (daysPane.parentElement !== leftCol) leftCol.appendChild(daysPane);
        daysPane.style.width = '100%';
        daysPane.style.maxWidth = '100%';
        if (batchRow && batchRow.parentElement !== daysPane) {
            daysPane.insertBefore(batchRow, hourWrap.closest('.hours-ampm-row') || hourWrap);
        }

        if (campaignField) {
            campaignField.style.width = '100%';
            if (campaignField.parentElement !== rightCol) rightCol.appendChild(campaignField);
        }
        if (hoursField) {
            hoursField.style.width = '100%';
            if (hoursField.parentElement !== rightCol) rightCol.appendChild(hoursField);
        }
    }

    relocateScheduleActionsBelowDays(dayWrap);
    attachScheduleFieldHelpIcons();

    const displayHours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const activePeriod = APP_STATE.schedulePeriod || 'AM';
    const periodSuffix = activePeriod.toLowerCase();
    hourWrap.innerHTML = '';
    displayHours.forEach(h12 => {
        const key = getScheduleHourKey(h12, activePeriod);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn';
        btn.textContent = `${h12}:00${periodSuffix}`;
        if (APP_STATE.pickedScheduleHours.has(key)) btn.classList.add('is-picked');
        btn.addEventListener('click', ev => {
            ev.preventDefault();
            const mode = APP_STATE.pickedScheduleHours.has(key) ? 'remove' : 'add';
            togglePickedItem(APP_STATE.pickedScheduleHours, key, mode);
        });
        btn.addEventListener('mouseenter', () => {
            APP_STATE.hoverScheduleHour = {
                hour12: h12,
                period: activePeriod,
                hour24: toHour24(h12, activePeriod)
            };
            updateClockHandsVisual(document.getElementById('scheduleLargeClockBox'));
        });
        btn.addEventListener('mouseleave', () => {
            APP_STATE.hoverScheduleHour = null;
            updateClockHandsVisual(document.getElementById('scheduleLargeClockBox'));
        });
        hourWrap.appendChild(btn);
    });

    syncHoursClockAndPeriodLayout(hourWrap);
    syncTestButtonVisibility();
}

function closeScheduleEditModal() {
    const modal = document.getElementById('scheduleEditModal');
    if (modal) modal.remove();
    document.removeEventListener('pointerdown', handleScheduleEditOutsideClick, true);
    document.removeEventListener('keydown', handleScheduleEditEscKey);
}

function handleScheduleEditOutsideClick(ev) {
    const modal = document.getElementById('scheduleEditModal');
    if (!modal) return;
    if (ev.target.closest('#scheduleEditModal') || ev.target.closest('[data-edit-schedule="1"]')) return;
    closeScheduleEditModal();
}

function handleScheduleEditEscKey(ev) {
    if (ev.key === 'Escape') closeScheduleEditModal();
}

function openScheduleEditModal(sch, anchorBtn = null) {
    if (!sch || !sch._id) return;
    closeScheduleEditModal();

    const modal = document.createElement('div');
    modal.id = 'scheduleEditModal';
    modal.style.cssText = 'position:fixed;z-index:2147483647;width:460px;max-width:calc(100vw - 16px);max-height:calc(100vh - 24px);overflow:auto;padding:0.85rem;border-radius:10px;background:#0b111a;border:1px solid rgba(148,163,184,0.4);box-shadow:0 16px 38px rgba(0,0,0,0.72);display:flex;flex-direction:column;gap:0.65rem;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.5rem;';

    const title = document.createElement('div');
    title.className = 'badge-gold';
    title.textContent = 'EDITANDO SCHEDULE';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-danger-sm';
    closeBtn.setAttribute('aria-label', 'Cerrar edición');
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    closeBtn.addEventListener('click', closeScheduleEditModal);

    header.appendChild(title);
    header.appendChild(closeBtn);

    const initialName = String(sch.name || '').trim();
    const initialCampaignId = String(sch.campaignId || '').trim();
    let pickedCampaignId = initialCampaignId;
    let initialCats = [];
    try {
        initialCats = Array.isArray(sch.categoryIds)
            ? sch.categoryIds.map(String)
            : JSON.parse(sch.categoryIds || '[]').map(String);
    } catch (_) {
        initialCats = [];
    }
    const pickedCats = new Set(initialCats);

    const initialBatchCfg = getScheduleBatchConfig(sch);
    const dailyDefault = Number(document.getElementById('globalDailyLimitInput')?.value ?? APP_STATE.dailyEmailLimit ?? 300);
    const initialBatchLimit = initialBatchCfg.batchLimit > 0 ? initialBatchCfg.batchLimit : dailyDefault;

    const dt = new Date(sch.scheduledAt);
    const validDate = !Number.isNaN(dt.getTime());
    const baseMonday = getWeekMonday(0);
    const recordMonday = validDate ? new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0) : new Date(baseMonday);
    const dayOfWeek = recordMonday.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    recordMonday.setDate(recordMonday.getDate() + diffToMon);
    const initialWeekOffset = validDate
        ? Math.round((recordMonday.getTime() - baseMonday.getTime()) / (7 * 24 * 60 * 60 * 1000))
        : (APP_STATE.weekOffset || 0);
    let pickedDay = validDate ? dt.getDay() : 1;
    const h24 = validDate ? dt.getHours() : 9;
    let period = h24 >= 12 ? 'PM' : 'AM';
    let pickedHour12 = h24 % 12 === 0 ? 12 : h24 % 12;

    const nameGroup = document.createElement('div');
    nameGroup.className = 'compact-field';
    const nameLabel = document.createElement('label');
    nameLabel.setAttribute('for', 'scheduleModalNameInput');
    nameLabel.textContent = 'Nombre del schedule';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'scheduleModalNameInput';
    nameInput.className = 'grid-input';
    nameInput.value = initialName;
    nameGroup.appendChild(nameLabel);
    nameGroup.appendChild(nameInput);

    const catGroup = document.createElement('div');
    catGroup.className = 'compact-field';
    const catLabel = document.createElement('label');
    catLabel.textContent = 'Categorías destino';
    const catGrid = document.createElement('div');
    catGrid.className = 'csv-category-grid schedule-category-grid-compact';
    const activeContacts = (APP_STATE.records.contacts || []).filter(c => c.active !== false);
    const categories = (APP_STATE.records.categories || []).filter(cat => {
        const catId = String(cat._id || '').trim();
        const catNameLower = String(cat.name || '').trim().toLowerCase();
        return catId !== '7938425d-b392-46d5-939c-02bdb475671a' && catNameLower !== 'bloqueados' && catNameLower !== 'blocked';
    });
    const renderModalCategories = () => {
        catGrid.innerHTML = '';
        categories.forEach(cat => {
            const id = String(cat._id);
            const catColor = cat.color || '#5aa9d6';
            const matchedCount = activeContacts.filter(c => getContactCategoryIds(c).has(cat._id)).length;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'category-mini-card';
            btn.style.setProperty('--cat-color', catColor);
            if (pickedCats.has(id)) btn.classList.add('is-picked');
            btn.innerHTML = `
                <span class="category-mini-top">
                    <span class="category-mini-dot"></span>
                    <span class="category-mini-title">${escapeHtmlBasic(cat.name || 'Sin nombre')}</span>
                </span>
                <span class="category-mini-footer">
                    <span class="category-mini-meta">${matchedCount} activos</span>
                </span>
            `;
            btn.addEventListener('click', () => {
                if (pickedCats.has(id)) pickedCats.delete(id);
                else pickedCats.add(id);
                renderModalCategories();
            });
            catGrid.appendChild(btn);
        });
    };
    renderModalCategories();
    catGroup.appendChild(catLabel);
    catGroup.appendChild(catGrid);

    const batchGroup = document.createElement('div');
    batchGroup.className = 'compact-field';
    const batchLabel = document.createElement('label');
    batchLabel.setAttribute('for', 'scheduleModalBatchInput');
    batchLabel.textContent = 'Límite por lote';
    const batchInput = document.createElement('input');
    batchInput.type = 'number';
    batchInput.id = 'scheduleModalBatchInput';
    batchInput.className = 'grid-input';
    batchInput.min = '0';
    batchInput.step = '10';
    batchInput.value = String(initialBatchLimit);
    batchGroup.appendChild(batchLabel);
    batchGroup.appendChild(batchInput);

    const campGroup = document.createElement('div');
    campGroup.className = 'compact-field';
    const campLabel = document.createElement('label');
    campLabel.textContent = 'Campaña';
    const campGrid = document.createElement('div');
    campGrid.className = 'campaign-picker-grid compact-picker';
    campGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:0.32rem;max-height:168px;overflow-y:auto;padding-right:2px;';
    const campaigns = APP_STATE.records.campaigns || [];
    if (!pickedCampaignId && campaigns.length) {
        pickedCampaignId = String(campaigns[0]._id);
    }
    const renderModalCampaigns = () => {
        campGrid.innerHTML = '';
        campaigns.forEach(camp => {
            const id = String(camp._id);
            const accent = camp.color || '#34d399';
            const comp = getCompanyMeta(camp.company);
            const backdropHtml = typeof buildCampaignBackdropHtml === 'function'
                ? buildCampaignBackdropHtml(camp, accent)
                : '';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'campaign-choice-card';
            btn.style.setProperty('--camp-accent', accent);
            btn.style.cssText = `--camp-accent:${accent};position:relative;overflow:hidden;min-height:42px;padding:0.34rem 0.45rem;`;
            if (pickedCampaignId === id) btn.classList.add('is-picked');

            if (backdropHtml) {
                btn.insertAdjacentHTML('afterbegin', backdropHtml);
            }

            const left = document.createElement('span');
            left.className = 'campaign-choice-left';
            left.style.cssText = 'position:relative;z-index:1;min-width:0;';

            const dot = document.createElement('span');
            dot.className = 'campaign-choice-dot';

            const titleEl = document.createElement('span');
            titleEl.className = 'campaign-choice-title';
            titleEl.style.fontSize = '0.72rem';
            titleEl.textContent = camp.title || 'Sin asunto';

            left.appendChild(dot);
            left.appendChild(titleEl);

            const compDot = document.createElement('span');
            compDot.className = 'company-dot';
            compDot.style.cssText = `--company-color:${comp.color};position:relative;z-index:1;`;

            btn.appendChild(left);
            btn.appendChild(compDot);

            btn.addEventListener('click', () => {
                pickedCampaignId = id;
                renderModalCampaigns();
            });

            campGrid.appendChild(btn);
        });
    };
    renderModalCampaigns();
    campGroup.appendChild(campLabel);
    campGroup.appendChild(campGrid);

    const dayGroup = document.createElement('div');
    dayGroup.className = 'compact-field';
    const dayLabel = document.createElement('label');
    dayLabel.textContent = 'Día de la semana';
    const dayGrid = document.createElement('div');
    dayGrid.style.cssText = 'display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:0.25rem;';
    const days = [
        { code: 1, short: 'L' },
        { code: 2, short: 'M' },
        { code: 3, short: 'X' },
        { code: 4, short: 'J' },
        { code: 5, short: 'V' },
        { code: 6, short: 'S' },
        { code: 0, short: 'D' }
    ];
    const renderModalDays = () => {
        dayGrid.innerHTML = '';
        days.forEach(d => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'grid-cell-btn';
            if (pickedDay === d.code) btn.classList.add('is-picked');
            btn.textContent = d.short;
            btn.addEventListener('click', () => {
                pickedDay = d.code;
                renderModalDays();
            });
            dayGrid.appendChild(btn);
        });
    };
    renderModalDays();
    dayGroup.appendChild(dayLabel);
    dayGroup.appendChild(dayGrid);

    const hourGroup = document.createElement('div');
    hourGroup.className = 'compact-field';
    const hourHead = document.createElement('div');
    hourHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.4rem;';
    const hourLabel = document.createElement('label');
    hourLabel.textContent = 'Hora del día';
    const periodBox = document.createElement('div');
    periodBox.style.cssText = 'display:inline-flex;gap:0.2rem;';
    const amBtn = document.createElement('button');
    amBtn.type = 'button';
    amBtn.className = 'btn-teal btn-sm';
    amBtn.textContent = 'AM';
    const pmBtn = document.createElement('button');
    pmBtn.type = 'button';
    pmBtn.className = 'btn-teal btn-sm';
    pmBtn.textContent = 'PM';
    const hourGrid = document.createElement('div');
    hourGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.25rem;';
    const hours12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const renderModalHours = () => {
        amBtn.style.outline = period === 'AM' ? '2px solid #fff' : '';
        pmBtn.style.outline = period === 'PM' ? '2px solid #fff' : '';
        hourGrid.innerHTML = '';
        hours12.forEach(h => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'grid-cell-btn';
            if (pickedHour12 === h) btn.classList.add('is-picked');
            btn.textContent = `${h}:00${period.toLowerCase()}`;
            btn.addEventListener('click', () => {
                pickedHour12 = h;
                renderModalHours();
            });
            hourGrid.appendChild(btn);
        });
    };
    amBtn.addEventListener('click', () => { period = 'AM'; renderModalHours(); });
    pmBtn.addEventListener('click', () => { period = 'PM'; renderModalHours(); });
    renderModalHours();
    periodBox.appendChild(amBtn);
    periodBox.appendChild(pmBtn);
    hourHead.appendChild(hourLabel);
    hourHead.appendChild(periodBox);
    hourGroup.appendChild(hourHead);
    hourGroup.appendChild(hourGrid);

    const actions = document.createElement('div');
    actions.className = 'action-row';
    actions.style.justifyContent = 'flex-end';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-teal btn-sm';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', closeScheduleEditModal);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn-gold btn-sm';
    saveBtn.textContent = 'Guardar cambios';
    saveBtn.addEventListener('click', async () => {
        const nextName = String(nameInput.value || '').trim();
        const nextCampaignId = String(pickedCampaignId || '').trim();
        const nextCatsArr = Array.from(pickedCats);
        const nextBatchLimit = Math.max(0, Math.floor(Number(batchInput.value || 0)));

        const monday = getWeekMonday(initialWeekOffset);
        const offsetFromMonday = pickedDay === 0 ? 6 : pickedDay - 1;
        const nextDt = new Date(
            monday.getFullYear(),
            monday.getMonth(),
            monday.getDate() + offsetFromMonday,
            toHour24(pickedHour12, period),
            0,
            0,
            0
        );
        const nextIso = nextDt.toISOString();

        const patch = { _id: sch._id };
        if (nextName !== initialName) patch.name = nextName;
        if (nextCampaignId && nextCampaignId !== initialCampaignId) patch.campaignId = nextCampaignId;
        if (JSON.stringify(nextCatsArr.slice().sort()) !== JSON.stringify(initialCats.slice().sort())) {
            patch.categoryIds = JSON.stringify(nextCatsArr);
        }
        if (nextBatchLimit !== initialBatchLimit) patch.batchLimit = nextBatchLimit;
        if (validDate && nextIso !== new Date(sch.scheduledAt).toISOString()) {
            patch.scheduledAt = nextIso;
        }

        if (Object.keys(patch).length === 1) {
            closeScheduleEditModal();
            return;
        }

        saveBtn.disabled = true;
        try {
            await syncRecord('schedules', 'save', patch);
            closeScheduleEditModal();
        } catch (err) {
            saveBtn.disabled = false;
            notifyStatus('ERROR');
        }
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);

    modal.appendChild(header);
    modal.appendChild(nameGroup);
    modal.appendChild(campGroup);
    modal.appendChild(catGroup);
    modal.appendChild(batchGroup);
    modal.appendChild(dayGroup);
    modal.appendChild(hourGroup);
    modal.appendChild(actions);
    document.body.appendChild(modal);

    const rect = anchorBtn ? anchorBtn.getBoundingClientRect() : null;
    const mRect = modal.getBoundingClientRect();
    const left = rect
        ? Math.max(8, Math.min(rect.left - mRect.width + rect.width, window.innerWidth - mRect.width - 8))
        : Math.max(8, (window.innerWidth - mRect.width) / 2);
    const top = rect
        ? Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - mRect.height - 8))
        : Math.max(8, (window.innerHeight - mRect.height) / 2);
    modal.style.left = `${Math.round(left)}px`;
    modal.style.top = `${Math.round(top)}px`;

    requestAnimationFrame(() => {
        document.addEventListener('pointerdown', handleScheduleEditOutsideClick, true);
        document.addEventListener('keydown', handleScheduleEditEscKey);
    });
}

async function createSchedulesFromSelection() {
    ensureScheduleBatchControls();
    ensureScheduleNameInput();
    const selEl = document.getElementById('scheduleCampaignSelect');
    const campaignId = String(selEl?.value || '').trim();
    const rawScheduleName = String(document.getElementById('scheduleNameInput')?.value || '').trim();
    const catArray = Array.from(APP_STATE.pickedScheduleCategories);
    const categoryIds = JSON.stringify(catArray);
    const editId = String(document.getElementById('scheduleIdInput')?.value || '').trim();
    const dailyLimit = Number(document.getElementById('globalDailyLimitInput')?.value ?? APP_STATE.dailyEmailLimit ?? 300);
    const cleanDaily = Number.isFinite(dailyLimit) && dailyLimit >= 0 ? Math.floor(dailyLimit) : 300;
    const rawBatch = Number(document.getElementById('scheduleBatchLimitInput')?.value);
    const batchLimit = Number.isFinite(rawBatch) && rawBatch > 0 ? Math.floor(rawBatch) : cleanDaily;
    const autoNextDay = true;

    if (!campaignId || !APP_STATE.pickedScheduleDays.size || !APP_STATE.pickedScheduleHours.size) {
        notifyStatus('Selecciona campaña, día y hora');
        return;
    }

    const quota = getDailyQuotaFrontendSummary();
    if (cleanDaily > 0 && batchLimit > quota.remaining) {
        const overflow = batchLimit - quota.remaining;
        notifyStatus(`Solo se enviarán ${quota.remaining} hoy; ${overflow} pasarán al siguiente momento disponible.`);
    }

    const camp = (APP_STATE.records.campaigns || []).find(c => String(c._id) === campaignId);

    const activeCount = countActiveContactsForCategories(catArray);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
    } else if (activeCount === 0) {
        notifyStatus('Aviso: no hay contactos activos para esa selección');
    }

    const monday = getWeekMonday(APP_STATE.weekOffset || 0);
    const dayCode = Array.from(APP_STATE.pickedScheduleDays)[0];
    const hourEntry = Array.from(APP_STATE.pickedScheduleHours)[0];
    const parsedHour = parseScheduleHourKey(hourEntry);
    if (!parsedHour) {
        notifyStatus('Selecciona campaña, día y hora');
        return;
    }
    const hourVal = parsedHour.hour24;
    const offsetFromMonday = dayCode === 0 ? 6 : dayCode - 1;
    const dt = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + offsetFromMonday,
        hourVal,
        0,
        0,
        0
    );

    const scheduleData = {
        campaignId,
        name: rawScheduleName,
        categoryIds,
        batchLimit,
        autoNextDay,
        scheduledAt: dt.toISOString(),
        status: 'pending',
        sentLogs: '[]'
    };

    if (editId) {
        const existing = getSchedule({ id: editId, includeDeleted: true });
        const preservedLogs = existing?.sentLogs || '[]';
        const prog = existing ? getScheduleAudienceProgress({ ...existing, categoryIds }) : { pending: 1 };
        const nextStatus = prog.pending > 0 ? 'pending' : (existing?.status || 'sent');

        await syncRecord('schedules', 'save', {
            _id: editId,
            ...scheduleData,
            name: rawScheduleName || String(existing?.name || '').trim(),
            status: nextStatus,
            sentLogs: preservedLogs
        });
    } else {
        await syncRecord('schedules', 'save', scheduleData);
    }

    resetFormValues('schedules');
    notifyStatus('Schedule guardado');
}

async function cloneScheduleSingle(sch, daysOffset = 7) {
    const dt = new Date(sch.scheduledAt);
    const nextDt = new Date(dt.getTime() + daysOffset * 24 * 60 * 60 * 1000);
    await syncRecord('schedules', 'save', {
        campaignId: sch.campaignId,
        categoryIds: sch.categoryIds || '[]',
        scheduledAt: nextDt.toISOString(),
        status: 'pending',
        sentLogs: '[]'
    });
    notifyStatus(`Schedule clonado (+${daysOffset} días)`);
}

async function cloneWeekSchedulesToNextWeek() {
    const all = getSchedule();
    if (!all.length) {
        notifyStatus('No hay schedules para clonar');
        return;
    }
    const items = all.map(sch => {
        const dt = new Date(sch.scheduledAt);
        const nextDt = new Date(dt.getTime() + 7 * 24 * 60 * 60 * 1000);
        return {
            campaignId: sch.campaignId,
            categoryIds: sch.categoryIds || '[]',
            scheduledAt: nextDt.toISOString(),
            status: 'pending',
            sentLogs: '[]'
        };
    });
    await syncRecord('schedules', 'bulkInsert', { items });
    notifyStatus(`${items.length} schedules clonados a la siguiente semana`);
}

async function runScheduleNow(sch) {
    if (!sch || !sch._id) return;
    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
    const catIds = JSON.parse(sch.categoryIds || '[]');
    const activeCount = countActiveContactsForCategories(catIds);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('No se puede ejecutar: campaña sin asunto o HTML');
        return;
    }
    if (activeCount === 0) {
        notifyStatus('No se puede ejecutar: sin contactos activos');
        return;
    }

    const rawVars = (camp.htmlContent || '').match(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g) || [];
    const samples = getSampleVariables();
    const missing = Array.from(new Set(rawVars.map(v => v.replace(/\{\{|\}\}/g, '').trim()))).filter(k => !samples[k]);
    if (missing.length) {
        notifyStatus(`Aviso: variables sin ejemplo (${missing.join(', ')})`);
    }

    const batchCfg = getScheduleBatchConfig(sch);
    const prog = getScheduleAudienceProgress(sch);
    const batchSize = batchCfg.batchLimit > 0 ? batchCfg.batchLimit : Math.max(1, prog.pending);

    try {
        notifyStatus('Ejecutando lote ahora...');
        const res = await callBackend('api', {
            entity: 'schedules',
            action: 'runScheduleNow',
            payload: {
                scheduleId: sch._id,
                batchLimit: batchSize,
                advanceCursor: true,
                subjectSnapshot: camp.title,
                contentHash: computeContentHash(camp.htmlContent)
            }
        });
        await syncRecord('schedules', 'list');
        if (typeof fetchWixLogs === 'function') {
            await fetchWixLogs(false);
        }
        notifyStatus(`Ejecutado: ${res.sentCount || 0} enviados`);
    } catch (err) {
        notifyStatus('ERROR al ejecutar schedule');
    }
}

async function clearSchedulesForDay(dayIndexFromMonday) {
    const monday = getWeekMonday(APP_STATE.weekOffset || 0);
    const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIndexFromMonday, 0, 0, 0, 0);
    const dayEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIndexFromMonday, 23, 59, 59, 999);

    const targets = getSchedule({
        filters: { rangeStart: dayStart.toISOString(), rangeEnd: dayEnd.toISOString() }
    });

    for (const sch of targets) {
        await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: sch._id } });
    }
    await syncRecord('schedules', 'list');
    notifyStatus('Día limpiado');
}

async function clearEntireWeekSchedules() {
    const monday = getWeekMonday(APP_STATE.weekOffset || 0);
    const weekStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate(), 0, 0, 0, 0);
    const weekEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);

    const targets = getSchedule({
        filters: { rangeStart: weekStart.toISOString(), rangeEnd: weekEnd.toISOString() }
    });

    for (const sch of targets) {
        await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: sch._id } });
    }
    await syncRecord('schedules', 'list');
    notifyStatus('Semana limpiada');
}

function getLocalSentTodayCount() {
    const now = new Date();
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Tijuana';
    const todayLocalKey = getDateKeyInZone(now, localZone);
    const todayTijuanaKey = getDateKeyInZone(now, 'America/Tijuana');
    const seenKeys = new Set();
    let total = 0;

    const isToday = rawDate => {
        const keyLocal = getDateKeyInZone(rawDate, localZone);
        const keyTj = getDateKeyInZone(rawDate, 'America/Tijuana');
        return (todayLocalKey && keyLocal === todayLocalKey) || (todayTijuanaKey && keyTj === todayTijuanaKey);
    };

    const parseLogs = raw => {
        if (typeof raw === 'string') {
            try {
                return JSON.parse(raw || '[]');
            } catch (_) {
                return [];
            }
        }
        return Array.isArray(raw) ? raw : [];
    };

    const addFromLogs = (logs, sourceId, fallbackDate = '') => {
        const list = Array.isArray(logs) ? logs : [];
        list.forEach((entry, idx) => {
            if (!entry || typeof entry !== 'object') return;
            const status = String(entry.status || 'sent').trim().toLowerCase();
            if (status && !['sent', 'delivered'].includes(status)) return;
            const rawDate = entry.sentAt || entry.date || entry.timestamp || entry.createdAt || fallbackDate || '';
            if (!isToday(rawDate)) return;
            const count = Number(entry.count ?? entry.sentCount ?? entry.totalSent ?? 1);
            const cleanCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;
            const key = String(entry.batchId || entry.logId || entry._id || `${sourceId}:${entry.email || ''}:${rawDate}:${idx}`);
            if (seenKeys.has(key)) return;
            seenKeys.add(key);
            total += cleanCount;
        });
    };

    const allSchedules = getSchedule({ includeDeleted: true, skipActiveOverlap: false });
    allSchedules.forEach((sch, i) => {
        const fallback = sch?.__isDeleted ? (sch?.deletedAt || sch?.scheduledAt || '') : (sch?.scheduledAt || '');
        addFromLogs(parseLogs(sch?.sentLogs), sch?._id || sch?.originalScheduleId || `sch_${i}`, fallback);
    });

    const campaignLogs = Array.isArray(APP_STATE.wixCampaignLogs)
        ? APP_STATE.wixCampaignLogs
        : (Array.isArray(APP_STATE.records?.sentCampaignLogs) ? APP_STATE.records.sentCampaignLogs : []);
    campaignLogs.forEach((batch, i) => {
        if (!batch) return;
        const recipients = parseLogs(batch.recipientLogs);
        if (recipients.length) {
            addFromLogs(recipients, batch?._id || `batch_${i}`, batch?.sentAt || '');
        } else if (Number(batch.sentCount || 0) > 0) {
            addFromLogs([{
                sentAt: batch.sentAt,
                count: Number(batch.sentCount || 0)
            }], batch?._id || `batch_sum_${i}`, batch?.sentAt || '');
        }
    });

    return total;
}

function getScheduleNextBatchEstimate(sch = {}, prog = {}) {
    if (sch && sch.nextBatchCount !== undefined && sch.nextBatchCount !== null) {
        return Math.max(0, Number(sch.nextBatchCount || 0));
    }
    const pending = Number(prog.pending || 0);
    if (pending <= 0) return 0;

    const batchCfg = getScheduleBatchConfig(sch);
    const scheduleCap = batchCfg.batchLimit > 0 ? batchCfg.batchLimit : Infinity;
    const { dailyLimit, remaining } = getDailyQuotaFrontendSummary();
    const quotaRemaining = dailyLimit > 0 ? remaining : Infinity;

    const allowed = Math.min(pending, scheduleCap, quotaRemaining);
    return Number.isFinite(allowed) ? Math.max(0, allowed) : pending;
}

function getSchedulePaginationState() {
    if (!APP_STATE.schedulePagination || typeof APP_STATE.schedulePagination !== 'object') {
        APP_STATE.schedulePagination = {
            allPage: 1,
            allPageSize: 8,
            weeklyPageSize: 4,
            weeklyDayPages: {}
        };
    }
    return APP_STATE.schedulePagination;
}

function buildSchedulePagerElement({ id, page, totalPages, onPageChange, compact = false }) {
    const pager = document.createElement('div');
    pager.id = id;
    pager.className = compact ? 'timeline-day-pager' : 'all-schedules-pager';
    pager.style.cssText = compact
        ? 'display:flex;align-items:center;justify-content:center;gap:0.35rem;margin-top:auto;padding-top:0.35rem;border-top:1px dashed var(--border);'
        : 'display:flex;align-items:center;justify-content:flex-end;gap:0.4rem;margin-top:0.65rem;flex-wrap:wrap;';

    const makeBtn = (label, title, targetPage, disabled) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-teal btn-sm';
        btn.textContent = label;
        btn.title = title;
        btn.disabled = disabled;
        if (compact) {
            btn.style.padding = '0.22rem 0.5rem';
            btn.style.fontSize = '0.72rem';
            btn.style.lineHeight = '1';
        }
        if (disabled) {
            btn.style.opacity = '0.4';
            btn.style.cursor = 'not-allowed';
        } else {
            btn.addEventListener('click', ev => {
                ev.stopPropagation();
                onPageChange(targetPage);
            });
        }
        return btn;
    };

    const prevLabel = compact ? '<' : 'Anterior';
    const nextLabel = compact ? '>' : 'Siguiente';
    const prevBtn = makeBtn(prevLabel, 'Página anterior', page - 1, page <= 1);
    const info = document.createElement('span');
    info.className = 'mono-tag';
    info.style.fontSize = compact ? '0.68rem' : '0.72rem';
    info.textContent = `${page} / ${totalPages}`;
    const nextBtn = makeBtn(nextLabel, 'Página siguiente', page + 1, page >= totalPages);

    pager.appendChild(prevBtn);
    pager.appendChild(info);
    pager.appendChild(nextBtn);
    return pager;
}

let schedulesRefreshState = {
    rafId: null,
    flags: {
        weekly: false,
        all: false,
        picker: false,
        selectors: false
    }
};

function scheduleSchedulesRefresh(flags = {}) {
    schedulesRefreshState.flags.weekly = schedulesRefreshState.flags.weekly || Boolean(flags.weekly);
    schedulesRefreshState.flags.all = schedulesRefreshState.flags.all || Boolean(flags.all);
    schedulesRefreshState.flags.picker = schedulesRefreshState.flags.picker || Boolean(flags.picker);
    schedulesRefreshState.flags.selectors = schedulesRefreshState.flags.selectors || Boolean(flags.selectors);

    if (schedulesRefreshState.rafId !== null) return;

    const raf = typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : cb => setTimeout(cb, 0);

    schedulesRefreshState.rafId = raf(() => {
        const runFlags = { ...schedulesRefreshState.flags };
        schedulesRefreshState.rafId = null;
        schedulesRefreshState.flags = {
            weekly: false,
            all: false,
            picker: false,
            selectors: false
        };

        if (runFlags.picker && typeof renderScheduleCampaignPicker === 'function') {
            renderScheduleCampaignPicker();
        }
        if (runFlags.selectors && typeof renderScheduleSelectors === 'function') {
            renderScheduleSelectors();
        }
        if (runFlags.weekly) {
            renderWeeklyTimeline({ skipAllList: runFlags.all });
        }
        if (runFlags.all) {
            renderAllSchedulesList();
        }
    });
}

function buildCategoriesIndex() {
    const categories = Array.isArray(APP_STATE.records?.categories) ? APP_STATE.records.categories : [];
    const byId = new Map();
    for (let i = 0; i < categories.length; i++) {
        const cat = categories[i];
        if (!cat) continue;
        const id = String(cat._id || '').trim();
        const nameLower = String(cat.name || '').trim().toLowerCase();
        if (!id || id === '7938425d-b392-46d5-939c-02bdb475671a' || nameLower === 'bloqueados' || nameLower === 'blocked') {
            continue;
        }
        byId.set(id, cat);
    }
    return byId;
}

function renderAllSchedulesList() {
    const container = document.getElementById('allSchedulesListContainer');
    const badge = document.getElementById('allSchedulesCountBadge');
    if (!container) return;

    const pagerState = getSchedulePaginationState();
    const pageSize = Number(pagerState.allPageSize || 8);

    const activeSchedules = getSchedule();
    const deletedSchedules = getSchedule({ onlyDeleted: true });

    const activeFilters = new Set(
        Array.isArray(APP_STATE.scheduleStatusFilters) && APP_STATE.scheduleStatusFilters.length
            ? APP_STATE.scheduleStatusFilters.map(s => String(s).toLowerCase())
            : ['all']
    );
    const showAll = activeFilters.has('all');
    const companyFilter = String(APP_STATE.scheduleCompanyFilter || 'all').toLowerCase();
    const testFilter = String(APP_STATE.scheduleTestFilter || 'all').toLowerCase();
    const q = String(APP_STATE.scheduleSearchQuery || '').trim().toLowerCase();

    const pool = [];
    if (showAll || activeFilters.has('active')) {
        activeSchedules.forEach(s => {
            if (!s.__wasSent) pool.push(s);
        });
    }
    if (showAll || activeFilters.has('sent')) {
        activeSchedules.forEach(s => {
            if (s.__wasSent) pool.push(s);
        });
    }
    if (showAll || activeFilters.has('deleted')) {
        deletedSchedules.forEach(d => pool.push(d));
    }

    const schedules = pool
        .filter(item => {
            const camp = resolveCampaignWithSnapshot(item.campaignId, item.campaignTitle || item.name || '', item.campaignSnapshot || null);
            const comp = String((camp && camp.company) || item.company || 'grupo6').toLowerCase();
            if (companyFilter !== 'all' && comp !== companyFilter) return false;

            const isTest = Boolean(item.isTestCampaign || item.isTest);
            if (testFilter === 'test' && !isTest) return false;
            if (testFilter === 'real' && isTest) return false;

            if (!q) return true;
            const nameStr = String(item.name || '').toLowerCase();
            const campTitle = String((camp && camp.title) || '').toLowerCase();
            const statusStr = String(item.status || '').toLowerCase();
            return nameStr.includes(q) || campTitle.includes(q) || statusStr.includes(q) || String(item._id || '').toLowerCase().includes(q);
        })
        .sort((a, b) => getScheduleCreationTime(b) - getScheduleCreationTime(a));

    const totalPages = Math.max(1, Math.ceil(schedules.length / pageSize));
    const currentPage = Math.min(totalPages, Math.max(1, Number(pagerState.allPage || 1)));
    pagerState.allPage = currentPage;

    const startIdx = (currentPage - 1) * pageSize;
    const pageSchedules = schedules.slice(startIdx, startIdx + pageSize);

    if (badge) badge.textContent = String(schedules.length);

    let toolbar = document.getElementById('schedulesSingleRowToolbar');
    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'schedulesSingleRowToolbar';
        toolbar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;margin-bottom:0.7rem;';
        container.parentNode.insertBefore(toolbar, container);
    }

    let bottomToolbar = document.getElementById('allSchedulesBottomToolbar');
    if (!bottomToolbar) {
        bottomToolbar = document.createElement('div');
        bottomToolbar.id = 'allSchedulesBottomToolbar';
        bottomToolbar.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;margin-top:0.55rem;';
        container.parentNode.insertBefore(bottomToolbar, container.nextSibling);
    }

    const rowHeightPx = 128;
    const rowGapPx = 10;
    const rowsCount = 2;
    const fixedListHeight = rowsCount * rowHeightPx + (rowsCount - 1) * rowGapPx;
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
    container.style.gridTemplateRows = `repeat(${rowsCount}, ${rowHeightPx}px)`;
    container.style.gridAutoRows = `${rowHeightPx}px`;
    container.style.gap = `${rowGapPx}px`;
    container.style.height = `${fixedListHeight}px`;
    container.style.minHeight = `${fixedListHeight}px`;
    container.style.maxHeight = `${fixedListHeight}px`;
    container.style.overflow = 'hidden';

    const statusBtns = [
        { val: 'all', label: 'Todos' },
        { val: 'active', label: 'Activos' },
        { val: 'sent', label: 'Enviados' },
        { val: 'deleted', label: 'Eliminados' }
    ];

    toolbar.innerHTML = `
        ${statusBtns.map(o => {
            const isOn = o.val === 'all' ? showAll : activeFilters.has(o.val);
            return `<button type="button" class="btn-teal btn-sm" data-st="${o.val}" style="${isOn ? 'outline:2px solid #fff;' : 'opacity:0.75;'}">${o.label}</button>`;
        }).join('')}
        <select id="schedulesCompanySel" class="grid-input compact-select" style="width:auto;padding:0.3rem 0.5rem;">
            <option value="all" ${companyFilter === 'all' ? 'selected' : ''}>Empresa: Todas</option>
            <option value="grupo6" ${companyFilter === 'grupo6' ? 'selected' : ''}>Grupo 6</option>
            <option value="solark" ${companyFilter === 'solark' ? 'selected' : ''}>SolarK</option>
        </select>
        <select id="schedulesTypeSel" class="grid-input compact-select" style="width:auto;padding:0.3rem 0.5rem;">
            <option value="all" ${testFilter === 'all' ? 'selected' : ''}>Tipo: Todos</option>
            <option value="real" ${testFilter === 'real' ? 'selected' : ''}>Reales</option>
            <option value="test" ${testFilter === 'test' ? 'selected' : ''}>Pruebas</option>
        </select>
        <input type="search" id="schedulesSingleSearch" class="grid-input" placeholder="Buscar..." value="${escapeHtmlBasic(q)}" style="flex:1;min-width:160px;padding:0.3rem 0.55rem;" />
    `;

    toolbar.querySelectorAll('[data-st]').forEach(btn => {
        btn.addEventListener('click', () => {
            const v = btn.dataset.st;
            if (v === 'all') {
                APP_STATE.scheduleStatusFilters = ['all'];
            } else {
                const next = new Set(Array.from(activeFilters).filter(x => x !== 'all'));
                if (next.has(v)) next.delete(v);
                else next.add(v);
                APP_STATE.scheduleStatusFilters = next.size ? Array.from(next) : ['all'];
            }
            pagerState.allPage = 1;
            container.dataset.renderedSig = '';
            scheduleSchedulesRefresh({ all: true });
        });
    });

    toolbar.querySelector('#schedulesCompanySel')?.addEventListener('change', ev => {
        APP_STATE.scheduleCompanyFilter = ev.target.value;
        pagerState.allPage = 1;
        container.dataset.renderedSig = '';
        scheduleSchedulesRefresh({ all: true });
    });

    toolbar.querySelector('#schedulesTypeSel')?.addEventListener('change', ev => {
        APP_STATE.scheduleTestFilter = ev.target.value;
        pagerState.allPage = 1;
        container.dataset.renderedSig = '';
        scheduleSchedulesRefresh({ all: true });
    });

    toolbar.querySelector('#schedulesSingleSearch')?.addEventListener('input', ev => {
        APP_STATE.scheduleSearchQuery = ev.target.value || '';
        pagerState.allPage = 1;
        container.dataset.renderedSig = '';
        scheduleSchedulesRefresh({ all: true });
    });

    const filterSig = `${Array.from(activeFilters).join(',')}|${companyFilter}|${testFilter}|${q}|p:${currentPage}/${totalPages}`;
    const sig = `${filterSig}|` + pageSchedules.map(sch => {
        const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null);
        const prog = getScheduleAudienceProgress(sch);
        const nextBatch = getScheduleNextBatchEstimate(sch, prog);
        const failedLen = getFailedScheduleEmails(sch).length;
        const st = sch.stats || {};
        const campHash = camp ? (camp.__htmlHash || (camp.__htmlHash = computeContentHash(camp.htmlContent || ''))) : '';
        return `${sch._id}:${sch.__isDeleted}:${sch.__wasSent}:${sch.name || ''}:${sch._createdDate || ''}:${sch.scheduledAt}:${sch.status}:${sch.categoryIds}:${sch.batchLimit}:${prog.sent}/${prog.total}:${nextBatch}:${failedLen}:${st.delivered || 0}:${st.opens || 0}:${st.clicks || 0}:${camp ? `${camp.title}:${camp.color}:${camp.company}:${campHash}` : 'none'}`;
    }).join('|');

    if (container.dataset.renderedSig === sig && container.querySelectorAll('.rich-tile').length === pageSchedules.length) {
        return;
    }

    container.dataset.renderedSig = sig;
    container.innerHTML = '';
    bottomToolbar.innerHTML = '';

    if (!pageSchedules.length) {
        container.innerHTML = '<span class="mono-tag">Sin schedules que coincidan con los filtros</span>';
        return;
    }

    const categoryById = buildCategoriesIndex();

    pageSchedules.forEach(sch => {
        const dt = new Date(sch.scheduledAt);
        const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null);
        const campColor = (camp && camp.color) || '#34d399';
        const comp = getCompanyMeta(camp && camp.company);
        const catIds = JSON.parse(sch.categoryIds || '[]');
        const catNames = catIds
            .map(id => categoryById.get(String(id).trim()))
            .filter(Boolean)
            .map(c => c.name)
            .filter(Boolean)
            .join(', ');
        const failedEmails = getFailedScheduleEmails(sch);
        const batchCfg = getScheduleBatchConfig(sch);
        const prog = getScheduleAudienceProgress(sch);
        const nextBatch = getScheduleNextBatchEstimate(sch, prog);
        const stMetrics = sch.stats || prog.stats || {};
        const isTest = Boolean(sch.isTestCampaign || sch.isTest);
        const isDeleted = Boolean(sch.__isDeleted);
        const wasSent = Boolean(sch.__wasSent);
        const statusRaw = String(sch.status || 'pending').toLowerCase();
        const statusLabel = isDeleted
            ? (wasSent ? 'enviado' : 'eliminado')
            : statusRaw === 'pending'
                ? 'pendiente'
                : (sch.status || 'pending');
        const statusColor = isDeleted
            ? (wasSent ? '#eab308' : '#cbd5e1')
            : statusRaw === 'sent'
                ? '#34d399'
                : statusRaw === 'paused'
                    ? '#fbbf24'
                    : '#60a5fa';
        const accentColor = isDeleted ? statusColor : campColor;
        const backdropHtml = buildCampaignBackdropHtml(camp || (camp && camp.htmlContent), accentColor);
        const customName = String(sch.name || '').trim();
        const campTitle = camp ? camp.title : 'Campaña';

        const row = document.createElement('div');
        row.className = 'rich-tile';
        row.style.setProperty('--accent-color', accentColor);
        row.style.position = 'relative';
        row.style.overflow = 'hidden';
        row.style.cursor = 'pointer';
        row.style.height = '100%';
        row.style.margin = '0';
        row.style.padding = '0.6rem 0.65rem';
        row.style.display = 'flex';
        row.style.flexDirection = 'column';
        row.style.justifyContent = 'space-between';
        row.style.gap = '0.35rem';
        if (isDeleted && wasSent) {
            row.style.background = 'rgba(234, 179, 8, 0.1)';
        } else if (isDeleted) {
            row.style.filter = 'grayscale(100%)';
        }

        if (backdropHtml) {
            row.insertAdjacentHTML('afterbegin', backdropHtml);
        }

        row.addEventListener('click', ev => {
            if (ev.target.closest('button')) return;
            APP_STATE.statsSelectedScheduleId = sch.originalScheduleId || sch._id;
            APP_STATE.statsCategoryTab = 'recipients';
            switchSectionView('stats');
            renderStatsSection();
        });

        const left = document.createElement('div');
        left.className = 'all-schedules-row-main';
        left.style.position = 'relative';
        left.style.zIndex = '1';
        left.style.minWidth = '0';

        const top = document.createElement('div');
        top.className = 'rich-tile-top';

        const compDot = document.createElement('span');
        compDot.className = 'company-dot';
        compDot.style.setProperty('--company-color', isDeleted && !wasSent ? '#94a3b8' : comp.color);

        const title = document.createElement('div');
        title.className = 'rich-tile-title';
        title.style.whiteSpace = 'nowrap';
        title.style.overflow = 'hidden';
        title.style.textOverflow = 'ellipsis';
        title.textContent = `${isTest ? '[PRUEBA] ' : ''}${customName ? `${customName} · ${campTitle}` : campTitle}`;

        const statusBadge = document.createElement('span');
        statusBadge.className = 'mono-tag';
        statusBadge.textContent = statusLabel;
        statusBadge.style.color = statusColor;
        statusBadge.style.borderColor = statusColor;

        top.appendChild(compDot);
        top.appendChild(title);
        top.appendChild(statusBadge);

        const meta = document.createElement('div');
        meta.className = 'rich-tile-meta';
        meta.style.whiteSpace = 'nowrap';
        meta.style.overflow = 'hidden';
        meta.style.textOverflow = 'ellipsis';
        const dateStr = dt.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
        const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const batchTag = batchCfg.batchLimit > 0 ? `lote:${batchCfg.batchLimit}` : 'sin límite';
        meta.textContent = `${dateStr} · ${timeStr} · ${catNames || 'Todas'} · ${batchTag}`;

        const progressWrap = document.createElement('div');
        progressWrap.style.marginTop = '0.28rem';
        progressWrap.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.25rem;flex-wrap:wrap;margin-bottom:0.18rem;">
                <span class="mono-tag">${prog.sent}/${prog.total} (${prog.pct}%)</span>
                <span class="mono-tag">Pend: ${prog.pending}</span>
                <span class="mono-tag">Rec:${stMetrics.delivered || 0} · Op:${stMetrics.opens || 0} · Cl:${stMetrics.clicks || 0}</span>
            </div>
            <div style="width:100%;height:5px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;">
                <div style="width:${prog.pct}%;height:100%;background:${accentColor};transition:width 0.25s ease;"></div>
            </div>
        `;

        left.appendChild(top);
        left.appendChild(meta);
        left.appendChild(progressWrap);

        const actions = document.createElement('div');
        actions.className = 'rich-tile-actions';
        actions.style.position = 'relative';
        actions.style.zIndex = '1';
        actions.style.justifyContent = 'flex-end';

        if (!isDeleted) {
            const runBtn = document.createElement('button');
            runBtn.type = 'button';
            runBtn.className = 'timeline-mini-icon';
            runBtn.title = 'Ejecutar lote ahora';
            runBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
            runBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                runScheduleNow(sch);
            });

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'timeline-mini-icon';
            editBtn.dataset.editSchedule = '1';
            editBtn.title = 'Editar';
            editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            editBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                openScheduleEditModal(sch, editBtn);
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'timeline-mini-icon';
            delBtn.title = 'Eliminar';
            delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
            delBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                if (APP_STATE.selectedTimelineEventId === sch._id) {
                    APP_STATE.selectedTimelineEventId = null;
                }
                deleteRecordClick('schedules', sch._id);
            });

            const retryBtn = document.createElement('button');
            retryBtn.type = 'button';
            retryBtn.className = 'timeline-mini-icon';
            retryBtn.title = `Reintentar fallidos (${failedEmails.length})`;
            retryBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i>';
            retryBtn.addEventListener('click', async ev => {
                ev.stopPropagation();
                const emailsToRetry = getFailedScheduleEmails(sch);
                if (!emailsToRetry.length) {
                    notifyStatus('Sin fallidos registrados');
                    return;
                }
                try {
                    await callBackend('api', {
                        entity: 'schedules',
                        action: 'retryFailed',
                        payload: {
                            scheduleId: sch._id,
                            emails: emailsToRetry
                        }
                    });
                    await syncRecord('schedules', 'list');
                    if (typeof fetchWixLogs === 'function') {
                        await fetchWixLogs(false);
                    }
                    notifyStatus(`Reintento enviado (${emailsToRetry.length})`);
                } catch (err) {
                    notifyStatus('ERROR');
                }
            });

            actions.appendChild(runBtn);
            actions.appendChild(editBtn);
            actions.appendChild(delBtn);
            actions.appendChild(retryBtn);
        }

        row.appendChild(left);
        row.appendChild(actions);
        container.appendChild(row);
    });

    if (totalPages > 1) {
        bottomToolbar.appendChild(buildSchedulePagerElement({
            id: 'allSchedulesPager',
            page: currentPage,
            totalPages,
            compact: false,
            onPageChange: targetPage => {
                pagerState.allPage = targetPage;
                container.dataset.renderedSig = '';
                scheduleSchedulesRefresh({ all: true });
            }
        }));
    }
}

function renderWeeklyTimeline(options = {}) {
    const container = document.getElementById('weeklyTimelineContainer');
    if (!container) return;

    const pagerState = getSchedulePaginationState();
    const weeklyPageSize = Number(pagerState.weeklyPageSize || 4);

    const weekOffset = Number(APP_STATE.weekOffset || 0);
    const monday = getWeekMonday(weekOffset);
    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

    const activeSchedules = getSchedule();
    const sentArchivedSchedules = getSchedule({ onlyDeleted: true, skipActiveOverlap: true }).filter(
        sch => sch.__wasSent
    );

    const schedules = [...activeSchedules, ...sentArchivedSchedules].sort((a, b) =>
        new Date(a.scheduledAt) - new Date(b.scheduledAt)
    );

    const weekPagesSig = Array.from({ length: 7 }, (_, i) => {
        const dayKey = `${weekOffset}:${i}`;
        return `${dayKey}=${Number(pagerState.weeklyDayPages[dayKey] || 1)}`;
    }).join(',');

    const sig = `${weekOffset}|${weekPagesSig}|` + schedules.map(sch => {
        const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null);
        const prog = getScheduleAudienceProgress(sch);
        const st = sch.stats || {};
        const campHash = camp ? (camp.__htmlHash || (camp.__htmlHash = computeContentHash(camp.htmlContent || ''))) : '';
        return `${sch._id}:${sch.__isDeleted}:${sch.name || ''}:${sch.scheduledAt}:${sch.status}:${sch.categoryIds}:${prog.sent}/${prog.total}:${prog.pending}:${st.delivered || 0}:${st.opens || 0}:${st.clicks || 0}:${camp ? `${camp.title}:${camp.color}:${camp.company}:${campHash}` : 'none'}`;
    }).join('|');

    const attachToolbar = (card, sch) => {
        const failedEmails = getFailedScheduleEmails(sch);
        const toolbar = document.createElement('div');
        toolbar.className = 'timeline-event-toolbar';
        toolbar.style.cssText = 'position:relative;z-index:2;display:flex;align-items:center;gap:0.25rem;margin-top:auto;flex-shrink:0;';

        const runBtn = document.createElement('button');
        runBtn.type = 'button';
        runBtn.className = 'timeline-mini-icon';
        runBtn.title = 'Ejecutar lote ahora';
        runBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
        runBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            runScheduleNow(sch);
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'timeline-mini-icon';
        editBtn.dataset.editSchedule = '1';
        editBtn.title = 'Editar';
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            openScheduleEditModal(sch, editBtn);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'timeline-mini-icon';
        delBtn.title = 'Eliminar';
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (APP_STATE.selectedTimelineEventId === sch._id) {
                APP_STATE.selectedTimelineEventId = null;
            }
            deleteRecordClick('schedules', sch._id);
        });

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'timeline-mini-icon';
        retryBtn.title = `Reintentar fallidos (${failedEmails.length})`;
        retryBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i>';
        retryBtn.addEventListener('click', async ev => {
            ev.stopPropagation();
            const emailsToRetry = getFailedScheduleEmails(sch);
            if (!emailsToRetry.length) {
                notifyStatus('Sin fallidos registrados');
                return;
            }
            try {
                await callBackend('api', {
                    entity: 'schedules',
                    action: 'retryFailed',
                    payload: {
                        scheduleId: sch._id,
                        emails: emailsToRetry
                    }
                });
                await syncRecord('schedules', 'list');
                if (typeof fetchWixLogs === 'function') {
                    await fetchWixLogs(false);
                }
                notifyStatus(`Reintento enviado (${emailsToRetry.length})`);
            } catch (err) {
                notifyStatus('ERROR');
            }
        });

        toolbar.appendChild(runBtn);
        toolbar.appendChild(editBtn);
        toolbar.appendChild(delBtn);
        toolbar.appendChild(retryBtn);
        card.appendChild(toolbar);
    };

    if (container.dataset.renderedSig === sig && container.querySelector('.timeline-week-grid')) {
        container.querySelectorAll('.timeline-event-card').forEach(card => {
            const schId = card.dataset.scheduleId;
            const existingToolbar = card.querySelector('.timeline-event-toolbar');
            const isSelected = APP_STATE.selectedTimelineEventId === schId;
            if (!isSelected && existingToolbar) {
                existingToolbar.remove();
            } else if (isSelected && !existingToolbar) {
                const sch = schedules.find(s => s._id === schId);
                if (sch && !sch.__isDeleted) attachToolbar(card, sch);
            }
        });
        if (!options.skipAllList) scheduleSchedulesRefresh({ all: true });
        return;
    }

    container.dataset.renderedSig = sig;
    container.innerHTML = '';

    const navBar = document.createElement('div');
    navBar.className = 'timeline-week-nav';
    navBar.addEventListener('click', ev => ev.stopPropagation());

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'timeline-week-btn';
    prevBtn.textContent = '‹';
    prevBtn.addEventListener('click', () => {
        APP_STATE.weekOffset = Number(APP_STATE.weekOffset || 0) - 1;
        scheduleSchedulesRefresh({ weekly: true, selectors: true });
    });

    const dd = String(monday.getDate()).padStart(2, '0');
    const mm = String(monday.getMonth() + 1).padStart(2, '0');
    const labelSpan = document.createElement('span');
    labelSpan.className = 'timeline-week-label';
    labelSpan.textContent = `Semana del ${dd}/${mm}`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'timeline-week-btn';
    nextBtn.textContent = '›';
    nextBtn.addEventListener('click', () => {
        APP_STATE.weekOffset = Number(APP_STATE.weekOffset || 0) + 1;
        scheduleSchedulesRefresh({ weekly: true, selectors: true });
    });

    const todayBtn = document.createElement('button');
    todayBtn.type = 'button';
    todayBtn.className = 'timeline-week-today-btn';
    todayBtn.textContent = 'Hoy';
    todayBtn.addEventListener('click', () => {
        APP_STATE.weekOffset = 0;
        scheduleSchedulesRefresh({ weekly: true, selectors: true });
    });

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'timeline-week-date-input';
    const yyyy = monday.getFullYear();
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    dateInput.addEventListener('change', () => {
        if (!dateInput.value) return;
        const parts = dateInput.value.split('-').map(Number);
        if (parts.length !== 3 || parts.some(Number.isNaN)) return;
        const pickedDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
        const day = pickedDate.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const pickedMonday = new Date(pickedDate.getFullYear(), pickedDate.getMonth(), pickedDate.getDate() + diffToMonday, 0, 0, 0, 0);
        const baseMonday = getWeekMonday(0);
        const msPerDay = 24 * 60 * 60 * 1000;
        const diffDays = Math.round((pickedMonday.getTime() - baseMonday.getTime()) / msPerDay);
        APP_STATE.weekOffset = Math.round(diffDays / 7);
        scheduleSchedulesRefresh({ weekly: true, selectors: true });
    });

    navBar.appendChild(prevBtn);
    navBar.appendChild(labelSpan);
    navBar.appendChild(nextBtn);
    navBar.appendChild(todayBtn);
    navBar.appendChild(dateInput);
    container.appendChild(navBar);

    const gridWrap = document.createElement('div');
    gridWrap.className = 'timeline-week-grid';
    gridWrap.style.alignItems = 'stretch';

    const dayCardHeightPx = 104;
    const dayCardGapPx = 8;
    const pagerReservePx = 38;
    const fixedDayEventsHeight = weeklyPageSize * dayCardHeightPx + Math.max(0, weeklyPageSize - 1) * dayCardGapPx + pagerReservePx;

    const categoryById = buildCategoriesIndex();

    for (let i = 0; i < 7; i++) {
        const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 0, 0, 0, 0);
        const dayEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 23, 59, 59, 999);

        const col = document.createElement('div');
        col.className = 'timeline-day-col';
        col.style.display = 'flex';
        col.style.flexDirection = 'column';
        col.style.height = '100%';
        col.style.minWidth = '0';

        const header = document.createElement('div');
        header.className = 'timeline-day-header';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'timeline-day-name';
        titleSpan.textContent = dayNames[i];

        const daySchedules = schedules.filter(s => {
            const dt = new Date(s.scheduledAt);
            return dt >= dayStart && dt <= dayEnd;
        });

        const dayKey = `${weekOffset}:${i}`;
        const totalDayPages = Math.max(1, Math.ceil(daySchedules.length / weeklyPageSize));
        const dayPage = Math.min(totalDayPages, Math.max(1, Number(pagerState.weeklyDayPages[dayKey] || 1)));
        pagerState.weeklyDayPages[dayKey] = dayPage;
        const dayStartIdx = (dayPage - 1) * weeklyPageSize;
        const dayPageSchedules = daySchedules.slice(dayStartIdx, dayStartIdx + weeklyPageSize);

        const countPill = document.createElement('span');
        countPill.className = 'timeline-day-count';
        countPill.textContent = String(daySchedules.length);

        header.appendChild(titleSpan);
        header.appendChild(countPill);

        const eventsWrap = document.createElement('div');
        eventsWrap.className = 'timeline-day-events';
        eventsWrap.style.display = 'flex';
        eventsWrap.style.flexDirection = 'column';
        eventsWrap.style.gap = `${dayCardGapPx}px`;
        eventsWrap.style.height = `${fixedDayEventsHeight}px`;
        eventsWrap.style.minHeight = `${fixedDayEventsHeight}px`;
        eventsWrap.style.maxHeight = `${fixedDayEventsHeight}px`;
        eventsWrap.style.overflow = 'hidden';
        eventsWrap.style.minWidth = '0';

        if (!daySchedules.length) {
            const emptySlot = document.createElement('div');
            emptySlot.className = 'timeline-empty-slot';
            emptySlot.textContent = 'Libre';
            eventsWrap.appendChild(emptySlot);
        }

        dayPageSchedules.forEach(sch => {
            const dt = new Date(sch.scheduledAt);
            const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null);
            const prog = getScheduleAudienceProgress(sch);
            const stMetrics = sch.stats || prog.stats || {};
            const statusLower = String(sch.status || '').toLowerCase();
            const isCompleted = statusLower === 'sent' || (prog.total > 0 && prog.pending === 0);
            const campColor = (camp && camp.color) || '#34d399';
            const comp = getCompanyMeta(camp && camp.company);
            const catIds = JSON.parse(sch.categoryIds || '[]');
            const catNames = catIds
                .map(id => categoryById.get(String(id).trim()))
                .filter(Boolean)
                .map(c => c.name)
                .filter(Boolean)
                .join(', ');
            const backdropHtml = buildCampaignBackdropHtml(camp || (camp && camp.htmlContent), campColor);
            const customName = String(sch.name || '').trim();
            const campTitle = camp ? camp.title : 'Campaña';
            const fullTitleText = customName ? `${customName} · ${campTitle}` : campTitle;

            const evCard = document.createElement('div');
            evCard.className = 'timeline-event-card';
            evCard.dataset.scheduleId = sch._id;
            evCard.title = fullTitleText;
            evCard.style.setProperty('--camp-color', campColor);
            evCard.style.position = 'relative';
            evCard.style.overflow = 'hidden';
            evCard.style.height = `${dayCardHeightPx}px`;
            evCard.style.flexShrink = '0';
            evCard.style.minWidth = '0';
            evCard.style.display = 'flex';
            evCard.style.flexDirection = 'column';
            evCard.style.justifyContent = 'space-between';
            evCard.style.gap = '0.18rem';

            if (isCompleted) {
                evCard.style.filter = 'grayscale(50%)';
            }

            if (backdropHtml) {
                evCard.insertAdjacentHTML('afterbegin', backdropHtml);
                if (isCompleted) {
                    const backdropEl = evCard.querySelector('.mg-card-html-backdrop');
                    if (backdropEl) backdropEl.style.filter = 'grayscale(50%) contrast(1.08)';
                }
            }

            const headRow = document.createElement('div');
            headRow.className = 'timeline-event-head';
            headRow.style.cssText = 'position:relative;z-index:1;flex-shrink:0;min-width:0;';

            const timeWrap = document.createElement('div');
            timeWrap.className = 'timeline-event-time-wrap';

            const compDot = document.createElement('span');
            compDot.className = 'company-dot';
            compDot.style.setProperty('--company-color', comp.color);

            const timeTag = document.createElement('span');
            timeTag.className = 'timeline-event-time';
            timeTag.textContent = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            timeWrap.appendChild(compDot);
            timeWrap.appendChild(timeTag);
            headRow.appendChild(timeWrap);

            const titleEl = document.createElement('div');
            titleEl.className = 'timeline-event-title';
            titleEl.style.cssText = 'position:relative;z-index:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:0;';
            titleEl.textContent = fullTitleText;

            const catsEl = document.createElement('div');
            catsEl.className = 'timeline-event-cats';
            catsEl.style.cssText = 'position:relative;z-index:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:0;';
            catsEl.textContent = `${catNames || 'Todas'} · ${prog.sent}/${prog.total} (${prog.pct}%) · Op:${stMetrics.opens || 0} · Cl:${stMetrics.clicks || 0} · ${isCompleted ? 'sent' : (sch.status || 'pending')}`;

            evCard.appendChild(headRow);
            evCard.appendChild(titleEl);
            evCard.appendChild(catsEl);

            if (!sch.__isDeleted && APP_STATE.selectedTimelineEventId === sch._id) {
                attachToolbar(evCard, sch);
            }

            evCard.addEventListener('click', ev => {
                ev.stopPropagation();
                if (sch.__isDeleted) return;
                APP_STATE.selectedTimelineEventId =
                    APP_STATE.selectedTimelineEventId === sch._id ? null : sch._id;
                scheduleSchedulesRefresh({ weekly: true });
            });

            eventsWrap.appendChild(evCard);
        });

        const pagerSlot = document.createElement('div');
        pagerSlot.style.height = `${pagerReservePx}px`;
        pagerSlot.style.display = 'flex';
        pagerSlot.style.alignItems = 'center';
        pagerSlot.style.justifyContent = 'center';
        pagerSlot.style.marginTop = 'auto';

        if (totalDayPages > 1) {
            pagerSlot.appendChild(buildSchedulePagerElement({
                id: `weeklyDayPager-${weekOffset}-${i}`,
                page: dayPage,
                totalPages: totalDayPages,
                compact: true,
                onPageChange: targetPage => {
                    pagerState.weeklyDayPages[dayKey] = targetPage;
                    container.dataset.renderedSig = '';
                    scheduleSchedulesRefresh({ weekly: true });
                }
            }));
        }
        eventsWrap.appendChild(pagerSlot);

        const footer = document.createElement('div');
        footer.className = 'timeline-day-footer';

        const clearDayBtn = document.createElement('button');
        clearDayBtn.type = 'button';
        clearDayBtn.className = 'timeline-clear-day-btn';
        clearDayBtn.innerHTML = '<i class="fa-solid fa-broom"></i>';
        clearDayBtn.addEventListener('click', () => clearSchedulesForDay(i));
        footer.appendChild(clearDayBtn);

        col.appendChild(header);
        col.appendChild(eventsWrap);
        col.appendChild(footer);
        gridWrap.appendChild(col);
    }

    container.appendChild(gridWrap);
    if (!options.skipAllList) scheduleSchedulesRefresh({ all: true });
}



function isOnlyAdminPickedInSchedule() {
    const adminIds = new Set(
        (APP_STATE.records.categories || [])
            .filter(c => String(c.name || '').trim().toUpperCase() === 'ADMIN')
            .map(c => c._id)
    );
    if (!adminIds.size) return false;
    if (APP_STATE.pickedScheduleCategories.size !== 1) return false;
    const onlyId = Array.from(APP_STATE.pickedScheduleCategories)[0];
    return adminIds.has(onlyId);
}

function syncTestButtonVisibility() {
    const btn = document.getElementById('sendTestAdminButton');
    if (!btn) return;
    btn.classList.toggle('hidden-view', !isOnlyAdminPickedInSchedule());
}

async function sendTestAdminButtonClick() {
    ensureScheduleNameInput();
    const campaignId = document.getElementById('scheduleCampaignSelect')?.value;
    const scheduleName = String(document.getElementById('scheduleNameInput')?.value || '').trim();
    if (!campaignId) {
        notifyStatus('Selecciona una campaña primero');
        return;
    }
    if (!isOnlyAdminPickedInSchedule()) {
        notifyStatus('Selecciona solo ADMIN');
        return;
    }

    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('La campaña necesita asunto y contenido HTML');
        return;
    }

    const dailyLimit = Number(APP_STATE.dailyEmailLimit ?? 0);
    const sentToday = getLocalSentTodayCount();
    const remainingDaily = dailyLimit > 0 ? Math.max(0, dailyLimit - sentToday) : Infinity;
    if (remainingDaily <= 0) {
        notifyStatus(`Límite diario alcanzado (${sentToday}/${dailyLimit})`);
        return;
    }

    const rawBatch = Number(document.getElementById('scheduleBatchLimitInput')?.value);
    const requestedBatch = Number.isFinite(rawBatch) && rawBatch > 0 ? Math.floor(rawBatch) : Infinity;
    const batchLimit = Number.isFinite(Math.min(requestedBatch, remainingDaily))
        ? Math.min(requestedBatch, remainingDaily)
        : 0;

    const adminCatIds = (APP_STATE.records.categories || [])
        .filter(c => String(c.name || '').trim().toUpperCase() === 'ADMIN')
        .map(c => String(c._id));

    const adminContacts = (APP_STATE.records.contacts || []).filter(c => {
        if (c.active === false) return false;
        const ids = Array.from(getContactCategoryIds(c)).map(String);
        return ids.some(id => adminCatIds.includes(id));
    });

    try {
        notifyStatus('Enviando prueba a ADMIN...');
        const res = await callBackend('api', {
            entity: 'campaigns',
            action: 'sendTestCampaign',
            payload: { campaignId, name: scheduleName, batchLimit }
        });

        const nowIso = new Date().toISOString();
        const sentEmails = Array.isArray(res.sentEmails)
            ? res.sentEmails
            : adminContacts.slice(0, Number(res.sentCount || 0)).map(c => c.email);

        const sentLogs = sentEmails.map(email => ({
            email,
            status: 'sent',
            date: nowIso,
            subject: camp.title
        }));

        const sentCount = Number(res.sentCount ?? sentLogs.length);
        if (sentCount === 0 && sentLogs.length > 0) {
            const testEntry = {
                _id: `test-${campaignId}-${Date.now()}`,
                campaignId,
                name: scheduleName,
                categoryIds: JSON.stringify(adminCatIds),
                scheduledAt: nowIso,
                status: 'pending',
                isTestCampaign: true,
                sentLogs: JSON.stringify(sentLogs)
            };

            APP_STATE.records.schedules = [
                testEntry,
                ...(APP_STATE.records.schedules || [])
            ];
            const timelineEl = document.getElementById('weeklyTimelineContainer');
            const allListEl = document.getElementById('allSchedulesListContainer');
            if (timelineEl) timelineEl.dataset.renderedSig = '';
            if (allListEl) allListEl.dataset.renderedSig = '';
            refreshSelectorOptions();
            renderWeeklyTimeline();
            renderStatsSection();
        }

        notifyStatus(`Enviados: ${sentCount} / ${res.contactsMatched || adminContacts.length} ADMIN`);
        await fetchWixLogs(false);
    } catch (err) {
        notifyStatus('ERROR');
    }
}

document.getElementById('saveScheduleButton').addEventListener('click', () => saveRecordClick('schedules'));
document.getElementById('resetScheduleButton').addEventListener('click', () => resetRecordClick('schedules'));
document.getElementById('clearWeekSchedulesButton').addEventListener('click', clearWeekSchedulesButtonClick);
document.getElementById('sendTestAdminButton').addEventListener('click', sendTestAdminButtonClick);
document.querySelectorAll('.period-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => setSchedulePeriod(btn.dataset.period));
});