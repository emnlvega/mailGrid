const OPEN_BURST_WINDOW_MS = 15000;

function parseJsonArraySafe(raw) {
    if (Array.isArray(raw)) return raw;
    if (!raw || typeof raw !== 'string') return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        return [];
    }
}

function getEventTimestampMs(ev) {
    if (ev && ev.ts !== undefined && ev.ts !== null && ev.ts !== '') {
        const n = Number(ev.ts);
        if (!Number.isNaN(n) && n > 0) {
            return String(Math.trunc(n)).length <= 10 ? n * 1000 : n;
        }
    }
    const iso = ev && (ev.dateIso || ev._createdDate || ev.date);
    if (iso) {
        const t = new Date(iso).getTime();
        if (!Number.isNaN(t)) return t;
    }
    return 0;
}

function parseRawPayloadSafe(raw) {
    if (!raw) return {};
    if (typeof raw === 'object') return raw;
    try {
        return JSON.parse(raw);
    } catch (err) {
        return {};
    }
}

function extractEventMessageId(ev, payload) {
    return String(
        ev.messageId ||
        ev.message_id ||
        ev['message-id'] ||
        payload['message-id'] ||
        payload.messageId ||
        ''
    ).trim().toLowerCase();
}

function buildCanonicalEventSignature(ev) {
    const payload = parseRawPayloadSafe(ev.rawPayload || ev.raw_payload);
    const eventType = String(ev.eventType || ev.event || payload.event || '').trim().toLowerCase();
    const email = String(ev.email || payload.email || '').trim().toLowerCase();
    const dateIso = String(ev.dateIso || ev.date_iso || ev.date || payload.date || '').trim();
    const ts = String(ev.ts ?? payload.ts ?? ev.ts_event ?? payload.ts_event ?? '').trim();
    const messageId = extractEventMessageId(ev, payload);
    const subject = String(ev.subject || payload.subject || '').trim();
    const tag = String(ev.tag || payload.tag || '').trim();
    const link = String(ev.link || payload.link || '').trim();
    const ip = String(ev.ip || ev.sendingIp || ev.sending_ip || payload.sending_ip || '').trim();
    const userAgent = String(ev.userAgent || ev.user_agent || payload.user_agent || '').trim();
    const deviceUsed = String(ev.deviceUsed || ev.device_used || payload.device_used || '').trim();
    const reason = String(ev.reason || payload.reason || '').trim();
    const senderEmail = String(ev.senderEmail || ev.sender_email || payload.sender_email || '').trim().toLowerCase();
    const source = String(ev.source || payload.source || '').trim();

    return [
        eventType,
        email,
        dateIso,
        ts,
        messageId,
        subject,
        tag,
        link,
        ip,
        userAgent,
        deviceUsed,
        reason,
        senderEmail,
        source
    ].join('||');
}

function deduplicateWebhookEvents(events = []) {
    const seen = new Set();
    const unique = [];

    events.forEach(ev => {
        if (!ev || typeof ev !== 'object') return;
        const sig = buildCanonicalEventSignature(ev);
        if (seen.has(sig)) return;
        seen.add(sig);

        const payload = parseRawPayloadSafe(ev.rawPayload || ev.raw_payload);
        const typeKey = String(ev.eventType || ev.event || payload.event || 'unknown').trim().toLowerCase();
        const emailKey = String(ev.email || payload.email || '').trim().toLowerCase();
        const messageId = extractEventMessageId(ev, payload);
        const subject = String(ev.subject || payload.subject || '').trim();
        const tsMs = getEventTimestampMs({
            ...ev,
            ts: ev.ts_epoch ?? ev.ts ?? payload.ts_epoch ?? payload.ts ?? payload.ts_event,
            dateIso: ev.dateIso || ev.date_iso || payload.date
        });

        unique.push({
            ...ev,
            eventType: typeKey,
            email: emailKey,
            messageId,
            subject,
            link: ev.link || payload.link || '',
            reason: ev.reason || payload.reason || '',
            _tsMs: tsMs,
            _typeKey: typeKey,
            _emailKey: emailKey,
            _messageId: messageId
        });
    });

    return unique.sort((a, b) => (b._tsMs || 0) - (a._tsMs || 0));
}

function collapseOpenBurstEvents(events = [], windowMs = OPEN_BURST_WINDOW_MS) {
    const sortedAsc = events.slice().sort((a, b) => (a._tsMs || 0) - (b._tsMs || 0));
    const lastOpenTimeByKey = new Map();
    const result = [];

    sortedAsc.forEach(ev => {
        const info = classifyWebhookBucket(ev._typeKey);
        const isOpenKind = info.bucket === 'open' || info.bucket === 'uniqueOpen';
        if (!isOpenKind) {
            result.push(ev);
            return;
        }

        const msgScope = ev._messageId || String(ev.subject || '').trim().toLowerCase() || 'no-msg';
        const scopeKey = `${ev._emailKey || 'sin-correo'}|${msgScope}`;
        const ts = Number(ev._tsMs || 0);
        const prevTs = lastOpenTimeByKey.get(scopeKey);

        if (prevTs !== undefined && ts > 0 && prevTs > 0 && Math.abs(ts - prevTs) <= windowMs) {
            return;
        }

        if (ts > 0) {
            lastOpenTimeByKey.set(scopeKey, ts);
        }
        result.push(ev);
    });

    return result.sort((a, b) => (b._tsMs || 0) - (a._tsMs || 0));
}

