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

function getScheduleAudienceProgress(sch = {}) {
    const catIds = parseJsonArraySafe(sch.categoryIds).map(String);
    const targetSet = new Set(catIds);
    const contacts = APP_STATE.records.contacts || [];
    const matched = contacts.filter(c => {
        if (c.active === false) return false;
        const st = String(c.status || '').trim().toLowerCase();
        if (st && st !== 'active' && ['bounced', 'unsubscribed', 'invalid', 'spam'].includes(st)) return false;
        if (!targetSet.size) return false;
        const cCats = Array.from(getContactCategoryIds(c)).map(String);
        return cCats.some(id => targetSet.has(id));
    });

    const logs = parseJsonArraySafe(sch.sentLogs);
    const sentSet = new Set(
        logs
            .filter(l => !l.status || ['sent', 'delivered'].includes(String(l.status).toLowerCase()))
            .map(l => String(l.email || '').trim().toLowerCase())
            .filter(Boolean)
    );

    let sentMatched = 0;
    matched.forEach(c => {
        const em = String(c.email || '').trim().toLowerCase();
        if (em && sentSet.has(em)) sentMatched++;
    });

    const total = Math.max(matched.length, sentSet.size);
    const sent = Math.max(sentMatched, sentSet.size);
    const pending = Math.max(0, total - sent);
    const pct = total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;
    return { total, sent, pending, pct };
}

async function loadDailyEmailLimitSetting() {
    const token = String(
        APP_STATE.token ||
        APP_STATE.sessionToken ||
        APP_STATE.authToken ||
        localStorage.getItem('sessionToken') ||
        localStorage.getItem('token') ||
        ''
    ).trim();

    if (!token) {
        if (APP_STATE.dailyEmailLimit === undefined) {
            APP_STATE.dailyEmailLimit = 300;
        }
        const input = document.getElementById('globalDailyLimitInput');
        if (input) input.value = String(APP_STATE.dailyEmailLimit);
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        if (batchInput && document.activeElement !== batchInput) {
            batchInput.value = String(APP_STATE.dailyEmailLimit);
        }
        return;
    }

    try {
        const res = await callBackend('api', {
            entity: 'systemSettings',
            action: 'getDailyLimit',
            payload: {}
        });
        const val = Number(res.dailyLimit ?? 300);
        APP_STATE.dailyEmailLimit = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 300;
    } catch (err) {
        if (APP_STATE.dailyEmailLimit === undefined) {
            APP_STATE.dailyEmailLimit = 300;
        }
    }
    const input = document.getElementById('globalDailyLimitInput');
    if (input) input.value = String(APP_STATE.dailyEmailLimit);
    const batchInput = document.getElementById('scheduleBatchLimitInput');
    if (batchInput && document.activeElement !== batchInput) {
        batchInput.value = String(APP_STATE.dailyEmailLimit);
    }
}

async function saveDailyEmailLimitSetting() {
    const input = document.getElementById('globalDailyLimitInput');
    const raw = Number(input?.value);
    const cleanVal = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 300;
    try {
        const res = await callBackend('api', {
            entity: 'systemSettings',
            action: 'setDailyLimit',
            payload: { dailyLimit: cleanVal }
        });
        const savedLimit = Number(res.dailyLimit ?? cleanVal);
        APP_STATE.dailyEmailLimit = savedLimit;
        if (input) input.value = String(savedLimit);
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        if (batchInput) batchInput.value = String(savedLimit);
        notifyStatus(`Límite diario guardado: ${savedLimit === 0 ? 'Ilimitado' : savedLimit}`);
    } catch (err) {
        notifyStatus('ERROR');
    }
}

