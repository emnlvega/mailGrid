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

function buildScheduleRecipientReport(sch, contacts = []) {
    const catIds = parseJsonArraySafe(sch.categoryIds).map(String).filter(Boolean);
    const targetSet = new Set(catIds);
    const matchedContacts = contacts.filter(c => {
        if (c.active === false) return false;
        const st = String(c.status || '').trim().toLowerCase();
        if (st && st !== 'active' && ['bounced', 'unsubscribed', 'invalid', 'spam'].includes(st)) return false;
        if (!targetSet.size) return false;
        const cCats = Array.from(getContactCategoryIds(c)).map(String);
        return cCats.some(id => targetSet.has(id));
    });

    const logs = parseJsonArraySafe(sch.sentLogs);
    const logByEmail = new Map();
    logs.forEach(entry => {
        if (!entry || typeof entry !== 'object') return;
        const em = String(entry.email || '').trim().toLowerCase();
        if (!em) return;
        logByEmail.set(em, {
            email: String(entry.email || '').trim(),
            status: String(entry.status || 'sent').trim().toLowerCase(),
            date: entry.date ? new Date(entry.date).toLocaleString() : ''
        });
    });

    const sentList = [];
    const pendingList = [];
    const seenEmails = new Set();

    matchedContacts.forEach(c => {
        const em = String(c.email || '').trim().toLowerCase();
        if (!em) return;
        seenEmails.add(em);
        const name = String(c.name || c.nombre || '').trim();
        const logInfo = logByEmail.get(em);
        if (logInfo && (logInfo.status === 'sent' || logInfo.status === 'delivered')) {
            sentList.push({
                email: c.email,
                name,
                status: logInfo.status,
                date: logInfo.date
            });
        } else {
            pendingList.push({
                email: c.email,
                name,
                status: logInfo ? logInfo.status : 'pending',
                date: logInfo ? logInfo.date : ''
            });
        }
    });

    logByEmail.forEach((logInfo, em) => {
        if (seenEmails.has(em)) return;
        if (logInfo.status === 'sent' || logInfo.status === 'delivered') {
            sentList.push({
                email: logInfo.email,
                name: '',
                status: logInfo.status,
                date: logInfo.date
            });
        }
    });

    const total = sentList.length + pendingList.length;
    const pct = total > 0 ? Math.min(100, Math.round((sentList.length / total) * 100)) : 0;

    return {
        sentList,
        pendingList,
        total,
        sentCount: sentList.length,
        pendingCount: pendingList.length,
        pct
    };
}