function classifyWebhookBucket(typeKey) {
    if (typeKey === 'delivered') return { bucket: 'delivered', label: 'Delivered', color: '#38bdf8' };
    if (typeKey === 'uniqueopened' || typeKey === 'unique_opened') return { bucket: 'uniqueOpen', label: 'Unique open', color: '#34d399' };
    if (typeKey === 'opened' || typeKey === 'open') return { bucket: 'open', label: 'Open', color: '#10b981' };
    if (typeKey === 'click' || typeKey === 'clicked') return { bucket: 'click', label: 'Click', color: '#a855f7' };
    if (typeKey === 'spam' || typeKey === 'complaint') return { bucket: 'spam', label: 'Spam', color: '#f43f5e' };
    if (typeKey === 'unsubscribed' || typeKey === 'unsubscribe') return { bucket: 'unsub', label: 'Unsubscribe', color: '#fb923c' };
    if (typeKey === 'hardbounce' || typeKey === 'hard_bounce' || typeKey === 'invalid_email') return { bucket: 'hardBounce', label: 'Hard bounce', color: '#ef4444' };
    if (typeKey === 'softbounce' || typeKey === 'soft_bounce' || typeKey === 'deferred') return { bucket: 'softBounce', label: 'Soft bounce', color: '#eab308' };
    if (typeKey === 'blocked' || typeKey === 'error') return { bucket: 'blocked', label: 'Blocked', color: '#ec4899' };
    if (typeKey === 'request' || typeKey === 'sent' || typeKey === 'processed') return { bucket: 'request', label: 'Request', color: '#64748b' };
    return { bucket: 'other', label: typeKey || 'Event', color: '#94a3b8' };
}

function buildSvgPieChart(slices, centerTop, centerMain, chartId) {
    const valid = slices.filter(s => Number(s.value) > 0);
    const total = valid.reduce((acc, s) => acc + Number(s.value), 0);

    if (!total) {
        return `
            <div style="display:flex;align-items:center;gap:0.85rem;margin-top:0.55rem;min-height:112px;">
                <div style="width:112px;height:112px;border-radius:50%;background:rgba(148,163,184,0.16);display:flex;align-items:center;justify-content:center;flex:0 0 112px;">
                    <div style="width:66px;height:66px;border-radius:50%;background:#0a0f16;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15;">
                        <span style="font-family:'JetBrains Mono',monospace;font-size:0.52rem;color:#8a99ab;">${centerTop}</span>
                        <span style="font-family:'Outfit',sans-serif;font-size:0.95rem;font-weight:800;color:#e8eef5;">0</span>
                    </div>
                </div>
                <span class="mono-tag">Sin envíos/eventos</span>
            </div>
        `;
    }

    let deg = 0;
    const stops = valid.map(s => {
        const val = Number(s.value);
        const start = deg;
        const end = deg + (val / total) * 360;
        deg = end;
        return `${s.color} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`;
    });

    const legend = valid.map((s, idx) => {
        const pct = Math.round((Number(s.value) / total) * 100);
        return `
            <div class="stat-row-item" data-pie-leg="${chartId}" data-pie-i="${idx}" style="padding:0.28rem 0.45rem;cursor:pointer;">
                <div class="stat-row-left">
                    <span class="stat-row-dot" style="background:${s.color};"></span>
                    <span class="stat-row-name">${s.label}</span>
                </div>
                <span class="mono-tag">${s.value} (${pct}%)</span>
            </div>
        `;
    }).join('');

    return `
        <div style="display:grid;grid-template-columns:112px minmax(0,1fr);gap:0.8rem;align-items:center;margin-top:0.55rem;min-height:112px;">
            <div id="${chartId}-ring" data-pie-ring="${chartId}" style="width:112px;height:112px;border-radius:50%;background:conic-gradient(${stops.join(', ')});display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform 0.15s ease;">
                <div style="width:66px;height:66px;border-radius:50%;background:#0a0f16;border:1px solid rgba(148,163,184,0.16);display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15;pointer-events:none;">
                    <span id="${chartId}-top" style="font-family:'JetBrains Mono',monospace;font-size:0.52rem;color:#8a99ab;">${centerTop}</span>
                    <span id="${chartId}-main" style="font-family:'Outfit',sans-serif;font-size:0.95rem;font-weight:800;color:#34d399;">${centerMain}</span>
                </div>
            </div>
            <div class="stats-breakdown-list" style="gap:0.28rem;">${legend}</div>
        </div>
    `;
}

