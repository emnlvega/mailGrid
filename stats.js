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

function sanitizeCampaignHtmlForIframe(rawHtml) {
    return String(rawHtml || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function getAllStatsSchedulesSource(schedules = []) {
    if (typeof getSchedule === 'function') {
        const pooled = getSchedule({ includeDeleted: true, skipActiveOverlap: false });
        if (Array.isArray(pooled) && pooled.length) return pooled;
    }
    const rawDeleted = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : Array.isArray(APP_STATE.deletedSchedules)
            ? APP_STATE.deletedSchedules
            : [];
    const deletedMapped = rawDeleted.map((d, idx) => ({
        ...d,
        _id: d._id || d.originalScheduleId || `deleted_${idx}`,
        status: d.status || 'deleted'
    }));
    const seen = new Set();
    const combined = [];
    [...(Array.isArray(schedules) ? schedules : []), ...deletedMapped].forEach(sch => {
        if (!sch || typeof sch !== 'object') return;
        const id = String(sch._id || sch.originalScheduleId || '').trim();
        if (id && seen.has(id)) return;
        if (id) seen.add(id);
        combined.push(sch);
    });
    return combined;
}
function normalizeUnsubReason(rawReason, bucketHint) {
    const raw = String(rawReason || '').trim();
    const low = raw.toLowerCase();
    if (!low || low === 'no data to show') {
        if (bucketHint === 'hardBounce') return 'Hard bounce';
        if (bucketHint === 'softBounce') return 'Soft bounce';
        if (bucketHint === 'spam') return 'Spam';
        return 'No data to show';
    }
    if (low.includes('brevo')) return 'Brevo unsubscribe';
    if (low.includes('footer') || low.includes('unsubscribe')) return 'Footer unsubscribe';
    if (low.includes('spam') || low.includes('complaint')) return 'Spam';
    if (
        low.includes('timeout') ||
        low.includes('overquota') ||
        low.includes('out of storage') ||
        low.includes('mailbox is full') ||
        low.includes('try again') ||
        low.includes('temporar') ||
        low.includes('421 ') ||
        low.includes('450 ') ||
        low.includes('451 ') ||
        low.includes('452 ')
    ) {
        return 'Soft bounce';
    }
    if (
        low.includes('550') ||
        low.includes('552') ||
        low.includes('554') ||
        low.includes('5.1.1') ||
        low.includes('5.1.0') ||
        low.includes('5.4.1') ||
        low.includes('5.5.0') ||
        low.includes('5.7.1') ||
        low.includes('no such user') ||
        low.includes('does not exist') ||
        low.includes('recipient address rejected') ||
        low.includes('recipient rejected') ||
        low.includes('recipient not found') ||
        low.includes('mailbox unavailable') ||
        low.includes('mailbox is disabled') ||
        low.includes('unable to find mx') ||
        low.includes('unrouteable') ||
        low.includes('user isn\'t located') ||
        low.includes('relay access denied') ||
        low.includes('bounce')
    ) {
        return 'Hard bounce';
    }
    if (bucketHint === 'hardBounce') return 'Hard bounce';
    if (bucketHint === 'softBounce') return 'Soft bounce';
    if (bucketHint === 'spam') return 'Spam';
    return 'Footer unsubscribe';
}

function classifyReasonCategory(reason, fallbackBucket) {
    return normalizeUnsubReason(reason, fallbackBucket);
}

function getStatsEntries(schedules, campaigns, categories, contacts, rawWebhookEvents) {
    const pooledSchedules = typeof getSchedule === 'function'
        ? getSchedule({ includeDeleted: true, skipActiveOverlap: false })
        : getAllStatsSchedulesSource(schedules);
    const activeContacts = Array.isArray(contacts) ? contacts : (APP_STATE.records?.contacts || []);
    const activeCampaigns = Array.isArray(campaigns) ? campaigns : (APP_STATE.records?.campaigns || []);
    const activeCategories = Array.isArray(categories) ? categories : (APP_STATE.records?.categories || []);
    const activeEvents = Array.isArray(rawWebhookEvents)
        ? rawWebhookEvents
        : (APP_STATE.records?.webhookEvents || APP_STATE.webhookEvents || []);

    const hasPrecomputedStats = pooledSchedules.some(s => s && s.stats && s.recipientReport);
    if (hasPrecomputedStats) {
        const dedupedEvents = deduplicateWebhookEvents(activeEvents);
        const events = collapseOpenBurstEvents(dedupedEvents, OPEN_BURST_WINDOW_MS);
        const globalBuckets = {
            delivered: 0, open: 0, uniqueOpen: 0, click: 0,
            spam: 0, unsub: 0, hardBounce: 0, softBounce: 0, blocked: 0
        };
        const unsubEmailsFromEvents = new Set();
        const reasonCountsGlobal = new Map();
        const reasonEmailsGlobal = new Map();
        events.forEach(ev => {
            const info = classifyWebhookBucket(ev._typeKey);
            if (globalBuckets[info.bucket] !== undefined) globalBuckets[info.bucket]++;
            if (info.bucket === 'unsub' && ev._emailKey) unsubEmailsFromEvents.add(ev._emailKey);
            if (info.bucket === 'unsub' || info.bucket === 'spam' || info.bucket === 'softBounce' || info.bucket === 'hardBounce') {
                const rsn = classifyReasonCategory(ev.reason, info.bucket);
                const key = `${info.bucket}:${ev._emailKey || ev.messageId || Math.random()}`;
                if (!reasonEmailsGlobal.has(rsn)) reasonEmailsGlobal.set(rsn, new Set());
                if (!reasonEmailsGlobal.get(rsn).has(key)) {
                    reasonEmailsGlobal.get(rsn).add(key);
                    reasonCountsGlobal.set(rsn, (reasonCountsGlobal.get(rsn) || 0) + 1);
                }
            }
        });
        const contactUnsubEmails = activeContacts
            .filter(c => String(c?.status || '').trim().toLowerCase() === 'unsubscribed')
            .map(c => String(c?.email || '').trim().toLowerCase())
            .filter(em => em && !unsubEmailsFromEvents.has(em));
        globalBuckets.unsub += contactUnsubEmails.length;

        const companySent = { solark: 0, grupo6: 0 };
        let totalSent = 0;

        const entryMeta = pooledSchedules.map(sch => {
            const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null) || {};
            const st = sch.stats || {};
            const rep = sch.recipientReport || {
                sentList: st.sentList || [],
                pendingList: st.pendingList || [],
                total: Number(st.total || 0),
                sentCount: Number(st.sentCount || 0),
                pendingCount: Number(st.pendingCount || 0),
                pct: Number(st.pct || 0)
            };
            const isTest = Boolean(sch.isTestCampaign || sch.isTest);
            const catIds = parseJsonArraySafe(sch.categoryIds).map(String);
            const catNames = catIds.map(id => activeCategories.find(cat => String(cat._id) === id)?.name).filter(Boolean);
            const scheduleName = String(sch.name || '').trim();
            const campaignName = String(camp.title || 'Sin asunto').trim();
            const resolvedCompany = String(camp.company || sch.company || 'grupo6').trim().toLowerCase();
            const count = Number(rep.sentCount || 0);

            if (isTest || String(sch.status || '').toLowerCase() === 'sent' || count > 0) {
                totalSent += count;
                if (isSolarkCompany(resolvedCompany)) companySent.solark += count;
                else companySent.grupo6 += count;
            }

            const sentEmailsSet = new Set(
                (rep.sentList || []).map(u => String(u?.email || '').trim().toLowerCase()).filter(Boolean)
            );
            const matchedContacts = activeContacts.filter(c => {
                const cCats = Array.from(getContactCategoryIds(c)).map(String);
                return catIds.some(id => cCats.includes(id));
            });
            const matchedEmailSet = new Set(
                matchedContacts.map(c => String(c?.email || '').trim().toLowerCase()).filter(Boolean)
            );

            return {
                sch,
                camp,
                st,
                rep,
                isTest,
                catNames,
                scheduleName,
                campaignName,
                campTitleLower: campaignName.toLowerCase(),
                resolvedCompany,
                count,
                sentEmailsSet,
                matchedEmailSet
            };
        });

        const eventsByScheduleId = new Map();
        entryMeta.forEach(m => eventsByScheduleId.set(String(m.sch._id || ''), []));

        events.forEach(ev => {
            if (!ev._emailKey) return;
            const evSchId = String(ev.scheduleId || '').trim();
            if (evSchId && eventsByScheduleId.has(evSchId)) {
                eventsByScheduleId.get(evSchId).push(ev);
                return;
            }
            const evSubj = String(ev.subject || '').trim().toLowerCase();
            const candidates = entryMeta.filter(m => {
                if (!m.sentEmailsSet.has(ev._emailKey) && !m.matchedEmailSet.has(ev._emailKey)) return false;
                if (evSubj && m.campTitleLower && evSubj !== m.campTitleLower) return false;
                return true;
            });
            if (!candidates.length) return;
            const chosen = candidates.find(m => m.sentEmailsSet.has(ev._emailKey)) || candidates[0];
            eventsByScheduleId.get(String(chosen.sch._id || '')).push(ev);
        });

        const sentEntries = entryMeta.map(ctx => {
            const { sch, camp, st, rep, isTest, catNames, scheduleName, campaignName, resolvedCompany, count, sentEmailsSet } = ctx;
            const schEvents = eventsByScheduleId.get(String(sch._id || '')) || [];

            const softReasons = new Map();
            const unsubReasons = new Map();
            const deliveredMap = new Map(
                (rep.sentList || [])
                    .filter(u => u.status === 'delivered')
                    .map(u => [String(u.email || '').trim().toLowerCase(), { email: u.email, name: u.name || '', last: u.date || '' }])
            );
            const openMap = new Map();
            const clickMap = new Map();
            const bounceMap = new Map();
            const issueMap = new Map();

            let evOpens = 0;
            let evUniqueOpens = 0;
            let evClicks = 0;
            let evSpam = 0;
            let evUnsub = 0;
            let evSoft = 0;
            let evHard = 0;
            let evBlocked = 0;

            schEvents.forEach(ev => {
                const info = classifyWebhookBucket(ev._typeKey);
                const email = ev._emailKey || 'sin-correo';
                const timeStr = ev._tsMs ? formatTijuanaLogTimestamp(ev._tsMs) : '';

                if (info.bucket === 'delivered') {
                    deliveredMap.set(email, { email, name: deliveredMap.get(email)?.name || '', last: timeStr || deliveredMap.get(email)?.last || '' });
                }
                if (info.bucket === 'open' || info.bucket === 'uniqueOpen') {
                    if (!deliveredMap.has(email)) deliveredMap.set(email, { email, name: '', last: timeStr });
                    if (!openMap.has(email)) openMap.set(email, { email, name: '', count: 0, last: timeStr });
                    const uo = openMap.get(email);
                    if (info.bucket === 'open') uo.count++;
                    else if (uo.count === 0) uo.count = 1;
                    uo.last = timeStr || uo.last;
                }
                if (info.bucket === 'click') {
                    if (!deliveredMap.has(email)) deliveredMap.set(email, { email, name: '', last: timeStr });
                    if (!clickMap.has(email)) clickMap.set(email, { email, name: '', count: 0, links: new Set(), buttons: new Set(), last: timeStr });
                    const uc = clickMap.get(email);
                    uc.count++;
                    if (ev.link) uc.links.add(ev.link);
                    const btnLabel = extractWebhookButtonLabel(ev, parseRawPayloadSafe(ev.rawPayload || ev.raw_payload));
                    if (btnLabel) uc.buttons.add(btnLabel);
                    uc.last = timeStr || uc.last;
                }
                if (info.bucket === 'softBounce') {
                    evSoft++;
                    const rsn = classifyReasonCategory(ev.reason, 'softBounce');
                    softReasons.set(rsn, (softReasons.get(rsn) || 0) + 1);
                    if (!bounceMap.has(email)) bounceMap.set(email, { email, type: 'Soft bounce', reason: rsn, last: timeStr });
                }
                if (info.bucket === 'hardBounce') {
                    evHard++;
                    const rsn = classifyReasonCategory(ev.reason, 'hardBounce');
                    if (!bounceMap.has(email)) bounceMap.set(email, { email, type: 'Hard bounce', reason: rsn, last: timeStr });
                }
                if (info.bucket === 'blocked') {
                    evBlocked++;
                    const rsn = classifyReasonCategory(ev.reason, 'hardBounce');
                    if (!bounceMap.has(email)) bounceMap.set(email, { email, type: 'Blocked', reason: rsn, last: timeStr });
                }
                if (info.bucket === 'unsub') {
                    evUnsub++;
                    const rsn = classifyReasonCategory(ev.reason, 'unsub');
                    unsubReasons.set(rsn, (unsubReasons.get(rsn) || 0) + 1);
                    if (!issueMap.has(email)) issueMap.set(email, { email, type: 'Unsubscribe', reason: rsn, last: timeStr });
                }
                if (info.bucket === 'spam') {
                    evSpam++;
                    const rsn = classifyReasonCategory(ev.reason, 'spam');
                    if (!issueMap.has(email)) issueMap.set(email, { email, type: 'Spam', reason: rsn, last: timeStr });
                }
            });

            contactUnsubEmails.forEach(em => {
                if (!sentEmailsSet.has(em) || issueMap.has(em)) return;
                evUnsub++;
                const rsn = classifyReasonCategory('Footer unsubscribe', 'unsub');
                unsubReasons.set(rsn, (unsubReasons.get(rsn) || 0) + 1);
                issueMap.set(em, { email: em, type: 'Unsubscribe', reason: rsn, last: '' });
            });

            const openUsers = Array.from(openMap.values());
            const clickUsers = Array.from(clickMap.values());
            const bounceUsers = Array.from(bounceMap.values());
            const issueUsers = Array.from(issueMap.values());
            const deliveredUsers = Array.from(deliveredMap.values());

            evUniqueOpens = openUsers.length;
            evOpens = openUsers.reduce((acc, u) => acc + Math.max(1, u.count), 0);
            evClicks = clickUsers.reduce((acc, u) => acc + Math.max(1, u.count), 0);

            const metrics = {
                sentTo: count,
                delivered: Math.max(Number(st.delivered || 0), deliveredUsers.length),
                opens: Math.max(Number(st.opens || 0), evOpens),
                uniqueOpens: Math.max(Number(st.uniqueOpens || 0), evUniqueOpens),
                clicks: Math.max(Number(st.clicks || 0), evClicks),
                unsubscribes: Math.max(Number(st.unsubscribes || 0), evUnsub),
                spam: Math.max(Number(st.spam || 0), evSpam),
                softBounces: Math.max(Number(st.softBounces || 0), evSoft),
                hardBounces: Math.max(Number(st.hardBounces || 0), evHard),
                blocked: Math.max(Number(st.blocked || 0), evBlocked)
            };

            return {
                scheduleId: sch._id,
                scheduleName,
                campaignName,
                campaignId: sch.campaignId,
                htmlContent: camp.htmlContent || '',
                isDeletedCampaign: Boolean(camp.__isDeletedCampaign),
                isTest,
                title: `${isTest ? '[PRUEBA] ' : ''}${scheduleName ? `${scheduleName} · ` : ''}${campaignName}`,
                color: camp.color || '#34d399',
                company: resolvedCompany,
                status: sch.status || 'pending',
                scheduledAt: sch.scheduledAt,
                catNames: catNames.length ? catNames : ['All contacts'],
                audienceCount: rep.total || 0,
                recipientReport: rep,
                metrics,
                effectiveOpens: metrics.opens,
                deliveryRate: st.deliveryRate || formatPct(metrics.delivered, Math.max(metrics.sentTo, 1)),
                openRate: st.openRate || formatPct(metrics.opens, Math.max(metrics.delivered, 1)),
                clickRate: st.clickRate || formatPct(metrics.clicks, Math.max(metrics.delivered, 1)),
                ctor: st.ctor || formatPct(metrics.clicks, Math.max(metrics.opens, 1)),
                unsubRate: st.unsubRate || formatPct(metrics.unsubscribes, Math.max(metrics.delivered, 1)),
                spamRate: st.spamRate || formatPct(metrics.spam, Math.max(metrics.delivered, 1)),
                softBounceRate: formatPct(metrics.softBounces, Math.max(metrics.delivered, metrics.sentTo, 1)),
                hardBounceRate: formatPct(metrics.hardBounces, Math.max(metrics.delivered, metrics.sentTo, 1)),
                blockedRate: formatPct(metrics.blocked, Math.max(metrics.delivered, metrics.sentTo, 1)),
                softReasons: Array.from(softReasons.entries()),
                unsubReasons: Array.from(unsubReasons.entries()),
                deliveredUsers,
                openUsers,
                clickUsers,
                bounceUsers,
                issueUsers
            };
        });

        const globalOpens = Math.max(globalBuckets.open, globalBuckets.uniqueOpen);
        const globalIssues = globalBuckets.spam + globalBuckets.unsub + globalBuckets.hardBounce + globalBuckets.softBounce + globalBuckets.blocked;

        return {
            totalSent,
            companySent,
            globalBuckets,
            globalOpens,
            globalIssues,
            globalOpenRate: formatPct(globalOpens, Math.max(globalBuckets.delivered, 1)),
            globalClickRate: formatPct(globalBuckets.click, Math.max(globalBuckets.delivered, 1)),
            sentEntries
        };
    }

    return buildGlobalAndScheduleStats(pooledSchedules, activeCampaigns, activeCategories, activeContacts, activeEvents);
}

function buildGlobalStatsSummary() {
    const bundle = getStatsEntries();
    const entries = bundle.sentEntries || [];
    const totalSchedules = entries.length;
    let totalRecipients = 0;
    let totalSent = 0;
    let totalPending = 0;

    entries.forEach(entry => {
        const rep = entry.recipientReport || {};
        totalRecipients += Number(rep.total || 0);
        totalSent += Number(rep.sentCount || 0);
        totalPending += Number(rep.pendingCount || 0);
    });

    return {
        totalSchedules,
        totalRecipients,
        totalSent,
        totalPending,
        totalDelivered: bundle.globalBuckets.delivered,
        totalBounced: bundle.globalBuckets.hardBounce + bundle.globalBuckets.softBounce + bundle.globalBuckets.blocked,
        totalOpens: bundle.globalOpens,
        totalClicks: bundle.globalBuckets.click,
        totalUnsubscribes: bundle.globalBuckets.unsub,
        totalSpam: bundle.globalBuckets.spam,
        contacts: []
    };
}



function getFilteredStatsScheduleEntries(entries = []) {
    const stFilter = String(APP_STATE.statsScheduleStatusFilter || 'all').toLowerCase();
    const compFilter = String(APP_STATE.statsScheduleCompanyFilter || 'all').toLowerCase();
    const typeFilter = String(APP_STATE.statsScheduleTypeFilter || 'all').toLowerCase();
    const q = String(APP_STATE.statsScheduleSearchQuery || '').trim().toLowerCase();

    return (Array.isArray(entries) ? entries : []).filter(entry => {
        const st = String(entry.status || '').toLowerCase();
        if (stFilter !== 'all') {
            if (stFilter === 'active' && st === 'sent') return false;
            if (stFilter !== 'active' && st !== stFilter) return false;
        }

        const comp = String(entry.company || 'grupo6').toLowerCase();
        if (compFilter !== 'all' && comp !== compFilter) return false;

        const isTest = Boolean(entry.isTest);
        if (typeFilter === 'test' && !isTest) return false;
        if (typeFilter === 'real' && isTest) return false;

        if (!q) return true;
        const hay = `${entry.scheduleName || ''} ${entry.campaignName || ''} ${entry.title || ''} ${(entry.catNames || []).join(' ')} ${st}`.toLowerCase();
        return hay.includes(q);
    });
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

function extractWebhookButtonLabel(ev, payload = {}) {
    const raw =
        (ev && (ev.alt || ev.buttonAlt || ev.button_alt)) ||
        (payload && (payload.alt || payload.buttonAlt || payload.button_alt || payload.linkAlt || payload.link_alt)) ||
        '';
    const label = String(raw || '').trim();
    return label.toLowerCase() === 'imagen' ? '' : label;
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
        const alt = extractWebhookButtonLabel(ev, payload);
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
            alt,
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

function getContactDeliveryBadge(email, contacts = []) {
    const em = String(email || '').trim().toLowerCase();
    if (!em) return '';
    const match = (Array.isArray(contacts) ? contacts : []).find(
        c => String((c && c.email) || '').trim().toLowerCase() === em
    );
    if (!match) return '';
    const st = String(match.status || '').trim().toLowerCase();
    const softCnt = Number(match.softBounceCount || 0);
    if (st === 'bounced') return 'Hard bounce · inactivo';
    if (st === 'blocked') return 'Blocked · inactivo';
    if (st === 'soft_bounced') return `Soft bounce (${softCnt}/3) · inactivo`;
    if (softCnt > 0) return `Soft bounce (${softCnt}/3)`;
    return '';
}

function buildScheduleRecipientReport(sch, contacts = [], allSchedules = []) {
    const catIds = parseJsonArraySafe(sch.categoryIds).map(String).filter(Boolean);
    const targetSet = new Set(catIds);
    const isAdminSchedule = Array.isArray(sch.catNames)
        ? sch.catNames.some(n => /admin/i.test(String(n || '')))
        : /admin/i.test(String(sch.name || ''));

    const matchedContacts = contacts.filter(c => {
        if (c.active === false) return false;
        const st = String(c.status || '').trim().toLowerCase();
        if (st && st !== 'active' && ['bounced', 'blocked', 'soft_bounced', 'unsubscribed', 'invalid', 'spam'].includes(st)) return false;
        if (targetSet.size) {
            const cCats = Array.from(getContactCategoryIds(c)).map(String);
            return cCats.some(id => targetSet.has(id));
        }
        return false;
    });

    const schId = String(sch._id || sch.originalScheduleId || '').trim();
    const campLogs = Array.isArray(APP_STATE.wixCampaignLogs) ? APP_STATE.wixCampaignLogs : [];
    const ownSchLogs = parseJsonArraySafe(sch.sentLogs);

    const exactLogs = campLogs.filter(entry =>
        entry && schId && String(entry.scheduleId || '').trim() === schId
    );

    const matchedEmails = new Set(
        matchedContacts.map(c => String((c && c.email) || '').trim().toLowerCase()).filter(Boolean)
    );

    const ownEmails = new Set(
        ownSchLogs.map(r => String((r && r.email) || '').trim().toLowerCase()).filter(Boolean)
    );

    const otherScheduleIds = new Set(
        (Array.isArray(allSchedules) ? allSchedules : [])
            .map(s => String((s && (s._id || s.originalScheduleId)) || '').trim())
            .filter(id => id && id !== schId)
    );

    const orphanLogs = exactLogs.length
        ? []
        : campLogs.filter(entry => {
            if (!entry) return false;
            const entrySchId = String(entry.scheduleId || '').trim();
            if (entrySchId && otherScheduleIds.has(entrySchId)) return false;
            if (sch.campaignId && entry.campaignId && String(entry.campaignId).trim() !== String(sch.campaignId).trim()) return false;
            const recs = parseJsonArraySafe(entry.recipientLogs);
            return recs.some(r => {
                const em = String((r && r.email) || '').trim().toLowerCase();
                return matchedEmails.has(em) || ownEmails.has(em);
            });
        });

    const rawRecipientLogs = [
        ...ownSchLogs,
        ...[...exactLogs, ...orphanLogs].flatMap(entry => parseJsonArraySafe(entry.recipientLogs))
    ];

    const filteredRecipientLogs = rawRecipientLogs.filter(entry => {
        if (!entry || typeof entry !== 'object') return false;
        const em = String(entry.email || '').trim().toLowerCase();
        if (!em) return false;
        if (ownEmails.has(em)) return true;
        if (matchedEmails.size) return matchedEmails.has(em);
        if (isAdminSchedule && rawRecipientLogs.length > 1) return false;
        return true;
    });

    const logByEmail = new Map();
    filteredRecipientLogs.forEach(entry => {
        const em = String(entry.email || '').trim().toLowerCase();
        const status = String(entry.status || 'sent').trim().toLowerCase();
        const dateMs = entry.date ? new Date(entry.date).getTime() : 0;
        const prev = logByEmail.get(em);
        const prevMs = prev && prev.dateRaw ? new Date(prev.dateRaw).getTime() : 0;
        const prevIsSent = prev && (prev.status === 'sent' || prev.status === 'delivered');
        const curIsSent = status === 'sent' || status === 'delivered';

        if (!prev || (curIsSent && !prevIsSent) || (curIsSent === prevIsSent && dateMs >= prevMs)) {
            logByEmail.set(em, {
                email: String(entry.email || '').trim(),
                status,
                dateRaw: entry.date || '',
                date: entry.date ? new Date(entry.date).toLocaleString() : ''
            });
        }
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

    const sentCount = sentList.length;
    const pendingCount = pendingList.length;
    const total = sentCount + pendingCount;
    const pct = total > 0 ? Math.min(100, Math.round((sentCount / total) * 100)) : 0;

    return {
        sentList,
        pendingList,
        total,
        sentCount,
        pendingCount,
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

    const allSchedules = getAllStatsSchedulesSource(schedules);
    const candidateSchedules = allSchedules;
    const campLogs = Array.isArray(APP_STATE.wixCampaignLogs) ? APP_STATE.wixCampaignLogs : [];

    const sentSchedules = allSchedules.filter(sch => {
        const logs = parseJsonArraySafe(sch.sentLogs);
        return Boolean(sch.isTestCampaign || sch.isTest) || String(sch.status || '').toLowerCase() === 'sent' || logs.length > 0;
    });

    const countedScheduleIds = new Set();
    sentSchedules.forEach((sch, idx) => {
        const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null) || {};
        const schId = String(sch._id || sch.originalScheduleId || `idx_${idx}`).trim();
        if (countedScheduleIds.has(schId)) return;
        countedScheduleIds.add(schId);

        const matchedCampLogs = campLogs.filter(entry =>
            entry && String(entry.scheduleId || '').trim() === schId
        );
        const report = buildScheduleRecipientReport(sch, contacts, allSchedules);
        const logs = parseJsonArraySafe(sch.sentLogs);
        const logSentMax = matchedCampLogs.reduce(
            (mx, e) => Math.max(mx, Number(e.sentCount || 0)),
            0
        );
        const count = Math.max(report.sentCount, logs.length, logSentMax);

        totalSent += count;
        if (isSolarkCompany(camp.company)) companySent.solark += count;
        else companySent.grupo6 += count;
    });

    const unsubEmailsFromEvents = new Set();
    events.forEach(ev => {
        const info = classifyWebhookBucket(ev._typeKey);
        if (globalBuckets[info.bucket] !== undefined) {
            globalBuckets[info.bucket]++;
        }
        if (info.bucket === 'unsub' && ev._emailKey) {
            unsubEmailsFromEvents.add(ev._emailKey);
        }
    });

    const contactUnsubEmails = (Array.isArray(contacts) ? contacts : [])
        .filter(c => String((c && c.status) || '').trim().toLowerCase() === 'unsubscribed')
        .map(c => String((c && c.email) || '').trim().toLowerCase())
        .filter(em => em && !unsubEmailsFromEvents.has(em));

    const entryContexts = candidateSchedules.map(sch => {
        const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null) || {};
        const schId = String(sch._id || sch.originalScheduleId || '').trim();
        const isTest = Boolean(sch.isTestCampaign || sch.isTest);
        const catIds = parseJsonArraySafe(sch.categoryIds).map(String);
        const catNames = catIds
            .map(id => categories.find(cat => String(cat._id) === id)?.name)
            .filter(Boolean);

        const matchedContacts = contacts.filter(c => {
            const cCats = Array.from(getContactCategoryIds(c)).map(String);
            return catIds.some(id => cCats.includes(id));
        });
        const matchedEmailSet = new Set(
            matchedContacts.map(c => String((c && c.email) || '').trim().toLowerCase()).filter(Boolean)
        );

        const recipientReport = buildScheduleRecipientReport(sch, contacts, allSchedules);

        const matchedCampLogs = campLogs.filter(entry =>
            entry && schId && String(entry.scheduleId || '').trim() === schId
        );

        const ownLogs = [
            ...parseJsonArraySafe(sch.sentLogs),
            ...matchedCampLogs.flatMap(entry => parseJsonArraySafe(entry.recipientLogs))
        ];

        const ownEmailsSet = new Set(
            [
                ...ownLogs.map(l => String((l && l.email) || '').trim().toLowerCase()).filter(Boolean),
                ...recipientReport.sentList.map(u => String((u && u.email) || '').trim().toLowerCase()).filter(Boolean)
            ]
        );

        const scheduleName = String(sch.name || '').trim();
        const campaignName = String(camp.title || ownLogs[0]?.subject || 'Sin asunto').trim();
        const subjectTitle = `${isTest ? '[PRUEBA] ' : ''}${scheduleName ? `${scheduleName} · ` : ''}${campaignName}`;
        const campTitleLower = String(camp.title || '').trim().toLowerCase();
        const scheduledMs = sch.scheduledAt ? new Date(sch.scheduledAt).getTime() : 0;

        return {
            sch,
            camp,
            schId,
            isTest,
            catNames,
            matchedContacts,
            matchedEmailSet,
            recipientReport,
            ownLogs,
            ownEmailsSet,
            scheduleName,
            campaignName,
            subjectTitle,
            campTitleLower,
            scheduledMs
        };
    });

    const eventsByScheduleId = new Map();
    entryContexts.forEach(ctx => eventsByScheduleId.set(ctx.schId, []));

    events.forEach(ev => {
        if (!ev._emailKey) return;
        const evSchId = String(ev.scheduleId || '').trim();
        if (evSchId && eventsByScheduleId.has(evSchId)) {
            eventsByScheduleId.get(evSchId).push(ev);
            return;
        }

        const evSubj = String(ev.subject || '').trim().toLowerCase();
        const candidates = entryContexts.filter(ctx => {
            if (!ctx.ownEmailsSet.has(ev._emailKey) && !ctx.matchedEmailSet.has(ev._emailKey)) return false;
            if (evSubj && ctx.campTitleLower && evSubj !== ctx.campTitleLower) return false;
            return true;
        });

        if (!candidates.length) return;
        const chosen = candidates.find(ctx => ctx.ownEmailsSet.has(ev._emailKey)) || candidates[0];
        eventsByScheduleId.get(chosen.schId).push(ev);
    });

    const entries = entryContexts.map(ctx => {
        const {
            sch,
            camp,
            schId,
            isTest,
            catNames,
            matchedContacts,
            recipientReport,
            ownLogs,
            ownEmailsSet,
            scheduleName,
            campaignName,
            subjectTitle
        } = ctx;

        const sourceEvents = eventsByScheduleId.get(schId) || [];

        const m = {
            sentTo: Math.max(recipientReport.sentCount, ownLogs.length, ownEmailsSet.size),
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
                if (!deliveredUsers.has(email)) {
                    deliveredUsers.set(email, { email, last: timeStr });
                }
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
                if (!deliveredUsers.has(email)) {
                    deliveredUsers.set(email, { email, last: timeStr });
                }
                if (!clickUsers.has(email)) {
                    clickUsers.set(email, { email, count: 0, links: new Set(), buttons: new Set(), last: timeStr });
                }
                const userClick = clickUsers.get(email);
                userClick.count++;
                if (ev.link) userClick.links.add(ev.link);
                const btnLabel = extractWebhookButtonLabel(ev, parseRawPayloadSafe(ev.rawPayload || ev.raw_payload));
                if (btnLabel) userClick.buttons.add(btnLabel);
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

        contactUnsubEmails.forEach(em => {
            if (!ownEmailsSet.has(em) || issueUsers.has(em)) return;
            m.unsubscribes++;
            const rsn = 'Footer unsubscribe';
            unsubReasons.set(rsn, (unsubReasons.get(rsn) || 0) + 1);
            issueUsers.set(em, { email: em, type: 'Unsubscribe', reason: rsn, last: '' });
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
        const resolvedCompany = String(camp.company || sch.company || 'grupo6').trim().toLowerCase();

        return {
            scheduleId: sch._id,
            scheduleName,
            campaignName,
            campaignId: sch.campaignId,
            htmlContent: camp.htmlContent || '',
            isDeletedCampaign: Boolean(camp.__isDeletedCampaign),
            isTest,
            title: subjectTitle,
            color: camp.color || '#34d399',
            company: resolvedCompany,
            status: sch.status || 'pending',
            scheduledAt: sch.scheduledAt,
            catNames: catNames.length ? catNames : ['All contacts'],
            audienceCount: recipientReport.total || matchedContacts.length || ownLogs.length,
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

    globalBuckets.unsub += contactUnsubEmails.length;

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

function getCampaignByIdOrFallback(campaignId, fallbackTitle = '', fallbackSnapshot = null) {
    if (typeof resolveCampaignWithSnapshot === 'function') {
        const resolved = resolveCampaignWithSnapshot(campaignId, fallbackTitle, fallbackSnapshot);
        if (resolved) return resolved;
    }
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

function reorderSchedulesAboveCategoriesInStats(sectionEl) {
    if (!sectionEl) return;
    const panels = Array.from(sectionEl.querySelectorAll('.grid-panel'));
    const schedulesPanel = panels.find(p => /SCHEDULES\s*\(HAZ CLIC PARA INSPECCIONAR\)/i.test(p.textContent || ''));
    const categoriesPanel = panels.find(p => /CATEGORÍAS DE DATOS/i.test(p.textContent || ''));
    if (schedulesPanel && categoriesPanel && schedulesPanel.compareDocumentPosition(categoriesPanel) & Node.DOCUMENT_POSITION_FOLLOWING) {
        categoriesPanel.insertAdjacentElement('beforebegin', schedulesPanel);
    }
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

function findContactByEmailCaseInsensitive(email, contacts = APP_STATE.records.contacts || []) {
    const target = String(email || '').trim().toLowerCase();
    if (!target) return null;
    return (Array.isArray(contacts) ? contacts : []).find(
        c => String((c && c.email) || '').trim().toLowerCase() === target
    ) || null;
}

function getContactDisplayName(email, fallbackName = '', contacts = APP_STATE.records.contacts || []) {
    const match = findContactByEmailCaseInsensitive(email, contacts);
    const name = String((match && (match.name || match.nombre)) || fallbackName || '').trim();
    return name || 'Sin nombre';
}

function renderContactIdentityHtml(email, fallbackName = '', contacts = APP_STATE.records.contacts || []) {
    const cleanEmail = String(email || '').trim();
    const displayName = getContactDisplayName(cleanEmail, fallbackName, contacts);
    return `
        <span class="stat-row-name" style="font-weight:600;">${escapeHtmlBasic(displayName)}</span>
        <span class="muted-copy" style="font-size:0.85rem;">${escapeHtmlBasic(cleanEmail)}</span>
    `;
}

function renderGlobalStatsCategoryView(tabKey) {
    const summary = buildGlobalStatsSummary();
    const allContacts = APP_STATE.records.contacts || [];
    const deriveName = (email, fallbackName) => {
        const clean = String(fallbackName || '').trim();
        if (clean) return clean;
        const local = String(email || '').split('@')[0] || '';
        return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()).trim() || 'Sin nombre';
    };

    const contactRowsHtml = summary.contacts.length
        ? summary.contacts.map(c => {
            const match = allContacts.find(ct => String((ct && ct.email) || '').trim().toLowerCase() === String(c.email || '').trim().toLowerCase());
            const displayName = deriveName(c.email, (match && (match.name || match.nombre)) || c.name);
            if (match && !String(match.name || match.nombre || '').trim()) match.name = displayName;
            const campBadges = c.campaigns.map(cp =>
                `<span class="mono-tag" style="border-left:3px solid ${cp.color};">${escapeHtmlBasic(cp.title)} (${cp.opens} opens)</span>`
            ).join(' ');
            return `
                <div class="stat-row-item" style="align-items:flex-start;gap:0.75rem;flex-wrap:wrap;">
                    <div style="min-width:210px;display:flex;align-items:baseline;gap:0.45rem;flex-wrap:wrap;">
                        <span class="stat-row-name" style="font-weight:600;">${escapeHtmlBasic(displayName)}</span>
                        <span class="muted-copy" style="font-size:0.85rem;">${escapeHtmlBasic(c.email)}</span>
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


function handleRemoveEmailsFromContacts(emails) {
    const list = Array.from(new Set((emails || []).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)));
    if (!list.length) return;

    list.forEach(email => ensureContactRecordForAction(email));

    const before = (APP_STATE.records.contacts || []).length;
    APP_STATE.records.contacts = (APP_STATE.records.contacts || []).filter(
        c => !list.includes(String(c.email || '').trim().toLowerCase())
    );
    const removed = before - APP_STATE.records.contacts.length;

    if (typeof saveStateToLocalStorage === 'function') saveStateToLocalStorage();
    if (typeof renderContactsSection === 'function') renderContactsSection();
    renderStatsSection();
    if (typeof showToast === 'function') {
        showToast(`${removed} contacto(s) eliminados`, 'success');
    }
}

async function ensureBlockedCategoryId() {
    const record = getBlockedCategoryRecord();
    if (record && record._id) return String(record._id).trim();
    return BLOCKED_CATEGORY_ID;
}

function ensureContactRecordForAction(email, fallbackName = '') {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    if (!APP_STATE.records) APP_STATE.records = {};
    if (!Array.isArray(APP_STATE.records.contacts)) APP_STATE.records.contacts = [];

    let contact = APP_STATE.records.contacts.find(
        c => String((c && c.email) || '').trim().toLowerCase() === cleanEmail
    );

    const local = cleanEmail.split('@')[0] || '';
    const derivedName = local.replace(/[._-]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()).trim() || 'Sin nombre';
    const resolvedName = String(fallbackName || '').trim() || derivedName;

    if (!contact) {
        contact = {
            _id: `local_contact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            email: cleanEmail,
            name: resolvedName,
            categoryId: '',
            categories: [],
            active: true,
            createdAt: new Date().toISOString()
        };
        APP_STATE.records.contacts.push(contact);
    } else if (!String(contact.name || contact.nombre || '').trim()) {
        contact.name = resolvedName;
    }

    return contact;
}

function handleMoveEmailsToBlockedCategory(emails, reasonTag = 'blocked') {
    const list = Array.from(new Set((emails || []).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)));
    if (!list.length) return;

    list.forEach(email => ensureContactRecordForAction(email));

    const contacts = APP_STATE.records.contacts || [];
    const categories = APP_STATE.records.categories || [];
    const blockedCat = categories.find(c => /bloquead|block|baja|unsub|bounce/i.test(String(c.name || '')));
    const blockedId = blockedCat ? blockedCat._id : '';

    let touched = 0;
    contacts.forEach(c => {
        const em = String(c.email || '').trim().toLowerCase();
        if (!list.includes(em)) return;
        c.active = false;
        c.blockedReason = reasonTag;
        if (blockedId) {
            c.categoryId = blockedId;
            c.categories = [blockedId];
        }
        touched++;
    });

    if (typeof saveStateToLocalStorage === 'function') saveStateToLocalStorage();
    if (typeof renderContactsSection === 'function') renderContactsSection();
    renderStatsSection();
    if (typeof showToast === 'function') {
        showToast(`${touched} contacto(s) movidos a Bloqueados y desactivados`, 'success');
    }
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

    const isExpanded = Number(pageSize || 5) > 5;
    const effectiveSize = isExpanded ? 20 : 5;
    const totalPages = Math.max(1, Math.ceil(items.length / effectiveSize));
    const safePage = Math.min(Math.max(0, Number(pageIndex || 0)), totalPages - 1);
    const start = safePage * effectiveSize;
    const slice = items.slice(start, start + effectiveSize);

    const rowsHtml = slice.map((item, idx) => renderRowFn(item, start + idx)).join('');
    const showControls = items.length > 5;

    if (!showControls) {
        return `<div class="stats-breakdown-list">${rowsHtml}</div>`;
    }

    const toggleBtnHtml = !isExpanded
        ? `<button type="button" class="btn-teal btn-sm" data-expand-contacts="true"><i class="fa-solid fa-angles-down"></i><span>Mostrar más</span></button>`
        : `<button type="button" class="btn-teal btn-sm" data-collapse-contacts="true"><i class="fa-solid fa-angles-up"></i><span>Colapsar (5)</span></button>`;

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
            ${toggleBtnHtml}
        </div>
    `;
}

function bindPaginatedContactListEvents(hostEl, statePrefix, totalItems, pageSize) {
    if (!hostEl) return;
    const effectiveSize = Number(pageSize || 5) > 5 ? 20 : 5;
    const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));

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

function buildCategoryToolbarButtonsHtml(attrName, activeTab) {
    const tabs = [
        { key: 'recipients', icon: 'fa-paper-plane', label: 'Enviados y Pendientes' },
        { key: 'deliverability', icon: 'fa-shield-halved', label: 'Deliverability' },
        { key: 'engagement', icon: 'fa-envelope-open-text', label: 'Opens &amp; Clicks' },
        { key: 'unsubscribes', icon: 'fa-user-slash', label: 'Unsubscribes &amp; Spam' }
    ];

    return tabs.map(tab => {
        const isActive = activeTab === tab.key;
        const activeStyle = isActive
            ? 'background:#ffffff;color:#0a0f16;border-color:transparent;'
            : 'border-color:transparent;';
        return `
            <button type="button" class="btn-gold" ${attrName}="${tab.key}" style="padding:0.95rem 1.1rem;font-size:0.95rem;font-weight:700;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;cursor:pointer;${activeStyle}">
                <i class="fa-solid ${tab.icon}"></i>
                <span>${tab.label}</span>
            </button>
        `;
    }).join('');
}

function syncCategoryToolbarButtonsState(root, attrName, activeTab) {
    if (!root) return;
    root.querySelectorAll(`[${attrName}]`).forEach(btn => {
        const isActive = btn.getAttribute(attrName) === activeTab;
        btn.style.background = isActive ? '#ffffff' : '';
        btn.style.color = isActive ? '#0a0f16' : '';
        btn.style.borderColor = 'transparent';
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
    const titleText = current ? (current.campaignName || current.title || 'Campaña') : 'Campaña';
    const scheduleLabel = current && current.scheduleName ? current.scheduleName : '';
    const dotColor = current ? current.color : '#34d399';
    const catsText = current ? current.catNames.join(', ') : '';
    const catsLabel = catsText || 'Sin categorías';
    const inspectTab = APP_STATE.statsCategoryTab === 'overview' ? 'recipients' : (APP_STATE.statsCategoryTab || 'recipients');

    const schObj = current ? getAllStatsSchedulesSource(APP_STATE.records.schedules || []).find(s => String(s._id) === String(current.scheduleId)) : null;
    const campRecord = getCampaignByIdOrFallback(
        schObj ? schObj.campaignId : (current ? current.campaignId : ''),
        titleText,
        current ? { title: current.campaignName, color: current.color, company: current.company, htmlContent: current.htmlContent } : null
    );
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
                    <span class="mono-tag">${snap.htmlContent.trim() ? (campRecord?.__isDeletedCampaign ? 'SNAPSHOT CMS ELIMINADO' : 'HTML RENDERIZADO') : 'SIN CONTENIDO HTML'}</span>
                </div>
                <div style="background:#ffffff;border:1px solid rgba(148,163,184,0.28);border-radius:10px;overflow:hidden;">
                    <iframe
                        id="statsCampaignVisualIframe"
                        sandbox="allow-same-origin"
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
                ${buildCategoryToolbarButtonsHtml('data-inspect-view', inspectTab)}
            </div>

            <div style="display:flex;align-items:center;gap:0.65rem;margin-bottom:0.85rem;flex-wrap:wrap;">
                <span class="stat-row-dot" style="background:${dotColor};"></span>
                <span class="badge-teal" style="font-size:0.95rem;padding:0.45rem 0.85rem;">Campaña: ${escapeHtmlBasic(titleText)}</span>
                ${scheduleLabel ? `<span class="badge-gold" style="font-size:0.85rem;padding:0.4rem 0.75rem;">Schedule: ${escapeHtmlBasic(scheduleLabel)}</span>` : ''}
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
                                <span class="stat-row-name">Campaña</span>
                                <span class="mono-tag">${escapeHtmlBasic(snap.title)}</span>
                            </div>
                            ${scheduleLabel ? `
                            <div class="stat-row-item">
                                <span class="stat-row-name">Schedule</span>
                                <span class="mono-tag">${escapeHtmlBasic(scheduleLabel)}</span>
                            </div>` : ''}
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
        const safeHtml = sanitizeCampaignHtmlForIframe(snap.htmlContent);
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

    syncCategoryToolbarButtonsState(container, 'data-inspect-view', inspectTab);
    container.querySelectorAll('[data-inspect-view]').forEach(btn => {
        btn.addEventListener('click', () => {
            APP_STATE.statsCategoryTab = btn.dataset.inspectView;
            renderStatsSection();
        });
    });

    return container.querySelector('#mgCampaignInspectionContent');
}

function getStatsIssueSelectionSet(scheduleId) {
    const key = String(scheduleId || 'global');
    if (!APP_STATE.statsIssueSelectedBySchedule) {
        APP_STATE.statsIssueSelectedBySchedule = {};
    }
    if (!Array.isArray(APP_STATE.statsIssueSelectedBySchedule[key])) {
        APP_STATE.statsIssueSelectedBySchedule[key] = [];
    }
    return new Set(
        APP_STATE.statsIssueSelectedBySchedule[key].map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
    );
}

function setStatsIssueSelectionSet(scheduleId, set) {
    const key = String(scheduleId || 'global');
    if (!APP_STATE.statsIssueSelectedBySchedule) {
        APP_STATE.statsIssueSelectedBySchedule = {};
    }
    APP_STATE.statsIssueSelectedBySchedule[key] = Array.from(set);
}

function resolveStatsIssueContacts(emails = []) {
    const normalized = Array.from(new Set(
        (emails || []).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
    ));
    return normalized.map(email => ensureContactRecordForAction(email)).filter(Boolean);
}

function syncStatsIssueSelectionUi(container) {
    const scope = container || document;
    const rows = Array.from(scope.querySelectorAll('.stats-issue-row'));
    const selectedSet = new Set(Array.isArray(APP_STATE.statsSelectedIssueEmails) ? APP_STATE.statsSelectedIssueEmails : []);
    const allChecked = rows.length > 0 && rows.every(r => selectedSet.has(String(r.dataset.email || '').toLowerCase()));
    const selectAll = scope.querySelector('#statsIssueSelectAll');
    if (selectAll) selectAll.checked = allChecked;
    rows.forEach(r => {
        const cb = r.querySelector('.stats-issue-check');
        if (cb) cb.checked = selectedSet.has(String(r.dataset.email || '').toLowerCase());
    });
    const badge = scope.querySelector('#statsIssueSelectedCount');
    if (badge) badge.textContent = String(selectedSet.size);
    const bulkBtn = scope.querySelector('#statsBulkUnsubSelectedBtn');
    if (bulkBtn) bulkBtn.disabled = selectedSet.size === 0;
}

function bindStatsIssueListControls(container, scopeOrUsers, allUsersOrCompany) {
    const scope = container || document;
    const isLegacyCall = Array.isArray(scopeOrUsers);
    const scopeId = isLegacyCall
        ? 'global'
        : String((scopeOrUsers && scopeOrUsers.scheduleId) || 'global');
    const allUsers = isLegacyCall ? scopeOrUsers : (Array.isArray(allUsersOrCompany) ? allUsersOrCompany : []);
    const allEmails = Array.from(new Set(
        allUsers.map(u => String((u && u.email) || u || '').trim().toLowerCase()).filter(Boolean)
    ));

    const getSelectedSet = () => getStatsIssueSelectionSet(scopeId);
    const setSelectedSet = nextSet => setStatsIssueSelectionSet(scopeId, nextSet);

    const syncUi = () => {
        const selectedSet = getSelectedSet();
        const rows = Array.from(scope.querySelectorAll('[data-issue-email]'));
        const rowEmails = Array.from(new Set(
            rows.map(el => String(el.dataset.issueEmail || '').trim().toLowerCase()).filter(Boolean)
        ));
        const pool = rowEmails.length ? rowEmails : allEmails;
        const allChecked = pool.length > 0 && pool.every(em => selectedSet.has(em));

        const selectAllBtn = scope.querySelector('#statsIssueSelectAllCb');
        if (selectAllBtn) {
            selectAllBtn.classList.toggle('is-checked', allChecked);
            selectAllBtn.setAttribute('aria-pressed', String(allChecked));
        }
        const selectAllInput = scope.querySelector('#statsIssueSelectAll');
        if (selectAllInput) selectAllInput.checked = allChecked;

        rows.forEach(el => {
            const em = String(el.dataset.issueEmail || '').trim().toLowerCase();
            const checked = selectedSet.has(em);
            if (el.classList.contains('stats-issue-check')) {
                el.classList.toggle('is-checked', checked);
                el.setAttribute('aria-pressed', String(checked));
                const rowItem = el.closest('.stat-row-item');
                if (rowItem) rowItem.classList.toggle('is-issue-selected', checked);
            } else if (el.type === 'checkbox') {
                el.checked = checked;
            }
        });

        const badge = scope.querySelector('#statsIssueSelectedCount');
        if (badge) badge.textContent = `${selectedSet.size} sel.`;

        const targetsForAction = selectedSet.size ? Array.from(selectedSet) : allEmails;
        const actionState = getStatsIssueBlockActionState(targetsForAction);
        const blockBtn = scope.querySelector('#btnMoveIssueBlocked');
        if (blockBtn) {
            blockBtn.disabled = targetsForAction.length === 0;
            const iconEl = blockBtn.querySelector('i');
            const labelEl = blockBtn.querySelector('span');
            if (iconEl) iconEl.className = `fa-solid ${actionState.icon}`;
            if (labelEl) labelEl.textContent = actionState.label;
        }

        const delBtn = scope.querySelector('#btnDeleteIssueContacts');
        if (delBtn) delBtn.disabled = targetsForAction.length === 0;
    };

    const selectAllBtn = scope.querySelector('#statsIssueSelectAllCb');
    if (selectAllBtn) {
        selectAllBtn.onclick = ev => {
            ev.preventDefault();
            ev.stopPropagation();
            const rows = Array.from(scope.querySelectorAll('.stats-issue-check[data-issue-email]'));
            const pool = rows.length
                ? Array.from(new Set(rows.map(r => String(r.dataset.issueEmail || '').trim().toLowerCase()).filter(Boolean)))
                : allEmails;
            const current = getSelectedSet();
            const allChecked = pool.length > 0 && pool.every(em => current.has(em));
            if (allChecked) {
                pool.forEach(em => current.delete(em));
            } else {
                pool.forEach(em => current.add(em));
            }
            setSelectedSet(current);
            syncUi();
        };
    }

    const selectAllInput = scope.querySelector('#statsIssueSelectAll');
    if (selectAllInput) {
        selectAllInput.onchange = () => {
            const current = getSelectedSet();
            if (selectAllInput.checked) allEmails.forEach(em => current.add(em));
            else allEmails.forEach(em => current.delete(em));
            setSelectedSet(current);
            syncUi();
        };
    }

    scope.querySelectorAll('.stats-issue-check[data-issue-email]').forEach(btn => {
        btn.onclick = ev => {
            ev.preventDefault();
            ev.stopPropagation();
            const em = String(btn.dataset.issueEmail || '').trim().toLowerCase();
            if (!em) return;
            const current = getSelectedSet();
            if (current.has(em)) current.delete(em);
            else current.add(em);
            setSelectedSet(current);
            syncUi();
        };
    });

    const blockBtn = scope.querySelector('#btnMoveIssueBlocked');
    if (blockBtn) {
        blockBtn.onclick = async () => {
            const selected = Array.from(getSelectedSet());
            const emails = selected.length ? selected : allEmails;
            if (!emails.length) return;
            const targets = resolveStatsIssueContacts(emails);
            if (!targets.length) return;
            const actionState = getStatsIssueBlockActionState(emails);
            const dialogResult = await showAppDialog({
                variant: 'warning',
                title: actionState.allBlocked ? 'Desbloquear contactos' : 'Bloquear contactos',
                message: actionState.allBlocked
                    ? `¿Desbloquear ${targets.length} contacto(s) seleccionados?`
                    : `¿Bloquear ${targets.length} contacto(s) seleccionados?`,
                confirmLabel: actionState.allBlocked ? 'Sí, desbloquear' : 'Sí, bloquear',
                cancelLabel: 'Cancelar'
            });
            if (dialogResult !== 'ok') return;

            const current = getSelectedSet();
            targets.forEach(c => current.delete(String(c.email || '').trim().toLowerCase()));
            setSelectedSet(current);

            if (actionState.allBlocked && typeof unblockContactsToUncategorized === 'function') {
                await unblockContactsToUncategorized(targets);
            } else if (typeof blockContactsToBlockedCategory === 'function') {
                await blockContactsToBlockedCategory(targets);
            } else {
                handleMoveEmailsToBlockedCategory(emails, 'unsubscribed');
            }
            renderStatsSection();
        };
    }

    const delBtn = scope.querySelector('#btnDeleteIssueContacts');
    if (delBtn) {
        delBtn.onclick = async () => {
            const selected = Array.from(getSelectedSet());
            const emails = selected.length ? selected : allEmails;
            if (!emails.length) return;
            const targets = resolveStatsIssueContacts(emails);
            if (!targets.length) return;
            const dialogResult = await showAppDialog({
                variant: 'delete',
                title: 'Confirmar eliminación',
                message: `¿Eliminar ${targets.length} contacto(s) seleccionados?`,
                confirmLabel: 'Sí, borrar',
                cancelLabel: 'Cancelar'
            });
            if (dialogResult !== 'ok') return;

            const prevSelected = APP_STATE.selectedIds.contacts;
            APP_STATE.selectedIds.contacts = new Set(targets.map(c => c._id));
            try {
                await batchDeleteSelected('contacts');
            } finally {
                APP_STATE.selectedIds.contacts = prevSelected;
            }
            setSelectedSet(new Set());
            renderStatsSection();
        };
    }

    syncUi();
}

function getStatsIssueTargetEmails(scheduleId, allEmails = []) {
    const selected = Array.from(getStatsIssueSelectionSet(scheduleId));
    if (selected.length) return selected;
    return Array.from(new Set(
        (allEmails || []).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
    ));
}

function getStatsIssueBlockActionState(emails = []) {
    const targets = resolveStatsIssueContacts(emails);
    const allBlocked = targets.length > 0 && targets.every(c => isContactInBlockedCategory(c));
    return {
        targets,
        allBlocked,
        label: allBlocked ? 'Desbloquear' : 'Bloquear',
        icon: allBlocked ? 'fa-unlock' : 'fa-ban'
    };
}

function getSchedulesPoolForGrid(options = {}) {
    const activeFilters = new Set(
        Array.isArray(APP_STATE.scheduleStatusFilters) && APP_STATE.scheduleStatusFilters.length
            ? APP_STATE.scheduleStatusFilters.map(s => String(s).toLowerCase())
            : ['all']
    );
    const showAll = activeFilters.has('all');
    const companyFilter = String(APP_STATE.scheduleCompanyFilter || 'all').toLowerCase();
    const testFilter = String(APP_STATE.scheduleTestFilter || 'all').toLowerCase();
    const q = String(APP_STATE.scheduleSearchQuery || '').trim().toLowerCase();

    const activeSchedules = getSchedule();
    const deletedSchedules = getSchedule({ onlyDeleted: true, skipActiveOverlap: false });

    const pool = [];
    const seen = new Set();
    const pushUnique = sch => {
        if (!sch) return;
        const key = String(sch._id || sch.originalScheduleId || '').trim();
        if (key && seen.has(key)) return;
        if (key) seen.add(key);
        pool.push(sch);
    };

    if (showAll || activeFilters.has('active')) {
        activeSchedules.forEach(s => { if (!s.__wasSent) pushUnique(s); });
    }
    if (showAll || activeFilters.has('sent')) {
        activeSchedules.forEach(s => { if (s.__wasSent) pushUnique(s); });
    }
    if (showAll || activeFilters.has('deleted') || options.includeDeletedAlways) {
        deletedSchedules.forEach(d => pushUnique(d));
    }

    return pool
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
}

function buildScheduleGridTile(sch, categoryById, opts = {}) {
    const compact = Boolean(opts.compact);
    const isPicked = Boolean(opts.isPicked);
    const dt = new Date(sch.scheduledAt);
    const camp = resolveCampaignWithSnapshot(sch.campaignId, sch.campaignTitle || sch.name || '', sch.campaignSnapshot || null);
    const campColor = (camp && camp.color) || '#34d399';
    const comp = getCompanyMeta(camp && camp.company);
    const catIds = parseJsonArraySafe(sch.categoryIds);
    const catNames = catIds
        .map(id => categoryById.get(String(id).trim()))
        .filter(Boolean)
        .map(c => c.name)
        .filter(Boolean)
        .join(', ');
    const failedEmails = getFailedScheduleEmails(sch);
    const batchCfg = getScheduleBatchConfig(sch);
    const prog = getScheduleAudienceProgress(sch);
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
    row.className = `rich-tile${isPicked ? ' is-selected' : ''}`;
    row.dataset.pickSchedule = sch.originalScheduleId || sch._id;
    row.style.setProperty('--accent-color', accentColor);
    row.style.cssText += `position:relative;overflow:hidden;cursor:pointer;height:100%;margin:0;padding:${compact ? '0.45rem 0.55rem' : '0.6rem 0.65rem'};display:flex;flex-direction:column;justify-content:space-between;gap:${compact ? '0.22rem' : '0.35rem'};`;
    if (isDeleted && wasSent) row.style.background = 'rgba(234, 179, 8, 0.1)';
    else if (isDeleted) row.style.filter = 'grayscale(100%)';
    if (backdropHtml) row.insertAdjacentHTML('afterbegin', backdropHtml);

    row.addEventListener('click', ev => {
        if (ev.target.closest('button')) return;
        const targetId = sch.originalScheduleId || sch._id;
        APP_STATE.statsSelectedScheduleId = targetId;
        APP_STATE.statsCategoryTab = 'recipients';
        if (typeof opts.onInspect === 'function') {
            opts.onInspect(targetId, sch);
            return;
        }
        switchSectionView('stats');
        renderStatsSection();
    });

    const left = document.createElement('div');
    left.className = 'all-schedules-row-main';
    left.style.cssText = 'position:relative;z-index:1;min-width:0;';

    const top = document.createElement('div');
    top.className = 'rich-tile-top';
    const compDot = document.createElement('span');
    compDot.className = 'company-dot';
    compDot.style.setProperty('--company-color', isDeleted && !wasSent ? '#94a3b8' : comp.color);
    const title = document.createElement('div');
    title.className = 'rich-tile-title';
    title.style.cssText = `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${compact ? 'font-size:0.82rem;' : ''}`;
    title.textContent = `${isTest ? '[PRUEBA] ' : ''}${customName ? `${customName} · ${campTitle}` : campTitle}`;
    const statusBadge = document.createElement('span');
    statusBadge.className = 'mono-tag';
    statusBadge.textContent = statusLabel;
    statusBadge.style.color = statusColor;
    statusBadge.style.borderColor = statusColor;
    top.append(compDot, title, statusBadge);

    const meta = document.createElement('div');
    meta.className = 'rich-tile-meta';
    meta.style.cssText = `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${compact ? 'font-size:0.7rem;' : ''}`;
    const dateStr = dt.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const batchTag = batchCfg.batchLimit > 0 ? `lote:${batchCfg.batchLimit}` : 'sin límite';
    meta.textContent = `${dateStr} · ${timeStr} · ${catNames || 'Todas'} · ${batchTag}`;

    const progressWrap = document.createElement('div');
    progressWrap.style.marginTop = compact ? '0.16rem' : '0.28rem';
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
    left.append(top, meta, progressWrap);

    const actions = document.createElement('div');
    actions.className = 'rich-tile-actions';
    actions.style.cssText = 'position:relative;z-index:1;justify-content:flex-end;';

    if (!isDeleted && !compact) {
        const runBtn = document.createElement('button');
        runBtn.type = 'button';
        runBtn.className = 'timeline-mini-icon';
        runBtn.title = 'Ejecutar lote ahora';
        runBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
        runBtn.addEventListener('click', ev => { ev.stopPropagation(); runScheduleNow(sch); });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'timeline-mini-icon';
        editBtn.dataset.editSchedule = '1';
        editBtn.title = 'Editar';
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.addEventListener('click', ev => { ev.stopPropagation(); openScheduleEditModal(sch, editBtn); });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'timeline-mini-icon';
        delBtn.title = 'Eliminar';
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (APP_STATE.selectedTimelineEventId === sch._id) APP_STATE.selectedTimelineEventId = null;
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
            if (!emailsToRetry.length) { notifyStatus('Sin fallidos registrados'); return; }
            try {
                await callBackend('api', { entity: 'schedules', action: 'retryFailed', payload: { scheduleId: sch._id, emails: emailsToRetry } });
                await syncRecord('schedules', 'list');
                if (typeof fetchWixLogs === 'function') await fetchWixLogs(false);
                notifyStatus(`Reintento enviado (${emailsToRetry.length})`);
            } catch (err) { notifyStatus('ERROR'); }
        });
        actions.append(runBtn, editBtn, delBtn, retryBtn);
    }

    row.append(left, actions);
    return row;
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
    const schedules = getAllStatsSchedulesSource(APP_STATE.records.schedules || []);
    const rawWebhookEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [];

    const resolveContactName = (email, fallbackName = '') => {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const match = contacts.find(c => String((c && c.email) || '').trim().toLowerCase() === cleanEmail);
        const existing = String((match && (match.name || match.nombre)) || fallbackName || '').trim();
        if (existing) return existing;
        const local = cleanEmail.split('@')[0] || '';
        const derived = local.replace(/[._-]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()).trim() || 'Sin nombre';
        if (match) match.name = derived;
        return derived;
    };

    const renderIdentity = (email, fallbackName = '') => {
        const name = resolveContactName(email, fallbackName);
        return `<span class="stat-row-name" style="font-weight:600;">${escapeHtmlBasic(name)}</span><span class="muted-copy" style="font-size:0.85rem;">${escapeHtmlBasic(email)}</span>`;
    };

    const activeTab = APP_STATE.statsCategoryTab || 'overview';
    const data = getStatsEntries(schedules, campaigns, categories, contacts, rawWebhookEvents);
    const entries = data.sentEntries;
    const filteredEntries = getFilteredStatsScheduleEntries(entries);

    if (APP_STATE.statsSelectedScheduleId && !entries.some(e => e.scheduleId === APP_STATE.statsSelectedScheduleId)) {
        APP_STATE.statsSelectedScheduleId = null;
    }
    const current = APP_STATE.statsSelectedScheduleId
        ? (entries.find(e => e.scheduleId === APP_STATE.statsSelectedScheduleId) || null)
        : null;

    if (activeTab === 'overview') {
        if (headerPanel) headerPanel.classList.add('hidden-view');
        body.classList.remove('hidden-view');
        const modal = document.getElementById('mgCampaignInspectionModal');
        if (modal) modal.remove();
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
                            ${renderIdentity(c.email)}
                            <span class="mono-tag">${escapeHtmlBasic(c.campaigns.join(', '))}</span>
                        </div>
                        <span class="badge-teal">Entrega: ${escapeHtmlBasic(c.status)}</span>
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
            const openList = [];
            const clickList = [];
            entries.forEach(e => {
                (e.openUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    openList.push({
                        email: em,
                        name: u.name || '',
                        count: Math.max(1, Number(u.count || 1)),
                        last: u.last || '',
                        title: e.title
                    });
                });
                (e.clickUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    clickList.push({
                        email: em,
                        name: u.name || '',
                        count: Math.max(1, Number(u.count || 1)),
                        buttons: u.buttons ? Array.from(u.buttons) : [],
                        links: u.links ? Array.from(u.links) : [],
                        last: u.last || '',
                        title: e.title
                    });
                });
            });

            const openHtml = buildPaginatedContactListHtml(
                openList,
                pageSize,
                pageIndex,
                'Nadie ha abierto campañas aún',
                u => `
                    <div class="stat-row-item">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                            <span class="stat-row-dot" style="background:#34d399;"></span>
                            ${renderIdentity(u.email, u.name)}
                            <span class="mono-tag">${escapeHtmlBasic(u.title)}</span>
                        </div>
                        <span class="mono-tag">${u.count} opens · ${escapeHtmlBasic(u.last)}</span>
                    </div>
                `
            );

            const clickSize = Number(APP_STATE.statsGlobal_clicksPageSize || 5);
            const clickPage = Number(APP_STATE.statsGlobal_clicksPage || 0);
            const clickHtml = buildPaginatedContactListHtml(
                clickList,
                clickSize,
                clickPage,
                'Sin clics registrados',
                u => `
                    <div class="stat-row-item">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                            <span class="stat-row-dot" style="background:#a855f7;"></span>
                            ${renderIdentity(u.email, u.name)}
                            <span class="mono-tag">${escapeHtmlBasic(u.title)}</span>
                            ${u.buttons.length ? `<span class="badge-gold">Botón: ${escapeHtmlBasic(u.buttons.join(', '))}</span>` : ''}
                            ${u.links.length ? `<span class="mono-tag">${escapeHtmlBasic(u.links.join(', '))}</span>` : ''}
                        </div>
                        <span class="mono-tag">${u.count} clicks · ${escapeHtmlBasic(u.last)}</span>
                    </div>
                `
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card"><div class="stat-kpi-label">UNIQUE OPENS</div><div class="stat-kpi-value">${totalUniqueOpens}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">OPENS</div><div class="stat-kpi-value">${data.globalOpens}</div></div>
                    <div class="stat-kpi-card"><div class="stat-kpi-label">CLICKS</div><div class="stat-kpi-value">${data.globalBuckets.click}</div></div>
                </div>
                <div class="stats-panels-grid" style="grid-template-columns:1fr;" id="mgGlobalEngagementHost">
                    <div class="grid-panel panel-pad" id="mgGlobalOpenHost">
                        <div class="panel-bar">
                            <span class="badge-gold">QUIÉNES ABRIERON</span>
                            <span class="mono-tag">${openList.length}</span>
                        </div>
                        ${openHtml}
                    </div>
                    <div class="grid-panel panel-pad" id="mgGlobalClickHost">
                        <div class="panel-bar">
                            <span class="badge-teal">QUIÉNES HICIERON CLIC</span>
                            <span class="mono-tag">${clickList.length}</span>
                        </div>
                        ${clickHtml}
                    </div>
                </div>
            `;
        } else if (globalTab === 'unsubscribes') {
            const issueUsersMap = new Map();
            const unsubReasonsMap = new Map();
            entries.forEach(e => {
                (e.unsubReasons || []).forEach(([reason, cnt]) => {
                    const norm = classifyReasonCategory(reason, 'unsub');
                    unsubReasonsMap.set(norm, (unsubReasonsMap.get(norm) || 0) + Number(cnt || 0));
                });
                (e.issueUsers || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    const normReason = classifyReasonCategory(u.reason, u.type === 'Spam' ? 'spam' : 'unsub');
                    if (!issueUsersMap.has(em)) {
                        issueUsersMap.set(em, {
                            email: em,
                            name: u.name || '',
                            type: u.type || 'Unsubscribe',
                            reason: normReason,
                            last: u.last || ''
                        });
                    }
                });
            });
            const allIssueUsers = Array.from(issueUsersMap.values());
            const selectedIssueSet = getStatsIssueSelectionSet('global');
            const allIssueEmails = allIssueUsers.map(u => u.email);
            const allIssueSelected = allIssueEmails.length > 0 && allIssueEmails.every(em => selectedIssueSet.has(em));
            const initialActionState = getStatsIssueBlockActionState(
                selectedIssueSet.size ? Array.from(selectedIssueSet) : allIssueEmails
            );

            const reasonsHtml = unsubReasonsMap.size
                ? Array.from(unsubReasonsMap.entries()).map(([r, cnt]) => `
                    <div class="stat-row-item">
                        <span class="stat-row-name">${escapeHtmlBasic(r)}</span>
                        <span class="mono-tag">${cnt} contacts</span>
                    </div>
                `).join('')
                : '<span class="mono-tag">No data to show</span>';

            const whoHtml = buildPaginatedContactListHtml(
                allIssueUsers,
                pageSize,
                pageIndex,
                'Sin bajas ni reportes de spam',
                u => {
                    const em = u.email;
                    const contactMatch = findContactByEmailCaseInsensitive(em, contacts);
                    const isBlocked = contactMatch ? isContactInBlockedCategory(contactMatch) : false;
                    const isSelected = selectedIssueSet.has(em);
                    const rowStyle = isBlocked
                        ? 'border-color:rgba(239,68,68,0.65);background:rgba(127,29,29,0.28);'
                        : '';
                    const statusBadge = isBlocked
                        ? '<span class="badge-gold" style="border-color:#ef4444;color:#fca5a5;">Bloqueado</span>'
                        : '<span class="badge-teal">No bloqueado</span>';
                    return `
                        <div class="stat-row-item ${isSelected ? 'is-issue-selected' : ''}" style="${rowStyle}">
                            <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                                <button type="button" class="stats-issue-check ${isSelected ? 'is-checked' : ''}" data-issue-email="${escapeHtmlBasic(em)}" aria-pressed="${isSelected ? 'true' : 'false'}" title="Seleccionar contacto">
                                    <i class="fa-solid fa-check"></i>
                                </button>
                                <span class="stat-row-dot" style="background:${isBlocked ? '#ef4444' : '#f43f5e'};"></span>
                                ${renderIdentity(u.email, u.name)}
                                <span class="mono-tag">${escapeHtmlBasic(`${u.type} · ${u.reason}`)}</span>
                                ${statusBadge}
                            </div>
                            <span class="mono-tag">${escapeHtmlBasic(u.last)}</span>
                        </div>
                    `;
                }
            );

            globalCategoryBodyHtml = `
                <div class="stats-kpi-grid" style="margin-bottom:0.85rem;">
                    <div class="stat-kpi-card" style="border-color:rgba(251,146,60,0.55);background:linear-gradient(135deg,rgba(251,146,60,0.22),rgba(234,88,12,0.06));">
                        <div class="stat-kpi-label">UNSUBSCRIBES</div>
                        <div class="stat-kpi-value" style="color:#fdba74;">${data.globalBuckets.unsub}</div>
                    </div>
                    <div class="stat-kpi-card" style="border-color:rgba(248,113,113,0.55);background:linear-gradient(135deg,rgba(248,113,113,0.22),rgba(239,68,68,0.06));">
                        <div class="stat-kpi-label">SPAM COMPLAINTS</div>
                        <div class="stat-kpi-value" style="color:#fca5a5;">${data.globalBuckets.spam}</div>
                    </div>
                    <div class="stat-kpi-card" style="border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06));">
                        <div class="stat-kpi-label">DELIVERED</div>
                        <div class="stat-kpi-value" style="color:#7dd3fc;">${data.globalBuckets.delivered}</div>
                    </div>
                    <div class="stat-kpi-card" style="border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06));">
                        <div class="stat-kpi-label">TOTAL AFFECTED</div>
                        <div class="stat-kpi-value" style="color:#d8b4fe;">${allIssueUsers.length}</div>
                    </div>
                </div>
                <div class="stats-panels-grid" style="grid-template-columns:1fr;" id="mgGlobalIssueHost">
                    <div class="grid-panel panel-pad">
                        <div class="panel-bar">
                            <span class="badge-gold">UNSUBSCRIBE REASONS</span>
                            <span class="mono-tag">${data.globalBuckets.unsub}</span>
                        </div>
                        <div class="stats-breakdown-list">${reasonsHtml}</div>
                    </div>
                    <div class="grid-panel panel-pad">
                        <div class="panel-bar">
                            <div class="stat-row-left" style="gap:0.5rem;">
                                <button type="button" id="statsIssueSelectAllCb" class="stats-issue-check ${allIssueSelected ? 'is-checked' : ''}" aria-pressed="${allIssueSelected ? 'true' : 'false'}" title="Seleccionar todos">
                                    <i class="fa-solid fa-check"></i>
                                </button>
                                <span class="badge-teal">QUIÉNES SE DIERON DE BAJA / SPAM</span>
                                <span id="statsIssueSelectedCount" class="mono-tag">${selectedIssueSet.size} sel.</span>
                            </div>
                            <div class="action-row">
                                <button type="button" id="btnMoveIssueBlocked" class="btn-teal btn-sm" ${allIssueEmails.length === 0 ? 'disabled' : ''}>
                                    <i class="fa-solid ${initialActionState.icon}"></i>
                                    <span>${initialActionState.label}</span>
                                </button>
                                <button type="button" id="btnDeleteIssueContacts" class="btn-teal btn-sm">
                                    <i class="fa-solid fa-trash"></i>
                                    <span>Eliminar</span>
                                </button>
                            </div>
                        </div>
                        ${whoHtml}
                    </div>
                </div>
            `;
        } else {
            const recMap = new Map();
            entries.forEach(e => {
                const rep = e.recipientReport || {};
                (rep.sentList || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!recMap.has(em)) recMap.set(em, { email: em, name: u.name || '', sent: 0, pending: 0, campaigns: [] });
                    const item = recMap.get(em);
                    if (u.name) item.name = u.name;
                    item.sent++;
                    item.campaigns.push(`${e.title} (Enviado)`);
                });
                (rep.pendingList || []).forEach(u => {
                    const em = String(u.email || '').trim().toLowerCase();
                    if (!em) return;
                    if (!recMap.has(em)) recMap.set(em, { email: em, name: u.name || '', sent: 0, pending: 0, campaigns: [] });
                    const item = recMap.get(em);
                    if (u.name) item.name = u.name;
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
                            ${renderIdentity(c.email, c.name)}
                            <span class="mono-tag">${escapeHtmlBasic(c.campaigns.join(', '))}</span>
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

        const hashFn = typeof computeContentHash === 'function'
            ? computeContentHash
            : (txt => String((txt || '').length));
        const backdropFn = typeof buildCampaignBackdropHtml === 'function'
            ? buildCampaignBackdropHtml
            : (() => '');

        const stFilterVal = String(APP_STATE.statsScheduleStatusFilter || 'all');
        const compFilterVal = String(APP_STATE.statsScheduleCompanyFilter || 'all');
        const typeFilterVal = String(APP_STATE.statsScheduleTypeFilter || 'all');
        const searchFilterVal = String(APP_STATE.statsScheduleSearchQuery || '');

        const scheduleSig = `${stFilterVal}|${compFilterVal}|${typeFilterVal}|${searchFilterVal}|${entries.length}|${filteredEntries.length}|` + filteredEntries.map(sch => {
            const rep = sch.recipientReport || { sentCount: 0, pendingCount: 0, total: 0, pct: 0 };
            const schRecord = schedules.find(s => String(s._id) === String(sch.scheduleId));
            const campRecord = getCampaignByIdOrFallback(schRecord ? schRecord.campaignId : '', sch.campaignName || sch.title);
            return `${sch.scheduleId}:${sch.status}:${sch.title}:${sch.color}:${sch.scheduledAt}:${sch.catNames.join(',')}:${rep.sentCount}/${rep.total}:${hashFn((campRecord && campRecord.htmlContent) || '')}`;
        }).join('|');

        const bindGlobalCategoryInteractions = () => {
            bindPaginatedContactListEvents(body.querySelector('#mgGlobalPaginatedHost'), pagePrefix, paginatedCount, pageSize);
            if (globalTab === 'engagement') {
                const openCount = entries.reduce((acc, e) => acc + (e.openUsers || []).length, 0);
                const clickCount = entries.reduce((acc, e) => acc + (e.clickUsers || []).length, 0);
                bindPaginatedContactListEvents(body.querySelector('#mgGlobalOpenHost'), 'statsGlobal_engagement', openCount, pageSize);
                bindPaginatedContactListEvents(body.querySelector('#mgGlobalClickHost'), 'statsGlobal_clicks', clickCount, Number(APP_STATE.statsGlobal_clicksPageSize || 5));
            }
            if (globalTab === 'unsubscribes') {
                const issueHost = body.querySelector('#mgGlobalIssueHost');
                const issueUsersMap = new Map();
                entries.forEach(e => {
                    (e.issueUsers || []).forEach(u => {
                        const em = String(u.email || '').trim().toLowerCase();
                        if (!em) return;
                        if (!issueUsersMap.has(em)) issueUsersMap.set(em, u);
                    });
                });
                const issueUsers = Array.from(issueUsersMap.values());
                bindPaginatedContactListEvents(issueHost, 'statsGlobal_unsubscribes', issueUsers.length, pageSize);
                bindStatsIssueListControls(issueHost, { scheduleId: 'global' }, issueUsers);
            }
        };

        const existingScheduleGrid = body.querySelector('#mgStatsSchedulesGrid');
        const existingGlobalCategoryHost = body.querySelector('#mgStatsGlobalCategoryHost');
        const existingGlobalKpisHost = body.querySelector('#mgStatsGlobalKpisHost');
        const existingPieEng = body.querySelector('#mgGlobalPieEngagement');
        const existingPieComp = body.querySelector('#mgGlobalPieCompany');

        const gridSchedules = typeof getSchedulesPoolForGrid === 'function'
            ? getSchedulesPoolForGrid({ includeDeletedAlways: true })
            : schedules;
        const categoryById = typeof buildCategoriesIndex === 'function' ? buildCategoriesIndex() : new Map();

        if (
            existingScheduleGrid &&
            existingGlobalCategoryHost &&
            existingGlobalKpisHost &&
            existingPieEng &&
            existingPieComp &&
            existingScheduleGrid.dataset.renderedSig === scheduleSig &&
            existingScheduleGrid.childElementCount === gridSchedules.length
        ) {
            const countEl = body.querySelector('#mgStatsSchedulesCount');
            if (countEl) countEl.textContent = `${gridSchedules.length} / ${schedules.length} SCHEDULES`;
            existingScheduleGrid.style.display = 'grid';
            existingScheduleGrid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
            existingScheduleGrid.style.gap = '0.55rem';
            existingScheduleGrid.style.overflow = 'visible';
            existingScheduleGrid.querySelectorAll('[data-pick-schedule]').forEach(card => {
                const isPicked = Boolean(current && card.dataset.pickSchedule === current.scheduleId);
                card.classList.toggle('is-selected', isPicked);
            });
            existingGlobalCategoryHost.innerHTML = globalCategoryBodyHtml;
            existingGlobalKpisHost.classList.remove('hidden-view');
            existingGlobalKpisHost.style.display = 'grid';
            existingGlobalKpisHost.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
            existingPieEng.parentElement?.classList.remove('hidden-view');
            existingPieComp.parentElement?.classList.remove('hidden-view');
            bindGlobalCategoryInteractions();
            syncCategoryToolbarButtonsState(body, 'data-global-cat', globalTab);
            return;
        }

        body.innerHTML = `
            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;min-width:0;overflow:hidden;">
                <div class="panel-bar">
                    <span class="badge-gold">SCHEDULES (HAZ CLIC PARA INSPECCIONAR)</span>
                    <span id="mgStatsSchedulesCount" class="mono-tag">${gridSchedules.length} / ${schedules.length} SCHEDULES</span>
                </div>
                <div id="statsSchedulesToolbarHost"></div>
                <div id="mgStatsSchedulesGrid" class="grid-cards" data-rendered-sig="${escapeHtmlBasic(scheduleSig)}" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.55rem;overflow-x:hidden;"></div>
            </div>

            <div class="grid-panel panel-pad" style="margin-bottom:1.1rem;min-width:0;overflow:hidden;">
                <div class="panel-bar" style="margin-bottom:0.85rem;">
                    <span class="mono-tag">CATEGORÍAS DE DATOS</span>
                    <span class="badge-teal">GENERAL</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.75rem;margin-bottom:1rem;">
                    ${buildCategoryToolbarButtonsHtml('data-global-cat', globalTab)}
                </div>
                <div id="mgStatsGlobalCategoryHost" style="min-width:0;">${globalCategoryBodyHtml}</div>
            </div>

            <div id="mgStatsGlobalKpisHost" class="stats-kpi-grid" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.75rem;min-width:0;">
                <div class="stat-kpi-card" style="border-color:rgba(56,189,248,0.55);background:linear-gradient(135deg,rgba(56,189,248,0.22),rgba(14,165,233,0.06)),#111820;">
                    <div class="stat-kpi-label">ENVIADOS GLOBALES</div>
                    <div class="stat-kpi-value" style="color:#7dd3fc;">${data.totalSent}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(52,211,153,0.55);background:linear-gradient(135deg,rgba(52,211,153,0.22),rgba(16,185,129,0.06)),#111820;">
                    <div class="stat-kpi-label">ENTREGADOS (${formatPct(data.globalBuckets.delivered, Math.max(data.totalSent, data.globalBuckets.delivered, 1))})</div>
                    <div class="stat-kpi-value" style="color:#6ee7b7;">${data.globalBuckets.delivered}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(16,185,129,0.55);background:linear-gradient(135deg,rgba(16,185,129,0.22),rgba(5,150,105,0.06)),#111820;">
                    <div class="stat-kpi-label">APERTURAS (${data.globalOpenRate})</div>
                    <div class="stat-kpi-value" style="color:#34d399;">${data.globalOpens}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(192,132,252,0.55);background:linear-gradient(135deg,rgba(192,132,252,0.22),rgba(168,85,247,0.06)),#111820;">
                    <div class="stat-kpi-label">CLICKS (${data.globalClickRate})</div>
                    <div class="stat-kpi-value" style="color:#d8b4fe;">${data.globalBuckets.click}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(251,146,60,0.55);background:linear-gradient(135deg,rgba(251,146,60,0.22),rgba(234,88,12,0.06)),#111820;">
                    <div class="stat-kpi-label">NO DESEADO / SPAM</div>
                    <div class="stat-kpi-value" style="color:#fdba74;">${data.globalBuckets.spam}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(248,113,113,0.55);background:linear-gradient(135deg,rgba(248,113,113,0.22),rgba(239,68,68,0.06)),#111820;">
                    <div class="stat-kpi-label">REBOTES / BAJAS</div>
                    <div class="stat-kpi-value" style="color:#fca5a5;">${data.globalIssues}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.22),rgba(234,179,8,0.06)),#111820;">
                    <div class="stat-kpi-label">SCHEDULES CON ENVÍOS</div>
                    <div class="stat-kpi-value" style="color:#fde047;">${entries.filter(e => e.recipientReport.sentCount > 0).length}</div>
                </div>
                <div class="stat-kpi-card" style="border-color:rgba(45,212,191,0.55);background:linear-gradient(135deg,rgba(45,212,191,0.22),rgba(13,148,136,0.06)),#111820;">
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

        const gridHost = body.querySelector('#mgStatsSchedulesGrid');
        if (gridHost && typeof buildScheduleGridTile === 'function') {
            if (!gridSchedules.length) {
                gridHost.innerHTML = '<span class="mono-tag">No hay schedules que coincidan con el filtro</span>';
            } else {
                gridSchedules.forEach(sch => {
                    const schId = String(sch.originalScheduleId || sch._id || '');
                    const tile = buildScheduleGridTile(sch, categoryById, {
                        compact: true,
                        isPicked: Boolean(current && current.scheduleId === schId),
                        onInspect: targetId => {
                            APP_STATE.statsSelectedScheduleId = targetId;
                            APP_STATE.statsCategoryTab = 'recipients';
                            renderStatsSection();
                        }
                    });
                    gridHost.appendChild(tile);
                });
            }
        }

        if (typeof renderSchedulesToolbar === 'function') {
            renderSchedulesToolbar('statsSchedulesToolbarHost');
        }

        const pieEngEl = document.getElementById('mgGlobalPieEngagement');
        if (pieEngEl) {
            pieEngEl.innerHTML = buildSvgPieChart([
                { label: 'Delivered', value: data.globalBuckets.delivered, color: '#38bdf8' },
                { label: 'Opens', value: data.globalOpens, color: '#34d399' },
                { label: 'Clicks', value: data.globalBuckets.click, color: '#a855f7' },
                { label: 'Unsubscribes', value: data.globalBuckets.unsub, color: '#fb923c' },
                { label: 'Spam', value: data.globalBuckets.spam, color: '#f43f5e' },
                { label: 'Bounces/Bloq.', value: data.globalBuckets.hardBounce + data.globalBuckets.softBounce + data.globalBuckets.blocked, color: '#eab308' }
            ], 'GLOBAL', String(data.globalBuckets.delivered), 'pieGlobalEng');
        }

        const pieCompEl = document.getElementById('mgGlobalPieCompany');
        if (pieCompEl) {
            pieCompEl.innerHTML = buildSvgPieChart([
                { label: 'Grupo6', value: data.companySent.grupo6, color: '#9cd900' },
                { label: 'SolarK', value: data.companySent.solark, color: '#ffce03' }
            ], 'ENVÍOS', String(data.companySent.grupo6 + data.companySent.solark), 'pieGlobalComp');
        }

        bindPieInteractions(body);
        bindGlobalCategoryInteractions();

        body.querySelectorAll('[data-pick-schedule]').forEach(card => {
            card.addEventListener('click', () => {
                APP_STATE.statsSelectedScheduleId = card.dataset.pickSchedule;
                APP_STATE.statsCategoryTab = 'recipients';
                renderStatsSection();
            });
        });

        syncCategoryToolbarButtonsState(body, 'data-global-cat', globalTab);
        body.querySelectorAll('[data-global-cat]').forEach(btn => {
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
    const schPrefix = `statsSch_${current.scheduleId}_${inspectTab}`;

    if (inspectTab === 'recipients') {
        const rep = current.recipientReport || { sentList: [], pendingList: [], total: 0, sentCount: 0, pendingCount: 0, pct: 0 };
        const sentSize = Number(APP_STATE[`${schPrefix}_sentPageSize`] || 5);
        const sentPage = Number(APP_STATE[`${schPrefix}_sentPage`] || 0);
        const pendSize = Number(APP_STATE[`${schPrefix}_pendPageSize`] || 5);
        const pendPage = Number(APP_STATE[`${schPrefix}_pendPage`] || 0);

        const sentListHtml = buildPaginatedContactListHtml(
            rep.sentList,
            sentSize,
            sentPage,
            'Ningún contacto enviado aún',
            item => `
                <div class="stat-row-item">
                    <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                        <span class="stat-row-dot" style="background:#34d399;"></span>
                        ${renderIdentity(item.email, item.name)}
                    </div>
                    <span class="mono-tag">${escapeHtmlBasic(item.date || item.status)}</span>
                </div>
            `
        );

        const pendingListHtml = buildPaginatedContactListHtml(
            rep.pendingList,
            pendSize,
            pendPage,
            'Sin contactos pendientes',
            item => `
                <div class="stat-row-item">
                    <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                        <span class="stat-row-dot" style="background:#f59e0b;"></span>
                        ${renderIdentity(item.email, item.name)}
                    </div>
                    <span class="mono-tag">${item.status === 'failed' ? 'Fallido · pendiente' : 'Pendiente'}</span>
                </div>
            `
        );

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
                <div class="grid-panel panel-pad" id="mgSchSentHost">
                    <div class="panel-bar">
                        <span class="badge-teal">CONTACTOS ENVIADOS</span>
                        <span class="mono-tag">${rep.sentCount}</span>
                    </div>
                    ${sentListHtml}
                </div>
                <div class="grid-panel panel-pad" id="mgSchPendHost">
                    <div class="panel-bar">
                        <span class="badge-gold">CONTACTOS FALTANTES</span>
                        <span class="mono-tag">${rep.pendingCount}</span>
                    </div>
                    ${pendingListHtml}
                </div>
            </div>
        `;
        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchSentHost'), `${schPrefix}_sent`, rep.sentList.length, sentSize);
        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchPendHost'), `${schPrefix}_pend`, rep.pendingList.length, pendSize);
        return;
    }

    if (inspectTab === 'deliverability') {
        const bounceEmails = current.bounceUsers.map(u => u.email);
        const delivList = current.deliveredUsers || [];
        const delivSize = Number(APP_STATE[`${schPrefix}_delivPageSize`] || 5);
        const delivPage = Number(APP_STATE[`${schPrefix}_delivPage`] || 0);
        const bounceSize = Number(APP_STATE[`${schPrefix}_bouncePageSize`] || 5);
        const bouncePage = Number(APP_STATE[`${schPrefix}_bouncePage`] || 0);

        const deliveredWhoHtml = buildPaginatedContactListHtml(
            delivList,
            delivSize,
            delivPage,
            'Sin entregas confirmadas aún',
            u => `
                <div class="stat-row-item">
                    <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                        <span class="stat-row-dot" style="background:#38bdf8;"></span>
                        ${renderIdentity(u.email, u.name)}
                    </div>
                    <span class="mono-tag">${escapeHtmlBasic(u.last || 'Entregado')}</span>
                </div>
            `
        );

        const softHtml = current.softReasons.length
            ? current.softReasons.map(([reason, cnt]) => `
                <div class="stat-row-item">
                    <span class="stat-row-name">${escapeHtmlBasic(reason)}</span>
                    <span class="mono-tag">${cnt} (${formatPct(cnt, Math.max(m.sentTo, 1))})</span>
                </div>
            `).join('')
            : '<span class="mono-tag">Sin soft bounces registrados</span>';

        const bouncesWhoHtml = buildPaginatedContactListHtml(
            current.bounceUsers,
            bounceSize,
            bouncePage,
            'Sin contactos con rebote',
            u => {
                const dotColor = u.type === 'Blocked' ? '#ec4899' : u.type === 'Hard bounce' ? '#ef4444' : '#eab308';
                const badgeTxt = getContactDeliveryBadge(u.email, contacts);
                return `
                    <div class="stat-row-item">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                            <span class="stat-row-dot" style="background:${dotColor};"></span>
                            ${renderIdentity(u.email, u.name)}
                            <span class="mono-tag">${escapeHtmlBasic(`${u.type} · ${u.reason}${badgeTxt ? ` · ${badgeTxt}` : ''}`)}</span>
                        </div>
                        <span class="mono-tag">${escapeHtmlBasic(u.last)}</span>
                    </div>
                `;
            }
        );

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

            <div class="grid-panel panel-pad" style="margin-bottom:0.85rem;" id="mgSchDelivHost">
                <div class="panel-bar">
                    <span class="badge-teal">DELIVERED (${delivList.length})</span>
                    <span class="mono-tag">${current.deliveryRate}</span>
                </div>
                ${deliveredWhoHtml}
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
                            <span class="stat-row-name">${escapeHtmlBasic(current.catNames.join(', '))}</span>
                            <span class="mono-tag">rec:${m.delivered} · soft:${m.softBounces} · hard:${m.hardBounces} · bloq:${m.blocked}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="grid-panel panel-pad" id="mgSchBounceHost">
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
                ${bouncesWhoHtml}
            </div>
        `;

        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchDelivHost'), `${schPrefix}_deliv`, delivList.length, delivSize);
        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchBounceHost'), `${schPrefix}_bounce`, current.bounceUsers.length, bounceSize);

        const moveBtn = inspectContent.querySelector('#btnMoveBouncesBlocked');
        const delBtn = inspectContent.querySelector('#btnDeleteBouncesContacts');
        if (moveBtn) moveBtn.addEventListener('click', () => handleMoveEmailsToBlockedCategory(bounceEmails, 'bounced'));
        if (delBtn) delBtn.addEventListener('click', () => handleRemoveEmailsFromContacts(bounceEmails));
        return;
    }

    if (inspectTab === 'engagement') {
        const openSize = Number(APP_STATE[`${schPrefix}_openPageSize`] || 5);
        const openPage = Number(APP_STATE[`${schPrefix}_openPage`] || 0);
        const clickSize = Number(APP_STATE[`${schPrefix}_clickPageSize`] || 5);
        const clickPage = Number(APP_STATE[`${schPrefix}_clickPage`] || 0);

        const openersHtml = buildPaginatedContactListHtml(
            current.openUsers,
            openSize,
            openPage,
            'Nadie ha abierto este envío aún',
            u => `
                <div class="stat-row-item">
                    <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                        <span class="stat-row-dot" style="background:#34d399;"></span>
                        ${renderIdentity(u.email, u.name)}
                    </div>
                    <span class="mono-tag">${escapeHtmlBasic(u.last)}</span>
                </div>
            `
        );

        const clickersHtml = buildPaginatedContactListHtml(
            current.clickUsers,
            clickSize,
            clickPage,
            'Sin clics registrados',
            u => {
                const btns = u.buttons ? Array.from(u.buttons) : [];
                const linksTxt = Array.from(u.links || []).join(', ');
                return `
                    <div class="stat-row-item">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                            <span class="stat-row-dot" style="background:#a855f7;"></span>
                            ${renderIdentity(u.email, u.name)}
                            ${btns.length ? `<span class="badge-gold">Botón: ${escapeHtmlBasic(btns.join(', '))}</span>` : ''}
                            ${linksTxt ? `<span class="mono-tag">${escapeHtmlBasic(linksTxt)}</span>` : ''}
                        </div>
                        <span class="mono-tag">${escapeHtmlBasic(u.last)}</span>
                    </div>
                `;
            }
        );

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
                <div class="grid-panel panel-pad" id="mgSchOpenHost">
                    <div class="panel-bar">
                        <span class="badge-gold">QUIÉNES ABRIERON</span>
                        <span class="mono-tag">${current.openUsers.length}</span>
                    </div>
                    ${openersHtml}
                </div>
                <div class="grid-panel panel-pad" id="mgSchClickHost">
                    <div class="panel-bar">
                        <span class="badge-teal">QUIÉNES HICIERON CLIC</span>
                        <span class="mono-tag">${current.clickUsers.length}</span>
                    </div>
                    ${clickersHtml}
                </div>
            </div>
        `;
        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchOpenHost'), `${schPrefix}_open`, current.openUsers.length, openSize);
        bindPaginatedContactListEvents(inspectContent.querySelector('#mgSchClickHost'), `${schPrefix}_click`, current.clickUsers.length, clickSize);
        return;
    }

    if (inspectTab === 'unsubscribes') {
        const issueSize = Number(APP_STATE[`${schPrefix}_issuePageSize`] || 5);
        const issuePage = Number(APP_STATE[`${schPrefix}_issuePage`] || 0);
        const selectedIssueSet = getStatsIssueSelectionSet(current.scheduleId);
        const allIssueEmails = Array.from(new Set(
            (current.issueUsers || []).map(u => String(u.email || '').trim().toLowerCase()).filter(Boolean)
        ));
        const allIssueSelected = allIssueEmails.length > 0 && allIssueEmails.every(em => selectedIssueSet.has(em));
        const initialActionState = getStatsIssueBlockActionState(
            selectedIssueSet.size ? Array.from(selectedIssueSet) : allIssueEmails
        );

        const reasonsHtml = current.unsubReasons.length
            ? current.unsubReasons.map(([r, cnt]) => `
                <div class="stat-row-item">
                    <span class="stat-row-name">${escapeHtmlBasic(r)}</span>
                    <span class="mono-tag">${cnt} contacts</span>
                </div>
            `).join('')
            : '<span class="mono-tag">No data to show</span>';

        const whoHtml = buildPaginatedContactListHtml(
            current.issueUsers,
            issueSize,
            issuePage,
            'Sin bajas ni reportes de spam',
            u => {
                const em = String(u.email || '').trim().toLowerCase();
                const contactMatch = findContactByEmailCaseInsensitive(em, contacts);
                const isBlocked = contactMatch ? isContactInBlockedCategory(contactMatch) : false;
                const isSelected = selectedIssueSet.has(em);
                const rowStyle = isBlocked
                    ? 'border-color:rgba(239,68,68,0.65);background:rgba(127,29,29,0.28);'
                    : '';
                const statusBadge = isBlocked
                    ? '<span class="badge-gold" style="border-color:#ef4444;color:#fca5a5;">Bloqueado</span>'
                    : '<span class="badge-teal">No bloqueado</span>';
                return `
                    <div class="stat-row-item ${isSelected ? 'is-issue-selected' : ''}" style="${rowStyle}">
                        <div class="stat-row-left" style="flex-wrap:wrap;gap:0.45rem;">
                            <button type="button" class="stats-issue-check ${isSelected ? 'is-checked' : ''}" data-issue-email="${escapeHtmlBasic(em)}" aria-pressed="${isSelected ? 'true' : 'false'}" title="Seleccionar contacto">
                                <i class="fa-solid fa-check"></i>
                            </button>
                            <span class="stat-row-dot" style="background:${isBlocked ? '#ef4444' : '#f43f5e'};"></span>
                            ${renderIdentity(u.email, u.name)}
                            <span class="mono-tag">${escapeHtmlBasic(`${u.type} · ${u.reason}`)}</span>
                            ${statusBadge}
                        </div>
                        <span class="mono-tag">${escapeHtmlBasic(u.last)}</span>
                    </div>
                `;
            }
        );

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
                    <div class="stat-kpi-value" style="color:#d8b4fe;">${current.issueUsers.length}</div>
                    <div class="stat-kpi-label">TOTAL AFFECTED</div>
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
                <div class="grid-panel panel-pad" id="mgSchIssueHost">
                    <div class="panel-bar">
                        <div class="stat-row-left" style="gap:0.5rem;">
                            <button type="button" id="statsIssueSelectAllCb" class="stats-issue-check ${allIssueSelected ? 'is-checked' : ''}" aria-pressed="${allIssueSelected ? 'true' : 'false'}" title="Seleccionar todos">
                                <i class="fa-solid fa-check"></i>
                            </button>
                            <span class="badge-teal">QUIÉNES SE DIERON DE BAJA / SPAM</span>
                            <span id="statsIssueSelectedCount" class="mono-tag">${selectedIssueSet.size} sel.</span>
                        </div>
                        <div class="action-row">
                            <button type="button" id="btnMoveIssueBlocked" class="btn-teal btn-sm" ${allIssueEmails.length === 0 ? 'disabled' : ''}>
                                <i class="fa-solid ${initialActionState.icon}"></i>
                                <span>${initialActionState.label}</span>
                            </button>
                            <button type="button" id="btnDeleteIssueContacts" class="btn-teal btn-sm">
                                <i class="fa-solid fa-trash"></i>
                                <span>Eliminar</span>
                            </button>
                        </div>
                    </div>
                    ${whoHtml}
                </div>
            </div>
        `;

        const issueHost = inspectContent.querySelector('#mgSchIssueHost');
        bindPaginatedContactListEvents(issueHost, `${schPrefix}_issue`, current.issueUsers.length, issueSize);
        bindStatsIssueListControls(issueHost, current, current.issueUsers);
    }
}