function ensureScheduleBatchControls() {
    const splitEl = document.querySelector('#section-schedules .schedule-time-split');
    if (!splitEl || document.getElementById('scheduleBatchControlsRow')) return;

    const defaultLimit = String(APP_STATE.dailyEmailLimit ?? 300);
    const row = document.createElement('div');
    row.id = 'scheduleBatchControlsRow';
    row.className = 'compact-field';
    row.style.display = 'grid';
    row.style.gridTemplateColumns = 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)';
    row.style.gap = '0.55rem';
    row.style.alignItems = 'end';
    row.innerHTML = `
        <div>
            <label for="scheduleBatchLimitInput">Límite por lote (0 = todos)</label>
            <input type="number" id="scheduleBatchLimitInput" class="grid-input" min="0" step="10" value="${defaultLimit}" placeholder="Ej. 50 o 300">
        </div>
        <div>
            <label for="globalDailyLimitInput">Tope diario Brevo (0 = sin límite)</label>
            <div style="display:flex;gap:0.35rem;">
                <input type="number" id="globalDailyLimitInput" class="grid-input" min="0" step="50" value="${defaultLimit}">
                <button type="button" id="saveGlobalDailyLimitBtn" class="btn-gold btn-sm" title="Guardar límite diario">
                    <i class="fa-solid fa-floppy-disk"></i>
                </button>
            </div>
        </div>
        <label style="display:flex;align-items:center;gap:0.45rem;cursor:pointer;padding:0.52rem 0.65rem;border:1px solid rgba(148,163,184,0.22);border-radius:8px;background:rgba(15,23,42,0.55);margin:0;">
            <input type="checkbox" id="scheduleAutoNextDayInput" checked>
            <span style="font-size:0.78rem;color:#e2e8f0;">Continuar pendientes al día siguiente</span>
        </label>
    `;
    splitEl.insertAdjacentElement('afterend', row);

    document.getElementById('saveGlobalDailyLimitBtn')?.addEventListener('click', saveDailyEmailLimitSetting);
    loadDailyEmailLimitSetting();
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

    const hourHand = clockBox.querySelector('.schedule-large-hour-hand');
    const minHand = clockBox.querySelector('.schedule-large-min-hand');
    const readout = clockBox.querySelector('.schedule-large-clock-readout');

    if (hourHand) {
        hourHand.style.transform = `translate(-50%, -100%) rotate(${hourDeg}deg)`;
    }
    if (minHand) {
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

    hoursRow.style.display = 'flex';
    hoursRow.style.alignItems = 'center';
    hoursRow.style.justifyContent = 'space-between';
    hoursRow.style.gap = '0.65rem';

    if (clockBox.parentElement !== hoursRow || hoursRow.firstElementChild !== clockBox) {
        hoursRow.prepend(clockBox);
    }

    hourWrap.style.flex = '1 1 auto';
    hourWrap.style.minWidth = '0';

    updateClockHandsVisual(clockBox);
}