function bindPieInteractions(container) {
    if (!container) return;
    const items = container.querySelectorAll('[data-pie-leg]');
    items.forEach(leg => {
        const id = leg.dataset.pieLeg;
        const idx = Number(leg.dataset.pieI);
        const topEl = document.getElementById(`${id}-top`);
        const mainEl = document.getElementById(`${id}-main`);
        const origTop = topEl ? topEl.textContent : '';
        const origMain = mainEl ? mainEl.textContent : '';
        const pctMatch = leg.textContent.match(/\((\d+)%\)/);
        const valMatch = leg.textContent.match(/(\d+)\s*\(/);

        const enter = () => {
            items.forEach(other => { other.style.opacity = other === leg ? '1' : '0.5'; });
            leg.style.borderColor = 'var(--gold)';
            if (topEl && pctMatch) topEl.textContent = `${pctMatch[1]}%`;
            if (mainEl && valMatch) mainEl.textContent = valMatch[1];
        };
        const leave = () => {
            items.forEach(other => { other.style.opacity = '1'; });
            leg.style.borderColor = '';
            if (topEl) topEl.textContent = origTop;
            if (mainEl) mainEl.textContent = origMain;
        };

        leg.addEventListener('mouseenter', enter);
        leg.addEventListener('mouseleave', leave);
    });
}

function formatPct(num, den) {
    if (!den || den <= 0) return '0%';
    const val = (num / den) * 100;
    return `${Number.isInteger(val) ? val : Number(val.toFixed(2))}%`;
}

function isSolarkCompany(companyValue) {
    const raw = String(companyValue || '').trim().toLowerCase();
    return raw === 'solark' || getCompanyMeta(companyValue) === COMPANY_META.solark;
}

function buildGlobalAndScheduleStats(schedules, campaigns, categories, contacts, rawWebhookEvents) {
    const dedupedEvents = deduplicateWebhookEvents(rawWebhookEvents);
    const events = collapseOpenBurstEvents(dedupedEvents, OPEN_BURST_WINDOW_MS);
    const contactByEmail = new Map(
        contacts.map(c => [String(c.email || '').trim().toLowerCase(), c])
    );

    const globalBuckets = {
        delivered: 0,
        open: 0,
        uniqueOpen: 0,
        click: 0,
        spam: 0,
        unsub: 0,
        hardBounce: 0,
        softBounce: 0,
        blocked: 0
    };

    const companySent = { solark: 0, grupo6: 0 };
    let totalSent = 0;

    const sentSchedules = schedules.filter(sch => {
        const logs = parseJsonArraySafe(sch.sentLogs);
        return String(sch.status || '').toLowerCase() === 'sent' || logs.length > 0;
    });

    sentSchedules.forEach(sch => {
        const camp = campaigns.find(c => c._id === sch.campaignId) || {};
        const logs = parseJsonArraySafe(sch.sentLogs);
        const count = logs.length > 0 ? logs.length : 1;
        totalSent += logs.length;
        if (isSolarkCompany(camp.company)) companySent.solark += count;
        else companySent.grupo6 += count;
    });

    events.forEach(ev => {
        const info = classifyWebhookBucket(ev._typeKey);
        if (globalBuckets[info.bucket] !== undefined) {
            globalBuckets[info.bucket]++;
        }
    });

    const entries = sentSchedules.map(sch => {
        const camp = campaigns.find(c => c._id === sch.campaignId) || {};
        const logs = parseJsonArraySafe(sch.sentLogs);
        const sentEmailsSet = new Set(
            logs.map(l => String((l && l.email) || '').trim().toLowerCase()).filter(Boolean)
        );
        const catIds = parseJsonArraySafe(sch.categoryIds).map(String);
        const catNames = catIds
            .map(id => categories.find(cat => String(cat._id) === id)?.name)
            .filter(Boolean);

        const matchedContacts = contacts.filter(c => {
            const cCats = Array.from(getContactCategoryIds(c)).map(String);
            return catIds.some(id => cCats.includes(id));
        });

        const subjectTitle = camp.title || logs[0]?.subject || 'Sin asunto';
        const matchedEvents = events.filter(ev => {
            if (ev.subject && camp.title && String(ev.subject).trim().toLowerCase() === String(camp.title).trim().toLowerCase()) {
                return true;
            }
            if (ev._emailKey && sentEmailsSet.has(ev._emailKey)) {
                return true;
            }
            const cObj = ev._emailKey ? contactByEmail.get(ev._emailKey) : null;
            if (cObj) {
                const cCats = Array.from(getContactCategoryIds(cObj)).map(String);
                if (catIds.some(id => cCats.includes(id))) return true;
            }
            return false;
        });

        const sourceEvents = matchedEvents.length > 0 ? matchedEvents : events;

        const m = {
            sentTo: Math.max(logs.length, matchedContacts.length, sentEmailsSet.size),
            delivered: 0,
            opens: 0,
            uniqueOpens: 0,
            clicks: 0,
            unsubscribes: 0,
            spam: 0,
            softBounces: 0,
            hardBounces: 0,
            blocked: 0
        };

        const softReasons = new Map();
        const unsubReasons = new Map();
        const openUsers = new Map();
        const clickUsers = new Map();
        const bounceUsers = new Map();
        const issueUsers = new Map();

        sourceEvents.forEach(ev => {
            const info = classifyWebhookBucket(ev._typeKey);
            const email = ev._emailKey || 'sin-correo';
            const timeStr = ev._tsMs ? new Date(ev._tsMs).toLocaleString() : '';

            if (info.bucket === 'delivered') m.delivered++;
            if (info.bucket === 'open') {
                m.opens++;
                if (!openUsers.has(email)) openUsers.set(email, { email, count: 0, last: timeStr });
                openUsers.get(email).count++;
                openUsers.get(email).last = timeStr || openUsers.get(email).last;
            }
            if (info.bucket === 'uniqueOpen') {
                m.uniqueOpens++;
                if (!openUsers.has(email)) openUsers.set(email, { email, count: 0, last: timeStr });
                if (openUsers.get(email).count === 0) openUsers.get(email).count = 1;
                openUsers.get(email).last = timeStr || openUsers.get(email).last;
            }
            if (info.bucket === 'click') {
                m.clicks++;
                if (!clickUsers.has(email)) clickUsers.set(email, { email, count: 0, links: new Set(), last: timeStr });
                clickUsers.get(email).count++;
                if (ev.link) clickUsers.get(email).links.add(ev.link);
                clickUsers.get(email).last = timeStr || clickUsers.get(email).last;
            }
            if (info.bucket === 'softBounce') {
                m.softBounces++;
                const rsn = String(ev.reason || 'Other reasons').trim() || 'Other reasons';
                softReasons.set(rsn, (softReasons.get(rsn) || 0) + 1);
                if (!bounceUsers.has(email)) bounceUsers.set(email, { email, type: 'Soft bounce', reason: rsn, last: timeStr });
            }
            if (info.bucket === 'hardBounce') {
                m.hardBounces++;
                const rsn = String(ev.reason || 'Hard bounce').trim() || 'Hard bounce';
                if (!bounceUsers.has(email)) bounceUsers.set(email, { email, type: 'Hard bounce', reason: rsn, last: timeStr });
            }
            if (info.bucket === 'blocked') {
                m.blocked++;
                const rsn = String(ev.reason || 'Blocked').trim() || 'Blocked';
                if (!bounceUsers.has(email)) bounceUsers.set(email, { email, type: 'Blocked', reason: rsn, last: timeStr });
            }
            if (info.bucket === 'unsub') {
                m.unsubscribes++;
                const rsn = String(ev.reason || 'No data to show').trim() || 'No data to show';
                unsubReasons.set(rsn, (unsubReasons.get(rsn) || 0) + 1);
                if (!issueUsers.has(email)) issueUsers.set(email, { email, type: 'Unsubscribe', reason: rsn, last: timeStr });
            }
            if (info.bucket === 'spam') {
                m.spam++;
                const rsn = String(ev.reason || 'Spam complaint').trim() || 'Spam complaint';
                if (!issueUsers.has(email)) issueUsers.set(email, { email, type: 'Spam', reason: rsn, last: timeStr });
            }
        });

        const effectiveOpens = Math.max(m.opens, m.uniqueOpens, openUsers.size);
        const den = Math.max(m.delivered, m.sentTo, 1);

        return {
            scheduleId: sch._id,
            title: subjectTitle,
            color: camp.color || '#34d399',
            company: camp.company || 'grupo6',
            status: sch.status || 'sent',
            scheduledAt: sch.scheduledAt,
            catNames: catNames.length ? catNames : ['All contacts'],
            audienceCount: matchedContacts.length || logs.length,
            metrics: m,
            effectiveOpens,
            deliveryRate: formatPct(m.delivered, den),
            openRate: formatPct(effectiveOpens, Math.max(m.delivered, 1)),
            clickRate: formatPct(m.clicks, Math.max(m.delivered, 1)),
            ctor: formatPct(m.clicks, Math.max(effectiveOpens, 1)),
            unsubRate: formatPct(m.unsubscribes, Math.max(m.delivered, 1)),
            spamRate: formatPct(m.spam, Math.max(m.delivered, 1)),
            softBounceRate: formatPct(m.softBounces, den),
            hardBounceRate: formatPct(m.hardBounces, den),
            blockedRate: formatPct(m.blocked, den),
            softReasons: Array.from(softReasons.entries()),
            unsubReasons: Array.from(unsubReasons.entries()),
            openUsers: Array.from(openUsers.values()),
            clickUsers: Array.from(clickUsers.values()),
            bounceUsers: Array.from(bounceUsers.values()),
            issueUsers: Array.from(issueUsers.values())
        };
    });

    const uniqueOpenEmailsGlobal = new Set(entries.flatMap(e => e.openUsers.map(u => u.email)));
    const globalOpens = Math.max(globalBuckets.open, globalBuckets.uniqueOpen, uniqueOpenEmailsGlobal.size);
    const globalIssues = globalBuckets.spam + globalBuckets.unsub + globalBuckets.hardBounce + globalBuckets.softBounce + globalBuckets.blocked;

    return {
        totalSent,
        companySent,
        globalBuckets,
        globalOpens,
        globalIssues,
        globalOpenRate: formatPct(globalOpens, Math.max(globalBuckets.delivered, 1)),
        globalClickRate: formatPct(globalBuckets.click, Math.max(globalBuckets.delivered, 1)),
        sentEntries: entries
    };
}

async function ensureBlockedCategoryId() {
    const cats = APP_STATE.records.categories || [];
    const found = cats.find(c => {
        const n = String(c.name || '').trim().toLowerCase();
        return n === 'bloqueados' || n === 'blocked' || n === 'bajas / bloqueados';
    });
    if (found && found._id) return found._id;

    await syncRecord('categories', 'save', {
        name: 'Bloqueados',
        color: '#ef4444'
    });
    const refreshed = (APP_STATE.records.categories || []).find(
        c => String(c.name || '').trim().toLowerCase() === 'bloqueados'
    );
    return refreshed ? refreshed._id : '';
}

async function handleRemoveEmailsFromContacts(emails = []) {
    const targetSet = new Set(emails.map(e => String(e || '').trim().toLowerCase()).filter(Boolean));
    if (!targetSet.size) {
        notifyStatus('No hay correos para eliminar');
        return;
    }
    const contacts = APP_STATE.records.contacts || [];
    const matches = contacts.filter(c => targetSet.has(String(c.email || '').trim().toLowerCase()));
    if (!matches.length) {
        notifyStatus('Ninguno está en contactos');
        return;
    }
    for (const c of matches) {
        await callBackend('api', { entity: 'contacts', action: 'remove', payload: { _id: c._id } });
    }
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus(`${matches.length} contactos eliminados`);
}

async function handleMoveEmailsToBlockedCategory(emails = [], statusLabel = 'unsubscribed') {
    const targetSet = new Set(emails.map(e => String(e || '').trim().toLowerCase()).filter(Boolean));
    if (!targetSet.size) {
        notifyStatus('No hay correos para mover');
        return;
    }
    const blockedCatId = await ensureBlockedCategoryId();
    const contacts = APP_STATE.records.contacts || [];
    const matches = contacts.filter(c => targetSet.has(String(c.email || '').trim().toLowerCase()));
    if (!matches.length) {
        notifyStatus('Ninguno está en contactos');
        return;
    }
    for (const c of matches) {
        await syncRecord('contacts', 'save', {
            ...c,
            _id: c._id,
            categoryId: blockedCatId || c.categoryId || '',
            active: false,
            status: statusLabel
        });
    }
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus(`${matches.length} movidos a Bloqueados (desactivados)`);
}

async function handleAddEmailsToCategory(emails = [], targetCatId = '') {
    const targetSet = new Set(emails.map(e => String(e || '').trim().toLowerCase()).filter(Boolean));
    if (!targetSet.size) {
        notifyStatus('No hay correos para agregar');
        return;
    }
    if (!targetCatId) {
        notifyStatus('Selecciona una categoría destino');
        return;
    }
    const contacts = APP_STATE.records.contacts || [];
    const matches = contacts.filter(c => targetSet.has(String(c.email || '').trim().toLowerCase()));
    if (!matches.length) {
        notifyStatus('Ninguno está en contactos');
        return;
    }
    for (const c of matches) {
        const existingIds = Array.from(getContactCategoryIds(c)).map(String).filter(Boolean);
        if (!existingIds.includes(String(targetCatId))) {
            existingIds.push(String(targetCatId));
        }
        await syncRecord('contacts', 'save', {
            ...c,
            _id: c._id,
            categoryId: existingIds.join(',')
        });
    }
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus(`${matches.length} agregados a la categoría`);
}

function ensureStatsHeaderAndShell(section) {
    if (document.getElementById('statsCategoryHeader')) return;

    const tabs = [
        { id: 'overview', label: 'Overview', icon: 'fa-chart-simple' },
        { id: 'deliverability', label: 'Deliverability', icon: 'fa-truck-fast' },
        { id: 'engagement', label: 'Opens & Clicks', icon: 'fa-envelope-open-text' },
        { id: 'unsubscribes', label: 'Unsubscribes & Spam', icon: 'fa-user-slash' }
    ];

    const headerPanel = document.createElement('div');
    headerPanel.id = 'statsCategoryHeader';
    headerPanel.className = 'grid-panel panel-pad';
    headerPanel.style.marginBottom = '1.1rem';
    headerPanel.innerHTML = `
        <div class="panel-bar" style="margin-bottom:0;padding-bottom:0;border-bottom:none;">
            <span class="badge-gold">CATEGORÍAS DE DATOS</span>
            <div class="action-row" id="statsCategoryTabs">
                ${tabs.map(t => `
                    <button type="button" class="btn-teal btn-sm" data-stats-cat="${t.id}">
                        <i class="fa-solid ${t.icon}"></i>
                        <span>${t.label}</span>
                    </button>
                `).join('')}
            </div>
        </div>
    `;

    const viewHost = document.createElement('div');
    viewHost.id = 'statsCategoryBody';

    const head = section.querySelector('.panel-head');
    if (head) {
        head.insertAdjacentElement('afterend', headerPanel);
        headerPanel.insertAdjacentElement('afterend', viewHost);
    } else {
        section.prepend(viewHost);
        section.prepend(headerPanel);
    }

    headerPanel.querySelectorAll('[data-stats-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = btn.dataset.statsCat;
            renderStatsSection();
        });
    });
}