function buildGlobalAndScheduleStats(schedules, campaigns, categories, contacts, rawWebhookEvents) {
    const dedupedEvents = deduplicateWebhookEvents(rawWebhookEvents);
    const events = collapseOpenBurstEvents(dedupedEvents, OPEN_BURST_WINDOW_MS);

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

    const candidateSchedules = schedules.filter(sch => {
        const logs = parseJsonArraySafe(sch.sentLogs);
        return Boolean(sch.isTestCampaign || sch.isTest) || String(sch.status || '').toLowerCase() === 'sent' || logs.length > 0 || String(sch.status || '').toLowerCase() === 'pending';
    });

    const sentSchedules = schedules.filter(sch => {
        const logs = parseJsonArraySafe(sch.sentLogs);
        return Boolean(sch.isTestCampaign || sch.isTest) || String(sch.status || '').toLowerCase() === 'sent' || logs.length > 0;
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

    const entries = candidateSchedules.map(sch => {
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

        const recipientReport = buildScheduleRecipientReport(sch, contacts);
        const isTest = Boolean(sch.isTestCampaign || sch.isTest);
        const subjectTitle = `${isTest ? '[PRUEBA] ' : ''}${camp.title || logs[0]?.subject || 'Sin asunto'}`;

        const logTimesMs = logs
            .map(l => (l && l.date ? new Date(l.date).getTime() : 0))
            .filter(t => Number.isFinite(t) && t > 0);
        const minSentMs = logTimesMs.length ? Math.min(...logTimesMs) : 0;
        const maxSentMs = logTimesMs.length ? Math.max(...logTimesMs) : 0;

        const sourceEvents = events.filter(ev => {
            if (!ev._emailKey || !sentEmailsSet.has(ev._emailKey)) return false;
            if (ev.subject && camp.title) {
                const sameSubject = String(ev.subject).trim().toLowerCase() === String(camp.title).trim().toLowerCase();
                if (!sameSubject) return false;
            }
            if (minSentMs > 0 && ev._tsMs && ev._tsMs < minSentMs - 10000) return false;
            if (maxSentMs > 0 && ev._tsMs && ev._tsMs > maxSentMs + 24 * 60 * 60 * 1000) return false;
            return true;
        });

        const m = {
            sentTo: Math.max(logs.length, sentEmailsSet.size),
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
        const deliveredUsers = new Map();
        const openUsers = new Map();
        const clickUsers = new Map();
        const bounceUsers = new Map();
        const issueUsers = new Map();

        sourceEvents.forEach(ev => {
            const info = classifyWebhookBucket(ev._typeKey);
            const email = ev._emailKey || 'sin-correo';
            const timeStr = ev._tsMs ? new Date(ev._tsMs).toLocaleString() : '';

            if (info.bucket === 'delivered') {
                if (!deliveredUsers.has(email)) {
                    deliveredUsers.set(email, { email, last: timeStr });
                } else if (timeStr) {
                    deliveredUsers.get(email).last = timeStr;
                }
            }
            if (info.bucket === 'open' || info.bucket === 'uniqueOpen') {
                if (!openUsers.has(email)) {
                    openUsers.set(email, { email, count: 0, last: timeStr });
                }
                const userOpen = openUsers.get(email);
                if (info.bucket === 'open') {
                    userOpen.count++;
                } else if (userOpen.count === 0) {
                    userOpen.count = 1;
                }
                userOpen.last = timeStr || userOpen.last;
            }
            if (info.bucket === 'click') {
                if (!clickUsers.has(email)) {
                    clickUsers.set(email, { email, count: 0, links: new Set(), last: timeStr });
                }
                const userClick = clickUsers.get(email);
                userClick.count++;
                if (ev.link) userClick.links.add(ev.link);
                userClick.last = timeStr || userClick.last;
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

        const deliveredUsersArr = Array.from(deliveredUsers.values());
        m.delivered = deliveredUsersArr.length;
        const openUsersArr = Array.from(openUsers.values());
        const clickUsersArr = Array.from(clickUsers.values());
        m.uniqueOpens = openUsersArr.length;
        m.opens = openUsersArr.reduce((acc, u) => acc + Math.max(1, u.count), 0);
        m.clicks = clickUsersArr.reduce((acc, u) => acc + Math.max(1, u.count), 0);
        const effectiveOpens = m.opens;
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
            recipientReport,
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
            deliveredUsers: deliveredUsersArr,
            openUsers: openUsersArr,
            clickUsers: clickUsersArr,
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

function getCampaignByIdOrFallback(campaignId, fallbackTitle = '') {
    const campaigns = APP_STATE.records.campaigns || [];
    if (campaignId) {
        const direct = campaigns.find(c => String(c._id) === String(campaignId));
        if (direct) return direct;
    }
    if (fallbackTitle) {
        const cleanTitle = String(fallbackTitle).replace(/^\[PRUEBA\]\s*/i, '').trim().toLowerCase();
        const byTitle = campaigns.find(c => String(c.title || '').trim().toLowerCase() === cleanTitle);
        if (byTitle) return byTitle;
    }
    return null;
}

function buildCampaignSnapshotPayload(currentEntry, campaignRecord) {
    const cleanTitle = String(
        (campaignRecord && campaignRecord.title) ||
        (currentEntry && currentEntry.title) ||
        'Campaña'
    ).replace(/^\[PRUEBA\]\s*/i, '').trim();

    const htmlContent = String(
        (campaignRecord && campaignRecord.htmlContent) ||
        (currentEntry && currentEntry.htmlContent) ||
        ''
    );

    const color = String(
        (campaignRecord && campaignRecord.color) ||
        (currentEntry && currentEntry.color) ||
        '#34d399'
    );

    const company = String(
        (campaignRecord && campaignRecord.company) ||
        (currentEntry && currentEntry.company) ||
        'grupo6'
    );

    return {
        title: cleanTitle,
        color,
        company,
        htmlContent
    };
}

function closeStatsInspectionModal() {
    APP_STATE.statsCategoryTab = 'overview';
    APP_STATE.statsSelectedScheduleId = null;
    const modal = document.getElementById('mgCampaignInspectionModal');
    if (modal) modal.remove();
    const inspectView = document.getElementById('mgCampaignInspectionView');
    if (inspectView) inspectView.remove();
    renderStatsSection();
}

async function duplicateCampaignFromStatsClick(currentEntry, campaignRecord) {
    const snap = buildCampaignSnapshotPayload(currentEntry, campaignRecord);
    const saved = await callBackend('api', {
        entity: 'campaigns',
        action: 'save',
        payload: {
            title: `${snap.title} (Copia)`,
            color: snap.color,
            company: snap.company,
            htmlContent: snap.htmlContent
        }
    });
    await syncRecord('campaigns', 'list');
    refreshSelectorOptions();
    const createdId = saved && (saved._id || (saved.item && saved.item._id));
    if (createdId) {
        const createdItem = (APP_STATE.records.campaigns || []).find(c => String(c._id) === String(createdId));
        if (createdItem) {
            APP_STATE.statsSelectedScheduleId = null;
            APP_STATE.statsCategoryTab = 'overview';
            const modal = document.getElementById('mgCampaignInspectionModal');
            if (modal) modal.remove();
            populateFormValues('campaigns', createdItem);
            switchSectionView('campaigns');
            notifyStatus('Copia creada en campañas');
            return;
        }
    }
    notifyStatus('Campaña duplicada');
}

async function saveCampaignAsTemplateFromStatsClick(currentEntry, campaignRecord) {
    const snap = buildCampaignSnapshotPayload(currentEntry, campaignRecord);
    const defaultTplName = `${snap.title} - Plantilla`;
    const tplName = prompt('Nombre de la plantilla:', defaultTplName);
    if (!tplName || !tplName.trim()) return;

    const prevBlocks = cloneBlocksWithFreshIds(APP_STATE.builder.blocks);
    const prevSelected = APP_STATE.builder.selectedBlockId;

    loadBlocksFromHtml(snap.htmlContent);
    const templates = await loadStoredTemplates();
    templates.push({
        id: `tpl_${Date.now()}`,
        name: tplName.trim(),
        company: snap.company,
        blocks: cloneBlocksWithFreshIds(APP_STATE.builder.blocks)
    });
    saveStoredTemplates(templates);

    APP_STATE.builder.blocks = prevBlocks;
    APP_STATE.builder.selectedBlockId = prevSelected;
    renderBuilderCanvas();
    renderInspector();
    notifyStatus('Guardada como plantilla');
}

function copyAndModifyInVisualBuilderClick(currentEntry, campaignRecord) {
    const snap = buildCampaignSnapshotPayload(currentEntry, campaignRecord);

    const modal = document.getElementById('mgCampaignInspectionModal');
    if (modal) modal.remove();
    const inspectView = document.getElementById('mgCampaignInspectionView');
    if (inspectView) inspectView.remove();
    APP_STATE.statsCategoryTab = 'overview';
    APP_STATE.statsSelectedScheduleId = null;

    switchSectionView('campaigns');
    resetFormValues('campaigns');

    const idInput = document.getElementById('campaignIdInput');
    const titleInput = document.getElementById('campaignTitleInput');
    const colorInput = document.getElementById('campaignColorInput');
    const htmlInput = document.getElementById('campaignHtmlInput');

    if (idInput) idInput.value = '';
    if (titleInput) titleInput.value = `${snap.title} (Copia)`;
    if (colorInput) colorInput.value = snap.color;
    setSelectedCompany(snap.company);
    refreshAllColorPresets();

    loadBlocksFromHtml(snap.htmlContent);
    if (htmlInput) htmlInput.value = snap.htmlContent;
    notifyStatus('Copia cargada en el Constructor Visual');
}

function renderCampaignDetailsPanel(current, campaignRecord) {
    const snap = buildCampaignSnapshotPayload(current, campaignRecord);
    const compMeta = getCompanyMeta(snap.company);
    const dtLabel = current && current.scheduledAt ? new Date(current.scheduledAt).toLocaleString() : 'Sin fecha';
    const catsLabel = current && Array.isArray(current.catNames) ? current.catNames.join(', ') : 'Sin categorías';
    const rep = (current && current.recipientReport) || { total: 0, sentCount: 0, pendingCount: 0, pct: 0 };
    const statusLabel = (current && current.status) || 'pending';
    const campIdLabel = (campaignRecord && campaignRecord._id) || (current && current.campaignId) || 'No vinculada';
    const schIdLabel = (current && current.scheduleId) || 'N/A';

    return `
        <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
            <div class="panel-bar" style="flex-wrap:wrap;gap:0.65rem;">
                <div class="stat-row-left" style="gap:0.55rem;">
                    <span class="badge-gold">DATOS DE LA CAMPAÑA Y ACCIONES</span>
                    <span class="company-dot" style="--company-color:${compMeta.color};"></span>
                    <span class="mono-tag">${compMeta.label}</span>
                </div>
                <div class="action-row" style="flex-wrap:wrap;">
                    <button type="button" id="btnStatsDuplicateCampaign" class="btn-teal btn-sm">
                        <i class="fa-solid fa-copy"></i>
                        <span>Duplicar</span>
                    </button>
                    <button type="button" id="btnStatsSaveAsTemplate" class="btn-teal btn-sm">
                        <i class="fa-solid fa-layer-group"></i>
                        <span>Guardar como plantilla</span>
                    </button>
                    <button type="button" id="btnStatsCopyAndModifyVisual" class="btn-gold btn-sm">
                        <i class="fa-solid fa-wand-magic-sparkles"></i>
                        <span>Crear copia y modificar</span>
                    </button>
                </div>
            </div>

            <div class="stats-breakdown-list" style="margin-bottom:1rem;">
                <div class="stat-row-item">
                    <span class="stat-row-name">Asunto / Título</span>
                    <span class="mono-tag">${escapeHtmlBasic(snap.title)}</span>
                </div>
                <div class="stat-row-item">
                    <span class="stat-row-name">Empresa y color</span>
                    <span class="mono-tag">${compMeta.label} · ${escapeHtmlBasic(snap.color)}</span>
                </div>
                <div class="stat-row-item">
                    <span class="stat-row-name">Programación y estado</span>
                    <span class="mono-tag">${escapeHtmlBasic(dtLabel)} · ${escapeHtmlBasic(statusLabel)}</span>
                </div>
                <div class="stat-row-item">
                    <span class="stat-row-name">Categorías y audiencia</span>
                    <span class="mono-tag">${escapeHtmlBasic(catsLabel)} · ${rep.sentCount}/${rep.total} (${rep.pct}%) · pend:${rep.pendingCount}</span>
                </div>
                <div class="stat-row-item">
                    <span class="stat-row-name">Identificadores</span>
                    <span class="mono-tag">Campaña: ${escapeHtmlBasic(String(campIdLabel))} · Schedule: ${escapeHtmlBasic(String(schIdLabel))}</span>
                </div>
            </div>

            <div class="panel-bar" style="margin-bottom:0.65rem;">
                <span class="badge-teal">VISTA DE LA CAMPAÑA</span>
                <span class="mono-tag">${snap.htmlContent.trim() ? 'HTML RENDERIZADO' : 'SIN CONTENIDO HTML'}</span>
            </div>

            <div style="background:#ffffff;border:1px solid rgba(148,163,184,0.28);border-radius:10px;overflow:hidden;">
                <iframe
                    id="statsCampaignVisualIframe"
                    sandbox=""
                    style="width:100%;min-height:420px;border:none;display:block;background:#ffffff;"
                ></iframe>
            </div>
        </div>
    `;
}

function bindCampaignDetailsPanel(containerEl, current, campaignRecord) {
    if (!containerEl) return;

    const iframe = containerEl.querySelector('#statsCampaignVisualIframe');
    if (iframe) {
        const snap = buildCampaignSnapshotPayload(current, campaignRecord);
        iframe.srcdoc = snap.htmlContent.trim()
            ? snap.htmlContent
            : '<div style="font-family:Arial,sans-serif;color:#64748b;padding:24px;">Esta campaña no tiene contenido HTML.</div>';
        iframe.addEventListener('load', () => {
            try {
                const doc = iframe.contentDocument || iframe.contentWindow?.document;
                if (doc && doc.body) {
                    const h = Math.max(320, doc.body.scrollHeight + 24);
                    iframe.style.height = `${Math.min(900, h)}px`;
                }
            } catch (e) {
                iframe.style.height = '440px';
            }
        });
    }

    containerEl.querySelector('#btnStatsDuplicateCampaign')?.addEventListener('click', () => {
        duplicateCampaignFromStatsClick(current, campaignRecord);
    });

    containerEl.querySelector('#btnStatsSaveAsTemplate')?.addEventListener('click', () => {
        saveCampaignAsTemplateFromStatsClick(current, campaignRecord);
    });

    containerEl.querySelector('#btnStatsCopyAndModifyVisual')?.addEventListener('click', () => {
        copyAndModifyInVisualBuilderClick(current, campaignRecord);
    });
}

function reorderSchedulesAboveCategoriesInStats(sectionEl) {
    if (!sectionEl) return;
    const panels = Array.from(sectionEl.querySelectorAll('.grid-panel'));
    const schedulesPanel = panels.find(p => /SCHEDULES\s*\(HAZ CLIC PARA INSPECCIONAR\)/i.test(p.textContent || ''));
    const categoriesPanel = panels.find(p => /CATEGORÍAS DE DATOS/i.test(p.textContent || ''));
    if (schedulesPanel && categoriesPanel && schedulesPanel.compareDocumentPosition(categoriesPanel) & Node.DOCUMENT_POSITION_FOLLOWING) {
        categoriesPanel.insertAdjacentElement('beforebegin', schedulesPanel);
    }
}

function renderCampaignDetailsPanel(current, campaignRecord) {
    const snap = buildCampaignSnapshotPayload(current, campaignRecord);
    const compMeta = getCompanyMeta(snap.company);
    const dtLabel = current && current.scheduledAt ? new Date(current.scheduledAt).toLocaleString() : 'Sin fecha';
    const catsLabel = current && Array.isArray(current.catNames) ? current.catNames.join(', ') : 'Sin categorías';
    const rep = (current && current.recipientReport) || { total: 0, sentCount: 0, pendingCount: 0, pct: 0 };
    const statusLabel = (current && current.status) || 'pending';
    const campIdLabel = (campaignRecord && campaignRecord._id) || (current && current.campaignId) || 'No vinculada';
    const schIdLabel = (current && current.scheduleId) || 'N/A';

    return `
        <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
            <div class="panel-bar" style="flex-wrap:wrap;gap:0.65rem;margin-bottom:1rem;">
                <div class="stat-row-left" style="gap:0.55rem;">
                    <span class="badge-gold">DATOS DE LA CAMPAÑA Y ACCIONES</span>
                    <span class="company-dot" style="--company-color:${compMeta.color};"></span>
                    <span class="mono-tag">${compMeta.label}</span>
                </div>
                <div class="action-row" style="flex-wrap:wrap;">
                    <button type="button" id="btnStatsSaveAsTemplate" class="btn-teal btn-sm">
                        <i class="fa-solid fa-layer-group"></i>
                        <span>Guardar como plantilla</span>
                    </button>
                    <button type="button" id="btnStatsCopyAndModifyVisual" class="btn-gold btn-sm">
                        <i class="fa-solid fa-copy"></i>
                        <span>Duplicar</span>
                    </button>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:minmax(280px,42%) minmax(0,1fr);gap:1.1rem;align-items:start;">
                <div>
                    <div class="panel-bar" style="margin-bottom:0.55rem;">
                        <span class="badge-teal">VISTA DE LA CAMPAÑA</span>
                        <span class="mono-tag">${snap.htmlContent.trim() ? 'HTML RENDERIZADO' : 'SIN CONTENIDO HTML'}</span>
                    </div>
                    <div style="background:#ffffff;border:1px solid rgba(148,163,184,0.28);border-radius:10px;overflow:hidden;">
                        <iframe
                            id="statsCampaignVisualIframe"
                            sandbox=""
                            style="width:100%;min-height:560px;border:none;display:block;background:#ffffff;"
                        ></iframe>
                    </div>
                </div>

                <div class="stats-breakdown-list">
                    <div class="stat-row-item">
                        <span class="stat-row-name">Asunto / Título</span>
                        <span class="mono-tag">${escapeHtmlBasic(snap.title)}</span>
                    </div>
                    <div class="stat-row-item">
                        <span class="stat-row-name">Empresa y color</span>
                        <span class="mono-tag">${compMeta.label} · ${escapeHtmlBasic(snap.color)}</span>
                    </div>
                    <div class="stat-row-item">
                        <span class="stat-row-name">Programación y estado</span>
                        <span class="mono-tag">${escapeHtmlBasic(dtLabel)} · ${escapeHtmlBasic(statusLabel)}</span>
                    </div>
                    <div class="stat-row-item">
                        <span class="stat-row-name">Categorías y audiencia</span>
                        <span class="mono-tag">${escapeHtmlBasic(catsLabel)} · ${rep.sentCount}/${rep.total} (${rep.pct}%) · pend:${rep.pendingCount}</span>
                    </div>
                    <div class="stat-row-item">
                        <span class="stat-row-name">Identificadores</span>
                        <span class="mono-tag">Campaña: ${escapeHtmlBasic(String(campIdLabel))} · Schedule: ${escapeHtmlBasic(String(schIdLabel))}</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function bindCampaignDetailsPanel(containerEl, current, campaignRecord) {
    if (!containerEl) return;

    const iframe = containerEl.querySelector('#statsCampaignVisualIframe');
    if (iframe) {
        const snap = buildCampaignSnapshotPayload(current, campaignRecord);
        iframe.srcdoc = snap.htmlContent.trim()
            ? snap.htmlContent
            : '<div style="font-family:Arial,sans-serif;color:#64748b;padding:24px;">Esta campaña no tiene contenido HTML.</div>';
        iframe.addEventListener('load', () => {
            try {
                const doc = iframe.contentDocument || iframe.contentWindow?.document;
                if (doc && doc.body) {
                    const h = Math.max(480, doc.body.scrollHeight + 24);
                    iframe.style.height = `${Math.min(1100, h)}px`;
                }
            } catch (e) {
                iframe.style.height = '580px';
            }
        });
    }

    containerEl.querySelector('#btnStatsSaveAsTemplate')?.addEventListener('click', () => {
        saveCampaignAsTemplateFromStatsClick(current, campaignRecord);
    });

    containerEl.querySelector('#btnStatsCopyAndModifyVisual')?.addEventListener('click', () => {
        copyAndModifyInVisualBuilderClick(current, campaignRecord);
    });
}

function getStatsCategoryButtonConfig() {
    return [
        { key: 'recipients', label: 'Enviados y Pendientes', icon: 'fa-paper-plane' },
        { key: 'deliverability', label: 'Deliverability', icon: 'fa-shield-halved' },
        { key: 'engagement', label: 'Opens & Clicks', icon: 'fa-envelope-open-text' },
        { key: 'unsubscribes', label: 'Unsubscribes & Spam', icon: 'fa-user-slash' }
    ];
}

function renderUniformStatsCategoryButtons(activeTab, attrName = 'data-inspect-tab') {
    const buttons = getStatsCategoryButtonConfig();
    return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.75rem;margin-bottom:1rem;">
            ${buttons.map(btn => {
                const isActive = activeTab === btn.key;
                const activeStyle = isActive
                    ? 'outline:2px solid #ffffff;box-shadow:0 0 0 2px rgba(255,255,255,0.28),0 8px 20px rgba(0,0,0,0.35);transform:translateY(-1px);'
                    : 'opacity:0.92;';
                return `
                    <button
                        type="button"
                        class="btn-gold"
                        ${attrName}="${btn.key}"
                        style="padding:0.95rem 1.15rem;font-size:0.95rem;font-weight:700;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;${activeStyle}"
                    >
                        <i class="fa-solid ${btn.icon}"></i>
                        <span>${btn.label}</span>
                    </button>
                `;
            }).join('')}
        </div>
    `;
}

function moveSchedulesAboveCategoriesBlock(rootEl) {
    if (!rootEl) return;
    const candidates = Array.from(rootEl.children);
    const schedulesEl = candidates.find(el => /SCHEDULES\s*\(HAZ CLIC PARA INSPECCIONAR\)/i.test(el.textContent || ''));
    const categoriesEl = candidates.find(el => /CATEGORÍAS DE DATOS/i.test(el.textContent || ''));
    if (schedulesEl && categoriesEl && schedulesEl.compareDocumentPosition(categoriesEl) & Node.DOCUMENT_POSITION_FOLLOWING) {
        categoriesEl.insertAdjacentElement('beforebegin', schedulesEl);
        return;
    }

    const allPanels = Array.from(rootEl.querySelectorAll('.grid-panel, section, div'));
    const schedNode = allPanels.find(el => {
        const txt = (el.textContent || '').trim();
        return /SCHEDULES\s*\(HAZ CLIC PARA INSPECCIONAR\)/i.test(txt) && txt.length < 4000;
    });
    const catNode = allPanels.find(el => {
        const txt = (el.textContent || '').trim();
        return /CATEGORÍAS DE DATOS/i.test(txt) && txt.length < 4000;
    });
    if (schedNode && catNode && schedNode.parentElement === catNode.parentElement && (schedNode.compareDocumentPosition(catNode) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        catNode.insertAdjacentElement('beforebegin', schedNode);
    }
}

function buildGlobalStatsSummary() {
    const entries = (typeof getStatsEntries === 'function' ? getStatsEntries() : []) || [];
    const totalSchedules = entries.length;
    let totalRecipients = 0;
    let totalSent = 0;
    let totalPending = 0;
    let totalDelivered = 0;
    let totalBounced = 0;
    let totalOpens = 0;
    let totalClicks = 0;
    let totalUnsubscribes = 0;
    let totalSpam = 0;

    const contactMap = new Map();

    entries.forEach(entry => {
        const campTitle = entry.title || 'Campaña';
        const campColor = entry.color || '#34d399';
        const rep = entry.recipientReport || {};
        totalRecipients += Number(rep.total || 0);
        totalSent += Number(rep.sentCount || 0);
        totalPending += Number(rep.pendingCount || 0);

        const deliv = entry.deliverability || {};
        totalDelivered += Number(deliv.delivered || 0);
        totalBounced += Number(deliv.bounced || 0);

        const eng = entry.engagement || {};
        totalOpens += Number(eng.opens || 0);
        totalClicks += Number(eng.clicks || 0);

        const unsub = entry.unsubscribes || {};
        totalUnsubscribes += Number(unsub.unsubscribes || 0);
        totalSpam += Number(unsub.spam || 0);

        const list = Array.isArray(rep.recipients) ? rep.recipients : (Array.isArray(entry.recipients) ? entry.recipients : []);
        list.forEach((item, idx) => {
            const email = String((item && (item.email || item.recipient || item.address)) || `contacto_${idx + 1}`).trim();
            const name = String((item && (item.name || item.fullName)) || email).trim();
            const opensCount = Number((item && (item.opens ?? item.openCount ?? item.totalOpens)) || 0);
            const clicksCount = Number((item && (item.clicks ?? item.clickCount ?? item.totalClicks)) || 0);
            const status = String((item && item.status) || '').trim();

            if (!contactMap.has(email)) {
                contactMap.set(email, {
                    email,
                    name,
                    totalOpens: 0,
                    totalClicks: 0,
                    campaigns: []
                });
            }
            const agg = contactMap.get(email);
            agg.totalOpens += opensCount;
            agg.totalClicks += clicksCount;
            agg.campaigns.push({
                title: campTitle,
                color: campColor,
                opens: opensCount,
                clicks: clicksCount,
                status
            });
        });
    });

    const contacts = Array.from(contactMap.values()).sort((a, b) => b.totalOpens - a.totalOpens || a.email.localeCompare(b.email));

    return {
        totalSchedules,
        totalRecipients,
        totalSent,
        totalPending,
        totalDelivered,
        totalBounced,
        totalOpens,
        totalClicks,
        totalUnsubscribes,
        totalSpam,
        contacts
    };
}

function renderGlobalStatsCategoryView(tabKey) {
    const summary = buildGlobalStatsSummary();

    const contactRowsHtml = summary.contacts.length
        ? summary.contacts.map(c => {
            const campBadges = c.campaigns.map(cp =>
                `<span class="mono-tag" style="border-left:3px solid ${cp.color};">${escapeHtmlBasic(cp.title)} (${cp.opens} opens)</span>`
            ).join(' ');
            return `
                <div class="stat-row-item" style="align-items:flex-start;gap:0.75rem;flex-wrap:wrap;">
                    <div style="min-width:210px;">
                        <div class="stat-row-name">${escapeHtmlBasic(c.name)}</div>
                        <div class="mono-tag">${escapeHtmlBasic(c.email)}</div>
                    </div>
                    <div class="action-row" style="flex-wrap:wrap;gap:0.4rem;flex:1;">
                        ${campBadges}
                    </div>
                    <div class="action-row" style="gap:0.45rem;">
                        <span class="badge-teal">Opens: ${c.totalOpens}</span>
                        <span class="badge-gold">Clicks: ${c.totalClicks}</span>
                    </div>
                </div>
            `;
        }).join('')
        : `<div class="stat-row-item"><span class="stat-row-name">Sin contactos registrados en los envíos actuales</span></div>`;

    if (tabKey === 'deliverability') {
        return `
            <div class="grid-panel panel-pad">
                <div class="panel-bar">
                    <span class="badge-gold">DELIVERABILITY GLOBAL (TODAS LAS CAMPAÑAS)</span>
                    <span class="mono-tag">${summary.totalSchedules} schedules sumados</span>
                </div>
                <div class="stats-breakdown-list">
                    <div class="stat-row-item"><span class="stat-row-name">Entregados</span><span class="mono-tag">${summary.totalDelivered}</span></div>
                    <div class="stat-row-item"><span class="stat-row-name">Rebotados</span><span class="mono-tag">${summary.totalBounced}</span></div>
                </div>
            </div>
        `;
    }

    if (tabKey === 'engagement') {
        return `
            <div class="grid-panel panel-pad" style="margin-bottom:1rem;">
                <div class="panel-bar">
                    <span class="badge-gold">OPENS &amp; CLICKS GLOBAL (TODAS LAS CAMPAÑAS)</span>
                    <span class="mono-tag">${summary.totalSchedules} schedules sumados</span>
                </div>
                <div class="stats-breakdown-list">
                    <div class="stat-row-item"><span class="stat-row-name">Total Opens</span><span class="mono-tag">${summary.totalOpens}</span></div>
                    <div class="stat-row-item"><span class="stat-row-name">Total Clicks</span><span class="mono-tag">${summary.totalClicks}</span></div>
                </div>
            </div>
            <div class="grid-panel panel-pad">
                <div class="panel-bar">
                    <span class="badge-teal">LISTA GENERAL DE CONTACTOS</span>
                    <span class="mono-tag">${summary.contacts.length} contactos</span>
                </div>
                <div class="stats-breakdown-list">${contactRowsHtml}</div>
            </div>
        `;
    }

    if (tabKey === 'unsubscribes') {
        return `
            <div class="grid-panel panel-pad">
                <div class="panel-bar">
                    <span class="badge-gold">UNSUBSCRIBES &amp; SPAM GLOBAL (TODAS LAS CAMPAÑAS)</span>
                    <span class="mono-tag">${summary.totalSchedules} schedules sumados</span>
                </div>
                <div class="stats-breakdown-list">
                    <div class="stat-row-item"><span class="stat-row-name">Unsubscribes</span><span class="mono-tag">${summary.totalUnsubscribes}</span></div>
                    <div class="stat-row-item"><span class="stat-row-name">Spam</span><span class="mono-tag">${summary.totalSpam}</span></div>
                </div>
            </div>
        `;
    }

    return `
        <div class="grid-panel panel-pad" style="margin-bottom:1rem;">
            <div class="panel-bar">
                <span class="badge-gold">ENVIADOS Y PENDIENTES GLOBAL (TODAS LAS CAMPAÑAS)</span>
                <span class="mono-tag">${summary.totalSchedules} schedules sumados</span>
            </div>
            <div class="stats-breakdown-list">
                <div class="stat-row-item"><span class="stat-row-name">Total Destinatarios</span><span class="mono-tag">${summary.totalRecipients}</span></div>
                <div class="stat-row-item"><span class="stat-row-name">Enviados</span><span class="mono-tag">${summary.totalSent}</span></div>
                <div class="stat-row-item"><span class="stat-row-name">Pendientes</span><span class="mono-tag">${summary.totalPending}</span></div>
            </div>
        </div>
        <div class="grid-panel panel-pad">
            <div class="panel-bar">
                <span class="badge-teal">LISTA GENERAL DE CONTACTOS</span>
                <span class="mono-tag">${summary.contacts.length} contactos</span>
            </div>
            <div class="stats-breakdown-list">${contactRowsHtml}</div>
        </div>
    `;
}

function mountGlobalStatsCategorySection(sectionEl) {
    if (!sectionEl) return;
    moveSchedulesAboveCategoriesBlock(sectionEl);

    const activeGlobalTab = APP_STATE.statsGlobalCategoryTab || 'recipients';
    let host = sectionEl.querySelector('#mgGlobalStatsCategoriesBlock');
    if (!host) {
        host = document.createElement('div');
        host.id = 'mgGlobalStatsCategoriesBlock';
        const schedulesPanel = Array.from(sectionEl.querySelectorAll('.grid-panel')).find(p =>
            /SCHEDULES\s*\(HAZ CLIC PARA INSPECCIONAR\)/i.test(p.textContent || '')
        );
        if (schedulesPanel) {
            schedulesPanel.insertAdjacentElement('beforebegin', host);
        } else {
            sectionEl.prepend(host);
        }
    }

    host.innerHTML = `
        <div class="grid-panel panel-pad" style="margin-bottom:1rem;">
            <div class="panel-bar" style="margin-bottom:0.85rem;">
                <span class="mono-tag" style="letter-spacing:0.08em;">CATEGORÍAS DE DATOS</span>
                <span class="badge-teal">RESUMEN GENERAL</span>
            </div>
            ${renderUniformStatsCategoryButtons(activeGlobalTab, 'data-global-stat-tab')}
            <div id="mgGlobalStatsCategoryBody">${renderGlobalStatsCategoryView(activeGlobalTab)}</div>
        </div>
    `;

    host.querySelectorAll('[data-global-stat-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE.statsGlobalCategoryTab = btn.dataset.globalStatTab;
            const bodyEl = host.querySelector('#mgGlobalStatsCategoryBody');
            if (bodyEl) {
                bodyEl.innerHTML = renderGlobalStatsCategoryView(APP_STATE.statsGlobalCategoryTab);
            }
            host.querySelectorAll('[data-global-stat-tab]').forEach(b => {
                const active = b.dataset.globalStatTab === APP_STATE.statsGlobalCategoryTab;
                b.style.outline = active ? '2px solid #ffffff' : 'none';
                b.style.boxShadow = active ? '0 0 0 2px rgba(255,255,255,0.28),0 8px 20px rgba(0,0,0,0.35)' : 'none';
                b.style.transform = active ? 'translateY(-1px)' : 'none';
                b.style.opacity = active ? '1' : '0.92';
            });
        });
    });

    moveSchedulesAboveCategoriesBlock(sectionEl);
}

function ensureInspectionShell(section, current) {
    moveSchedulesAboveCategoriesBlock(section);

    let modal = document.getElementById('mgCampaignInspectionModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'mgCampaignInspectionModal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(6,11,20,0.92);backdrop-filter:blur(8px);overflow-y:auto;padding:1.5rem;';
        document.body.appendChild(modal);
    }

    const dtLabel = current && current.scheduledAt ? new Date(current.scheduledAt).toLocaleString() : 'Sin fecha';
    const titleText = current ? current.title : 'Campaña';
    const dotColor = current ? current.color : '#34d399';
    const catsText = current ? current.catNames.join(', ') : '';
    const inspectTab = APP_STATE.statsCategoryTab === 'overview' ? 'recipients' : (APP_STATE.statsCategoryTab || 'recipients');

    const schObj = current ? (APP_STATE.records.schedules || []).find(s => String(s._id) === String(current.scheduleId)) : null;
    const campRecord = getCampaignByIdOrFallback(schObj ? schObj.campaignId : '', titleText);

    modal.innerHTML = `
        <div style="max-width:1280px;margin:0 auto;background:#0d1526;border:1px solid rgba(148,163,184,0.22);border-radius:16px;padding:1.4rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding-bottom:1rem;margin-bottom:0.85rem;border-bottom:1px solid rgba(148,163,184,0.16);flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                    <button type="button" id="btnBackToGlobalStats" title="Volver al dashboard global" style="background:transparent;border:none;color:#ffffff;font-size:2rem;line-height:1;padding:0 0.35rem 0 0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">
                        <i class="fa-solid fa-arrow-left"></i>
                    </button>
                    <span class="mono-tag" style="letter-spacing:0.08em;">CATEGORÍAS DE DATOS</span>
                </div>
                <span class="mono-tag">${dtLabel} · ${catsText}</span>
            </div>

            ${renderUniformStatsCategoryButtons(inspectTab, 'data-inspect-tab')}

            <div style="display:flex;align-items:center;gap:0.65rem;margin-bottom:0.85rem;flex-wrap:wrap;">
                <span class="stat-row-dot" style="background:${dotColor};"></span>
                <span class="badge-teal" style="font-size:0.95rem;padding:0.45rem 0.85rem;">${titleText}</span>
            </div>

            <div id="mgInspectionCampaignPanelHost"></div>

            <div id="mgInspectionBody"></div>
        </div>
    `;

    const panelHost = modal.querySelector('#mgInspectionCampaignPanelHost');
    if (panelHost) {
        panelHost.innerHTML = renderCampaignDetailsPanel(current, campRecord);
        bindCampaignDetailsPanel(panelHost, current, campRecord);
    }

    const backBtn = document.getElementById('btnBackToGlobalStats');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = 'overview';
            APP_STATE.statsSelectedScheduleId = null;
            modal.remove();
            renderStatsSection();
        });
    }

    modal.querySelectorAll('[data-inspect-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = btn.dataset.inspectTab;
            renderStatsSection();
        });
    });

    return document.getElementById('mgInspectionBody');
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
        { id: 'recipients', label: 'Enviados y Pendientes', icon: 'fa-users-viewfinder' },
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
                    <button type="button" id="btnBackToGlobalStats" class="btn-teal btn-sm" title="Volver al dashboard global">
                        <i class="fa-solid fa-arrow-left"></i>
                        <span>Stats globales</span>
                    </button>
                    <span class="stat-row-dot" style="background:${current.color};"></span>
                    <span class="badge-teal">INSPECCIONANDO: ${current.title}</span>
                </div>
                <span class="mono-tag">${dtLabel} · ${current.catNames.join(', ')}</span>
            </div>
        </div>
    `;
}

function buildPaginatedContactListHtml(items, pageSize, pageIndex, emptyText, renderRowFn) {
    if (!items || !items.length) {
        return `<span class="mono-tag">${emptyText}</span>`;
    }

    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const safePage = Math.min(Math.max(0, Number(pageIndex || 0)), totalPages - 1);
    const start = safePage * pageSize;
    const slice = items.slice(start, start + pageSize);

    const rowsHtml = slice.map((item, idx) => renderRowFn(item, start + idx)).join('');
    const showControls = items.length > 5;

    if (!showControls) {
        return `<div class="stats-breakdown-list">${rowsHtml}</div>`;
    }

    const isExpanded = pageSize >= 20;
    const expandBtnHtml = !isExpanded
        ? `<button type="button" class="btn-teal btn-sm" data-expand-contacts="true"><i class="fa-solid fa-angles-down"></i><span>Mostrar más</span></button>`
        : `<button type="button" class="btn-teal btn-sm" data-collapse-contacts="true"><i class="fa-solid fa-angles-up"></i><span>Mostrar menos</span></button>`;

    const pagerHtml = isExpanded
        ? `
            <div style="display:inline-flex;align-items:center;gap:0.45rem;">
                <button type="button" class="btn-gold btn-sm" data-page-delta="-1" ${safePage === 0 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
                <span class="mono-tag">Pág ${safePage + 1} / ${totalPages} (${items.length})</span>
                <button type="button" class="btn-gold btn-sm" data-page-delta="1" ${safePage >= totalPages - 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button>
            </div>
        `
        : `<span class="mono-tag">Mostrando ${slice.length} de ${items.length}</span>`;

    return `
        <div class="stats-breakdown-list">${rowsHtml}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.65rem;margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid rgba(148,163,184,0.18);">
            ${pagerHtml}
            ${expandBtnHtml}
        </div>
    `;
}

function bindPaginatedContactListEvents(hostEl, statePrefix, totalItems, pageSize) {
    if (!hostEl) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    hostEl.querySelectorAll('[data-expand-contacts]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE[`${statePrefix}PageSize`] = 20;
            APP_STATE[`${statePrefix}Page`] = 0;
            renderStatsSection();
        });
    });

    hostEl.querySelectorAll('[data-collapse-contacts]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE[`${statePrefix}PageSize`] = 5;
            APP_STATE[`${statePrefix}Page`] = 0;
            renderStatsSection();
        });
    });

    hostEl.querySelectorAll('[data-page-delta]').forEach(btn => {
        btn.addEventListener('click', () => {
            const delta = Number(btn.dataset.pageDelta || 0);
            const cur = Number(APP_STATE[`${statePrefix}Page`] || 0);
            APP_STATE[`${statePrefix}Page`] = Math.min(Math.max(0, cur + delta), totalPages - 1);
            renderStatsSection();
        });
    });
}

function ensureInspectionContainer(section, current) {
    let container = document.getElementById('mgCampaignInspectionView');
    if (!container) {
        container = document.createElement('div');
        container.id = 'mgCampaignInspectionView';
        const viewHost = document.getElementById('statsCategoryBody');
        if (viewHost) {
            viewHost.insertAdjacentElement('afterend', container);
        } else {
            section.appendChild(container);
        }
    }

    const dtLabel = current && current.scheduledAt ? new Date(current.scheduledAt).toLocaleString() : 'Sin fecha';
    const titleText = current ? current.title : 'Campaña';
    const dotColor = current ? current.color : '#34d399';
    const catsText = current ? current.catNames.join(', ') : '';
    const catsLabel = catsText || 'Sin categorías';
    const inspectTab = APP_STATE.statsCategoryTab === 'overview' ? 'recipients' : (APP_STATE.statsCategoryTab || 'recipients');

    const schObj = current ? (APP_STATE.records.schedules || []).find(s => String(s._id) === String(current.scheduleId)) : null;
    const campRecord = getCampaignByIdOrFallback(schObj ? schObj.campaignId : '', titleText);
    const snap = buildCampaignSnapshotPayload(current, campRecord);
    const compMeta = getCompanyMeta(snap.company);
    const rep = (current && current.recipientReport) || { total: 0, sentCount: 0, pendingCount: 0, pct: 0 };
    const statusLabel = (current && current.status) || 'pending';
    const campIdLabel = (campRecord && campRecord._id) || (current && current.campaignId) || 'No vinculada';
    const schIdLabel = (current && current.scheduleId) || 'N/A';
    const showHtmlPreview = inspectTab === 'recipients';

    const visualColumnHtml = showHtmlPreview
        ? `
            <div>
                <div class="panel-bar" style="margin-bottom:0.55rem;">
                    <span class="badge-teal">VISTA DE LA CAMPAÑA</span>
                    <span class="mono-tag">${snap.htmlContent.trim() ? 'HTML RENDERIZADO' : 'SIN CONTENIDO HTML'}</span>
                </div>
                <div style="background:#ffffff;border:1px solid rgba(148,163,184,0.28);border-radius:10px;overflow:hidden;">
                    <iframe
                        id="statsCampaignVisualIframe"
                        sandbox=""
                        style="width:100%;min-height:560px;border:none;display:block;background:#ffffff;"
                    ></iframe>
                </div>
            </div>
        `
        : '';

    const detailGridStyle = showHtmlPreview
        ? 'display:grid;grid-template-columns:minmax(260px,40%) minmax(0,1fr);gap:1.1rem;align-items:start;'
        : 'display:block;';

    container.innerHTML = `
        <div class="grid-panel panel-pad">
            <div class="panel-bar" style="flex-wrap:wrap;gap:0.75rem;margin-bottom:0.85rem;">
                <div class="stat-row-left" style="gap:0.65rem;">
                    <button type="button" id="btnBackToGlobalStats" title="Volver al dashboard global" style="background:none;border:none;color:#ffffff;font-size:2.1rem;line-height:1;padding:0;cursor:pointer;display:inline-flex;align-items:center;">
                        <i class="fa-solid fa-arrow-left"></i>
                    </button>
                    <span class="mono-tag">CATEGORÍAS DE DATOS</span>
                </div>
                <span class="mono-tag">${dtLabel} · ${catsText}</span>
            </div>

            <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.75rem;margin-bottom:1rem;">
                <button type="button" class="btn-gold" data-inspect-view="recipients" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                    <i class="fa-solid fa-paper-plane"></i>
                    <span>Enviados y Pendientes</span>
                </button>
                <button type="button" class="btn-gold" data-inspect-view="deliverability" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                    <i class="fa-solid fa-shield-halved"></i>
                    <span>Deliverability</span>
                </button>
                <button type="button" class="btn-gold" data-inspect-view="engagement" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                    <i class="fa-solid fa-envelope-open-text"></i>
                    <span>Opens &amp; Clicks</span>
                </button>
                <button type="button" class="btn-gold" data-inspect-view="unsubscribes" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                    <i class="fa-solid fa-user-slash"></i>
                    <span>Unsubscribes &amp; Spam</span>
                </button>
            </div>

            <div style="display:flex;align-items:center;gap:0.65rem;margin-bottom:0.85rem;flex-wrap:wrap;">
                <span class="stat-row-dot" style="background:${dotColor};"></span>
                <span class="badge-teal" style="font-size:0.95rem;padding:0.45rem 0.85rem;">${titleText}</span>
            </div>

            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
                <div class="panel-bar" style="flex-wrap:wrap;gap:0.65rem;margin-bottom:1rem;">
                    <div class="stat-row-left" style="gap:0.55rem;">
                        <span class="badge-gold">DATOS DE LA CAMPAÑA Y ACCIONES</span>
                        <span class="company-dot" style="--company-color:${compMeta.color};"></span>
                        <span class="mono-tag">${compMeta.label}</span>
                    </div>
                    <div class="action-row" style="flex-wrap:wrap;">
                        <button type="button" id="btnStatsSaveAsTemplate" class="btn-teal btn-sm">
                            <i class="fa-solid fa-layer-group"></i>
                            <span>Guardar como plantilla</span>
                        </button>
                        <button type="button" id="btnStatsCopyAndModifyVisual" class="btn-gold btn-sm">
                            <i class="fa-solid fa-copy"></i>
                            <span>Duplicar</span>
                        </button>
                    </div>
                </div>

                <div style="${detailGridStyle}">
                    ${visualColumnHtml}

                    <div style="display:flex;flex-direction:column;gap:1rem;">
                        <div class="stats-breakdown-list">
                            <div class="stat-row-item">
                                <span class="stat-row-name">Asunto / Título</span>
                                <span class="mono-tag">${escapeHtmlBasic(snap.title)}</span>
                            </div>
                            <div class="stat-row-item">
                                <span class="stat-row-name">Empresa y color</span>
                                <span class="mono-tag">${compMeta.label} · ${escapeHtmlBasic(snap.color)}</span>
                            </div>
                            <div class="stat-row-item">
                                <span class="stat-row-name">Programación y estado</span>
                                <span class="mono-tag">${escapeHtmlBasic(dtLabel)} · ${escapeHtmlBasic(statusLabel)}</span>
                            </div>
                            <div class="stat-row-item">
                                <span class="stat-row-name">Categorías y audiencia</span>
                                <span class="mono-tag">${escapeHtmlBasic(catsLabel)} · ${rep.sentCount}/${rep.total} (${rep.pct}%) · pend:${rep.pendingCount}</span>
                            </div>
                            <div class="stat-row-item">
                                <span class="stat-row-name">Identificadores</span>
                                <span class="mono-tag">Campaña: ${escapeHtmlBasic(String(campIdLabel))} · Schedule: ${escapeHtmlBasic(String(schIdLabel))}</span>
                            </div>
                        </div>

                        <div id="mgCampaignInspectionContent"></div>
                    </div>
                </div>
            </div>
        </div>
    `;

    const iframe = container.querySelector('#statsCampaignVisualIframe');
    if (iframe) {
        const safeHtml = String(snap.htmlContent || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
        iframe.srcdoc = safeHtml.trim()
            ? safeHtml
            : '<div style="font-family:Arial,sans-serif;color:#64748b;padding:24px;">Esta campaña no tiene contenido HTML.</div>';
        iframe.addEventListener('load', () => {
            try {
                const doc = iframe.contentDocument || iframe.contentWindow?.document;
                if (doc && doc.body) {
                    const h = Math.max(480, doc.body.scrollHeight + 24);
                    iframe.style.height = `${Math.min(1100, h)}px`;
                }
            } catch (e) {
                iframe.style.height = '580px';
            }
        });
    }

    container.querySelector('#btnStatsSaveAsTemplate')?.addEventListener('click', () => {
        saveCampaignAsTemplateFromStatsClick(current, campRecord);
    });

    container.querySelector('#btnStatsCopyAndModifyVisual')?.addEventListener('click', () => {
        copyAndModifyInVisualBuilderClick(current, campRecord);
    });

    const backBtn = container.querySelector('#btnBackToGlobalStats');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = 'overview';
            APP_STATE.statsSelectedScheduleId = null;
            renderStatsSection();
        });
    }

    container.querySelectorAll('[data-inspect-view]').forEach(btn => {
        const isActive = btn.dataset.inspectView === inspectTab;
        btn.style.background = isActive ? '#ffffff' : '';
        btn.style.color = isActive ? '#0a0f16' : '';
        btn.style.borderColor = 'transparent';
        btn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = btn.dataset.inspectView;
            renderStatsSection();
        });
    });

    return container.querySelector('#mgCampaignInspectionContent');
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
    const headerPanel = document.getElementById('statsCategoryHeader');
    const body = document.getElementById('statsCategoryBody');
    if (!body) return;

    const categories = APP_STATE.records.categories || [];
    const contacts = APP_STATE.records.contacts || [];
    const campaigns = APP_STATE.records.campaigns || [];
    const schedules = APP_STATE.records.schedules || [];
    const rawWebhookEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [];

    const activeTab = APP_STATE.statsCategoryTab || 'overview';
    const data = buildGlobalAndScheduleStats(schedules, campaigns, categories, contacts, rawWebhookEvents);
    const entries = data.sentEntries;

    if (!APP_STATE.statsSelectedScheduleId || !entries.some(e => e.scheduleId === APP_STATE.statsSelectedScheduleId)) {
        APP_STATE.statsSelectedScheduleId = entries[0] ? entries[0].scheduleId : '';
    }
    const current = entries.find(e => e.scheduleId === APP_STATE.statsSelectedScheduleId) || entries[0] || null;

    if (activeTab === 'overview') {
        if (headerPanel) headerPanel.classList.add('hidden-view');
        body.classList.remove('hidden-view');
        const inspectView = document.getElementById('mgCampaignInspectionView');
        if (inspectView) inspectView.remove();

        const activeContactsCount = contacts.filter(c => c.active !== false).length;
        const globalTab = APP_STATE.statsGlobalCategoryTab || 'recipients';
        const pagePrefix = `statsGlobal_${globalTab}`;
        const pageSize = Number(APP_STATE[`${pagePrefix}PageSize`] || 5);
        const pageIndex = Number(APP_STATE[`${pagePrefix}Page`] || 0);

        const totalAud = entries.reduce((acc, e) => acc + Number(e.recipientReport?.total || 0), 0);
        const totalSentAud = entries.reduce((acc, e) => acc + Number(e.recipientReport?.sentCount || 0), 0);
        const totalPendAud = entries.reduce((acc, e) => acc + Number(e.recipientReport?.pendingCount || 0), 0);
        const totalSoft = entries.reduce((acc, e) => acc + Number(e.metrics?.softBounces || 0), 0);
        const totalHard = entries.reduce((acc, e) => acc + Number(e.metrics?.hardBounces || 0), 0);
        const totalBlk = entries.reduce((acc, e) => acc + Number(e.metrics?.blocked || 0), 0);
        const totalUniqueOpens = entries.reduce((acc, e) => acc + Number(e.metrics?.uniqueOpens || 0), 0);

        let globalCategoryBodyHtml = '';
        let paginatedCount = 0;

        if (globalTab === 'deliverability') {
            const delivMap = new Map();
            entries.forEach(e => {
                (e.deliveredUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!delivMap.has(em)) delivMap.set(em, { email: em, status: 'Entregado', campaigns: [] });
                    delivMap.get(em).campaigns.push(`${e.title} (Entregado)`);
                });
                (e.bounceUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!delivMap.has(em)) delivMap.set(em, { email: em, status: u.type || 'Rebote', campaigns: [] });
                    delivMap.get(em).status = u.type || 'Rebote';
                    delivMap.get(em).campaigns.push(`${e.title} (${u.type || 'Rebote'}: ${u.reason || 'sin motivo'})`);
                });
            });
            const delivList = Array.from(delivMap.values());
            paginatedCount = delivList.length;
            const listHtml = buildPaginatedContactListHtml(
                delivList,
                pageSize,
                pageIndex,
                'Sin contactos con eventos de entrega o rebote',
                (c, i) => `
                    <div class="stat-row-item" style="flex-wrap:wrap;gap:0.65rem;padding:0.75rem 0.9rem;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.14);">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.55rem;">
                            <span class="mono-tag" style="opacity:0.65;">#${i + 1}</span>
                            <span class="stat-row-dot" style="background:#38bdf8;"></span>
                            <span class="stat-row-name" style="font-weight:600;">${c.email}</span>
                            <span class="mono-tag">${c.campaigns.join(', ')}</span>
                        </div>
                        <span class="badge-teal">Entrega: ${c.status}</span>
                    </div>
                `
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card"><div class="stat-kpi-label">DELIVERED</div><div class="stat-kpi-value">${data.globalBuckets.delivered}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">SOFT BOUNCES</div><div class="stat-kpi-value">${totalSoft}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">HARD BOUNCES</div><div class="stat-kpi-value">${totalHard}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">BLOCKED</div><div class="stat-kpi-value">${totalBlk}</div></div>
                </div>
                <div id="mgGlobalPaginatedHost">${listHtml}</div>
            `;
        } else if (globalTab === 'engagement') {
            const engMap = new Map();
            entries.forEach(e => {
                (e.openUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!engMap.has(em)) engMap.set(em, { email: em, opens: 0, clicks: 0, campaigns: [] });
                    const item = engMap.get(em);
                    const cnt = Math.max(1, Number(u.count || 1));
                    item.opens += cnt;
                    item.campaigns.push(`${e.title} (${cnt} opens)`);
                });
                (e.clickUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!engMap.has(em)) engMap.set(em, { email: em, opens: 0, clicks: 0, campaigns: [] });
                    const item = engMap.get(em);
                    const cnt = Math.max(1, Number(u.count || 1));
                    item.clicks += cnt;
                    item.campaigns.push(`${e.title} (${cnt} clicks)`);
                });
            });
            const engList = Array.from(engMap.values());
            paginatedCount = engList.length;
            const listHtml = buildPaginatedContactListHtml(
                engList,
                pageSize,
                pageIndex,
                'Sin contactos con opens o clicks registrados',
                (c, i) => `
                    <div class="stat-row-item" style="flex-wrap:wrap;gap:0.65rem;padding:0.75rem 0.9rem;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.14);">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.55rem;">
                            <span class="mono-tag" style="opacity:0.65;">#${i + 1}</span>
                            <span class="stat-row-dot" style="background:#34d399;"></span>
                            <span class="stat-row-name" style="font-weight:600;">${c.email}</span>
                            <span class="mono-tag">${c.campaigns.join(', ')}</span>
                        </div>
                        <span class="badge-teal">Opens: ${c.opens} · Clicks: ${c.clicks}</span>
                    </div>
                `
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card"><div class="stat-kpi-label">UNIQUE OPENS</div><div class="stat-kpi-value">${totalUniqueOpens}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">OPENS</div><div class="stat-kpi-value">${data.globalOpens}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">CLICKS</div><div class="stat-kpi-value">${data.globalBuckets.click}</div></div>
                </div>
                <div id="mgGlobalPaginatedHost">${listHtml}</div>
            `;
        } else if (globalTab === 'unsubscribes') {
            const unsubMap = new Map();
            entries.forEach(e => {
                (e.issueUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!unsubMap.has(em)) unsubMap.set(em, { email: em, items: [] });
                    unsubMap.get(em).items.push(`${e.title} (${u.type || 'Baja'}: ${u.reason || 'sin motivo'})`);
                });
            });
            const unsubList = Array.from(unsubMap.values());
            paginatedCount = unsubList.length;
            const listHtml = buildPaginatedContactListHtml(
                unsubList,
                pageSize,
                pageIndex,
                'Sin contactos con bajas ni reportes de spam',
                (c, i) => `
                    <div class="stat-row-item" style="flex-wrap:wrap;gap:0.65rem;padding:0.75rem 0.9rem;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.14);">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.55rem;">
                            <span class="mono-tag" style="opacity:0.65;">#${i + 1}</span>
                            <span class="stat-row-dot" style="background:#f43f5e;"></span>
                            <span class="stat-row-name" style="font-weight:600;">${c.email}</span>
                            <span class="mono-tag">${c.items.join(', ')}</span>
                        </div>
                        <span class="badge-gold">${c.items.length} registro(s)</span>
                    </div>
                `
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card"><div class="stat-kpi-label">UNSUBSCRIBES</div><div class="stat-kpi-value">${data.globalBuckets.unsub}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">SPAM</div><div class="stat-kpi-value">${data.globalBuckets.spam}</div></div>
                </div>
                <div id="mgGlobalPaginatedHost">${listHtml}</div>
            `;
        } else {
            const recMap = new Map();
            entries.forEach(e => {
                const rep = e.recipientReport || {};
                (rep.sentList || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!recMap.has(em)) recMap.set(em, { email: em, sent: 0, pending: 0, campaigns: [] });
                    const item = recMap.get(em);
                    item.sent++;
                    item.campaigns.push(`${e.title} (Enviado)`);
                });
                (rep.pendingList || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!recMap.has(em)) recMap.set(em, { email: em, sent: 0, pending: 0, campaigns: [] });
                    const item = recMap.get(em);
                    item.pending++;
                    item.campaigns.push(`${e.title} (Pendiente)`);
                });
            });
            const recList = Array.from(recMap.values());
            paginatedCount = recList.length;
            const listHtml = buildPaginatedContactListHtml(
                recList,
                pageSize,
                pageIndex,
                'Sin contactos registrados en envíos o pendientes',
                (c, i) => `
                    <div class="stat-row-item" style="flex-wrap:wrap;gap:0.65rem;padding:0.75rem 0.9rem;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.14);">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.55rem;">
                            <span class="mono-tag" style="opacity:0.65;">#${i + 1}</span>
                            <span class="stat-row-dot" style="background:#34d399;"></span>
                            <span class="stat-row-name" style="font-weight:600;">${c.email}</span>
                            <span class="mono-tag">${c.campaigns.join(', ')}</span>
                        </div>
                        <span class="badge-teal">Enviados: ${c.sent} · Pendientes: ${c.pending}</span>
                    </div>
                `
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card"><div class="stat-kpi-label">AUDIENCIA TOTAL</div><div class="stat-kpi-value">${totalAud}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">ENVIADOS</div><div class="stat-kpi-value">${totalSentAud}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">PENDIENTES</div><div class="stat-kpi-value">${totalPendAud}</div></div>
                </div>
                <div id="mgGlobalPaginatedHost">${listHtml}</div>
            `;
        }

        const scheduleSig = entries.map(sch => {
            const rep = sch.recipientReport || { sentCount: 0, pendingCount: 0, total: 0, pct: 0 };
            const schRecord = schedules.find(s => String(s._id) === String(sch.scheduleId));
            const campRecord = getCampaignByIdOrFallback(schRecord ? schRecord.campaignId : '', sch.title);
            return `${sch.scheduleId}:${sch.title}:${sch.color}:${sch.scheduledAt}:${sch.catNames.join(',')}:${rep.sentCount}/${rep.total}:${computeContentHash((campRecord && campRecord.htmlContent) || '')}`;
        }).join('|');

        const existingScheduleGrid = body.querySelector('#mgStatsSchedulesGrid');
        const existingGlobalCategoryHost = body.querySelector('#mgStatsGlobalCategoryHost');
        const existingGlobalKpisHost = body.querySelector('#mgStatsGlobalKpisHost');

        if (existingScheduleGrid && existingScheduleGrid.dataset.renderedSig === scheduleSig && existingGlobalCategoryHost && existingGlobalKpisHost) {
            body.querySelector('#mgStatsSchedulesCount').textContent = `${entries.length} SCHEDULES`;
            existingScheduleGrid.querySelectorAll('[data-pick-schedule]').forEach(card => {
                const isPicked = current && card.dataset.pickSchedule === current.scheduleId;
                card.classList.toggle('is-selected', Boolean(isPicked));
                const statusTag = card.querySelector('[data-pick-status]');
                if (statusTag) statusTag.textContent = isPicked ? 'SELECCIONADO' : 'VER';
            });
            existingGlobalCategoryHost.innerHTML = globalCategoryBodyHtml;
            bindPaginatedContactListEvents(body.querySelector('#mgGlobalPaginatedHost'), pagePrefix, paginatedCount, pageSize);
            body.querySelectorAll('[data-global-cat]').forEach(btn => {
                const isActive = btn.dataset.globalCat === globalTab;
                btn.style.background = isActive ? '#ffffff' : '';
                btn.style.color = isActive ? '#0a0f16' : '';
                btn.style.borderColor = 'transparent';
            });
            return;
        }

        const scheduleGridHtml = entries.length
            ? entries.map(sch => {
                const isPicked = current && sch.scheduleId === current.scheduleId;
                const dtStr = sch.scheduledAt ? new Date(sch.scheduledAt).toLocaleString() : 'Sin fecha';
                const rep = sch.recipientReport || { sentCount: 0, pendingCount: 0, total: 0, pct: 0 };
                const schRecord = schedules.find(s => String(s._id) === String(sch.scheduleId));
                const campRecord = getCampaignByIdOrFallback(schRecord ? schRecord.campaignId : '', sch.title);
                const backdropHtml = buildCampaignBackdropHtml(campRecord && campRecord.htmlContent, sch.color);
                return `
                    <div class="rich-tile ${isPicked ? 'is-selected' : ''}" data-pick-schedule="${sch.scheduleId}" style="--accent-color:${sch.color};position:relative;overflow:hidden;">
                        ${backdropHtml}
                        <div class="rich-tile-top" style="position:relative;z-index:1;">
                            <span class="color-dot"></span>
                            <div class="rich-tile-title">${sch.title}</div>
                        </div>
                        <div class="rich-tile-meta" style="position:relative;z-index:1;">${dtStr} · ${sch.catNames.join(', ')}</div>
                        <div class="rich-tile-footer" style="position:relative;z-index:1;">
                            <span class="mono-tag">env:${rep.sentCount}/${rep.total} (${rep.pct}%) · pend:${rep.pendingCount}</span>
                            <span class="mono-tag" data-pick-status>${isPicked ? 'SELECCIONADO' : 'VER'}</span>
                        </div>
                    </div>
                `;
            }).join('')
            : '<span class="mono-tag">No hay schedules registrados aún</span>';

        body.innerHTML = `
            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
                <div class="panel-bar">
                    <span class="badge-gold">SCHEDULES (HAZ CLIC PARA INSPECCIONAR)</span>
                    <span id="mgStatsSchedulesCount" class="mono-tag">${entries.length} SCHEDULES</span>
                </div>
                <div id="mgStatsSchedulesGrid" class="grid-cards" data-rendered-sig="${escapeHtmlBasic(scheduleSig)}">${scheduleGridHtml}</div>
            </div>

            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;">
                <div class="panel-bar" style="margin-bottom:0.85rem;">
                    <span class="mono-tag">CATEGORÍAS DE DATOS</span>
                    <span class="badge-teal">GENERAL</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.75rem;margin-bottom:1rem;">
                    <button type="button" class="btn-gold" data-global-cat="recipients" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                        <i class="fa-solid fa-paper-plane"></i>
                        <span>Enviados y Pendientes</span>
                    </button>
                    <button type="button" class="btn-gold" data-global-cat="deliverability" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                        <i class="fa-solid fa-shield-halved"></i>
                        <span>Deliverability</span>
                    </button>
                    <button type="button" class="btn-gold" data-global-cat="engagement" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                        <i class="fa-solid fa-envelope-open-text"></i>
                        <span>Opens &amp; Clicks</span>
                    </button>
                    <button type="button" class="btn-gold" data-global-cat="unsubscribes" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;border-color:transparent;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;">
                        <i class="fa-solid fa-user-slash"></i>
                        <span>Unsubscribes &amp; Spam</span>
                    </button>
                </div>
                <div id="mgStatsGlobalCategoryHost">${globalCategoryBodyHtml}</div>
            </div>

            <div id="mgStatsGlobalKpisHost" class="stats-kpi-grid">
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
                    <div class="stat-kpi-label">SCHEDULES CON ENVÍOS</div>
                    <div class="stat-kpi-value" style="color:#fde047;">${entries.filter(e => e.recipientReport.sentCount > 0).length}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(45,212,191,0.55);background:linear-gradient(135deg,rgba(45,212,191,0.22),rgba(13,148,136,0.06));">
                    <div class="stat-kpi-label">CONTACTOS ACTIVOS</div>
                    <div class="stat-kpi-value" style="color:#5eead4;">${activeContactsCount}</div>
                </div>
            </div>

            <div class="stats-panels-grid" style="margin-top:1.1rem;align-items:start;">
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
        bindPaginatedContactListEvents(body.querySelector('#mgGlobalPaginatedHost'), pagePrefix, paginatedCount, pageSize);

        body.querySelectorAll('[data-pick-schedule]').forEach(card => {
            card.addEventListener('click', () => {
                APP_STATE.statsSelectedScheduleId = card.dataset.pickSchedule;
                APP_STATE.statsCategoryTab = 'recipients';
                renderStatsSection();
            });
        });

        body.querySelectorAll('[data-global-cat]').forEach(btn => {
            const isActive = btn.dataset.globalCat === globalTab;
            btn.style.background = isActive ? '#ffffff' : '';
            btn.style.color = isActive ? '#0a0f16' : '';
            btn.style.borderColor = 'transparent';
            btn.addEventListener('click', () => {
                APP_STATE.statsGlobalCategoryTab = btn.dataset.globalCat;
                renderStatsSection();
            });
        });
        return;
    }

    if (headerPanel) headerPanel.classList.add('hidden-view');
    body.classList.add('hidden-view');

    const inspectContent = ensureInspectionContainer(section, current);
    if (!inspectContent) return;

    if (!current) {
        inspectContent.innerHTML = '<div class="grid-panel panel-pad"><span class="mono-tag">No hay schedules para mostrar</span></div>';
        return;
    }

    const m = current.metrics;
    const inspectTab = activeTab === 'overview' ? 'recipients' : activeTab;

    if (inspectTab === 'recipients') {
        const rep = current.recipientReport || { sentList: [], pendingList: [], total: 0, sentCount: 0, pendingCount: 0, pct: 0 };

        const sentRowsHtml = rep.sentList.length
            ? rep.sentList.map(item => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#34d399;"></span>
                        <span class="stat-row-name">${item.email}</span>
                        ${item.name ? `<span class="mono-tag">${item.name}</span>` : ''}
                    </div>
                    <span class="mono-tag">${item.date || item.status}</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Ningún contacto enviado aún</span>';

        const pendingRowsHtml = rep.pendingList.length
            ? rep.pendingList.map(item => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#f59e0b;"></span>
                        <span class="stat-row-name">${item.email}</span>
                        ${item.name ? `<span class="mono-tag">${item.name}</span>` : ''}
                    </div>
                    <span class="mono-tag">${item.status === 'failed' ? 'Fallido · pendiente' : 'Pendiente'}</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Sin contactos pendientes</span>';

        inspectContent.innerHTML = `
            <div class="stats-kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:0.85rem;">
                <div class="stat-kpi-card" style="border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06));">
                    <div class="stat-kpi-label">AUDIENCIA TOTAL</div>
                    <div class="stat-kpi-value" style="color:#7dd3fc;">${rep.total}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06));">
                    <div class="stat-kpi-label">YA ENVIADOS (${rep.pct}%)</div>
                    <div class="stat-kpi-value" style="color:#6ee7b7;">${rep.sentCount}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.22),rgba(234,179,8,0.06));">
                    <div class="stat-kpi-label">FALTAN POR ENVIAR</div>
                    <div class="stat-kpi-value" style="color:#fde047;">${rep.pendingCount}</div>
                </div>
            </div>

            <div class="stats-panels-grid" style="grid-template-columns:1fr;">
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-teal">CONTACTOS ENVIADOS</span>
                        <span class="mono-tag">${rep.sentCount}</span>
                    </div>
                    <div class="stats-breakdown-list">${sentRowsHtml}</div>
                </div>
                <div class="grid-panel panel-pad">
                    <div class="panel-bar">
                        <span class="badge-gold">CONTACTOS FALTANTES</span>
                        <span class="mono-tag">${rep.pendingCount}</span>
                    </div>
                    <div class="stats-breakdown-list">${pendingRowsHtml}</div>
                </div>
            </div>
        `;
        return;
    }

    if (inspectTab === 'deliverability') {
        const bounceEmails = current.bounceUsers.map(u => u.email);
        const deliveredWhoHtml = current.deliveredUsers && current.deliveredUsers.length
            ? current.deliveredUsers.map(u => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#38bdf8;"></span>
                        <span class="stat-row-name">${u.email}</span>
                    </div>
                    <span class="mono-tag">${u.last || 'Entregado'}</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Sin entregas confirmadas aún</span>';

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

        inspectContent.innerHTML = `
            <div class="stats-kpi-grid" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0.45rem;margin-bottom:0.85rem;">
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

            <div class="grid-panel panel-pad" style="margin-bottom:0.85rem;">
                <div class="panel-bar">
                    <span class="badge-teal">DELIVERED (${current.deliveredUsers ? current.deliveredUsers.length : 0})</span>
                    <span class="mono-tag">${current.deliveryRate}</span>
                </div>
                <div class="stats-breakdown-list">${deliveredWhoHtml}</div>
            </div>

            <div class="stats-panels-grid" style="grid-template-columns:1fr;margin-bottom:0.85rem;">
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

        const moveBtn = inspectContent.querySelector('#btnMoveBouncesBlocked');
        const delBtn = inspectContent.querySelector('#btnDeleteBouncesContacts');
        if (moveBtn) moveBtn.addEventListener('click', () => handleMoveEmailsToBlockedCategory(bounceEmails, 'bounced'));
        if (delBtn) delBtn.addEventListener('click', () => handleRemoveEmailsFromContacts(bounceEmails));
        return;
    }

    if (inspectTab === 'engagement') {
        const openersHtml = current.openUsers.length
            ? current.openUsers.map(u => `
                <div class="stat-row-item">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:#34d399;"></span>
                        <span class="stat-row-name">${u.email}</span>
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
                            ${linksTxt ? `<span class="mono-tag">${linksTxt}</span>` : ''}
                        </div>
                        <span class="mono-tag">${u.last}</span>
                    </div>
                `;
            }).join('')
            : '<span class="mono-tag">Sin clics registrados</span>';

        inspectContent.innerHTML = `
            <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                <div class="stat-kpi-card" style="border-color:rgba(45,212,191,0.55);background:linear-gradient(135deg,rgba(45,212,191,0.22),rgba(13,148,136,0.06));">
                    <div class="stat-kpi-label">UNIQUE OPENS</div>
                    <div class="stat-kpi-value" style="color:#5eead4;">${m.uniqueOpens}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06));">
                    <div class="stat-kpi-label">OPENS (${current.openRate})</div>
                    <div class="stat-kpi-value" style="color:#6ee7b7;">${current.effectiveOpens}</div>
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

            <div class="stats-panels-grid" style="grid-template-columns:1fr;">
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
        return;
    }

    if (inspectTab === 'unsubscribes') {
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

        inspectContent.innerHTML = `
            <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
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

            <div class="stats-panels-grid" style="grid-template-columns:1fr;">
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

        const moveBtn = inspectContent.querySelector('#btnMoveIssueBlocked');
        const delBtn = inspectContent.querySelector('#btnDeleteIssueContacts');
        if (moveBtn) moveBtn.addEventListener('click', () => handleMoveEmailsToBlockedCategory(issueEmails, 'unsubscribed'));
        if (delBtn) delBtn.addEventListener('click', () => handleRemoveEmailsFromContacts(issueEmails));
    }
}