function relocateScheduleActionsBelowDays(dayWrap) {
    const daysPane = dayWrap?.closest('.schedule-days-pane');
    const panel = document.querySelector('#section-schedules .compact-panel');
    const actionsRow = panel?.querySelector('.compact-actions');
    if (!daysPane || !actionsRow) return;

    actionsRow.style.marginTop = '0.65rem';
    if (actionsRow.parentElement !== daysPane) {
        daysPane.appendChild(actionsRow);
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
    APP_STATE.schedulePeriod = period === 'PM' ? 'PM' : 'AM';
    if (APP_STATE.hoverScheduleHour) {
        APP_STATE.hoverScheduleHour = {
            ...APP_STATE.hoverScheduleHour,
            period: APP_STATE.schedulePeriod,
            hour24: toHour24(APP_STATE.hoverScheduleHour.hour12, APP_STATE.schedulePeriod)
        };
    }
    syncPeriodToggleButtons(APP_STATE.schedulePeriod);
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

    const sig = campaigns
        .map(c => `${c._id}:${c.color || ''}:${c.company || ''}:${c.title || ''}:${computeContentHash(c.htmlContent || '')}`)
        .join('|');

    if (grid.dataset.renderedSig === sig && grid.children.length === campaigns.length) {
        grid.querySelectorAll('.campaign-choice-card').forEach(btn => {
            btn.classList.toggle('is-picked', btn.dataset.campaignId === input.value);
        });
        updateScheduleValidationBanner();
        return;
    }

    grid.dataset.renderedSig = sig;
    grid.innerHTML = '';
    campaigns.forEach(camp => {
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
        btn.style.minHeight = '64px';
        btn.style.padding = '0.75rem 0.85rem';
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

    updateScheduleValidationBanner();
}

function populateFormValues(modelName, item) {
    ensureScheduleBatchControls();
    const model = RECORD_MODELS[modelName];
    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        if (field === 'company') {
            setSelectedCompany(item.company || 'grupo6');
            continue;
        }
        el.value = item[field] || (field === 'color' ? '#34d399' : '');
    }

    if (modelName === 'schedules') {
        setSelectedScheduleCampaign(item.campaignId || '');
        APP_STATE.pickedScheduleCategories = new Set(JSON.parse(item.categoryIds || '[]'));
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        const autoNextInput = document.getElementById('scheduleAutoNextDayInput');
        if (batchInput) batchInput.value = String(Number(item.batchLimit || 0));
        if (autoNextInput) autoNextInput.checked = item.autoNextDay !== false;
        if (item.scheduledAt) {
            const dt = new Date(item.scheduledAt);
            const dayCode = dt.getDay();
            const parsedHour = fromHour24(dt.getHours());
            APP_STATE.schedulePeriod = parsedHour.period;
            APP_STATE.pickedScheduleDays = new Set([dayCode]);
            APP_STATE.pickedScheduleHours = new Set([getScheduleHourKey(parsedHour.hour12, parsedHour.period)]);
        }
        setSchedulePeriod(APP_STATE.schedulePeriod);
    }

    if (modelName === 'campaigns') {
        setSelectedCompany(item.company || 'grupo6');
        loadBlocksFromHtml(item.htmlContent || '');
    }

    refreshAllColorPresets();
}

function resetFormValues(modelName) {
    ensureScheduleBatchControls();
    const model = RECORD_MODELS[modelName];
    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        if (field === 'color') {
            el.value = modelName === 'categories' ? '#5aa9d6' : '#34d399';
        } else if (field === 'company') {
            setSelectedCompany('grupo6');
        } else {
            el.value = '';
        }
    }

    if (modelName === 'schedules') {
        APP_STATE.hasUserTouchedScheduleDays = false;
        APP_STATE.pickedScheduleCategories.clear();
        APP_STATE.pickedScheduleDays = new Set([new Date().getDay()]);
        APP_STATE.pickedScheduleHours.clear();
        APP_STATE.hoverScheduleHour = null;
        const batchInput = document.getElementById('scheduleBatchLimitInput');
        const autoNextInput = document.getElementById('scheduleAutoNextDayInput');
        if (batchInput) batchInput.value = String(APP_STATE.dailyEmailLimit ?? 300);
        if (autoNextInput) autoNextInput.checked = true;
        renderScheduleCampaignPicker();
        setSchedulePeriod('AM');
    }

    if (modelName === 'campaigns') {
        setSelectedCompany('grupo6');
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        renderBuilderCanvas();
        renderInspector();
    }

    refreshAllColorPresets();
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
    ensureTodayScheduleDaySelected();
    const catWrap = document.getElementById('scheduleCategoryChips');
    const dayWrap = document.getElementById('scheduleDayGrid');
    const hourWrap = document.getElementById('scheduleHourGrid');
    if (!catWrap || !dayWrap || !hourWrap) return;

    catWrap.innerHTML = '';
    (APP_STATE.records.categories || []).forEach(cat => {
        const catColor = cat.color || '#5aa9d6';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn category-chip-colored';
        btn.style.setProperty('--cat-color', catColor);
        btn.textContent = cat.name;
        if (APP_STATE.pickedScheduleCategories.has(cat._id)) btn.classList.add('is-picked');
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
    dayWrap.style.gap = '0.4rem';
    dayWrap.innerHTML = '';
    days.forEach(d => {
        const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d.offset);
        const isExactToday = isSameCalendarDate(dayDate, todayDate);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn schedule-day-square';
        if (isExactToday) {
            btn.classList.add('is-today-marker');
            btn.style.boxShadow = 'inset 0 0 0 1px rgba(255, 255, 255, 0.28)';
        }
        btn.innerHTML = `${renderDayHeaderBadge(dayDate)}<span class="schedule-day-letter">${d.short}</span><span class="schedule-day-full">${d.full}</span>`;
        if (APP_STATE.pickedScheduleDays.has(d.code)) btn.classList.add('is-picked');
        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            APP_STATE.hasUserTouchedScheduleDays = true;
            const mode = APP_STATE.pickedScheduleDays.has(d.code) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedDay', mode };
            togglePickedItem(APP_STATE.pickedScheduleDays, d.code, mode);
        });
        btn.addEventListener('mouseenter', () => {
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedDay') {
                APP_STATE.hasUserTouchedScheduleDays = true;
                togglePickedItem(APP_STATE.pickedScheduleDays, d.code, APP_STATE.dragSelect.mode);
            }
        });
        dayWrap.appendChild(btn);
    });

    relocateScheduleActionsBelowDays(dayWrap);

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
        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            const mode = APP_STATE.pickedScheduleHours.has(key) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedHour', mode };
            togglePickedItem(APP_STATE.pickedScheduleHours, key, mode);
        });
        btn.addEventListener('mouseenter', () => {
            APP_STATE.hoverScheduleHour = {
                hour12: h12,
                period: activePeriod,
                hour24: toHour24(h12, activePeriod)
            };
            updateClockHandsVisual(document.getElementById('scheduleLargeClockBox'));
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedHour') {
                togglePickedItem(APP_STATE.pickedScheduleHours, key, APP_STATE.dragSelect.mode);
            }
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

async function createSchedulesFromSelection() {
    ensureScheduleBatchControls();
    const campaignId = document.getElementById('scheduleCampaignSelect').value;
    const catArray = Array.from(APP_STATE.pickedScheduleCategories);
    const categoryIds = JSON.stringify(catArray);
    const editId = String(document.getElementById('scheduleIdInput').value || '').trim();
    const rawBatch = Number(document.getElementById('scheduleBatchLimitInput')?.value);
    const batchLimit = Number.isFinite(rawBatch) && rawBatch > 0 ? Math.floor(rawBatch) : 0;
    const autoNextDay = Boolean(document.getElementById('scheduleAutoNextDayInput')?.checked ?? true);

    if (!campaignId || !APP_STATE.pickedScheduleDays.size || !APP_STATE.pickedScheduleHours.size) {
        notifyStatus('Selecciona campaña, día y hora');
        return;
    }

    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    const activeCount = countActiveContactsForCategories(catArray);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
    } else if (activeCount === 0) {
        notifyStatus('Aviso: no hay contactos activos para esa selección');
    }

    const monday = getWeekMonday(APP_STATE.weekOffset || 0);
    const batchItems = [];
    const hour24List = Array.from(APP_STATE.pickedScheduleHours).map(entry => {
        const [per, hStr] = String(entry).split(':');
        return toHour24(Number(hStr), per);
    });

    APP_STATE.pickedScheduleDays.forEach(dayCode => {
        const offsetFromMonday = dayCode === 0 ? 6 : dayCode - 1;
        hour24List.forEach(hourVal => {
            const dt = new Date(
                monday.getFullYear(),
                monday.getMonth(),
                monday.getDate() + offsetFromMonday,
                hourVal,
                0,
                0,
                0
            );
            batchItems.push({
                campaignId,
                categoryIds,
                batchLimit,
                autoNextDay,
                scheduledAt: dt.toISOString(),
                status: 'pending',
                sentLogs: '[]'
            });
        });
    });

    if (editId) {
        const existing = (APP_STATE.records.schedules || []).find(s => String(s._id) === editId);
        const preservedLogs = existing?.sentLogs || '[]';
        const prog = existing ? getScheduleAudienceProgress({ ...existing, categoryIds }) : { pending: 1 };
        const nextStatus = prog.pending > 0 ? 'pending' : (existing?.status || 'sent');

        await syncRecord('schedules', 'save', {
            ...(existing || {}),
            _id: editId,
            ...batchItems[0],
            status: nextStatus,
            sentLogs: preservedLogs
        });

        if (batchItems.length > 1) {
            const extraItems = batchItems.slice(1).map(item => ({
                ...item,
                sentLogs: '[]'
            }));
            await syncRecord('schedules', 'bulkInsert', { items: extraItems });
        }
    } else {
        await syncRecord('schedules', 'bulkInsert', { items: batchItems });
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
    const all = APP_STATE.records.schedules || [];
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

    try {
        notifyStatus('Ejecutando schedule ahora...');
        const res = await callBackend('api', {
            entity: 'schedules',
            action: 'runScheduleNow',
            payload: {
                scheduleId: sch._id,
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

    const targets = (APP_STATE.records.schedules || []).filter(s => {
        const dt = new Date(s.scheduledAt);
        return dt >= dayStart && dt <= dayEnd;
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

    const targets = (APP_STATE.records.schedules || []).filter(sch => {
        const dt = new Date(sch.scheduledAt);
        return dt >= weekStart && dt <= weekEnd;
    });

    for (const sch of targets) {
        await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: sch._id } });
    }
    await syncRecord('schedules', 'list');
    notifyStatus('Semana limpiada');
}

function getLocalSentTodayCount() {
    const now = new Date();
    const startOfDayIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).toISOString();
    let total = 0;

    (APP_STATE.records.schedules || []).forEach(sch => {
        let logs = [];
        try {
            logs = typeof sch.sentLogs === 'string' ? JSON.parse(sch.sentLogs || '[]') : (sch.sentLogs || []);
        } catch (e) {
            logs = [];
        }
        if (!Array.isArray(logs)) return;

        logs.forEach(entry => {
            if (!entry || !entry.date || String(entry.date) < startOfDayIso) return;
            const st = String(entry.status || '').toLowerCase();
            if (!st || ['sent', 'delivered'].includes(st)) {
                total++;
            }
        });
    });

    return total;
}

function getScheduleNextBatchEstimate(sch = {}, prog = {}) {
    const pending = Number(prog.pending || 0);
    if (pending <= 0) return 0;

    const batchCfg = getScheduleBatchConfig(sch);
    const scheduleCap = batchCfg.batchLimit > 0 ? batchCfg.batchLimit : Infinity;
    const dailyLimit = Number(APP_STATE.dailyEmailLimit ?? 0);
    const sentToday = getLocalSentTodayCount();
    const dailyRemaining = dailyLimit > 0 ? Math.max(0, dailyLimit - sentToday) : Infinity;

    const allowed = Math.min(pending, scheduleCap, dailyRemaining);
    return Number.isFinite(allowed) ? Math.max(0, allowed) : pending;
}

function renderAllSchedulesList() {
    const container = document.getElementById('allSchedulesListContainer');
    const badge = document.getElementById('allSchedulesCountBadge');
    if (!container) return;

    const schedules = (APP_STATE.records.schedules || []).slice().sort((a, b) =>
        getScheduleCreationTime(b) - getScheduleCreationTime(a)
    );

    if (badge) badge.textContent = String(schedules.length);

    const sig = schedules.map(sch => {
        const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
        const prog = getScheduleAudienceProgress(sch);
        const nextBatch = getScheduleNextBatchEstimate(sch, prog);
        const failedLen = getFailedScheduleEmails(sch).length;
        return `${sch._id}:${sch._createdDate || ''}:${sch.scheduledAt}:${sch.status}:${sch.categoryIds}:${sch.batchLimit}:${prog.sent}/${prog.total}:${nextBatch}:${failedLen}:${camp ? `${camp.title}:${camp.color}:${camp.company}:${computeContentHash(camp.htmlContent || '')}` : 'none'}`;
    }).join('|');

    if (container.dataset.renderedSig === sig && container.children.length === schedules.length) {
        return;
    }

    container.dataset.renderedSig = sig;
    container.innerHTML = '';

    schedules.forEach(sch => {
        const dt = new Date(sch.scheduledAt);
        const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
        const campColor = (camp && camp.color) || '#34d399';
        const comp = getCompanyMeta(camp && camp.company);
        const catIds = JSON.parse(sch.categoryIds || '[]');
        const catNames = catIds
            .map(id => (APP_STATE.records.categories || []).find(c => c._id === id)?.name)
            .filter(Boolean)
            .join(', ');
        const failedEmails = getFailedScheduleEmails(sch);
        const batchCfg = getScheduleBatchConfig(sch);
        const prog = getScheduleAudienceProgress(sch);
        const nextBatch = getScheduleNextBatchEstimate(sch, prog);
        const isTest = Boolean(sch.isTestCampaign || sch.isTest);
        const backdropHtml = buildCampaignBackdropHtml(camp && camp.htmlContent, campColor);

        const row = document.createElement('div');
        row.className = 'rich-tile';
        row.style.setProperty('--accent-color', campColor);
        row.style.position = 'relative';
        row.style.overflow = 'hidden';
        row.style.cursor = 'pointer';

        if (backdropHtml) {
            row.insertAdjacentHTML('afterbegin', backdropHtml);
        }

        row.addEventListener('click', ev => {
            if (ev.target.closest('button')) return;
            APP_STATE.statsSelectedScheduleId = sch._id;
            APP_STATE.statsCategoryTab = 'recipients';
            switchSectionView('stats');
            renderStatsSection();
        });

        const left = document.createElement('div');
        left.className = 'all-schedules-row-main';
        left.style.position = 'relative';
        left.style.zIndex = '1';

        const top = document.createElement('div');
        top.className = 'rich-tile-top';

        const compDot = document.createElement('span');
        compDot.className = 'company-dot';
        compDot.style.setProperty('--company-color', comp.color);

        const title = document.createElement('div');
        title.className = 'rich-tile-title';
        title.textContent = `${isTest ? '[PRUEBA] ' : ''}${camp ? camp.title : 'Campaña'}`;

        top.appendChild(compDot);
        top.appendChild(title);

        const meta = document.createElement('div');
        meta.className = 'rich-tile-meta';
        const dateStr = dt.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
        const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const batchTag = batchCfg.batchLimit > 0 ? `lote:${batchCfg.batchLimit}` : 'sin límite';
        meta.textContent = `${dateStr} · ${timeStr} · ${catNames || 'Todas'} · ${sch.status || 'pending'} · ${batchTag}`;

        const progressWrap = document.createElement('div');
        progressWrap.style.marginTop = '0.45rem';
        progressWrap.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.22rem;">
                <span class="mono-tag">Avance: ${prog.sent}/${prog.total} (${prog.pct}%)</span>
                <span class="mono-tag">Pendientes: ${prog.pending}</span>
                <span class="mono-tag">Siguiente lote: ${nextBatch}</span>
            </div>
            <div style="width:100%;height:6px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;">
                <div style="width:${prog.pct}%;height:100%;background:${campColor};transition:width 0.25s ease;"></div>
            </div>
        `;

        left.appendChild(top);
        left.appendChild(meta);
        left.appendChild(progressWrap);

        const actions = document.createElement('div');
        actions.className = 'rich-tile-actions';
        actions.style.position = 'relative';
        actions.style.zIndex = '1';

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
        editBtn.title = 'Editar';
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            populateFormValues('schedules', sch);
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

        row.appendChild(left);
        row.appendChild(actions);
        container.appendChild(row);
    });
}

function renderWeeklyTimeline() {
    const container = document.getElementById('weeklyTimelineContainer');
    if (!container) return;

    const weekOffset = Number(APP_STATE.weekOffset || 0);
    const monday = getWeekMonday(weekOffset);
    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const schedules = (APP_STATE.records.schedules || []).slice().sort((a, b) =>
        new Date(b.scheduledAt) - new Date(a.scheduledAt)
    );

    const sig = `${weekOffset}|` + schedules.map(sch => {
        const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
        const prog = getScheduleAudienceProgress(sch);
        return `${sch._id}:${sch.scheduledAt}:${sch.status}:${sch.categoryIds}:${prog.sent}/${prog.total}:${camp ? `${camp.title}:${camp.color}:${camp.company}:${computeContentHash(camp.htmlContent || '')}` : 'none'}`;
    }).join('|');

    if (container.dataset.renderedSig === sig && container.querySelector('.timeline-week-grid')) {
        container.querySelectorAll('.timeline-event-card').forEach(card => {
            const schId = card.dataset.scheduleId;
            const existingToolbar = card.querySelector('.timeline-event-toolbar');
            const isSelected = APP_STATE.selectedTimelineEventId === schId;
            if (!isSelected && existingToolbar) {
                existingToolbar.remove();
            } else if (isSelected && !existingToolbar) {
                const sch = schedules.find(s => s._id === schId);
                if (!sch) return;
                const failedEmails = getFailedScheduleEmails(sch);
                const toolbar = document.createElement('div');
                toolbar.className = 'timeline-event-toolbar';
                toolbar.style.position = 'relative';
                toolbar.style.zIndex = '1';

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
                editBtn.title = 'Editar';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                editBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    populateFormValues('schedules', sch);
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
            }
        });
        renderAllSchedulesList();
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
        renderWeeklyTimeline();
        renderScheduleSelectors();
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
        renderWeeklyTimeline();
        renderScheduleSelectors();
    });

    const todayBtn = document.createElement('button');
    todayBtn.type = 'button';
    todayBtn.className = 'timeline-week-today-btn';
    todayBtn.textContent = 'Hoy';
    todayBtn.addEventListener('click', () => {
        APP_STATE.weekOffset = 0;
        renderWeeklyTimeline();
        renderScheduleSelectors();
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
        renderWeeklyTimeline();
        renderScheduleSelectors();
    });

    navBar.appendChild(prevBtn);
    navBar.appendChild(labelSpan);
    navBar.appendChild(nextBtn);
    navBar.appendChild(todayBtn);
    navBar.appendChild(dateInput);
    container.appendChild(navBar);

    const gridWrap = document.createElement('div');
    gridWrap.className = 'timeline-week-grid';

    for (let i = 0; i < 7; i++) {
        const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 0, 0, 0, 0);
        const dayEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 23, 59, 59, 999);

        const col = document.createElement('div');
        col.className = 'timeline-day-col';

        const header = document.createElement('div');
        header.className = 'timeline-day-header';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'timeline-day-name';
        titleSpan.textContent = dayNames[i];

        const daySchedules = schedules.filter(s => {
            const dt = new Date(s.scheduledAt);
            return dt >= dayStart && dt <= dayEnd;
        });

        const countPill = document.createElement('span');
        countPill.className = 'timeline-day-count';
        countPill.textContent = String(daySchedules.length);

        header.appendChild(titleSpan);
        header.appendChild(countPill);

        const eventsWrap = document.createElement('div');
        eventsWrap.className = 'timeline-day-events';

        if (!daySchedules.length) {
            const emptySlot = document.createElement('div');
            emptySlot.className = 'timeline-empty-slot';
            emptySlot.textContent = 'Libre';
            eventsWrap.appendChild(emptySlot);
        }

        daySchedules.forEach(sch => {
            const dt = new Date(sch.scheduledAt);
            const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
            const campColor = (camp && camp.color) || '#34d399';
            const comp = getCompanyMeta(camp && camp.company);
            const catIds = JSON.parse(sch.categoryIds || '[]');
            const catNames = catIds
                .map(id => (APP_STATE.records.categories || []).find(c => c._id === id)?.name)
                .filter(Boolean)
                .join(', ');
            const prog = getScheduleAudienceProgress(sch);
            const backdropHtml = buildCampaignBackdropHtml(camp && camp.htmlContent, campColor);

            const evCard = document.createElement('div');
            evCard.className = 'timeline-event-card';
            evCard.dataset.scheduleId = sch._id;
            evCard.style.setProperty('--camp-color', campColor);
            evCard.style.position = 'relative';
            evCard.style.overflow = 'hidden';

            if (backdropHtml) {
                evCard.insertAdjacentHTML('afterbegin', backdropHtml);
            }

            const headRow = document.createElement('div');
            headRow.className = 'timeline-event-head';
            headRow.style.position = 'relative';
            headRow.style.zIndex = '1';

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
            titleEl.style.position = 'relative';
            titleEl.style.zIndex = '1';
            titleEl.textContent = camp ? camp.title : 'Campaña';

            const catsEl = document.createElement('div');
            catsEl.className = 'timeline-event-cats';
            catsEl.style.position = 'relative';
            catsEl.style.zIndex = '1';
            catsEl.textContent = `${catNames || 'Todas'} · ${prog.sent}/${prog.total} (${prog.pct}%) · ${sch.status || 'pending'}`;

            evCard.appendChild(headRow);
            evCard.appendChild(titleEl);
            evCard.appendChild(catsEl);

            if (APP_STATE.selectedTimelineEventId === sch._id) {
                const failedEmails = getFailedScheduleEmails(sch);
                const toolbar = document.createElement('div');
                toolbar.className = 'timeline-event-toolbar';
                toolbar.style.position = 'relative';
                toolbar.style.zIndex = '1';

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
                editBtn.title = 'Editar';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                editBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    populateFormValues('schedules', sch);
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
                evCard.appendChild(toolbar);
            }

            evCard.addEventListener('click', ev => {
                ev.stopPropagation();
                APP_STATE.selectedTimelineEventId =
                    APP_STATE.selectedTimelineEventId === sch._id ? null : sch._id;
                renderWeeklyTimeline();
            });

            eventsWrap.appendChild(evCard);
        });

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
    renderAllSchedulesList();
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
    const campaignId = document.getElementById('scheduleCampaignSelect')?.value;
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
            payload: { campaignId, batchLimit }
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

        if (sentLogs.length > 0) {
            const testEntry = {
                _id: `test-${campaignId}-${Date.now()}`,
                campaignId,
                categoryIds: JSON.stringify(adminCatIds),
                scheduledAt: nowIso,
                status: 'sent',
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
            renderWeeklyTimeline();
            renderStatsSection();
        }

        notifyStatus(`Enviados: ${res.sentCount ?? sentLogs.length} / ${res.contactsMatched || adminContacts.length} ADMIN`);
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