function renderSelectedScheduleBanner(current) {
    if (!current) return '';
    const dtLabel = current.scheduledAt ? new Date(current.scheduledAt).toLocaleString() : 'Sin fecha';
    return `
        <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
            <div class="panel-bar" style="margin-bottom:0;padding-bottom:0;border-bottom:none;">
                <div class="stat-row-left">
                    <span class="stat-row-dot" style="background:${current.color};"></span>
                    <span class="badge-teal">SCHEDULE SELECCIONADO: ${current.title}</span>
                </div>
                <span class="mono-tag">${dtLabel} · ${current.catNames.join(', ')}</span>
            </div>
        </div>
    `;
}

function renderStatsSection() {
    const section = document.getElementById('section-stats');
    if (!section) return;

    const legacyIds = [
        'statsKpiGrid',
        'statsByCategoryContainer',
        'statsByCampaignContainer',
        'statsByCompanyContainer',
        'statsByDayContainer',
        'statsSentSnapshotsContainer'
    ];
    legacyIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const wrap = el.closest('.stats-panels-grid') || el.closest('.grid-panel') || el;
        wrap.classList.add('hidden-view');
    });

    ensureStatsHeaderAndShell(section);
    const body = document.getElementById('statsCategoryBody');
    if (!body) return;

    const categories = APP_STATE.records.categories || [];
    const contacts = APP_STATE.records.contacts || [];
    const campaigns = APP_STATE.records.campaigns || [];
    const schedules = APP_STATE.records.schedules || [];
    const rawWebhookEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [];

    const activeTab = APP_STATE.statsCategoryTab || 'overview';
    document.querySelectorAll('#statsCategoryTabs [data-stats-cat]').forEach(btn => {
        btn.classList.toggle('active-mode', btn.dataset.statsCat === activeTab);
    });

    const data = buildGlobalAndScheduleStats(schedules, campaigns, categories, contacts, rawWebhookEvents);
    const entries = data.sentEntries;

    if (!APP_STATE.statsSelectedScheduleId || !entries.some(e => e.scheduleId === APP_STATE.statsSelectedScheduleId)) {
        APP_STATE.statsSelectedScheduleId = entries[0] ? entries[0].scheduleId : '';
    }
    const current = entries.find(e => e.scheduleId === APP_STATE.statsSelectedScheduleId) || entries[0] || null;

    if (activeTab === 'overview') {
        const activeContactsCount = contacts.filter(c => c.active !== false).length;
        const scheduleGridHtml = entries.length
            ? entries.map(sch => {
                const isPicked = current && sch.scheduleId === current.scheduleId;
                const dtStr = sch.scheduledAt ? new Date(sch.scheduledAt).toLocaleString() : 'Sin fecha';
                return `
                    <div class="rich-tile ${isPicked ? 'is-selected' : ''}" data-pick-schedule="${sch.scheduleId}" style="--accent-color:${sch.color};">
                        <div class="rich-tile-top">
                            <span class="color-dot"></span>
                            <div class="rich-tile-title">${sch.title}</div>
                        </div>
                        <div class="rich-tile-meta">${dtStr} · ${sch.catNames.join(', ')}</div>
                        <div class="rich-tile-footer">
                            <span class="mono-tag">rec:${sch.metrics.delivered} · ab:${sch.effectiveOpens} · clics:${sch.metrics.clicks}</span>
                            <span class="mono-tag">${isPicked ? 'SELECCIONADO' : 'VER'}</span>
                        </div>
                    </div>
                `;
            }).join('')
            : '<span class="mono-tag">No hay schedules enviados aún</span>';

        body.innerHTML = `
            <div class="stats-kpi-grid">
                <div class="stat-kpi-card" style="border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06));">
                    <div class="stat-kpi-label">ENVIADOS GLOBALES</div>
                    <div class="stat-kpi-value" style="color:#7dd3fc;">${data.totalSent}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06));">
                    <div class="stat-kpi-label">ENTREGADOS (${formatPct(data.globalBuckets.delivered, Math.max(data.totalSent, data.globalBuckets.delivered, 1))})</div>
                    <div class="stat-kpi-value" style="color:#6ee7b7;">${data.globalBuckets.delivered}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(16,185,129,0.55);background:linear-gradient(135deg,rgba(16,185,129,0.22),rgba(5,150,105,0.06));">
                    <div class="stat-kpi-label">APERTURAS (${data.globalOpenRate})</div>
                    <div class="stat-kpi-value" style="color:#34d399;">${data.globalOpens}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06));">
                    <div class="stat-kpi-label">CLICS (${data.globalClickRate})</div>
                    <div class="stat-kpi-value" style="color:#d8b4fe;">${data.globalBuckets.click}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(251,146,60,0.55);background:linear-gradient(135deg,rgba(251,146,60,0.22),rgba(234,88,12,0.06));">
                    <div class="stat-kpi-label">NO DESEADO / SPAM</div>
                    <div class="stat-kpi-value" style="color:#fdba74;">${data.globalBuckets.spam}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(248,113,113,0.55);background:linear-gradient(135deg,rgba(248,113,113,0.22),rgba(239,68,68,0.06));">
                    <div class="stat-kpi-label">REBOTES / BAJAS</div>
                    <div class="stat-kpi-value" style="color:#fca5a5;">${data.globalIssues}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.22),rgba(234,179,8,0.06));">
                    <div class="stat-kpi-label">SCHEDULES ENVIADOS</div>
                    <div class="stat-kpi-value" style="color:#fde047;">${entries.length}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(45,212,191,0.55);background:linear-gradient(135deg,rgba(45,212,191,0.22),rgba(13,148,136,0.06));">
                    <div class="stat-kpi-label">CONTACTOS ACTIVOS</div>
                    <div class="stat-kpi-value" style="color:#5eead4;">${activeContactsCount}</div>
                </div>
            </div>

            <div class="stats-panels-grid" style="margin-bottom:1.1rem;align-items:start;">
                <div class="grid-panel panel-pad" style="display:block;align-self:start;">
                    <div class="panel-bar">
                        <span class="badge-gold">PIE CHART GENERAL · RESPUESTA</span>
                        <span class="mono-tag">GLOBAL</span>
                    </div>
                    <div id="mgGlobalPieEngagement"></div>
                </div>
                <div class="grid-panel panel-pad" style="display:block;align-self:start;">
                    <div class="panel-bar">
                        <span class="badge-teal">PIE CHART GENERAL · POR EMPRESA</span>
                        <span class="mono-tag">SOLARK / GRUPO6</span>
                    </div>
                    <div id="mgGlobalPieCompany"></div>
                </div>
            </div>

            <div class="grid-panel panel-pad">
                <div class="panel-bar">
                    <span class="badge-gold">SCHEDULES ENVIADOS (HAZ CLIC PARA INSPECCIONAR)</span>
                    <span class="mono-tag">${entries.length} ENVIADOS</span>
                </div>
                <div class="grid-cards">${scheduleGridHtml}</div>
            </div>
        `;

        document.getElementById('mgGlobalPieEngagement').innerHTML = buildSvgPieChart([
            { label: 'Delivered', value: data.globalBuckets.delivered, color: '#38bdf8' },
            { label: 'Opens', value: data.globalOpens, color: '#34d399' },
            { label: 'Clicks', value: data.globalBuckets.click, color: '#a855f7' },
            { label: 'Unsubscribes', value: data.globalBuckets.unsub, color: '#fb923c' },
            { label: 'Spam', value: data.globalBuckets.spam, color: '#f43f5e' },
            { label: 'Bounces/Bloq.', value: data.globalBuckets.hardBounce + data.globalBuckets.softBounce + data.globalBuckets.blocked, color: '#eab308' }
        ], 'GLOBAL', String(data.globalBuckets.delivered), 'pieGlobalEng');

        document.getElementById('mgGlobalPieCompany').innerHTML = buildSvgPieChart([
            { label: 'Grupo6', value: data.companySent.grupo6, color: '#9cd900' },
            { label: 'SolarK', value: data.companySent.solark, color: '#ffce03' }
        ], 'ENVÍOS', String(data.companySent.grupo6 + data.companySent.solark), 'pieGlobalComp');

        bindPieInteractions(body);

        body.querySelectorAll('[data-pick-schedule]').forEach(card => {
            card.addEventListener('click', () => {
                APP_STATE.statsSelectedScheduleId = card.dataset.pickSchedule;
                APP_STATE.statsCategoryTab = 'deliverability';
                renderStatsSection();
            });
        });
        return;
    }

    if (!current) {
        body.innerHTML = '<div class="grid-panel panel-pad"><span class="mono-tag">No hay schedules enviados para mostrar</span></div>';
        return;
    }

    const m = current.metrics;
    const bannerHtml = renderSelectedScheduleBanner(current);

    if (activeTab === 'deliverability') {
        const bounceEmails = current.bounceUsers.map(u => u.email);
        const softHtml = current.softReasons.length
            ? current.softReasons.map(([reason, cnt]) => `
                <div class="stat-row-item">
                    <span class="stat-row-name">${reason}</span>
                    <span class="mono-tag">${cnt} (${formatPct(cnt, Math.max(m.sentTo, 1))})</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Sin soft bounces registrados</span>';

        const bouncesWhoHtml = current.bounceUsers.length
            ? current.bounceUsers.map(u => {
                const dotColor = u.type === 'Blocked' ? '#ec4899' : u.type === 'Hard bounce' ? '#ef4444' : '#eab308';
                return `
                    <div class="stat-row-item">
                        <div class="stat-row-left">
                            <span class="stat-row-dot" style="background:${dotColor};"></span>
                            <span class="stat-row-name">${u.email}</span>
                            <span class="mono-tag">${u.type} · ${u.reason}</span>
                        </div>
                        <span class="mono-tag">${u.last}</span>
                    </div>
                `;
            }).join('')
            : '<span class="mono-tag">Sin contactos con rebote</span>';

        body.innerHTML = `
            ${bannerHtml}
            <div class="stats-kpi-grid" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0.45rem;">
                <div class="stat-kpi-card" style="padding:0.55rem 0.5rem;min-width:0;border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06));">
                    <div class="stat-kpi-label" style="font-size:0.58rem;letter-spacing:0.04em;white-space:nowrap;">SENT TO</div>
                    <div class="stat-kpi-value" style="font-size:1.05rem;color:#7dd3fc;">${m.sentTo}</div>
                </div>
                <div class="stat-kpi-card" style="padding:0.55rem 0.5rem;min-width:0;border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06));">
                    <div class="stat-kpi-label" style="font-size:0.58rem;letter-spacing:0.04em;white-space:nowrap;">DELIVERED (${current.deliveryRate})</div>
                    <div class="stat-kpi-value" style="font-size:1.05rem;color:#6ee7b7;">${m.delivered}</div>
                </div>
                <div class="stat-kpi-card" style="padding:0.55rem 0.5rem;min-width:0;border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.22),rgba(234,179,8,0.06));">
                    <div class="stat-kpi-label" style="font-size:0.58rem;letter-spacing:0.04em;white-space:nowrap;">SOFT BOUNCES (${current.softBounceRate})</div>
                    <div class="stat-kpi-value" style="font-size:1.05rem;color:#fde047;">${m.softBounces}</div>
                </div>
                <div class="stat-kpi-card" style="padding:0.55rem 0.5rem;min-width:0;border-color:rgba(248,113,113,0.55);background:linear-gradient(135deg,rgba(248,113,113,0.22),rgba(239,68,68,0.06));">
                    <div class="stat-kpi-label" style="font-size:0.58rem;letter-spacing:0.04em;white-space:nowrap;">HARD BOUNCES (${current.hardBounceRate})</div>
                    <div class="stat-kpi-value" style="font-size:1.05rem;color:#fca5a5;">${m.hardBounces}</div>
                </div>
                <div class="stat-kpi-card" style="padding:0.55rem 0.5rem;min-width:0;border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06));">
                    <div class="stat-kpi-label" style="font-size:0.58rem;letter-spacing:0.04em;white-space:nowrap;">BLOCKED (${current.blockedRate})</div>
                    <div class="stat-kpi-value" style="font-size:1.05rem;color:#d8b4fe;">${m.blocked}</div>
                </div>
            </div>

            <div class="stats-panels-grid" style="margin-bottom:1.1rem;">
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-gold">REASONS FOR SOFT BOUNCE</span>
                        <span class="mono-tag">${m.softBounces}</span>
                    </div>
                    <div class="stats-breakdown-list">${softHtml}</div>
                </div>
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-teal">BREAKDOWN BY LISTS</span>
                        <span class="mono-tag">${current.deliveryRate}</span>
                    </div>
                    <div class="stats-breakdown-list">
                        <div class="stat-row-item">
                            <span class="stat-row-name">${current.catNames.join(', ')}</span>
                            <span class="mono-tag">rec:${m.delivered} · soft:${m.softBounces} · hard:${m.hardBounces} · bloq:${m.blocked}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="grid-panel panel-pad">
                <div class="panel-bar">
                    <span class="badge-gold">QUIÉNES REBOTARON (${current.bounceUsers.length})</span>
                    <div class="action-row">
                        <button type="button" id="btnMoveBouncesBlocked" class="btn-teal btn-sm">
                            <i class="fa-solid fa-ban"></i>
                            <span>Mover a Bloqueados (desactivar)</span>
                        </button>
                        <button type="button" id="btnDeleteBouncesContacts" class="btn-teal btn-sm">
                            <i class="fa-solid fa-trash"></i>
                            <span>Eliminar de contactos</span>
                        </button>
                    </div>
                </div>
                <div class="stats-breakdown-list">${bouncesWhoHtml}</div>
            </div>
        `;

        const moveBtn = document.getElementById('btnMoveBouncesBlocked');
        const delBtn = document.getElementById('btnDeleteBouncesContacts');
        if (moveBtn) moveBtn.addEventListener('click', () => handleMoveEmailsToBlockedCategory(bounceEmails, 'bounced'));
        if (delBtn) delBtn.addEventListener('click', () => handleRemoveEmailsFromContacts(bounceEmails));
        return;
    }

    if (activeTab === 'engagement') {
        const clickEmails = current.clickUsers.map(u => u.email);
        const openEmails = current.openUsers.map(u => u.email);

        const openersHtml = current.openUsers.length
            ? current.openUsers.map(u => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#34d399;"></span>
                        <span class="stat-row-name">${u.email}</span>
                        <span class="mono-tag">${u.count} ${u.count === 1 ? 'apertura' : 'aperturas'}</span>
                    </div>
                    <span class="mono-tag">${u.last}</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Nadie ha abierto este envío aún</span>';

        const clickersHtml = current.clickUsers.length
            ? current.clickUsers.map(u => {
                const linksTxt = Array.from(u.links).join(', ');
                return `
                    <div class="stat-row-item">
                        <div class="stat-row-left">
                            <span class="stat-row-dot" style="background:#a855f7;"></span>
                            <span class="stat-row-name">${u.email}</span>
                            <span class="mono-tag">${u.count} ${u.count === 1 ? 'clic' : 'clics'}${linksTxt ? ` · ${linksTxt}` : ''}</span>
                        </div>
                        <span class="mono-tag">${u.last}</span>
                    </div>
                `;
            }).join('')
            : '<span class="mono-tag">Sin clics registrados</span>';

        const catOptionsHtml = categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');

        body.innerHTML = `
            ${bannerHtml}
            <div class="stats-kpi-grid">
                <div class="stat-kpi-card" style="border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06));">
                    <div class="stat-kpi-label">OPENS (${current.openRate})</div>
                    <div class="stat-kpi-value" style="color:#6ee7b7;">${current.effectiveOpens}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(45,212,191,0.55);background:linear-gradient(135deg,rgba(45,212,191,0.22),rgba(13,148,136,0.06));">
                    <div class="stat-kpi-label">UNIQUE OPENS</div>
                    <div class="stat-kpi-value" style="color:#5eead4;">${m.uniqueOpens}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06));">
                    <div class="stat-kpi-label">CLICKS (${current.clickRate})</div>
                    <div class="stat-kpi-value" style="color:#d8b4fe;">${m.clicks}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.22),rgba(234,179,8,0.06));">
                    <div class="stat-kpi-label">CLICK-TO-OPEN</div>
                    <div class="stat-kpi-value" style="color:#fde047;">${current.ctor}</div>
                </div>
            </div>

            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
                <div class="panel-bar" style="margin-bottom:0;padding-bottom:0;border-bottom:none;">
                    <span class="badge-gold">SEGMENTAR POR INTERACCIÓN</span>
                    <div class="action-row">
                        <select id="statsEngageTargetCat" class="grid-input compact-select">
                            <option value="">-- Elegir categoría --</option>
                            ${catOptionsHtml}
                        </select>
                        <button type="button" id="btnAddClickersToCat" class="btn-teal btn-sm">
                            <i class="fa-solid fa-arrow-pointer"></i>
                            <span>Agregar clicqueros (${clickEmails.length})</span>
                        </button>
                        <button type="button" id="btnAddOpenersToCat" class="btn-teal btn-sm">
                            <i class="fa-solid fa-envelope-open"></i>
                            <span>Agregar quienes abrieron (${openEmails.length})</span>
                        </button>
                    </div>
                </div>
            </div>

            <div class="stats-panels-grid">
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-gold">QUIÉNES ABRIERON</span>
                        <span class="mono-tag">${current.openUsers.length}</span>
                    </div>
                    <div class="stats-breakdown-list">${openersHtml}</div>
                </div>
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-teal">QUIÉNES HICIERON CLIC</span>
                        <span class="mono-tag">${current.clickUsers.length}</span>
                    </div>
                    <div class="stats-breakdown-list">${clickersHtml}</div>
                </div>
            </div>
        `;

        const clickBtn = document.getElementById('btnAddClickersToCat');
        const openBtn = document.getElementById('btnAddOpenersToCat');
        const catSel = document.getElementById('statsEngageTargetCat');
        if (clickBtn) clickBtn.addEventListener('click', () => handleAddEmailsToCategory(clickEmails, catSel ? catSel.value : ''));
        if (openBtn) openBtn.addEventListener('click', () => handleAddEmailsToCategory(openEmails, catSel ? catSel.value : ''));
        return;
    }

    if (activeTab === 'unsubscribes') {
        const issueEmails = current.issueUsers.map(u => u.email);
        const reasonsHtml = current.unsubReasons.length
            ? current.unsubReasons.map(([r, cnt]) => `
                <div class="stat-row-item">
                    <span class="stat-row-name">${r}</span>
                    <span class="mono-tag">${cnt} contacts</span>
                </div>
            `).join('')
            : '<span class="mono-tag">No data to show</span>';

        const whoHtml = current.issueUsers.length
            ? current.issueUsers.map(u => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#f43f5e;"></span>
                        <span class="stat-row-name">${u.email}</span>
                        <span class="mono-tag">${u.type} · ${u.reason}</span>
                    </div>
                    <span class="mono-tag">${u.last}</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Sin bajas ni reportes de spam</span>';

        body.innerHTML = `
            ${bannerHtml}
            <div class="stats-kpi-grid">
                <div class="stat-kpi-card" style="border-color:rgba(251,146,60,0.55);background:linear-gradient(135deg,rgba(251,146,60,0.22),rgba(234,88,12,0.06));">
                    <div class="stat-kpi-label">UNSUBSCRIBES (${current.unsubRate})</div>
                    <div class="stat-kpi-value" style="color:#fdba74;">${m.unsubscribes}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(248,113,113,0.55);background:linear-gradient(135deg,rgba(248,113,113,0.22),rgba(239,68,68,0.06));">
                    <div class="stat-kpi-label">SPAM COMPLAINTS (${current.spamRate})</div>
                    <div class="stat-kpi-value" style="color:#fca5a5;">${m.spam}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06));">
                    <div class="stat-kpi-label">DELIVERED</div>
                    <div class="stat-kpi-value" style="color:#7dd3fc;">${m.delivered}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06));">
                    <div class="stat-kpi-label">TOTAL AFFECTED</div>
                    <div class="stat-kpi-value" style="color:#d8b4fe;">${current.issueUsers.length}</div>
                </div>
            </div>

            <div class="stats-panels-grid">
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-gold">UNSUBSCRIBE REASONS</span>
                        <span class="mono-tag">${m.unsubscribes}</span>
                    </div>
                    <div class="stats-breakdown-list">${reasonsHtml}</div>
                </div>
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-teal">QUIÉNES SE DIERON DE BAJA / SPAM</span>
                        <div class="action-row">
                            <button type="button" id="btnMoveIssueBlocked" class="btn-teal btn-sm">
                                <i class="fa-solid fa-ban"></i>
                                <span>Mover a Bloqueados</span>
                            </button>
                            <button type="button" id="btnDeleteIssueContacts" class="btn-teal btn-sm">
                                <i class="fa-solid fa-trash"></i>
                                <span>Eliminar</span>
                            </button>
                        </div>
                    </div>
                    <div class="stats-breakdown-list">${whoHtml}</div>
                </div>
            </div>
        `;

        const moveBtn = document.getElementById('btnMoveIssueBlocked');
        const delBtn = document.getElementById('btnDeleteIssueContacts');
        if (moveBtn) moveBtn.addEventListener('click', () => handleMoveEmailsToBlockedCategory(issueEmails, 'unsubscribed'));
        if (delBtn) delBtn.addEventListener('click', () => handleRemoveEmailsFromContacts(issueEmails));
    }
}