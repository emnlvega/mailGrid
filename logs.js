function formatTijuanaLogTimestamp(rawValue) {
    if (!rawValue) return '';
    const date = rawValue instanceof Date ? rawValue : new Date(rawValue);
    if (Number.isNaN(date.getTime())) return String(rawValue);

    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Tijuana',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).formatToParts(date);

    const map = {};
    parts.forEach(p => {
        if (p.type !== 'literal') map[p.type] = p.value;
    });

    const hour = map.hour || '00';
    const minute = map.minute || '00';
    const period = String(map.dayPeriod || '').toLowerCase();
    const day = map.day || '00';
    const month = map.month || '00';
    const year = map.year || '0000';

    return `${hour}:${minute}${period}, ${day}/${month}/${year}`;
}

const RECIPIENT_LOGS_CACHE = new WeakMap();

function parseCampaignRecipientLogs(rawLogs) {
    if (Array.isArray(rawLogs)) return rawLogs;
    if (!rawLogs) return [];
    if (typeof rawLogs === 'object' && RECIPIENT_LOGS_CACHE.has(rawLogs)) {
        return RECIPIENT_LOGS_CACHE.get(rawLogs);
    }
    try {
        const parsed = typeof rawLogs === 'string' ? JSON.parse(rawLogs) : rawLogs;
        const list = Array.isArray(parsed) ? parsed : [];
        if (typeof rawLogs === 'object') RECIPIENT_LOGS_CACHE.set(rawLogs, list);
        return list;
    } catch (err) {
        return [];
    }
}

function getCampaignVisualMeta(entry = {}) {
    const campaigns = APP_STATE.records.campaigns || [];
    const byId = entry.campaignId
        ? campaigns.find(c => String(c._id || '') === String(entry.campaignId))
        : null;
    const byTitle = !byId && entry.campaignTitle
        ? campaigns.find(c => String(c.title || '').trim().toLowerCase() === String(entry.campaignTitle || '').trim().toLowerCase())
        : null;
    const camp = byId || byTitle || null;
    const accent = (camp && camp.color) || (String(entry.campaignCompany || '').toLowerCase() === 'solark' ? '#ffce03' : '#9cd900');
    const comp = getCompanyMeta((camp && camp.company) || entry.campaignCompany || 'grupo6');
    const backdropHtml = camp && camp.htmlContent && typeof buildCampaignBackdropHtml === 'function'
        ? buildCampaignBackdropHtml(camp.htmlContent, accent)
        : '';
    const isDeleted = Boolean(entry.campaignId && !byId && !byTitle);

    return {
        camp,
        accent,
        comp,
        backdropHtml,
        isDeleted
    };
}

function groupRecipientsForDetail(recipients = [], statusFilter = 'all', query = '') {
    const contacts = APP_STATE.records.contacts || [];
    const categories = APP_STATE.records.categories || [];
    const catById = new Map(categories.map(c => [String(c._id), c]));
    const contactByEmail = new Map(
        contacts.map(c => [String(c.email || '').trim().toLowerCase(), c])
    );

    const q = String(query || '').trim().toLowerCase();
    const stFilter = String(statusFilter || 'all').toLowerCase();

    const enriched = recipients.map((rec, idx) => {
        const email = String(rec.email || '').trim();
        const emailKey = email.toLowerCase();
        const contact = contactByEmail.get(emailKey) || null;
        const catIds = contact ? Array.from(getContactCategoryIds(contact)) : [];
        const primaryCat = catIds.map(id => catById.get(String(id))).find(Boolean) || null;
        const categoryName = primaryCat ? primaryCat.name : 'Sin categoría';
        const categoryColor = primaryCat ? (primaryCat.color || '#5aa9d6') : '#64748b';
        const contactName = (contact && contact.name) || rec.name || email || `Destinatario ${idx + 1}`;
        const status = String(rec.status || 'sent').toLowerCase();
        const whList = Array.isArray(rec.webhookEvents) ? rec.webhookEvents : [];
        const latestWebhook = whList.length ? whList[0] : null;
        const dateStr = rec.date ? formatTijuanaLogTimestamp(rec.date) : '';

        return {
            index: idx + 1,
            email,
            contactName,
            categoryId: primaryCat ? primaryCat._id : '__none__',
            categoryName,
            categoryColor,
            status,
            date: rec.date || '',
            dateStr,
            error: rec.error || '',
            webhookEvents: whList,
            latestWebhook
        };
    }).filter(item => {
        if (stFilter !== 'all' && item.status !== stFilter) return false;
        if (!q) return true;
        const whText = item.webhookEvents.map(w => `${w.eventType || ''} ${w.link || ''} ${w.reason || ''}`).join(' ').toLowerCase();
        return (
            item.email.toLowerCase().includes(q) ||
            item.contactName.toLowerCase().includes(q) ||
            item.categoryName.toLowerCase().includes(q) ||
            item.status.includes(q) ||
            item.error.toLowerCase().includes(q) ||
            whText.includes(q)
        );
    });

    const byCategoryMap = new Map();
    enriched.forEach(item => {
        const key = String(item.categoryId);
        if (!byCategoryMap.has(key)) {
            byCategoryMap.set(key, {
                categoryId: key,
                categoryName: item.categoryName,
                categoryColor: item.categoryColor,
                items: [],
                sent: 0,
                failed: 0
            });
        }
        const grp = byCategoryMap.get(key);
        grp.items.push(item);
        if (item.status === 'failed') grp.failed++;
        else grp.sent++;
    });

    const byContactMap = new Map();
    enriched.forEach(item => {
        const key = item.email.toLowerCase() || `row-${item.index}`;
        if (!byContactMap.has(key)) {
            byContactMap.set(key, {
                key,
                email: item.email,
                contactName: item.contactName,
                categoryName: item.categoryName,
                categoryColor: item.categoryColor,
                events: [],
                webhookEvents: []
            });
        }
        const cGrp = byContactMap.get(key);
        cGrp.events.push(item);
        if (Array.isArray(item.webhookEvents) && item.webhookEvents.length) {
            cGrp.webhookEvents.push(...item.webhookEvents);
        }
    });

    return {
        filtered: enriched,
        byCategory: Array.from(byCategoryMap.values()),
        byContact: Array.from(byContactMap.values())
    };
}

function closeSentCampaignDetailModal() {
    const modal = document.getElementById('sentCampaignDetailModal');
    if (modal) modal.remove();
}

const WIX_LOGS_PAGE_SIZE = 20;
const WIX_LOGS_AUTO_REFRESH_MS = 30000;
const WIX_LOGS_PAGE_STORAGE_KEY = 'mailgrid_wix_log_page_v1';

function loadSavedWixLogPage() {
    if (typeof APP_STATE.wixLogPage === 'number' && APP_STATE.wixLogPage >= 1) {
        return Math.floor(APP_STATE.wixLogPage);
    }
    try {
        const raw = window.localStorage ? window.localStorage.getItem(WIX_LOGS_PAGE_STORAGE_KEY) : null;
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 1) {
            APP_STATE.wixLogPage = Math.floor(parsed);
            return Math.floor(parsed);
        }
    } catch (err) {
    }
    APP_STATE.wixLogPage = 1;
    return 1;
}

function saveWixLogPage(pageNum) {
    const cleanPage = Math.max(1, Math.floor(Number(pageNum) || 1));
    APP_STATE.wixLogPage = cleanPage;
    try {
        if (window.localStorage) {
            window.localStorage.setItem(WIX_LOGS_PAGE_STORAGE_KEY, String(cleanPage));
        }
    } catch (err) {
    }
    return cleanPage;
}

function ensureWixLogsAutoRefresh() {
    if (window.__mailgridWixLogsTimer) return;
    window.__mailgridWixLogsTimer = window.setInterval(() => {
        const section = document.getElementById('section-wixlogs');
        const isVisible = section && !section.classList.contains('hidden-view') && section.offsetParent !== null;
        if (isVisible) {
            fetchWixLogs(false);
        }
    }, WIX_LOGS_AUTO_REFRESH_MS);
}

function escapeHtmlBasic(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderSentCampaignDetailModal(entry) {
    closeSentCampaignDetailModal();
    if (!entry) return;

    const visual = getCampaignVisualMeta(entry);
    const recipients = parseCampaignRecipientLogs(entry.recipientLogs);
    const whData = resolveScheduleWebhooksData({
        ...entry,
        campaignTitle: entry.campaignName || entry.campaignTitle
    });
    const allWebhooks = whData.events.length
        ? whData.events
        : (Array.isArray(entry.webhookEvents)
            ? entry.webhookEvents
            : recipients.flatMap(r => (Array.isArray(r.webhookEvents) ? r.webhookEvents : [])));

    const campaignLogsList = (() => {
        const schIds = new Set(
            [
                entry.scheduleId,
                ...(Array.isArray(entry.batchScheduleIds) ? entry.batchScheduleIds : [])
            ].map(x => String(x || '').trim()).filter(Boolean)
        );
        const rawLogs = Array.isArray(APP_STATE.wixLogs) ? APP_STATE.wixLogs : [];

        return rawLogs.filter(l => {
            if (!l) return false;
            const lSchId = String(l.scheduleId || '').trim();
            if (!lSchId || !schIds.size) return false;
            return schIds.has(lSchId);
        });
    })();

    const state = {
        tab: 'logs',
        statusFilter: 'all',
        logTypeFilter: 'all',
        query: '',
        layoutMode: 'stack',
        openGroups: new Set(),
        openRows: new Set()
    };

    const overlay = document.createElement('div');
    overlay.id = 'sentCampaignDetailModal';
    overlay.className = 'sched-wh-overlay';
    overlay.style.cssText = 'overflow:hidden;';

    const dialog = document.createElement('div');
    dialog.className = 'grid-panel sched-wh-dialog scd-dialog';
    dialog.style.setProperty('--accent-color', visual.accent);
    dialog.style.cssText += ';display:flex;flex-direction:column;max-height:90vh;overflow:hidden;';

    const hero = document.createElement('div');
    hero.className = 'sched-wh-header scd-hero';
    hero.style.flexShrink = '0';
    if (visual.backdropHtml) {
        hero.insertAdjacentHTML('afterbegin', visual.backdropHtml);
    }

    const sentCount = Number(entry.sentCount || 0);
    const failedCount = Number(entry.failedCount || 0);
    const total = Number(entry.totalAttempted || sentCount + failedCount);
    const pct = total > 0 ? Math.min(100, Math.round((sentCount / total) * 100)) : 0;
    const tsFormatted = formatTijuanaLogTimestamp(entry.sentAt || entry._createdDate || '');
    const schDisplay = entry.scheduleName || entry.campaignTitle || 'Schedule sin nombre';
    const campDisplay = entry.campaignName || '';
    const batchCount = Number(entry.batchCount || 1);

    const heroLeft = document.createElement('div');
    heroLeft.className = 'sched-wh-title-group scd-hero-left';
    heroLeft.innerHTML = `
        <div class="sched-wh-badges">
            <span class="company-dot" style="--company-color:${escapeHtmlBasic(visual.comp.color)};"></span>
            <span class="badge-teal">${escapeHtmlBasic(visual.comp.label)}</span>
            <span class="badge-gold">${escapeHtmlBasic(String(entry.status || 'ok').toUpperCase())}</span>
            ${batchCount > 1 ? `<span class="mono-tag">${batchCount} LOTES</span>` : ''}
            ${entry.isTest ? '<span class="mono-tag">TEST</span>' : ''}
            ${visual.isDeleted ? '<span class="mono-tag">ELIMINADA</span>' : ''}
            <span class="mono-tag">${escapeHtmlBasic(tsFormatted)}</span>
        </div>
        <h3 class="display-title sched-wh-title">${escapeHtmlBasic(schDisplay)}</h3>
        <div class="sched-wh-kpis">
            ${campDisplay ? `<span class="mono-tag">Campaña: ${escapeHtmlBasic(campDisplay)}</span>` : ''}
            <span class="mono-tag">Enviados: ${sentCount}/${total} (${pct}%)</span>
            <span class="mono-tag">Fallidos: ${failedCount}</span>
            <span class="mono-tag">Destinatarios: ${recipients.length}</span>
            <span class="mono-tag">Webhooks: ${allWebhooks.length}</span>
            <span class="mono-tag">Logs: ${campaignLogsList.length}</span>
        </div>
        <div class="cat-progress-track scd-hero-progress">
            <div class="cat-progress-fill" style="width:${pct}%;"></div>
        </div>
    `;

    const heroActions = document.createElement('div');
    heroActions.className = 'action-row scd-hero-actions';

    const jumpStatsBtn = document.createElement('button');
    jumpStatsBtn.type = 'button';
    jumpStatsBtn.className = 'btn-teal btn-sm';
    jumpStatsBtn.innerHTML = '<i class="fa-solid fa-chart-simple"></i> <span>Stats</span>';
    jumpStatsBtn.addEventListener('click', () => openCampaignInStatsFromLogs(entry));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'timeline-mini-icon sched-wh-close-btn';
    closeBtn.setAttribute('aria-label', 'Cerrar');
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    closeBtn.addEventListener('click', closeSentCampaignDetailModal);

    heroActions.appendChild(jumpStatsBtn);
    heroActions.appendChild(closeBtn);

    hero.appendChild(heroLeft);
    hero.appendChild(heroActions);

    const toolbar = document.createElement('div');
    toolbar.className = 'sched-wh-toolbar scd-toolbar';
    toolbar.style.flexShrink = '0';

    const tabsWrap = document.createElement('div');
    tabsWrap.className = 'scd-tabs-wrap';

    const tabDefs = [
        { id: 'logs', label: 'Logs', icon: 'fa-terminal' },
        { id: 'category', label: 'Por categoría', icon: 'fa-layer-group' },
        { id: 'contact', label: 'Por contacto', icon: 'fa-address-book' },
        { id: 'stream', label: 'Envío y webhook', icon: 'fa-bolt' }
    ];

    const tabButtons = new Map();
    tabDefs.forEach(t => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-teal btn-sm';
        b.innerHTML = `<i class="fa-solid ${t.icon}"></i> <span>${t.label}</span>`;
        b.addEventListener('click', () => {
            state.tab = t.id;
            state.openGroups.clear();
            state.openRows.clear();
            syncTabStyles();
            syncToolbarVisibility();
            renderBody();
        });
        tabsWrap.appendChild(b);
        tabButtons.set(t.id, b);
    });

    const controlsWrap = document.createElement('div');
    controlsWrap.className = 'scd-controls-wrap';
    controlsWrap.innerHTML = `
        <div class="segmented-switch" role="group">
            <button type="button" class="seg-btn active-mode" data-scd-layout="stack" title="Vista lista">
                <i class="fa-solid fa-list"></i>
            </button>
            <button type="button" class="seg-btn" data-scd-layout="grid" title="Vista cuadrícula adaptable">
                <i class="fa-solid fa-table-cells-large"></i>
            </button>
        </div>
        <button type="button" class="btn-teal btn-sm" data-scd-toggle-all="open"><span>Abrir todo</span></button>
        <button type="button" class="btn-teal btn-sm" data-scd-toggle-all="close"><span>Cerrar todo</span></button>
        <select class="grid-input compact-select" data-scd-status>
            <option value="all">Todos los estados</option>
            <option value="sent">Enviados</option>
            <option value="failed">Fallidos</option>
        </select>
        <select class="grid-input compact-select" data-scd-log-type style="display:none;">
            <option value="all">Todos los tipos</option>
            <option value="info">INFO</option>
            <option value="warning">WARNING</option>
            <option value="error">ERROR</option>
            <option value="ok">OK</option>
        </select>
        <input type="search" class="grid-input scd-search-input" placeholder="Buscar contacto, correo, categoría, evento..." />
    `;

    toolbar.appendChild(tabsWrap);
    toolbar.appendChild(controlsWrap);

    const bodyScroll = document.createElement('div');
    bodyScroll.className = 'sched-wh-body scd-body';
    bodyScroll.style.cssText = 'flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;';

    function syncTabStyles() {
        tabButtons.forEach((btn, id) => {
            btn.classList.toggle('active-mode', state.tab === id);
        });
    }

    function syncToolbarVisibility() {
        const isLogsTab = state.tab === 'logs';
        const statusSel = controlsWrap.querySelector('[data-scd-status]');
        const logTypeSel = controlsWrap.querySelector('[data-scd-log-type]');
        const searchInp = controlsWrap.querySelector('.scd-search-input');
        if (statusSel) statusSel.style.display = isLogsTab ? 'none' : '';
        if (logTypeSel) logTypeSel.style.display = isLogsTab ? '' : 'none';
        if (searchInp) {
            searchInp.placeholder = isLogsTab
                ? 'Buscar en logs de la campaña...'
                : 'Buscar contacto, correo, categoría, evento...';
        }
    }

    function renderCollapsibleItem({ rowKey, titleHtml, badgesHtml, summaryText, detailEntries, webhooksList, errorText }) {
        const isOpen = state.openRows.has(rowKey);
        const whItemsHtml = Array.isArray(webhooksList) && webhooksList.length
            ? webhooksList.map((w, idx) => {
                const evType = String((w && (w.eventType || w.event)) || 'evento').toUpperCase();
                const evTime = w && (w.dateIso || w.date) ? formatTijuanaLogTimestamp(w.dateIso || w.date) : (w && w.ts ? formatTijuanaLogTimestamp(Number(w.ts) * 1000) : '');
                const evLink = w && w.link ? String(w.link) : '';
                const evReason = w && w.reason ? String(w.reason) : '';
                const evIp = w && w.ip ? String(w.ip) : '';
                return `
                    <div class="scd-wh-subcard">
                        <div class="scd-wh-subcard-head">
                            <span class="badge-gold">#${idx + 1} · ${escapeHtmlBasic(evType)}</span>
                            ${evTime ? `<span class="mono-tag">${escapeHtmlBasic(evTime)}</span>` : ''}
                        </div>
                        <div class="scd-kv-list">
                            ${evLink ? `<div class="scd-kv-row"><span class="log-tok-key">Enlace:</span> <span class="log-tok-plain">${escapeHtmlBasic(evLink)}</span></div>` : ''}
                            ${evReason ? `<div class="scd-kv-row"><span class="log-tok-key">Motivo:</span> <span class="log-tok-plain">${escapeHtmlBasic(evReason)}</span></div>` : ''}
                            ${evIp ? `<div class="scd-kv-row"><span class="log-tok-key">IP:</span> <span class="log-tok-plain">${escapeHtmlBasic(evIp)}</span></div>` : ''}
                            ${!evLink && !evReason && !evIp ? `<div class="scd-kv-row"><span class="log-tok-key">Estado:</span> <span class="log-tok-plain">Evento registrado</span></div>` : ''}
                        </div>
                    </div>
                `;
            }).join('')
            : '<div class="mono-tag">Sin eventos webhook registrados para este envío</div>';

        const kvHtml = (detailEntries || []).map(kv => `
            <div class="scd-kv-row">
                <span class="log-tok-key">${escapeHtmlBasic(kv.label)}:</span>
                <span class="log-tok-plain">${escapeHtmlBasic(kv.value || '-')}</span>
            </div>
        `).join('');

        return `
            <div class="scd-item ${isOpen ? 'is-open' : ''}" data-scd-row="${escapeHtmlBasic(rowKey)}" style="flex-shrink:0;">
                <button type="button" class="scd-item-trigger" data-scd-toggle-row="${escapeHtmlBasic(rowKey)}">
                    <div class="scd-item-left">
                        <span class="scd-item-title">${titleHtml}</span>
                        <span class="scd-item-sub">${escapeHtmlBasic(summaryText)}</span>
                    </div>
                    <div class="scd-item-right">
                        ${badgesHtml}
                        <span class="sched-wh-chevron"><i class="fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'}"></i></span>
                    </div>
                </button>
                <div class="scd-item-panel" style="display:${isOpen ? 'block' : 'none'};">
                    <div class="scd-kv-list">${kvHtml}</div>
                    ${errorText ? `<div class="scd-error-box"><span class="log-tok-key">Error:</span> <span class="log-tok-plain">${escapeHtmlBasic(errorText)}</span></div>` : ''}
                    <div class="scd-wh-block">
                        <div class="scd-wh-block-head"><span class="log-tok-key">Webhooks asociados (${Array.isArray(webhooksList) ? webhooksList.length : 0}):</span></div>
                        <div class="scd-wh-sublist">${whItemsHtml}</div>
                    </div>
                </div>
            </div>
        `;
    }

    function bindRowAndGroupEvents(allGroupKeys, allRowKeys) {
        bodyScroll.querySelectorAll('[data-scd-toggle-group]').forEach(btn => {
            btn.addEventListener('click', () => {
                const gk = btn.dataset.scdToggleGroup;
                if (state.openGroups.has(gk)) state.openGroups.delete(gk);
                else state.openGroups.add(gk);
                renderBody();
            });
        });

        bodyScroll.querySelectorAll('[data-scd-toggle-row]').forEach(btn => {
            btn.addEventListener('click', () => {
                const rk = btn.dataset.scdToggleRow;
                if (state.openRows.has(rk)) state.openRows.delete(rk);
                else state.openRows.add(rk);
                renderBody();
            });
        });

        bodyScroll.dataset.groupKeys = JSON.stringify(allGroupKeys);
        bodyScroll.dataset.rowKeys = JSON.stringify(allRowKeys);
    }

    function renderBody() {
        const listLayoutClass = state.layoutMode === 'grid' ? 'scd-cards-grid' : 'scd-cards-stack';
        const groupKeys = [];
        const rowKeys = [];

        if (state.tab === 'logs') {
            const q = String(state.query || '').trim().toLowerCase();
            const typeFilter = String(state.logTypeFilter || 'all').toLowerCase();
            const matchedLogs = campaignLogsList.filter(l => {
                const sev = classifyLogSeverity(l);
                if (typeFilter !== 'all' && sev.key !== typeFilter && String(l.level || '').toLowerCase() !== typeFilter) {
                    return false;
                }
                if (!q) return true;
                const src = String(l.source || l.origin || l.module || '').toLowerCase();
                const msg = String(l.message || l.msg || l.text || l.log || l.details || '').toLowerCase();
                return src.includes(q) || msg.includes(q) || sev.key.includes(q);
            });

            if (!matchedLogs.length) {
                bodyScroll.innerHTML = '<div class="contacts-empty-state"><span class="mono-tag">Sin logs para esta campaña con el filtro actual</span></div>';
                return;
            }

            const listWrap = document.createElement('div');
            listWrap.className = 'stack-list';
            listWrap.innerHTML = matchedLogs.map((l, idx) => {
                const sev = classifyLogSeverity(l);
                const srcLabel = l.source || l.origin || l.module || l.component || l.tag || 'WIX';
                const isWebhookRow = String(srcLabel).toLowerCase() === 'post_brevowebhook';
                const isDeletedRow = String(srcLabel).toUpperCase() === 'DELETED_SCHEDULE';
                const delMeta = isDeletedRow ? getDeletedScheduleMeta(l) : null;
                const specialMeta = !delMeta ? getLogSpecialStyleMeta(srcLabel, sev) : null;
                const styleMeta = delMeta || specialMeta;
                const ts = formatTijuanaLogTimestamp(l.timestamp || l.dateIso || l.date || l._createdDate || '');
                const rawMsg = l.message ?? l.msg ?? l.text ?? l.log ?? l.details ?? l;
                const fullMsg = typeof rawMsg === 'string' ? rawMsg : JSON.stringify(rawMsg);
                const logType = resolveLogTypeStyle(l, fullMsg);
                const whResolved = isWebhookRow ? resolveWebhookLogInfo(l, fullMsg) : null;
                const displayPlain = isWebhookRow ? whResolved.summary : `${srcLabel}: ${fullMsg}`;
                const detailPlain = isWebhookRow ? whResolved.detailText : fullMsg;
                const displayHtml = isWebhookRow
                    ? formatWebhookSummaryHtml(displayPlain)
                    : `<span class="log-tok-plain">${escapeHtmlBasic(displayPlain)}</span>`;
                const detailHtml = formatLogDetailHtml(detailPlain);
                const rk = `camp_log_${idx}`;
                rowKeys.push(rk);
                const isOpen = state.openRows.has(rk);
                const borderColor = styleMeta ? styleMeta.rowBorder : (sev.isError ? '#f43f5e' : 'var(--border)');
                const accentLeft = styleMeta ? styleMeta.rowBorder : (sev.isError ? '#f43f5e' : (logType.color || 'var(--border)'));
                const bgColor = styleMeta ? styleMeta.rowBg : 'transparent';
                const tagLabel = styleMeta ? styleMeta.badgeText : sev.label;
                const filterStyle = styleMeta && styleMeta.grayscale ? 'filter:grayscale(100%);' : '';
                const typeDotHtml = logType.color
                    ? `<span title="${escapeHtmlBasic(logType.label || logType.key)}" style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${escapeHtmlBasic(logType.color)};opacity:0.85;flex-shrink:0;"></span>`
                    : '';

                return `
                    <div class="wix-log-item ${sev.isError ? 'is-error' : ''}" data-scd-toggle-row="${escapeHtmlBasic(rk)}" style="cursor:pointer;border:1px solid ${borderColor};border-left:4px solid ${accentLeft};background:${bgColor};${filterStyle}">
                        <div class="wix-log-head">
                            <div class="wix-log-head-left">
                                <span class="mono-tag">#${idx + 1}</span>
                                ${typeDotHtml}
                                <span class="mono-tag" style="${styleMeta ? `color:${styleMeta.accent};border-color:${styleMeta.accent};` : ''}">[${escapeHtmlBasic(tagLabel)}]</span>
                                <strong class="wix-log-summary" style="${styleMeta ? `color:${styleMeta.accent};` : ''}">${displayHtml}</strong>
                            </div>
                            <div class="wix-log-head-right">
                                <span>${escapeHtmlBasic(ts)}</span>
                                <button type="button" class="btn-teal btn-sm wix-log-toggle-btn">
                                    <span>${isOpen ? 'Ocultar' : 'Detalle'}</span>
                                </button>
                            </div>
                        </div>
                        <div class="wix-log-msg wix-log-detail-box" style="display:${isOpen ? 'block' : 'none'};">${detailHtml}</div>
                    </div>
                `;
            }).join('');
            bodyScroll.innerHTML = '';
            bodyScroll.appendChild(listWrap);
            bindRowAndGroupEvents(groupKeys, rowKeys);
            return;
        }

        const grouped = groupRecipientsForDetail(recipients, state.statusFilter, state.query);
        bodyScroll.innerHTML = '';

        if (!grouped.filtered.length) {
            bodyScroll.innerHTML = '<div class="contacts-empty-state"><span class="mono-tag">Sin registros que coincidan con el filtro actual</span></div>';
            return;
        }

        if (state.tab === 'category') {
            grouped.byCategory.forEach(catGroup => {
                const gKey = `cat_${catGroup.categoryId}`;
                groupKeys.push(gKey);
                const isGroupOpen = state.openGroups.has(gKey);
                const ratePct = catGroup.items.length
                    ? Math.round((catGroup.sent / catGroup.items.length) * 100)
                    : 0;

                const itemsHtml = catGroup.items.map(item => {
                    const rKey = `cat_row_${catGroup.categoryId}_${item.index}_${item.email}`;
                    rowKeys.push(rKey);
                    const whSummary = item.webhookEvents.length
                        ? item.webhookEvents.map(w => `${w.eventType || 'event'}${w.dateIso ? ` (${formatTijuanaLogTimestamp(w.dateIso)})` : ''}`).join(' · ')
                        : 'Sin eventos webhook';
                    return renderCollapsibleItem({
                        rowKey: rKey,
                        titleHtml: `<strong>${escapeHtmlBasic(item.contactName)}</strong> <span class="mono-tag">${escapeHtmlBasic(item.email || 'sin correo')}</span>`,
                        badgesHtml: `<span class="mono-tag">[${escapeHtmlBasic(item.status.toUpperCase())}]</span>${item.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(item.dateStr)}</span>` : ''}`,
                        summaryText: `Webhook: ${whSummary}`,
                        detailEntries: [
                            { label: 'Contacto', value: item.contactName },
                            { label: 'Correo', value: item.email || 'sin correo' },
                            { label: 'Categoría', value: item.categoryName },
                            { label: 'Estado envío', value: item.status.toUpperCase() },
                            { label: 'Fecha envío', value: item.dateStr || 'Sin fecha' }
                        ],
                        webhooksList: item.webhookEvents,
                        errorText: item.error
                    });
                }).join('');

                const card = document.createElement('div');
                card.className = `scd-group-card ${isGroupOpen ? 'is-open' : ''}`;
                card.style.flexShrink = '0';
                card.innerHTML = `
                    <button type="button" class="scd-group-head" data-scd-toggle-group="${escapeHtmlBasic(gKey)}">
                        <div class="scd-group-title-wrap">
                            <span class="color-dot" style="--accent-color:${escapeHtmlBasic(catGroup.categoryColor)};"></span>
                            <strong class="scd-group-title">${escapeHtmlBasic(catGroup.categoryName)}</strong>
                            <span class="mono-tag">Efectividad: ${ratePct}%</span>
                        </div>
                        <div class="scd-group-meta">
                            <span class="mono-tag">${catGroup.items.length} registros</span>
                            <span class="mono-tag">${catGroup.sent} enviados</span>
                            <span class="mono-tag">${catGroup.failed} fallidos</span>
                            <span class="sched-wh-chevron"><i class="fa-solid ${isGroupOpen ? 'fa-chevron-up' : 'fa-chevron-down'}"></i></span>
                        </div>
                    </button>
                    <div class="scd-group-body ${listLayoutClass}" style="display:${isGroupOpen ? (state.layoutMode === 'grid' ? 'grid' : 'flex') : 'none'};max-height:60vh;overflow-y:auto;overscroll-behavior:contain;">${itemsHtml}</div>
                `;
                bodyScroll.appendChild(card);
            });
            bindRowAndGroupEvents(groupKeys, rowKeys);
            return;
        }

        if (state.tab === 'contact') {
            grouped.byContact.forEach(cGroup => {
                const gKey = `con_${cGroup.key}`;
                groupKeys.push(gKey);
                const isGroupOpen = state.openGroups.has(gKey);
                const lastEv = cGroup.events[cGroup.events.length - 1] || {};
                const lastStatus = String(lastEv.status || 'sent').toUpperCase();

                const eventsHtml = cGroup.events.map((evItem, idx) => {
                    const rKey = `con_row_${cGroup.key}_${idx}`;
                    rowKeys.push(rKey);
                    return renderCollapsibleItem({
                        rowKey: rKey,
                        titleHtml: `<strong>Envío #${idx + 1}</strong> · <span class="mono-tag">[${escapeHtmlBasic(evItem.status.toUpperCase())}]</span>`,
                        badgesHtml: evItem.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(evItem.dateStr)}</span>` : '',
                        summaryText: evItem.error ? `Error: ${evItem.error}` : `Categoría: ${evItem.categoryName} · Webhooks: ${evItem.webhookEvents.length}`,
                        detailEntries: [
                            { label: 'Contacto', value: cGroup.contactName },
                            { label: 'Correo', value: cGroup.email || 'sin correo' },
                            { label: 'Categoría', value: evItem.categoryName },
                            { label: 'Estado', value: evItem.status.toUpperCase() },
                            { label: 'Fecha', value: evItem.dateStr || 'Sin fecha' }
                        ],
                        webhooksList: evItem.webhookEvents,
                        errorText: evItem.error
                    });
                }).join('');

                const card = document.createElement('div');
                card.className = `scd-group-card ${isGroupOpen ? 'is-open' : ''}`;
                card.style.flexShrink = '0';
                card.innerHTML = `
                    <button type="button" class="scd-group-head" data-scd-toggle-group="${escapeHtmlBasic(gKey)}">
                        <div class="scd-group-title-wrap">
                            <strong class="scd-group-title">${escapeHtmlBasic(cGroup.contactName)}</strong>
                            <span class="mono-tag">${escapeHtmlBasic(cGroup.email || 'sin correo')}</span>
                            <span class="mono-tag">${escapeHtmlBasic(cGroup.categoryName)}</span>
                        </div>
                        <div class="scd-group-meta">
                            <span class="badge-gold">${escapeHtmlBasic(lastStatus)}</span>
                            <span class="mono-tag">${cGroup.events.length} envíos</span>
                            <span class="mono-tag">${cGroup.webhookEvents.length} webhooks</span>
                            <span class="sched-wh-chevron"><i class="fa-solid ${isGroupOpen ? 'fa-chevron-up' : 'fa-chevron-down'}"></i></span>
                        </div>
                    </button>
                    <div class="scd-group-body ${listLayoutClass}" style="display:${isGroupOpen ? (state.layoutMode === 'grid' ? 'grid' : 'flex') : 'none'};max-height:60vh;overflow-y:auto;overscroll-behavior:contain;">${eventsHtml}</div>
                `;
                bodyScroll.appendChild(card);
            });
            bindRowAndGroupEvents(groupKeys, rowKeys);
            return;
        }

        const streamWrap = document.createElement('div');
        streamWrap.className = listLayoutClass;
        streamWrap.innerHTML = grouped.filtered.map(item => {
            const rKey = `str_${item.index}_${item.email}`;
            rowKeys.push(rKey);
            const whSummary = item.webhookEvents.length
                ? item.webhookEvents.map(w => `${w.eventType || 'event'}${w.dateIso ? ` (${formatTijuanaLogTimestamp(w.dateIso)})` : ''}`).join(' · ')
                : 'Sin eventos webhook asociados';
            return renderCollapsibleItem({
                rowKey: rKey,
                titleHtml: `<span class="mono-tag">#${item.index}</span> <strong>${escapeHtmlBasic(item.contactName)}</strong> <span class="mono-tag">${escapeHtmlBasic(item.email || 'sin correo')}</span>`,
                badgesHtml: `<span class="mono-tag">${escapeHtmlBasic(item.categoryName)}</span><span class="mono-tag">[${escapeHtmlBasic(item.status.toUpperCase())}]</span>${item.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(item.dateStr)}</span>` : ''}`,
                summaryText: whSummary,
                detailEntries: [
                    { label: 'Registro', value: `#${item.index}` },
                    { label: 'Contacto', value: item.contactName },
                    { label: 'Correo', value: item.email || 'sin correo' },
                    { label: 'Categoría', value: item.categoryName },
                    { label: 'Estado', value: item.status.toUpperCase() },
                    { label: 'Fecha', value: item.dateStr || 'Sin fecha' }
                ],
                webhooksList: item.webhookEvents,
                errorText: item.error
            });
        }).join('');
        bodyScroll.appendChild(streamWrap);
        bindRowAndGroupEvents(groupKeys, rowKeys);
    }

    controlsWrap.querySelectorAll('[data-scd-layout]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.layoutMode = btn.dataset.scdLayout;
            controlsWrap.querySelectorAll('[data-scd-layout]').forEach(b => b.classList.toggle('active-mode', b === btn));
            renderBody();
        });
    });

    controlsWrap.querySelector('[data-scd-toggle-all="open"]')?.addEventListener('click', () => {
        const gKeys = JSON.parse(bodyScroll.dataset.groupKeys || '[]');
        const rKeys = JSON.parse(bodyScroll.dataset.rowKeys || '[]');
        gKeys.forEach(k => state.openGroups.add(k));
        rKeys.forEach(k => state.openRows.add(k));
        renderBody();
    });

    controlsWrap.querySelector('[data-scd-toggle-all="close"]')?.addEventListener('click', () => {
        state.openGroups.clear();
        state.openRows.clear();
        renderBody();
    });

    controlsWrap.querySelector('[data-scd-status]')?.addEventListener('change', ev => {
        state.statusFilter = ev.target.value;
        renderBody();
    });

    controlsWrap.querySelector('[data-scd-log-type]')?.addEventListener('change', ev => {
        state.logTypeFilter = ev.target.value;
        renderBody();
    });

    controlsWrap.querySelector('.scd-search-input')?.addEventListener('input', ev => {
        state.query = ev.target.value || '';
        renderBody();
    });

    syncTabStyles();
    syncToolbarVisibility();
    renderBody();

    dialog.appendChild(hero);
    dialog.appendChild(toolbar);
    dialog.appendChild(bodyScroll);
    overlay.appendChild(dialog);

    overlay.addEventListener('click', ev => {
        if (ev.target === overlay) closeSentCampaignDetailModal();
    });

    document.body.appendChild(overlay);
}

function resolveButtonLabelFromCampaignHtml(htmlContent = '', linkUrl = '') {
    const target = String(linkUrl || '').trim();
    const html = String(htmlContent || '');
    if (!target || !html) return '';

    const escapedTarget = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const anchorRegex = new RegExp(`<a\\b[^>]*href=["']${escapedTarget}["'][^>]*>([\\s\\S]*?)<\\/a>`, 'i');
    const match = html.match(anchorRegex);
    if (!match) return '';

    const inner = match[1] || '';
    const altMatch = inner.match(/\balt=["']([^"']+)["']/i);
    if (altMatch && altMatch[1].trim()) return altMatch[1].trim();

    const textOnly = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return textOnly;
}

function getLogsScheduleSnapshot(options = {}) {
    const opts = options || {};
    const includeDeleted = Boolean(opts.includeDeleted);
    const onlyDeleted = Boolean(opts.onlyDeleted);
    const activeRaw = Array.isArray(APP_STATE.records?.schedules) ? APP_STATE.records.schedules : [];
    const deletedRaw = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : (Array.isArray(APP_STATE.deletedSchedules) ? APP_STATE.deletedSchedules : []);
    const activeIds = new Set(
        activeRaw.map(s => String(s.originalScheduleId || s._id || '').trim()).filter(Boolean)
    );

    const mapItem = (sch, isDeleted) => ({
        _id: sch._id || sch.originalScheduleId || '',
        originalScheduleId: sch.originalScheduleId || '',
        name: sch.name || sch.Name || sch.scheduleName || '',
        campaignId: sch.campaignId || sch['Campaign ID'] || '',
        categoryIds: sch.categoryIds ?? sch['Category IDs'] ?? '[]',
        status: sch.status || sch.Status || '',
        scheduledAt: sch.scheduledAt || sch['Scheduled At'] || sch._createdDate || '',
        deletedAt: sch.deletedAt || '',
        _updatedDate: sch._updatedDate || '',
        sentLogs: sch.sentLogs ?? sch['Sent Logs'] ?? '[]',
        __isDeleted: isDeleted
    });

    const out = [];
    if (!onlyDeleted) {
        for (let i = 0; i < activeRaw.length; i++) {
            const s = activeRaw[i];
            if (s) out.push(mapItem(s, false));
        }
    }
    if (includeDeleted || onlyDeleted) {
        for (let i = 0; i < deletedRaw.length; i++) {
            const d = deletedRaw[i];
            if (!d) continue;
            if (opts.skipActiveOverlap === true) {
                const key = String(d.originalScheduleId || d._id || '').trim();
                if (key && activeIds.has(key)) continue;
            }
            out.push(mapItem(d, true));
        }
    }
    return out;
}

function resolveWebhookLogInfo(entry = {}, rawMsg = '') {
    const text = String(rawMsg || '');
    const allSchedules = getLogsScheduleSnapshot({ includeDeleted: true });
    const deletedSchedules = allSchedules.filter(s => s && s.__isDeleted);
    const schedules = allSchedules.filter(s => s && !s.__isDeleted);
    const campaigns = APP_STATE.records.campaigns || [];
    const contacts = APP_STATE.records.contacts || [];
    const whEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [];
    const campById = new Map(campaigns.map(c => [String(c._id || ''), c]));
    const delById = new Map();
    deletedSchedules.forEach(d => {
        if (!d) return;
        if (d.originalScheduleId) delById.set(String(d.originalScheduleId), d);
        if (d._id) delById.set(String(d._id), d);
    });
    const schById = new Map(schedules.map(s => [String(s._id || ''), s]));
    const contactByEmail = new Map(contacts.map(c => [String(c.email || '').trim().toLowerCase(), c]));

    const prefixMatch = text.match(/^webHook:\s*(.+?)\s*-\s*(.+?):\s*(.+)$/i);
    const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const legacyEventMatch = text.match(/\|\s*([a-zA-Z0-9_.-]+)\s*->\s*([^\s|]+@[^\s|]+)/);

    const payloadJsonMatch = text.match(/(\{[\s\S]*\})\s*$/);
    let inlinePayload = null;
    if (payloadJsonMatch) {
        try {
            inlinePayload = JSON.parse(payloadJsonMatch[1]);
        } catch (e) {
            inlinePayload = null;
        }
    }

    const extractedEmail = String(
        (emailMatch && emailMatch[1]) ||
        (legacyEventMatch && legacyEventMatch[2]) ||
        entry.email ||
        ''
    ).trim();
    const emailLower = extractedEmail.toLowerCase();
    const contact = emailLower ? contactByEmail.get(emailLower) : null;
    const contactName = String(
        (contact && contact.name) ||
        (text.match(/El contacto:\s*([^(]+)/i) || [])[1] ||
        (emailLower ? emailLower.split('@')[0] : 'Sin nombre')
    ).trim();

    const findByEmail = list => list.find(s => {
        const sent = parseCampaignRecipientLogs(s.sentLogs);
        return sent.some(l => String((l && l.email) || '').trim().toLowerCase() === emailLower);
    }) || null;

    let matchedSch = null;
    if (entry.scheduleId) {
        matchedSch = delById.get(String(entry.scheduleId)) || schById.get(String(entry.scheduleId)) || null;
    }
    if (!matchedSch && emailLower) {
        matchedSch = findByEmail(deletedSchedules) || findByEmail(schedules);
    }

    let matchedCamp = matchedSch && matchedSch.campaignId && campById.has(String(matchedSch.campaignId))
        ? campById.get(String(matchedSch.campaignId))
        : null;
    if (!matchedCamp) {
        const subjMatch = text.match(/subj="([^"]+)"/i);
        if (subjMatch) {
            matchedCamp = campaigns.find(c => String(c.title || '').trim().toLowerCase() === subjMatch[1].trim().toLowerCase()) || null;
        }
    }

    const rawPrefixSch = prefixMatch ? String(prefixMatch[1] || '').trim() : '';
    const schRecordName = String((matchedSch && (matchedSch.name || matchedSch.Name || matchedSch.scheduleName)) || '').trim();
    const scheduleName = (
        schRecordName ||
        (rawPrefixSch && !/^schedule\s+/i.test(rawPrefixSch) ? rawPrefixSch : '') ||
        'Sin schedule'
    ).trim();
    const campaignName = String(
        (prefixMatch && prefixMatch[2]) ||
        (matchedCamp && matchedCamp.title) ||
        'Sin campaña'
    ).trim();

    if (!matchedCamp && campaignName && campaignName !== 'Sin campaña') {
        matchedCamp = campaigns.find(c => String(c.title || '').trim().toLowerCase() === campaignName.toLowerCase()) || null;
    }

    let actionPhrase = '';
    let rawEventType = '';
    if (prefixMatch) {
        actionPhrase = prefixMatch[3].trim();
    } else if (legacyEventMatch) {
        rawEventType = String(legacyEventMatch[1]).toLowerCase();
        let verb = `registró el evento (${rawEventType})`;
        if (rawEventType.includes('open')) verb = 'ha abierto la campaña';
        else if (rawEventType.includes('click')) verb = 'hizo clic en un enlace de la campaña';
        else if (rawEventType.includes('deliver')) verb = 'recibió la campaña';
        else if (rawEventType.includes('bounce') || rawEventType.includes('block')) verb = 'tuvo un rebote o bloqueo';
        else if (rawEventType.includes('unsub')) verb = 'se dio de baja';
        else if (rawEventType.includes('spam')) verb = 'marcó la campaña como spam';
        const who = extractedEmail ? `El contacto: ${contactName} (${extractedEmail})` : `El contacto: ${contactName}`;
        actionPhrase = `${who} ${verb}.`;
    } else {
        const stripped = text.replace(/^Eventos Brevo procesados:\s*\d+\s*\(duplicados omitidos:\s*\d+\)\s*\|?\s*/i, '').trim();
        actionPhrase = stripped || 'evento de webhook registrado.';
    }

    const logMs = new Date(entry.timestamp || entry.dateIso || entry.date || entry._createdDate || 0).getTime();
    const matchingRawEvents = whEvents.filter(ev => {
        if (!ev) return false;
        const evEmail = String(ev.email || '').trim().toLowerCase();
        if (emailLower && evEmail && evEmail === emailLower) {
            if (!Number.isFinite(logMs) || !logMs) return true;
            const evMs = ev.dateIso ? new Date(ev.dateIso).getTime() : (Number(ev.ts || 0) * 1000);
            return !evMs || Math.abs(evMs - logMs) <= 60000;
        }
        return false;
    });

    const campHtml = String((matchedCamp && matchedCamp.htmlContent) || '');
    const msgAltMatch = text.match(/bot[oó]n de:\s*"([^"]+)"/i);
    const msgAlt = msgAltMatch && msgAltMatch[1] ? msgAltMatch[1].trim() : '';

    const normalizeUrl = u => {
        try {
            const parsed = new URL(String(u || '').trim());
            return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '').toLowerCase();
        } catch (e) {
            return String(u || '').trim().split('?')[0].replace(/\/+$/, '').toLowerCase();
        }
    };

    const extractAltFromHtml = (html, link) => {
        if (!html) return '';
        const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => {
            const hrefM = String(m[1] || '').match(/\bhref=["']([^"']+)["']/i);
            const altM = String(m[2] || '').match(/\balt=["']([^"']+)["']/i);
            const textOnly = String(m[2] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            const rawAlt = altM && altM[1] ? altM[1].trim() : '';
            const label = (rawAlt && rawAlt.toLowerCase() !== 'imagen') ? rawAlt : (textOnly || rawAlt);
            return {
                href: hrefM && hrefM[1] ? hrefM[1].trim() : '',
                label
            };
        }).filter(a => a.label);

        if (link) {
            const cleanLink = String(link).trim();
            const exact = anchors.find(a => a.href === cleanLink);
            if (exact) return exact.label;
            const normTarget = normalizeUrl(cleanLink);
            const byNorm = anchors.find(a => a.href && normalizeUrl(a.href) === normTarget);
            if (byNorm) return byNorm.label;
        }
        const nonGeneric = anchors.find(a => a.label.toLowerCase() !== 'imagen');
        return (nonGeneric && nonGeneric.label) || (anchors[0] && anchors[0].label) || '';
    };

    const fallbackCampaignAlt = extractAltFromHtml(campHtml, '');

    const parsedPayloads = matchingRawEvents.length
        ? matchingRawEvents.map(ev => {
            let rawObj = ev;
            if (ev && typeof ev.rawPayload === 'string' && ev.rawPayload.trim()) {
                try {
                    rawObj = JSON.parse(ev.rawPayload);
                } catch (e) {
                    rawObj = ev;
                }
            }
            const evTypeLower = String(ev.eventType || rawObj.event || '').toLowerCase();
            const isClick = evTypeLower.includes('click');
            const linkVal = ev.link || rawObj.link || '';
            let altVal = '';
            if (isClick) {
                const resolvedByFn = linkVal ? resolveButtonLabelFromCampaignHtml(campHtml, linkVal) : '';
                const resolvedByHtml = extractAltFromHtml(campHtml, linkVal);
                const savedAlt = ev.alt || rawObj.alt || rawObj.buttonAlt || rawObj.button_alt || '';
                const candidateAlt = savedAlt || resolvedByFn || resolvedByHtml || fallbackCampaignAlt;
                altVal = String(candidateAlt || '').trim().toLowerCase() === 'imagen'
                    ? (resolvedByHtml || fallbackCampaignAlt || 'Imagen')
                    : String(candidateAlt || '').trim();
            }
            return {
                eventType: ev.eventType || rawObj.event || '',
                email: ev.email || rawObj.email || '',
                subject: ev.subject || rawObj.subject || '',
                messageId: ev.messageId || rawObj['message-id'] || '',
                link: linkVal,
                alt: altVal,
                reason: ev.reason || rawObj.reason || '',
                ip: ev.ip || rawObj.ip || '',
                userAgent: ev.userAgent || rawObj['user-agent'] || '',
                dateIso: ev.dateIso || ev.date || '',
                rawWebhook: rawObj
            };
        })
        : (inlinePayload ? [{
            eventType: inlinePayload.eventType || inlinePayload.event || '',
            email: inlinePayload.email || extractedEmail,
            subject: inlinePayload.subject || '',
            messageId: inlinePayload.messageId || inlinePayload['message-id'] || '',
            link: inlinePayload.link || '',
            alt: '',
            reason: inlinePayload.reason || '',
            ip: inlinePayload.ip || '',
            userAgent: inlinePayload.userAgent || inlinePayload['user-agent'] || '',
            dateIso: inlinePayload.dateIso || inlinePayload.date || '',
            rawWebhook: inlinePayload
        }] : []);

    const firstClick = parsedPayloads.find(p => String(p.eventType || '').toLowerCase().includes('click'));
    const firstClickAlt = (firstClick && firstClick.alt) || (msgAlt && msgAlt.toLowerCase() !== 'imagen' ? msgAlt : '') || fallbackCampaignAlt;

    if (firstClickAlt) {
        if (actionPhrase.includes('hizo clic en un enlace de la campaña')) {
            actionPhrase = actionPhrase.replace('hizo clic en un enlace de la campaña', `hizo clic en el botón de: "${firstClickAlt}"`);
        } else if (/bot[oó]n de:\s*"imagen"/i.test(actionPhrase) && firstClickAlt.toLowerCase() !== 'imagen') {
            actionPhrase = actionPhrase.replace(/bot[oó]n de:\s*"imagen"/i, `botón de: "${firstClickAlt}"`);
        }
    }

    actionPhrase = actionPhrase.replace(/("\.)+/g, '"').replace(/\.\.+/g, '.');

    const summary = `webHook: ${scheduleName} - ${campaignName}: ${actionPhrase}`;

    const detailLines = [
        `Schedule: ${scheduleName}`,
        `Campaña: ${campaignName}`,
        `Contacto: ${contactName}${extractedEmail ? ` (${extractedEmail})` : ''}`,
        `Resumen: ${actionPhrase}`
    ];
    if (parsedPayloads.length) {
        parsedPayloads.forEach((p, idx) => {
            detailLines.push(`Evento #${idx + 1}: ${p.eventType || 'evento'}${p.alt ? ` | Alt: ${p.alt}` : ''}${p.link ? ` | Link: ${p.link}` : ''}${p.reason ? ` | Motivo: ${p.reason}` : ''}${p.ip ? ` | IP: ${p.ip}` : ''}`);
        });
        detailLines.push(`Raw webhook:\n${JSON.stringify(parsedPayloads.length === 1 ? parsedPayloads[0].rawWebhook : parsedPayloads.map(x => x.rawWebhook), null, 2)}`);
    } else {
        detailLines.push(`Raw webhook:\n${text}`);
    }

    return {
        summary,
        detailText: detailLines.join('\n')
    };
}

function formatWebhookSummaryHtml(summaryText = '') {
    const raw = String(summaryText || '');
    const match = raw.match(/^(webHook|cronjob|cronJob|cron_job|webhook)\s*:\s*([^-\n]+?)\s*-\s*([^:\n]+?)\s*:\s*(.+)$/i);
    if (!match) {
        return `<span class="log-tok-plain">${escapeHtmlBasic(raw)}</span>`;
    }
    const prefix = match[1];
    const scheduleVal = match[2].trim();
    const campaignVal = match[3].trim();
    const restText = match[4];

    const contactMatch = restText.match(/^(El contacto:\s*)([^(]+?)(\s*\([^)]+\))(.*)$/i);
    const bodyHtml = contactMatch
        ? `<span class="log-tok-plain">${escapeHtmlBasic(contactMatch[1])}</span><span class="log-tok-var">${escapeHtmlBasic(contactMatch[2].trim())}</span><span class="log-tok-var">${escapeHtmlBasic(contactMatch[3])}</span><span class="log-tok-plain">${escapeHtmlBasic(contactMatch[4])}</span>`
        : `<span class="log-tok-plain">${escapeHtmlBasic(restText)}</span>`;

    return [
        `<span class="log-tok-key">${escapeHtmlBasic(prefix)}:</span>`,
        `<span class="log-tok-plain"> </span>`,
        `<span class="log-tok-var">${escapeHtmlBasic(scheduleVal)}</span>`,
        `<span class="log-tok-plain"> - </span>`,
        `<span class="log-tok-var">${escapeHtmlBasic(campaignVal)}</span>`,
        `<span class="log-tok-plain">: </span>`,
        bodyHtml
    ].join('');
}

function formatLogDetailHtml(detailText = '') {
    const lines = String(detailText || '').split('\n');
    return lines.map(line => {
        if (!line.trim()) return '<span class="log-tok-plain"></span>';
        const colonIdx = line.indexOf(':');
        if (colonIdx > 0 && colonIdx < 48 && !line.trim().startsWith('{') && !line.trim().startsWith('[') && !line.trim().startsWith('"')) {
            const label = line.slice(0, colonIdx + 1);
            const after = line.slice(colonIdx + 1);
            return `<span class="log-tok-key">${escapeHtmlBasic(label)}</span><span class="log-tok-plain">${escapeHtmlBasic(after)}</span>`;
        }
        return `<span class="log-tok-plain">${escapeHtmlBasic(line)}</span>`;
    }).join('\n');
}

function resolveScheduleWebhooksData(entry = {}) {
    const schId = String(entry.scheduleId || '').trim();
    const schName = String(entry.scheduleName || entry.campaignTitle || 'Schedule').trim();
    const campName = String(entry.campaignName || '').trim();
    const schedules = getLogsScheduleSnapshot({ includeDeleted: true });
    const matchedSch = schId ? schedules.find(s => String(s._id || s.originalScheduleId || '') === schId) : null;
    const recipients = parseCampaignRecipientLogs(entry.recipientLogs || (matchedSch && matchedSch.sentLogs) || []);
    const recipientEmails = new Set(
        recipients.map(r => String((r && r.email) || '').trim().toLowerCase()).filter(Boolean)
    );
    const contacts = APP_STATE.records.contacts || [];
    const contactByEmail = new Map(contacts.map(c => [String(c.email || '').trim().toLowerCase(), c]));
    const rawEvents = typeof deduplicateWebhookEvents === 'function'
        ? deduplicateWebhookEvents(APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [])
        : (Array.isArray(APP_STATE.records.webhookEvents || APP_STATE.webhookEvents) ? (APP_STATE.records.webhookEvents || APP_STATE.webhookEvents) : []);

    const directEvents = Array.isArray(entry.webhookEvents) ? entry.webhookEvents : [];
    const mergedEvents = [];
    const seen = new Set();

    [...directEvents, ...rawEvents].forEach((ev, idx) => {
        if (!ev || typeof ev !== 'object') return;
        const em = String(ev.email || '').trim().toLowerCase();
        const evSch = String(ev.scheduleId || '').trim();
        const belongsToSch = (schId && evSch === schId) || (em && recipientEmails.has(em));
        if (!belongsToSch && directEvents.indexOf(ev) === -1) return;
        const key = String(ev._id || ev.messageId || `${em}_${ev.eventType || ''}_${ev.dateIso || ev.ts || idx}`);
        if (seen.has(key)) return;
        seen.add(key);
        const cObj = em ? contactByEmail.get(em) : null;
        mergedEvents.push({
            id: key,
            eventType: String(ev.eventType || 'event').toLowerCase(),
            email: ev.email || '',
            contactName: (cObj && cObj.name) || ev.contactName || (em ? em.split('@')[0] : 'Contacto'),
            subject: ev.subject || campName || '',
            link: ev.link || '',
            reason: ev.reason || '',
            ip: ev.ip || '',
            userAgent: ev.userAgent || '',
            dateStr: ev.dateIso ? formatTijuanaLogTimestamp(ev.dateIso) : (ev.ts ? formatTijuanaLogTimestamp(Number(ev.ts) * 1000) : ''),
            raw: ev.rawPayload || ev
        });
    });

    const byType = new Map();
    mergedEvents.forEach(ev => {
        const t = ev.eventType || 'event';
        if (!byType.has(t)) byType.set(t, []);
        byType.get(t).push(ev);
    });

    const byContact = new Map();
    mergedEvents.forEach(ev => {
        const k = (ev.email || ev.contactName || 'contacto').toLowerCase();
        if (!byContact.has(k)) {
            byContact.set(k, {
                key: k,
                contactName: ev.contactName,
                email: ev.email,
                events: []
            });
        }
        byContact.get(k).events.push(ev);
    });

    return {
        scheduleId: schId,
        scheduleName: schName,
        campaignName: campName,
        recipientsCount: recipients.length,
        events: mergedEvents,
        byType: Array.from(byType.entries()),
        byContact: Array.from(byContact.values())
    };
}

function renderScheduleWebhooksDrawer(entry = {}) {
    const existing = document.getElementById('scheduleWebhooksModal');
    if (existing) existing.remove();

    const data = resolveScheduleWebhooksData(entry);
    const visual = getCampaignVisualMeta({ ...entry, campaignTitle: data.campaignName || data.scheduleName });
    const state = { groupBy: 'type', query: '', openIds: new Set(data.events.slice(0, 2).map(e => e.id)) };

    const overlay = document.createElement('div');
    overlay.id = 'scheduleWebhooksModal';
    overlay.className = 'sched-wh-overlay';

    const dialog = document.createElement('div');
    dialog.className = 'grid-panel sched-wh-dialog';
    dialog.style.setProperty('--accent-color', visual.accent);

    const header = document.createElement('div');
    header.className = 'sched-wh-header';
    header.innerHTML = `
        <div class="sched-wh-title-group">
            <div class="sched-wh-badges">
                <span class="company-dot" style="--company-color:${escapeHtmlBasic(visual.comp.color)};"></span>
                <span class="badge-teal">WEBHOOKS DEL SCHEDULE</span>
                <span class="mono-tag">${escapeHtmlBasic(visual.comp.label)}</span>
            </div>
            <h3 class="display-title sched-wh-title">${escapeHtmlBasic(data.scheduleName)}</h3>
            <div class="sched-wh-kpis">
                <span class="mono-tag">Eventos: ${data.events.length}</span>
                <span class="mono-tag">Contactos: ${data.byContact.length}</span>
                <span class="mono-tag">Destinatarios: ${data.recipientsCount}</span>
                ${data.campaignName ? `<span class="mono-tag">Campaña: ${escapeHtmlBasic(data.campaignName)}</span>` : ''}
            </div>
        </div>
        <div class="action-row">
            <button type="button" class="btn-teal btn-sm" data-open-full-detail="true">
                <i class="fa-solid fa-table-list"></i>
                <span>Detalle envío</span>
            </button>
            <button type="button" class="timeline-mini-icon sched-wh-close-btn" aria-label="Cerrar">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `;

    const controls = document.createElement('div');
    controls.className = 'sched-wh-toolbar';
    controls.innerHTML = `
        <div class="segmented-switch" role="group">
            <button type="button" class="seg-btn active-mode" data-wh-group="type" title="Agrupar por tipo de evento">
                <i class="fa-solid fa-bolt"></i>
            </button>
            <button type="button" class="seg-btn" data-wh-group="contact" title="Agrupar por contacto">
                <i class="fa-solid fa-user"></i>
            </button>
        </div>
        <button type="button" class="btn-teal btn-sm" data-wh-expand="all"><span>Expandir todo</span></button>
        <button type="button" class="btn-teal btn-sm" data-wh-expand="none"><span>Colapsar todo</span></button>
        <input type="search" class="grid-input sched-wh-search" placeholder="Filtrar evento, correo, enlace o motivo..." />
    `;

    const body = document.createElement('div');
    body.className = 'sched-wh-body';

    const renderEventCard = ev => {
        const isOpen = state.openIds.has(ev.id);
        const rawJson = typeof ev.raw === 'string' ? ev.raw : JSON.stringify(ev.raw, null, 2);
        return `
            <div class="sched-wh-item ${isOpen ? 'is-open' : ''}" data-wh-id="${escapeHtmlBasic(ev.id)}">
                <button type="button" class="sched-wh-item-head" data-wh-toggle="${escapeHtmlBasic(ev.id)}">
                    <div class="sched-wh-item-main">
                        <span class="badge-gold">${escapeHtmlBasic(ev.eventType.toUpperCase())}</span>
                        <strong class="sched-wh-contact">${escapeHtmlBasic(ev.contactName)}</strong>
                        <span class="mono-tag">${escapeHtmlBasic(ev.email || 'sin correo')}</span>
                    </div>
                    <div class="sched-wh-item-meta">
                        ${ev.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(ev.dateStr)}</span>` : ''}
                        <span class="sched-wh-chevron"><i class="fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'}"></i></span>
                    </div>
                </button>
                <div class="sched-wh-item-collapse" style="display:${isOpen ? 'block' : 'none'};">
                    <div class="sched-wh-kv-grid">
                        <div><span class="log-tok-key">Evento:</span> <span class="log-tok-var">${escapeHtmlBasic(ev.eventType)}</span></div>
                        <div><span class="log-tok-key">Contacto:</span> <span class="log-tok-var">${escapeHtmlBasic(ev.contactName)} (${escapeHtmlBasic(ev.email || '-')})</span></div>
                        ${ev.subject ? `<div><span class="log-tok-key">Asunto:</span> <span class="log-tok-plain">${escapeHtmlBasic(ev.subject)}</span></div>` : ''}
                        ${ev.link ? `<div><span class="log-tok-key">Enlace:</span> <span class="log-tok-var">${escapeHtmlBasic(ev.link)}</span></div>` : ''}
                        ${ev.reason ? `<div><span class="log-tok-key">Motivo:</span> <span class="log-tok-plain">${escapeHtmlBasic(ev.reason)}</span></div>` : ''}
                        ${ev.ip ? `<div><span class="log-tok-key">IP:</span> <span class="log-tok-plain">${escapeHtmlBasic(ev.ip)}</span></div>` : ''}
                    </div>
                    <pre class="sched-wh-raw">${escapeHtmlBasic(rawJson)}</pre>
                </div>
            </div>
        `;
    };

    const paintBody = () => {
        const q = state.query.trim().toLowerCase();
        const matches = data.events.filter(ev => {
            if (!q) return true;
            return (
                ev.eventType.toLowerCase().includes(q) ||
                ev.contactName.toLowerCase().includes(q) ||
                ev.email.toLowerCase().includes(q) ||
                ev.link.toLowerCase().includes(q) ||
                ev.reason.toLowerCase().includes(q) ||
                ev.subject.toLowerCase().includes(q)
            );
        });

        if (!matches.length) {
            body.innerHTML = '<div class="contacts-empty-state"><span class="mono-tag">Sin webhooks registrados para este schedule</span></div>';
            return;
        }

        if (state.groupBy === 'contact') {
            const grouped = new Map();
            matches.forEach(ev => {
                const k = (ev.email || ev.contactName).toLowerCase();
                if (!grouped.has(k)) grouped.set(k, { title: ev.contactName, sub: ev.email, items: [] });
                grouped.get(k).items.push(ev);
            });
            body.innerHTML = Array.from(grouped.values()).map(g => `
                <details class="sched-wh-group" open>
                    <summary class="sched-wh-group-summary">
                        <span class="sched-wh-group-title">${escapeHtmlBasic(g.title)} <span class="mono-tag">${escapeHtmlBasic(g.sub)}</span></span>
                        <span class="mono-tag">${g.items.length} eventos</span>
                    </summary>
                    <div class="sched-wh-group-list">${g.items.map(renderEventCard).join('')}</div>
                </details>
            `).join('');
        } else {
            const grouped = new Map();
            matches.forEach(ev => {
                const k = ev.eventType || 'event';
                if (!grouped.has(k)) grouped.set(k, []);
                grouped.get(k).push(ev);
            });
            body.innerHTML = Array.from(grouped.entries()).map(([typeName, items]) => `
                <details class="sched-wh-group" open>
                    <summary class="sched-wh-group-summary">
                        <span class="sched-wh-group-title"><span class="log-tok-key">${escapeHtmlBasic(typeName.toUpperCase())}</span></span>
                        <span class="mono-tag">${items.length} eventos</span>
                    </summary>
                    <div class="sched-wh-group-list">${items.map(renderEventCard).join('')}</div>
                </details>
            `).join('');
        }

        body.querySelectorAll('[data-wh-toggle]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.whToggle;
                if (state.openIds.has(id)) state.openIds.delete(id);
                else state.openIds.add(id);
                paintBody();
            });
        });
    };

    header.querySelector('.sched-wh-close-btn')?.addEventListener('click', () => overlay.remove());
    header.querySelector('[data-open-full-detail]')?.addEventListener('click', () => {
        overlay.remove();
        renderSentCampaignDetailModal({ ...entry, campaignTitle: data.campaignName || data.scheduleName });
    });

    controls.querySelectorAll('[data-wh-group]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.groupBy = btn.dataset.whGroup;
            controls.querySelectorAll('[data-wh-group]').forEach(b => b.classList.toggle('active-mode', b === btn));
            paintBody();
        });
    });

    controls.querySelector('[data-wh-expand="all"]')?.addEventListener('click', () => {
        data.events.forEach(ev => state.openIds.add(ev.id));
        paintBody();
    });

    controls.querySelector('[data-wh-expand="none"]')?.addEventListener('click', () => {
        state.openIds.clear();
        paintBody();
    });

    controls.querySelector('.sched-wh-search')?.addEventListener('input', ev => {
        state.query = ev.target.value || '';
        paintBody();
    });

    overlay.addEventListener('click', ev => {
        if (ev.target === overlay) overlay.remove();
    });

    paintBody();
    dialog.appendChild(header);
    dialog.appendChild(controls);
    dialog.appendChild(body);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
}

function renderSentCampaignLogs({
    containerId = 'wixCampaignLogsContainer',
    badgeId = 'wixCampaignLogsCountBadge',
    logsList = APP_STATE.wixCampaignLogs || [],
    campaignsList = APP_STATE.records.campaigns || [],
    statusFilter = APP_STATE.wixCampaignStatusFilter || 'all',
    searchQuery = APP_STATE.wixLogSearchQuery || ''
} = {}) {
    ensureWixCampaignLogsFilters();
    const container = document.getElementById(containerId);
    const badge = document.getElementById(badgeId);
    if (!container || !badge) return;

    const normalizedStatus = String(statusFilter || 'all').toLowerCase();
    const companyFilter = String(APP_STATE.wixCampaignCompanyFilter || 'all').toLowerCase();
    const typeFilter = String(APP_STATE.wixCampaignTypeFilter || 'all').toLowerCase();
    const combinedQuery = `${String(searchQuery || '')} ${String(APP_STATE.wixCampaignSearchQuery || '')}`.trim().toLowerCase();

    const activeCampaignIds = new Set(
        (campaignsList || []).map(c => String(c._id || '').trim()).filter(Boolean)
    );
    const allSchedules = getLogsScheduleSnapshot({ includeDeleted: true });
    const schedulesList = allSchedules.length ? allSchedules : (APP_STATE.records.schedules || []);
    const rawDeleted = allSchedules.length
        ? allSchedules.filter(s => s && s.__isDeleted)
        : (Array.isArray(APP_STATE.DeletedSchedules)
            ? APP_STATE.DeletedSchedules
            : Array.isArray(APP_STATE.deletedSchedules)
                ? APP_STATE.deletedSchedules
                : []);
    const schNameById = new Map();
    schedulesList.forEach(s => {
        if (!s) return;
        const nm = String(s.name || s.Name || s.scheduleName || '').trim();
        if (s._id && nm) schNameById.set(String(s._id), nm);
    });
    rawDeleted.forEach(d => {
        if (!d) return;
        const nm = String(d.name || d.Name || d.scheduleName || '').trim();
        if (!nm) return;
        if (d.originalScheduleId) schNameById.set(String(d.originalScheduleId), nm);
        if (d._id) schNameById.set(String(d._id), nm);
    });

    const categoriesList = APP_STATE.records.categories || [];
    const catById = new Map(categoriesList.map(c => [String(c._id || ''), c]));
    const contactsList = APP_STATE.records.contacts || [];
    const contactByEmail = new Map(
        contactsList.map(c => [String(c.email || '').trim().toLowerCase(), c])
    );

    const combinedList = mergeSentCampaignLogs(
        logsList,
        schedulesList,
        campaignsList,
        APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
    ).map(entry => {
        const schId = String(entry.scheduleId || '').trim();
        const sch = schedulesList.find(s => String(s._id || '') === schId);
        const camp = (campaignsList || []).find(c => String(c._id || '') === String(entry.campaignId || ''));
        const rawCats = sch && sch.categoryIds
            ? (typeof sch.categoryIds === 'string' ? JSON.parse(sch.categoryIds || '[]') : sch.categoryIds)
            : (Array.isArray(entry.categoryIds) ? entry.categoryIds : []);
        const catNames = (Array.isArray(rawCats) ? rawCats : [])
            .map(id => catById.get(String(id))?.name)
            .filter(Boolean);
        const recipients = parseCampaignRecipientLogs(entry.recipientLogs).map(r => {
            const em = String((r && r.email) || '').trim().toLowerCase();
            const contact = contactByEmail.get(em) || null;
            return {
                ...r,
                name: (r && r.name) || (contact && contact.name) || em,
                categoryNames: Array.isArray(r && r.categoryNames) && r.categoryNames.length ? r.categoryNames : catNames
            };
        });
        const rawCampaignTitle = String(entry.campaignTitle || (camp && camp.title) || 'Campaña sin título').trim();
        const hasDotTitle = rawCampaignTitle.includes(' · ');
        const prefixTitle = hasDotTitle ? rawCampaignTitle.split(' · ')[0].trim() : '';
        const baseTitle = hasDotTitle ? rawCampaignTitle.split(' · ').slice(1).join(' · ').trim() : rawCampaignTitle;
        const schName = String(
            (sch && (sch.name || sch.Name || sch.scheduleName)) ||
            (schId && schNameById.get(schId)) ||
            entry.scheduleName ||
            (prefixTitle && !/^Schedule\s+[a-z0-9]+$/i.test(prefixTitle) ? prefixTitle : '') ||
            ''
        ).trim();
        const primaryScheduleLabel = schName || (schId ? `Schedule ${schId.slice(0, 8)}` : baseTitle);

        return {
            ...entry,
            scheduleName: primaryScheduleLabel,
            campaignName: baseTitle,
            campaignTitle: primaryScheduleLabel,
            campaignCompany: String((camp && camp.company) || entry.campaignCompany || 'grupo6').toLowerCase(),
            categoryIds: rawCats,
            categoryNames: catNames,
            recipientLogs: recipients
        };
    });

    const filtered = combinedList.filter(entry => {
        const st = String(entry.status || 'ok').toLowerCase();
        if (normalizedStatus !== 'all' && st !== normalizedStatus) return false;

        const comp = String(entry.campaignCompany || 'grupo6').toLowerCase();
        if (companyFilter !== 'all' && comp !== companyFilter) return false;

        const isTest = Boolean(entry.isTest);
        if (typeFilter === 'test' && !isTest) return false;
        if (typeFilter === 'real' && isTest) return false;

        if (!combinedQuery) return true;
        const title = String(entry.campaignTitle || '').toLowerCase();
        const campName = String(entry.campaignName || '').toLowerCase();
        const schName = String(entry.scheduleName || '').toLowerCase();
        const cats = (entry.categoryNames || []).join(' ').toLowerCase();
        const recText = JSON.stringify(entry.recipientLogs || '').toLowerCase();
        return title.includes(combinedQuery) || campName.includes(combinedQuery) || schName.includes(combinedQuery) || comp.includes(combinedQuery) || cats.includes(combinedQuery) || st.includes(combinedQuery) || recText.includes(combinedQuery);
    });

    badge.textContent = String(filtered.length);
    container.classList.add('grid-cards');
    container.classList.remove('stack-list');
    container.innerHTML = '';

    if (!filtered.length) {
        container.innerHTML = '<span class="mono-tag">Sin envíos de campaña registrados</span>';
        return;
    }

    filtered.forEach(entry => {
        const st = String(entry.status || 'ok').toLowerCase();
        const tsFormatted = formatTijuanaLogTimestamp(entry.sentAt || entry._createdDate || '');
        const sentCount = Number(entry.sentCount || 0);
        const failedCount = Number(entry.failedCount || 0);
        const total = Number(entry.totalAttempted || sentCount + failedCount);
        const pct = total > 0 ? Math.min(100, Math.round((sentCount / total) * 100)) : 0;
        const recipients = parseCampaignRecipientLogs(entry.recipientLogs);
        const webhookCount = Array.isArray(entry.webhookEvents)
            ? entry.webhookEvents.length
            : recipients.reduce((acc, r) => acc + (Array.isArray(r.webhookEvents) ? r.webhookEvents.length : 0), 0);
        const visual = getCampaignVisualMeta({ ...entry, campaignTitle: entry.campaignName || entry.campaignTitle });
        const isDeletedCampaign = Boolean(entry.campaignId && !activeCampaignIds.has(String(entry.campaignId)) && visual.isDeleted);

        const card = document.createElement('div');
        card.className = 'rich-tile';
        card.style.setProperty('--accent-color', visual.accent);
        card.style.position = 'relative';
        card.style.overflow = 'hidden';
        card.style.cursor = 'pointer';

        if (visual.backdropHtml) {
            card.insertAdjacentHTML('afterbegin', visual.backdropHtml);
        }

        const bodyWrap = document.createElement('div');
        bodyWrap.style.position = 'relative';
        bodyWrap.style.zIndex = '1';

        const top = document.createElement('div');
        top.className = 'rich-tile-top';

        const compDot = document.createElement('span');
        compDot.className = 'company-dot';
        compDot.style.setProperty('--company-color', visual.comp.color);

        const title = document.createElement('div');
        title.className = 'rich-tile-title';
        title.textContent = `${entry.isTest ? '[TEST] ' : ''}${entry.scheduleName || 'Schedule sin nombre'}`;

        top.appendChild(compDot);
        top.appendChild(title);

        const meta = document.createElement('div');
        meta.className = 'rich-tile-meta';
        const catsLabel = (entry.categoryNames && entry.categoryNames.length) ? entry.categoryNames.join(', ') : 'Todas';
        const campLabel = entry.campaignName ? `Campaña: ${entry.campaignName} · ` : '';
        meta.textContent = `${campLabel}${tsFormatted} · ${visual.comp.label} · ${catsLabel} · ${st.toUpperCase()}${isDeletedCampaign ? ' · ELIMINADA' : ''}`;

        const progressWrap = document.createElement('div');
        progressWrap.style.marginTop = '0.45rem';
        progressWrap.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.22rem;">
                <span class="mono-tag">Enviados: ${sentCount}/${total} (${pct}%)</span>
                <span class="mono-tag">Fallidos: ${failedCount}</span>
                <span class="mono-tag">Webhooks: ${webhookCount}</span>
            </div>
            <div style="width:100%;height:6px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;">
                <div style="width:${pct}%;height:100%;background:${visual.accent};transition:width 0.25s ease;"></div>
            </div>
        `;

        bodyWrap.appendChild(top);
        bodyWrap.appendChild(meta);
        bodyWrap.appendChild(progressWrap);

        const footer = document.createElement('div');
        footer.className = 'rich-tile-footer';
        footer.style.position = 'relative';
        footer.style.zIndex = '1';
        footer.style.marginTop = '0.55rem';
        footer.innerHTML = `
            <span class="mono-tag">${recipients.length} destinatarios</span>
            <button type="button" class="btn-teal btn-sm" data-open-stats="true">
                <span>Stats</span>
            </button>
        `;

        footer.querySelector('[data-open-stats]')?.addEventListener('click', ev => {
            ev.stopPropagation();
            openCampaignInStatsFromLogs(entry);
        });

        card.appendChild(bodyWrap);
        card.appendChild(footer);
        card.addEventListener('click', () => renderSentCampaignDetailModal({ ...entry, campaignTitle: entry.campaignName || entry.campaignTitle }));
        container.appendChild(card);
    });
}

function classifyLogSeverity(entry = {}) {
    const raw = String(entry.level || entry.severity || entry.status || 'info').trim().toLowerCase();
    if (raw.includes('err') || raw === 'failed') {
        return { key: 'error', label: 'ERROR', isError: true };
    }
    if (raw.includes('warn') || raw === 'partial') {
        return { key: 'warning', label: 'WARNING', isError: false };
    }
    if (raw === 'ok' || raw === 'success') {
        return { key: 'ok', label: 'OK', isError: false };
    }
    return { key: 'info', label: 'INFO', isError: false };
}

function summarizeLogMessage(rawMsg = '') {
    const text = String(rawMsg || '').replace(/\s+/g, ' ').trim();
    if (!text) return 'Sin mensaje';
    const firstPart = text.split(' | ')[0];
    return firstPart.length > 92 ? `${firstPart.slice(0, 89)}...` : firstPart;
}

function buildDerivedSentCampaignLogs(
    schedules = APP_STATE.records.schedules || [],
    campaigns = APP_STATE.records.campaigns || [],
    webhookEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
) {
    const campById = new Map((campaigns || []).map(c => [String(c._id || ''), c]));
    const contacts = APP_STATE.records.contacts || [];
    const categories = APP_STATE.records.categories || [];
    const catById = new Map(categories.map(c => [String(c._id || ''), c]));
    const contactByEmail = new Map(
        contacts.map(c => [String(c.email || '').trim().toLowerCase(), c])
    );
    const events = typeof deduplicateWebhookEvents === 'function'
        ? deduplicateWebhookEvents(webhookEvents)
        : (Array.isArray(webhookEvents) ? webhookEvents : []);

    const rawDeleted = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : Array.isArray(APP_STATE.deletedSchedules)
            ? APP_STATE.deletedSchedules
            : [];
    const normalizedSchedules = getLogsScheduleSnapshot({ includeDeleted: true, skipActiveOverlap: true });
    const sourceSchedules = normalizedSchedules.length
        ? normalizedSchedules
        : [
            ...(Array.isArray(schedules) ? schedules : []),
            ...rawDeleted.map(d => ({
                ...d,
                _id: d.originalScheduleId || d._id || '',
                name: d.name || d.Name || d.scheduleName || ''
            }))
        ];

    return sourceSchedules
        .map(sch => {
            const logs = parseCampaignRecipientLogs(sch.sentLogs || sch['Sent Logs']);
            const isTest = Boolean(sch.isTest || sch.isTestCampaign || sch['Is Test'] || sch['Is Test Campaign']);
            const statusLower = String(sch.status || sch.Status || '').toLowerCase();
            if (!logs.length && !isTest && statusLower !== 'sent') return null;

            const campId = String(sch.campaignId || sch['Campaign ID'] || '');
            const camp = campById.get(campId) || null;
            const rawCatField = sch.categoryIds ?? sch['Category IDs'] ?? '[]';
            const catIds = parseJsonArraySafe ? parseJsonArraySafe(rawCatField) : [];
            const catNames = catIds
                .map(id => catById.get(String(id))?.name)
                .filter(Boolean);

            const enrichedLogs = logs.map(l => {
                const em = String((l && l.email) || '').trim().toLowerCase();
                const contact = contactByEmail.get(em) || null;
                return {
                    ...l,
                    name: (l && l.name) || (contact && contact.name) || em,
                    categoryIds: Array.isArray(l && l.categoryIds) ? l.categoryIds : catIds,
                    categoryNames: Array.isArray(l && l.categoryNames) ? l.categoryNames : catNames
                };
            });

            const sentCount = enrichedLogs.filter(l => !l.status || ['sent', 'delivered'].includes(String(l.status).toLowerCase())).length;
            const failedCount = enrichedLogs.filter(l => ['failed', 'error'].includes(String(l.status).toLowerCase())).length;
            const totalAttempted = Math.max(enrichedLogs.length, sentCount + failedCount);
            const sentEmails = new Set(enrichedLogs.map(l => String((l && l.email) || '').trim().toLowerCase()).filter(Boolean));
            const schName = String(sch.name || sch.Name || sch.scheduleName || '').trim();
            const rawTitle = (camp && camp.title) || (enrichedLogs[0] && enrichedLogs[0].subject) || 'Campaña sin título';
            const campTitle = schName ? `${schName} · ${rawTitle}` : rawTitle;
            const schId = String(sch._id || sch.originalScheduleId || '');

            const matchedWebhooks = events.filter(ev => {
                const evSchId = String((ev && ev.scheduleId) || '').trim();
                if (schId && evSchId && evSchId === schId) return true;
                const em = String((ev && ev.email) || '').trim().toLowerCase();
                if (!em || !sentEmails.has(em)) return false;
                if (ev.subject && rawTitle) {
                    return String(ev.subject).trim().toLowerCase() === String(rawTitle).trim().toLowerCase();
                }
                return true;
            });

            const status = failedCount > 0 && sentCount > 0
                ? 'partial'
                : failedCount > 0 && sentCount === 0
                    ? 'error'
                    : 'ok';

            const lastLogDate = enrichedLogs.length ? enrichedLogs[enrichedLogs.length - 1].date : '';
            return {
                _id: `sch_${schId}`,
                scheduleId: schId,
                scheduleName: schName,
                campaignId: campId || (camp ? camp._id : ''),
                campaignTitle: campTitle,
                campaignCompany: (camp && camp.company) || 'grupo6',
                categoryIds: catIds,
                categoryNames: catNames,
                isTest,
                status,
                sentAt: lastLogDate || sch.scheduledAt || sch['Scheduled At'] || sch._createdDate || '',
                sentCount,
                failedCount,
                totalAttempted,
                recipientLogs: enrichedLogs,
                webhookEvents: matchedWebhooks
            };
        })
        .filter(Boolean);
}

function mergeSentCampaignLogs(backendLogs = [], schedules = [], campaigns = [], webhookEvents = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []) {
    const derived = buildDerivedSentCampaignLogs(schedules, campaigns, webhookEvents);
    const rawMerged = [];
    const seenKeys = new Set();

    const pushUnique = item => {
        if (!item || typeof item !== 'object') return;
        const schId = String(item.scheduleId || '').trim();
        const campId = String(item.campaignId || '').trim();
        const sentKey = String(item.sentAt || item._createdDate || '').slice(0, 16);
        const key = schId ? `sch_${schId}` : (String(item._id || '').trim() || `camp_${campId}_${sentKey}`);
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        rawMerged.push(item);
    };

    derived.forEach(pushUnique);
    (Array.isArray(backendLogs) ? backendLogs : []).forEach(pushUnique);

    const groupedMap = new Map();
    rawMerged.forEach(item => {
        const groupKey = getCampaignBatchGroupKey(item);
        if (!groupedMap.has(groupKey)) {
            groupedMap.set(groupKey, {
                ...item,
                batchCount: 1,
                batchScheduleIds: item.scheduleId ? [String(item.scheduleId)] : [],
                recipientLogs: parseCampaignRecipientLogs(item.recipientLogs),
                webhookEvents: Array.isArray(item.webhookEvents) ? [...item.webhookEvents] : []
            });
            return;
        }

        const acc = groupedMap.get(groupKey);
        acc.batchCount += 1;
        if (item.scheduleId && !acc.batchScheduleIds.includes(String(item.scheduleId))) {
            acc.batchScheduleIds.push(String(item.scheduleId));
        }

        const itemRecipients = parseCampaignRecipientLogs(item.recipientLogs);
        const existingEmails = new Set(
            acc.recipientLogs.map(r => String((r && r.email) || '').trim().toLowerCase()).filter(Boolean)
        );
        itemRecipients.forEach(r => {
            const em = String((r && r.email) || '').trim().toLowerCase();
            if (!em || !existingEmails.has(em)) {
                if (em) existingEmails.add(em);
                acc.recipientLogs.push(r);
            }
        });

        const itemWebhooks = Array.isArray(item.webhookEvents) ? item.webhookEvents : [];
        const existingWhKeys = new Set(
            acc.webhookEvents.map((w, i) => String((w && (w._id || w.messageId)) || `${w && w.email || ''}_${w && w.eventType || ''}_${w && w.dateIso || w && w.ts || i}`))
        );
        itemWebhooks.forEach((w, i) => {
            const k = String((w && (w._id || w.messageId)) || `${w && w.email || ''}_${w && w.eventType || ''}_${w && w.dateIso || w && w.ts || i}`);
            if (!existingWhKeys.has(k)) {
                existingWhKeys.add(k);
                acc.webhookEvents.push(w);
            }
        });

        acc.sentCount = Number(acc.sentCount || 0) + Number(item.sentCount || 0);
        acc.failedCount = Number(acc.failedCount || 0) + Number(item.failedCount || 0);
        acc.totalAttempted = Math.max(
            Number(acc.totalAttempted || 0) + Number(item.totalAttempted || 0),
            acc.recipientLogs.length
        );

        const itemDate = new Date(item.sentAt || item._createdDate || 0).getTime();
        const accDate = new Date(acc.sentAt || acc._createdDate || 0).getTime();
        if (Number.isFinite(itemDate) && itemDate > accDate) {
            acc.sentAt = item.sentAt || item._createdDate || acc.sentAt;
        }

        acc.status = acc.failedCount > 0 && acc.sentCount > 0
            ? 'partial'
            : acc.failedCount > 0 && acc.sentCount === 0
                ? 'error'
                : 'ok';
    });

    return Array.from(groupedMap.values());
}

const WIX_LOGS_TOAST_DISMISSED_KEY = 'mailgrid_wix_logs_toast_dismissed_v1';

function isWixLogsToastDismissedForSession() {
    if (APP_STATE.wixLogsToastDismissedInSession === true) return true;
    try {
        return window.sessionStorage?.getItem(WIX_LOGS_TOAST_DISMISSED_KEY) === '1';
    } catch (err) {
        return false;
    }
}

function markWixLogsToastDismissedForSession() {
    APP_STATE.wixLogsToastDismissedInSession = true;
    try {
        window.sessionStorage?.setItem(WIX_LOGS_TOAST_DISMISSED_KEY, '1');
    } catch (err) {
    }
}

function removePendingWixLogsToast() {
    const toast = document.getElementById('pendingWixLogsToast');
    if (toast) toast.remove();
}

function showPendingWixLogsToast(newCount = 0) {
    if (isWixLogsToastDismissedForSession()) return;
    removePendingWixLogsToast();

    const toast = document.createElement('div');
    toast.id = 'pendingWixLogsToast';
    toast.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:9999;display:inline-flex;align-items:center;gap:0.45rem;padding:0.45rem 0.65rem;background:var(--bg-elevated,#0f172a);border:1px solid var(--border,#334155);border-radius:var(--radius-md,6px);';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn-gold btn-sm';
    applyBtn.textContent = newCount > 0 ? `Nuevos logs registrados (${newCount})` : 'Nuevos logs registrados';
    applyBtn.addEventListener('click', () => {
        markWixLogsToastDismissedForSession();
        applyPendingWixLogsSnapshot();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-teal btn-sm';
    closeBtn.setAttribute('aria-label', 'Cerrar notificación');
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    closeBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        markWixLogsToastDismissedForSession();
        APP_STATE.pendingWixLogsSnapshot = null;
        removePendingWixLogsToast();
    });

    toast.appendChild(applyBtn);
    toast.appendChild(closeBtn);
    document.body.appendChild(toast);
}

function applyPendingWixLogsSnapshot() {
    const snap = APP_STATE.pendingWixLogsSnapshot;
    APP_STATE.pendingWixLogsSnapshot = null;
    removePendingWixLogsToast();
    if (!snap) {
        fetchWixLogs(true, { deferWhenExpanded: false });
        return;
    }
    APP_STATE.wixLogs = snap.rawLogs || [];
    APP_STATE.DeletedSchedules = snap.rawDeletedSchedules || [];
    APP_STATE.deletedSchedules = snap.rawDeletedSchedules || [];
    APP_STATE.deletedCampaigns = snap.rawDeletedCampaigns || [];
    if (snap.rawWebhookEvents && snap.rawWebhookEvents.length) {
        APP_STATE.webhookEvents = snap.rawWebhookEvents;
        if (APP_STATE.records) {
            APP_STATE.records.webhookEvents = snap.rawWebhookEvents;
        }
    }
    APP_STATE.wixCampaignLogs = snap.mergedCampaignLogs || [];
    renderSentCampaignLogs();
    renderFilteredWixLogs();
    if (typeof renderAllSchedulesList === 'function') {
        renderAllSchedulesList();
    }
    notifyStatus('Wix logs actualizados');
}

async function fetchWixLogs(showToast = true, options = {}) {
    const opts = options || {};
    const deferWhenExpanded = opts.deferWhenExpanded !== false;
    ensureWixCampaignLogsSection();
    ensureWixLogsAutoRefresh();
    loadSavedWixLogPage();

    const container = document.getElementById('wixLogsContainer');
    const badge = document.getElementById('wixLogsCountBadge');
    const campContainer = document.getElementById('wixCampaignLogsContainer');
    const campBadge = document.getElementById('wixCampaignLogsCountBadge');
    if (!container || !badge) return;

    try {
        const res = await callBackend('api', {
            entity: 'schedules',
            action: 'getWixLogs',
            payload: { limit: 10000, all: true }
        });
        const payload = res && res.data && typeof res.data === 'object' && !Array.isArray(res.data) ? res.data : res;
        const rawLogs = Array.isArray(payload && payload.logs)
            ? payload.logs
            : Array.isArray(payload && payload.items)
                ? payload.items
                : Array.isArray(payload && payload.results)
                    ? payload.results
                    : Array.isArray(payload && payload.entries)
                        ? payload.entries
                        : Array.isArray(payload && payload.records)
                            ? payload.records
                            : Array.isArray(res && res.logs)
                                ? res.logs
                                : Array.isArray(res && res.items)
                                    ? res.items
                                    : Array.isArray(res && res.results)
                                        ? res.results
                                        : Array.isArray(res && res.entries)
                                            ? res.entries
                                            : Array.isArray(res && res.records)
                                                ? res.records
                                                : Array.isArray(res && res.data)
                                                    ? res.data
                                                    : [];
        const rawCampLogs = Array.isArray(payload && payload.campaignLogs)
            ? payload.campaignLogs
            : Array.isArray(res && res.campaignLogs)
                ? res.campaignLogs
                : [];
        const rawDeletedSchedules = Array.isArray(payload && payload.deletedSchedules)
            ? payload.deletedSchedules
            : Array.isArray(res && res.deletedSchedules)
                ? res.deletedSchedules
                : [];
        const rawDeletedCampaigns = Array.isArray(payload && payload.deletedCampaigns)
            ? payload.deletedCampaigns
            : Array.isArray(res && res.deletedCampaigns)
                ? res.deletedCampaigns
                : [];
        const rawWebhookEvents = Array.isArray(payload && payload.webhookEvents)
            ? payload.webhookEvents
            : Array.isArray(res && res.webhookEvents)
                ? res.webhookEvents
                : [];

        const effectiveWebhooks = rawWebhookEvents.length
            ? rawWebhookEvents
            : (APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []);
        const normalizedSchedules = typeof getSchedule === 'function'
            ? getSchedule({ includeDeleted: true })
            : (APP_STATE.records.schedules || []);
        const mergedCampaignLogs = mergeSentCampaignLogs(
            rawCampLogs,
            normalizedSchedules,
            APP_STATE.records.campaigns || [],
            effectiveWebhooks
        );

        const hasExpandedLogs = Array.isArray(APP_STATE.expandedWixLogIds) && APP_STATE.expandedWixLogIds.length > 0;
        const currentLogs = Array.isArray(APP_STATE.wixLogs) ? APP_STATE.wixLogs : [];
        const currentIds = new Set(currentLogs.map((l, i) => String((l && l._id) || `${l && l.source || ''}_${l && (l.timestamp || l._createdDate) || i}`)));
        const newCount = rawLogs.reduce((acc, l, i) => {
            const key = String((l && l._id) || `${l && l.source || ''}_${l && (l.timestamp || l._createdDate) || i}`);
            return currentIds.has(key) ? acc : acc + 1;
        }, 0);

        const toastDismissed = isWixLogsToastDismissedForSession();
        const hasPendingToast = Boolean(document.getElementById('pendingWixLogsToast'));
        const shouldHoldLogs = !toastDismissed && currentLogs.length > 0 && (newCount > 0 || hasPendingToast || Boolean(APP_STATE.pendingWixLogsSnapshot));

        if (deferWhenExpanded && shouldHoldLogs) {
            const prevSnap = APP_STATE.pendingWixLogsSnapshot;
            APP_STATE.pendingWixLogsSnapshot = {
                rawLogs,
                rawCampLogs,
                rawDeletedSchedules,
                rawDeletedCampaigns,
                rawWebhookEvents,
                mergedCampaignLogs,
                newCount: newCount > 0 ? newCount : (prevSnap?.newCount || 0)
            };
            showPendingWixLogsToast(APP_STATE.pendingWixLogsSnapshot.newCount);
            return;
        }

        APP_STATE.pendingWixLogsSnapshot = null;
        removePendingWixLogsToast();
        APP_STATE.wixLogs = rawLogs;
        APP_STATE.DeletedSchedules = rawDeletedSchedules;
        APP_STATE.deletedSchedules = rawDeletedSchedules;
        APP_STATE.deletedCampaigns = rawDeletedCampaigns;
        if (rawWebhookEvents.length) {
            APP_STATE.webhookEvents = rawWebhookEvents;
            if (APP_STATE.records) {
                APP_STATE.records.webhookEvents = rawWebhookEvents;
            }
        }
        APP_STATE.wixCampaignLogs = mergedCampaignLogs;
        renderSentCampaignLogs();
        renderFilteredWixLogs();
        if (typeof renderAllSchedulesList === 'function') {
            renderAllSchedulesList();
        }
        if (showToast) notifyStatus('Wix logs actualizados');
    } catch (err) {
        const fallbackWebhooks = APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || [];
        APP_STATE.wixCampaignLogs = mergeSentCampaignLogs(
            [],
            APP_STATE.records.schedules || [],
            APP_STATE.records.campaigns || [],
            fallbackWebhooks
        );
        badge.textContent = '0';
        container.innerHTML = '<span class="mono-tag">No se pudieron cargar logs de Wix</span>';
        renderSentCampaignLogs();
        if (campBadge && !APP_STATE.wixCampaignLogs.length) campBadge.textContent = '0';
        if (campContainer && !APP_STATE.wixCampaignLogs.length) {
            campContainer.innerHTML = '<span class="mono-tag">No se pudieron cargar envíos de campaña</span>';
        }
        if (showToast) notifyStatus('No se pudieron cargar logs de Wix');
    }
}

function isNoisyAutoHiddenWixLog(entry = {}, rawMsg = '') {
    const text = String(rawMsg || entry.message || entry.msg || entry.text || entry.log || '').toLowerCase();
    if (text.includes('recibió la campaña.') || text.includes('registró el evento "request".')) return true;
    const isBounceUnsubNoise = (
        text.includes('se dio de baja (soft_bounce)') ||
        text.includes('se dio de baja (hard_bounce)') ||
        text.includes('se dio de baja (soft bounce)') ||
        text.includes('se dio de baja (hard bounce)') ||
        text.includes('se dio de baja') ||
        text.includes('rebote') ||
        text.includes('abierto') ||
        (text.includes('soft_bounce') && text.includes('webhook:')) ||
        (text.includes('hard_bounce') && text.includes('webhook:'))
    );
    return isBounceUnsubNoise;
}

function getCampaignBatchGroupKey(entry = {}) {
    const schId = String(entry.scheduleId || '').trim();
    const batchIds = Array.isArray(entry.batchScheduleIds)
        ? entry.batchScheduleIds.map(x => String(x || '').trim()).filter(Boolean)
        : [];
    const isTest = Boolean(entry.isTest) ? 'test' : 'real';
    const campId = String(entry.campaignId || '').trim();
    const campTitle = String(entry.campaignName || entry.campaignTitle || '').replace(/^[^·]+·\s*/, '').trim().toLowerCase();
    const schName = String(entry.scheduleName || '').trim().toLowerCase();
    const sentDay = String(entry.sentAt || entry._createdDate || '').slice(0, 10);
    if (schId && !schName && !campId && !campTitle) return `sch_${schId}_${isTest}`;
    if (schName || campId || campTitle) {
        return `camp_${campId || campTitle}_${schName || schId}_${sentDay}_${isTest}`;
    }
    if (batchIds.length) return `sch_${batchIds.slice().sort().join(',')}_${isTest}`;
    const rawId = String(entry._id || '').trim();
    return rawId ? `id_${rawId}_${isTest}` : `fallback_${isTest}`;
}


function openCampaignInStatsFromLogs(entry = {}) {
    closeSentCampaignDetailModal();
    if (entry.scheduleId) {
        APP_STATE.statsSelectedScheduleId = entry.scheduleId;
        APP_STATE.statsCategoryTab = 'recipients';
    } else {
        APP_STATE.statsCategoryTab = 'overview';
    }
    if (typeof switchSectionView === 'function') {
        switchSectionView('stats');
    } else if (typeof renderStatsSection === 'function') {
        renderStatsSection();
    }
}

function getDeletedScheduleMeta(entry) {
    let parsed = null;
    const rawMsg = entry && (entry.message ?? entry.msg ?? entry.text ?? entry.log ?? entry.details ?? '');
    if (typeof rawMsg === 'string') {
        try {
            parsed = JSON.parse(rawMsg);
        } catch (e) {
            parsed = null;
        }
    } else if (rawMsg && typeof rawMsg === 'object') {
        parsed = rawMsg;
    }

    const prevStatus = String((parsed && parsed.previousStatus) || entry.previousStatus || entry.status || '').toLowerCase();
    let rawSentLogs = (parsed && parsed.sentLogs) ?? entry.sentLogs ?? '[]';
    if (typeof rawSentLogs === 'string') {
        try {
            rawSentLogs = JSON.parse(rawSentLogs || '[]');
        } catch (e) {
            rawSentLogs = [];
        }
    }
    const hasSentLogs = Array.isArray(rawSentLogs) && rawSentLogs.some(l => {
        const st = String((l && l.status) || '').toLowerCase();
        return !st || st === 'sent' || st === 'delivered';
    });

    const isSentCompleted = prevStatus === 'sent' || prevStatus === 'eliminado · enviado' || hasSentLogs;
    return {
        isDeleted: true,
        isSentCompleted,
        accent: isSentCompleted ? '#eab308' : '#cbd5e1',
        badgeText: isSentCompleted ? 'ENVIADO' : 'ELIMINADO',
        rowBg: isSentCompleted ? 'rgba(234, 179, 8, 0.1)' : 'rgba(148, 163, 184, 0.08)',
        rowBorder: isSentCompleted ? '#eab308' : '#94a3b8',
        grayscale: !isSentCompleted
    };
}

function buildUnifiedFilterToolbarHtml({
    id,
    statusName,
    statusValue,
    statusOptions,
    companyName,
    companyValue,
    typeName,
    typeValue,
    searchName,
    searchValue,
    searchPlaceholder
}) {
    const optsHtml = (statusOptions || []).map(o =>
        `<option value="${o.value}" ${String(statusValue) === String(o.value) ? 'selected' : ''}>${o.label}</option>`
    ).join('');

    return `
        <div id="${id}" class="batch-bar" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.75rem;padding:0.55rem 0.75rem;background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-md);">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;">
                <select ${statusName} class="grid-input compact-select">
                    ${optsHtml}
                </select>
                <select ${companyName} class="grid-input compact-select">
                    <option value="all" ${String(companyValue) === 'all' ? 'selected' : ''}>Empresa: Todas</option>
                    <option value="grupo6" ${String(companyValue) === 'grupo6' ? 'selected' : ''}>Grupo 6</option>
                    <option value="solark" ${String(companyValue) === 'solark' ? 'selected' : ''}>SolarK</option>
                </select>
                <select ${typeName} class="grid-input compact-select">
                    <option value="all" ${String(typeValue) === 'all' ? 'selected' : ''}>Tipo: Todos</option>
                    <option value="real" ${String(typeValue) === 'real' ? 'selected' : ''}>Reales</option>
                    <option value="test" ${String(typeValue) === 'test' ? 'selected' : ''}>Pruebas</option>
                </select>
            </div>
            <input type="search" ${searchName} class="grid-input" placeholder="${searchPlaceholder || 'Buscar...'}" value="${escapeHtmlBasic(searchValue || '')}" style="min-width:210px;padding:0.35rem 0.6rem;" />
        </div>
    `;
}

function ensureWixCampaignLogsFilters() {
    const campPanel = document.getElementById('wixCampaignLogsPanel');
    if (!campPanel) return;

    if (!APP_STATE.wixCampaignStatusFilter) APP_STATE.wixCampaignStatusFilter = 'all';
    if (!APP_STATE.wixCampaignCompanyFilter) APP_STATE.wixCampaignCompanyFilter = 'all';
    if (!APP_STATE.wixCampaignTypeFilter) APP_STATE.wixCampaignTypeFilter = 'all';
    if (typeof APP_STATE.wixCampaignSearchQuery !== 'string') APP_STATE.wixCampaignSearchQuery = '';

    let bar = document.getElementById('wixCampaignLogsFilterBar');
    if (!bar) {
        const container = document.getElementById('wixCampaignLogsContainer');
        if (container) {
            container.insertAdjacentHTML('beforebegin', '<div id="wixCampaignLogsFilterBar"></div>');
        } else {
            campPanel.insertAdjacentHTML('beforeend', '<div id="wixCampaignLogsFilterBar"></div>');
        }
        bar = document.getElementById('wixCampaignLogsFilterBar');
    }

    renderSchedulesToolbar('wixCampaignLogsFilterBar');
}

function getScheduleStatusFilterSet() {
    const raw = Array.isArray(APP_STATE.scheduleStatusFilters) && APP_STATE.scheduleStatusFilters.length
        ? APP_STATE.scheduleStatusFilters
        : ['all'];
    const set = new Set(raw.map(s => String(s).toLowerCase()));
    if (!set.size) set.add('all');
    return set;
}

function renderSchedulesToolbar(containerId = 'allSchedulesListContainer') {
    const container = document.getElementById(containerId);
    if (!container) return null;

    if (!Array.isArray(APP_STATE.scheduleStatusFilters) || !APP_STATE.scheduleStatusFilters.length) {
        APP_STATE.scheduleStatusFilters = ['all'];
    }
    if (typeof APP_STATE.scheduleSearchQuery !== 'string') {
        APP_STATE.scheduleSearchQuery = '';
    }
    if (typeof APP_STATE.scheduleCompanyFilter !== 'string') {
        APP_STATE.scheduleCompanyFilter = 'all';
    }
    if (typeof APP_STATE.scheduleTestFilter !== 'string') {
        APP_STATE.scheduleTestFilter = 'all';
    }

    let toolbar = document.getElementById(containerId === 'statsSchedulesToolbarHost' ? 'statsSingleRowToolbar' : containerId === 'wixCampaignLogsFilterBar' ? 'logsSingleRowToolbar' : 'schedulesSingleRowToolbar');
    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = containerId === 'statsSchedulesToolbarHost' ? 'statsSingleRowToolbar' : containerId === 'wixCampaignLogsFilterBar' ? 'logsSingleRowToolbar' : 'schedulesSingleRowToolbar';
        toolbar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;margin-bottom:0.7rem;';
        container.parentNode.insertBefore(toolbar, container);
    }

    const isLogsHost = containerId === 'wixCampaignLogsFilterBar';
    const isStatsHost = containerId === 'statsSchedulesToolbarHost';

    const activeStatuses = isLogsHost
        ? new Set([String(APP_STATE.wixCampaignStatusFilter || 'all').toLowerCase()])
        : isStatsHost
            ? new Set([String(APP_STATE.statsScheduleStatusFilter || 'all').toLowerCase()])
            : getScheduleStatusFilterSet();

    const showAll = activeStatuses.has('all');
    const companyVal = isLogsHost
        ? String(APP_STATE.wixCampaignCompanyFilter || 'all').toLowerCase()
        : isStatsHost
            ? String(APP_STATE.statsScheduleCompanyFilter || 'all').toLowerCase()
            : String(APP_STATE.scheduleCompanyFilter || 'all').toLowerCase();
    const typeVal = isLogsHost
        ? String(APP_STATE.wixCampaignTypeFilter || 'all').toLowerCase()
        : isStatsHost
            ? String(APP_STATE.statsScheduleTypeFilter || 'all').toLowerCase()
            : String(APP_STATE.scheduleTestFilter || 'all').toLowerCase();
    const searchVal = isLogsHost
        ? String(APP_STATE.wixCampaignSearchQuery || '')
        : isStatsHost
            ? String(APP_STATE.statsScheduleSearchQuery || '')
            : String(APP_STATE.scheduleSearchQuery || '');

    const statusBtns = isLogsHost
        ? [
            { val: 'all', label: 'Todos' },
            { val: 'ok', label: 'Enviadas OK' },
            { val: 'partial', label: 'Parciales' },
            { val: 'error', label: 'Con error' }
        ]
        : [
            { val: 'all', label: 'Todos' },
            { val: 'active', label: 'Activos' },
            { val: 'sent', label: 'Enviados' },
            { val: 'deleted', label: 'Eliminados' }
        ];

    toolbar.innerHTML = `
        ${statusBtns.map(o => {
            const isOn = o.val === 'all' ? showAll : activeStatuses.has(o.val);
            return `<button type="button" class="btn-teal btn-sm" data-st="${o.val}" style="${isOn ? 'outline:2px solid #fff;' : 'opacity:0.75;'}">${o.label}</button>`;
        }).join('')}
        <select data-sched-company class="grid-input compact-select" style="width:auto;padding:0.3rem 0.5rem;">
            <option value="all" ${companyVal === 'all' ? 'selected' : ''}>Empresa: Todas</option>
            <option value="grupo6" ${companyVal === 'grupo6' ? 'selected' : ''}>Grupo 6</option>
            <option value="solark" ${companyVal === 'solark' ? 'selected' : ''}>SolarK</option>
        </select>
        <select data-sched-test class="grid-input compact-select" style="width:auto;padding:0.3rem 0.5rem;">
            <option value="all" ${typeVal === 'all' ? 'selected' : ''}>Tipo: Todos</option>
            <option value="real" ${typeVal === 'real' ? 'selected' : ''}>Reales</option>
            <option value="test" ${typeVal === 'test' ? 'selected' : ''}>Pruebas</option>
        </select>
        <input type="search" data-sched-search class="grid-input" placeholder="Buscar..." value="${escapeHtmlBasic(searchVal)}" style="flex:1;min-width:160px;padding:0.3rem 0.55rem;" />
    `;

    const refreshTarget = () => {
        if (isLogsHost) {
            if (typeof renderSentCampaignLogs === 'function') renderSentCampaignLogs();
            return;
        }
        if (isStatsHost) {
            if (typeof renderStatsSection === 'function') renderStatsSection();
            return;
        }
        const listEl = document.getElementById('allSchedulesListContainer');
        if (listEl) listEl.dataset.renderedSig = '';
        if (typeof renderAllSchedulesList === 'function') renderAllSchedulesList();
    };

    toolbar.querySelectorAll('[data-st]').forEach(btn => {
        btn.addEventListener('click', () => {
            const v = btn.dataset.st;
            if (isLogsHost) {
                APP_STATE.wixCampaignStatusFilter = v;
            } else if (isStatsHost) {
                APP_STATE.statsScheduleStatusFilter = v;
            } else if (v === 'all') {
                APP_STATE.scheduleStatusFilters = ['all'];
            } else {
                const next = new Set(Array.from(activeStatuses).filter(x => x !== 'all'));
                if (next.has(v)) next.delete(v);
                else next.add(v);
                APP_STATE.scheduleStatusFilters = next.size ? Array.from(next) : ['all'];
            }
            refreshTarget();
        });
    });

    toolbar.querySelector('[data-sched-company]')?.addEventListener('change', ev => {
        if (isLogsHost) APP_STATE.wixCampaignCompanyFilter = ev.target.value;
        else if (isStatsHost) APP_STATE.statsScheduleCompanyFilter = ev.target.value;
        else APP_STATE.scheduleCompanyFilter = ev.target.value;
        refreshTarget();
    });

    toolbar.querySelector('[data-sched-test]')?.addEventListener('change', ev => {
        if (isLogsHost) APP_STATE.wixCampaignTypeFilter = ev.target.value;
        else if (isStatsHost) APP_STATE.statsScheduleTypeFilter = ev.target.value;
        else APP_STATE.scheduleTestFilter = ev.target.value;
        refreshTarget();
    });

    toolbar.querySelector('[data-sched-search]')?.addEventListener('input', ev => {
        const val = ev.target.value || '';
        if (isLogsHost) APP_STATE.wixCampaignSearchQuery = val;
        else if (isStatsHost) APP_STATE.statsScheduleSearchQuery = val;
        else APP_STATE.scheduleSearchQuery = val;
        refreshTarget();
    });

    return toolbar;
}

function resolveLogCampaignColor(entry = {}, rawMsg = '') {
    const text = String(rawMsg || entry.message || entry.msg || entry.text || entry.log || '');
    const campaigns = APP_STATE.records.campaigns || [];
    const campById = new Map(campaigns.map(c => [String(c._id || ''), c]));
    const allSch = getLogsScheduleSnapshot({ includeDeleted: true });
    const schById = new Map(allSch.map(s => [String(s._id || s.originalScheduleId || ''), s]));
    let camp = entry.campaignId ? campById.get(String(entry.campaignId)) : null;

    if (!camp && entry.scheduleId) {
        const sch = schById.get(String(entry.scheduleId));
        if (sch && sch.campaignId) camp = campById.get(String(sch.campaignId)) || null;
    }

    if (!camp && text) {
        const prefixMatch = text.match(/^webHook:\s*(.+?)\s*-\s*(.+?):\s*(.+)$/i);
        const candidateTitle = prefixMatch ? String(prefixMatch[2] || '').trim().toLowerCase() : '';
        if (candidateTitle) {
            camp = campaigns.find(c => String(c.title || '').trim().toLowerCase() === candidateTitle) || null;
        }
        if (!camp) {
            const lowerText = text.toLowerCase();
            camp = campaigns.find(c => c.title && lowerText.includes(String(c.title).trim().toLowerCase())) || null;
        }
    }

    return (camp && camp.color) || '';
}

function resolveLogTypeStyle(entry = {}, rawMsg = '') {
    const text = String(rawMsg || entry.message || entry.msg || entry.text || entry.log || '').toLowerCase();
    const src = String(entry.source || entry.origin || entry.module || entry.component || entry.tag || '').toLowerCase();
    const campColor = resolveLogCampaignColor(entry, rawMsg);

    if (text.includes('abierto la campaña') || text.includes('"open"') || text.includes('opened')) {
        return { key: 'open', label: 'OPEN', color: campColor || '#38bdf8' };
    }
    if (text.includes('clic en un enlace') || text.includes('clic en el botón') || text.includes('"click"') || text.includes('clicked')) {
        return { key: 'click', label: 'CLICK', color: '#a855f7' };
    }
    if (text.includes('recibió la campaña') || text.includes('"delivered"') || text.includes('delivered')) {
        return { key: 'delivered', label: 'DELIVERED', color: '#34d399' };
    }
    if (text.includes('"request"') || text.includes('request')) {
        return { key: 'request', label: 'REQUEST', color: '#64748b' };
    }
    const isUnsubOrBounceDanger = (
        text.includes('dio de baja') ||
        text.includes('unsub') ||
        text.includes('soft_bounce') ||
        text.includes('hard_bounce') ||
        text.includes('soft bounce') ||
        text.includes('hard bounce') ||
        text.includes('rebote') ||
        text.includes('bloqueo') ||
        text.includes('bounce') ||
        text.includes('blocked')
    );
    if (isUnsubOrBounceDanger) {
        return { key: 'unsub', label: 'UNSUB', color: '#ff2a55' };
    }
    if (text.includes('spam')) {
        return { key: 'spam', label: 'SPAM', color: '#ec4899' };
    }
    if (src.includes('cron')) {
        return { key: 'cron', label: 'CRON', color: '#eab308' };
    }
    if (src.includes('webhook')) {
        return { key: 'webhook', label: 'WEBHOOK', color: campColor || '#14b8a6' };
    }
    return { key: 'other', label: '', color: campColor || '' };
}

function getLogSpecialStyleMeta(srcLabel = '', sev = {}) {
    const srcLower = String(srcLabel || '').trim().toLowerCase();
    if (srcLower === 'schedule_sent') {
        return {
            accent: '#10b981',
            badgeText: 'SCHEDULE ENVIADO',
            rowBg: 'rgba(16, 185, 129, 0.14)',
            rowBorder: '#10b981',
            grayscale: false
        };
    }
    if (srcLower === 'post_unsubscribe') {
        return {
            accent: '#ff4d4d',
            badgeText: 'UNSUBSCRIBE',
            rowBg: 'rgba(239, 68, 68, 0.16)',
            rowBorder: '#ef4444',
            grayscale: false
        };
    }
    return null;
}

function renderFilteredWixLogs({
    containerId = 'wixLogsContainer',
    badgeId = 'wixLogsCountBadge',
    logsList = APP_STATE.wixLogs || [],
    levelFilter = APP_STATE.wixLogLevelFilter || 'all',
    searchQuery = APP_STATE.wixLogSearchQuery || ''
} = {}) {
    const container = document.getElementById(containerId);
    const badge = document.getElementById(badgeId);
    if (!container || !badge) return;

    ensureWixLogsAutoRefresh();

    if (!Array.isArray(APP_STATE.expandedWixLogIds)) {
        APP_STATE.expandedWixLogIds = [];
    }
    const expandedSet = new Set(APP_STATE.expandedWixLogIds);

    const normalizeMultiFilter = (val, fallback) => {
        const list = Array.isArray(val)
            ? val
            : (typeof val === 'string' && val.trim() ? val.split(',') : []);
        const clean = list.map(s => String(s).trim().toLowerCase()).filter(Boolean);
        if (!clean.length) return fallback ? [fallback] : ['all'];
        if (clean.includes('all')) return ['all'];
        return Array.from(new Set(clean));
    };

    APP_STATE.wixLogLevelFilters = normalizeMultiFilter(
        APP_STATE.wixLogLevelFilters ?? levelFilter,
        'all'
    );
    APP_STATE.wixLogTypeFilters = normalizeMultiFilter(
        APP_STATE.wixLogTypeFilters ?? APP_STATE.wixLogTypeFilter,
        'all'
    );

    if (typeof APP_STATE.showHiddenNoisyWixLogs !== 'boolean') {
        APP_STATE.showHiddenNoisyWixLogs = false;
    }
    if (typeof APP_STATE.wixExecOpenPicker !== 'string') {
        APP_STATE.wixExecOpenPicker = '';
    }

    const rawDeleted = getLogsScheduleSnapshot({ onlyDeleted: true });
    const deletedLogEntries = rawDeleted.map((sch, idx) => ({
        _id: `deleted_sch_${sch._id || sch.originalScheduleId || idx}`,
        source: 'DELETED_SCHEDULE',
        level: String(sch.status || '').toLowerCase() === 'sent' ? 'info' : 'warning',
        previousStatus: sch.status || '',
        sentLogs: sch.sentLogs || '[]',
        timestamp: sch.deletedAt || sch._updatedDate || sch.scheduledAt || '',
        message: JSON.stringify({
            deletedScheduleId: sch._id || '',
            originalScheduleId: sch.originalScheduleId || '',
            name: sch.name || '',
            campaignId: sch.campaignId || '',
            categoryIds: sch.categoryIds || '[]',
            scheduledAt: sch.scheduledAt || '',
            deletedAt: sch.deletedAt || '',
            previousStatus: sch.status || '',
            sentLogs: sch.sentLogs || '[]'
        })
    }));

    const combinedLogs = [...(logsList || []), ...deletedLogEntries].sort((a, b) => {
        const tA = new Date((a && (a.timestamp || a.dateIso || a.date || a._createdDate)) || 0).getTime() || 0;
        const tB = new Date((b && (b.timestamp || b.dateIso || b.date || b._createdDate)) || 0).getTime() || 0;
        return tB - tA;
    });

    const activeLevels = new Set(APP_STATE.wixLogLevelFilters);
    const activeTypes = new Set(APP_STATE.wixLogTypeFilters);
    const q = String(searchQuery || '').trim().toLowerCase();

    const levelOptions = [
        { value: 'all', label: 'Todos', color: '#14b8a6' },
        { value: 'info', label: 'INFO', color: '#64748b' },
        { value: 'warning', label: 'WARNING', color: '#eab308' },
        { value: 'error', label: 'ERROR', color: '#f43f5e' },
        { value: 'ok', label: 'OK', color: '#10b981' }
    ];

    const typeOptions = [
        { value: 'all', label: 'Todos', color: '#14b8a6' },
        { value: 'open', label: 'OPEN', color: '#38bdf8' },
        { value: 'click', label: 'CLICK', color: '#a855f7' },
        { value: 'delivered', label: 'DELIVERED', color: '#34d399' },
        { value: 'request', label: 'REQUEST', color: '#64748b' },
        { value: 'bounce', label: 'BOUNCE', color: '#f97316' },
        { value: 'unsub', label: 'UNSUB', color: '#f43f5e' },
        { value: 'spam', label: 'SPAM', color: '#ec4899' },
        { value: 'cron', label: 'CRON', color: '#eab308' },
        { value: 'webhook', label: 'WEBHOOK', color: '#14b8a6' }
    ];

    let hiddenNoisyCount = 0;

    const filtered = combinedLogs.filter(entry => {
        const rawMsg = entry.message ?? entry.msg ?? entry.text ?? entry.log ?? entry.details ?? entry.error ?? entry.description ?? entry;
        const fullRawMsg = typeof rawMsg === 'string' ? rawMsg : JSON.stringify(rawMsg);
        const isNoisy = isNoisyAutoHiddenWixLog(entry, fullRawMsg);
        if (isNoisy) {
            hiddenNoisyCount += 1;
            if (!APP_STATE.showHiddenNoisyWixLogs) return false;
        }

        const sev = classifyLogSeverity(entry);
        const entryLvl = String(entry.level || '').toLowerCase();
        if (!activeLevels.has('all') && !activeLevels.has(sev.key) && !activeLevels.has(entryLvl)) {
            return false;
        }

        const src = String(entry.source || entry.origin || entry.module || entry.component || entry.tag || 'WIX').toLowerCase();
        const logType = resolveLogTypeStyle(entry, fullRawMsg);
        if (!activeTypes.has('all') && !activeTypes.has(logType.key)) return false;

        if (!q) return true;
        const msg = fullRawMsg.toLowerCase();
        const rawJson = JSON.stringify(entry).toLowerCase();
        return src.includes(q) || msg.includes(q) || sev.key.includes(q) || logType.key.includes(q) || rawJson.includes(q);
    });

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / WIX_LOGS_PAGE_SIZE));
    const currentPage = Math.min(Math.max(1, loadSavedWixLogPage()), totalPages);
    APP_STATE.wixLogPage = currentPage;

    badge.textContent = `${totalItems} (Pág ${currentPage}/${totalPages})`;

    const formatPickerSummary = (options, activeSet) => {
        if (activeSet.has('all')) return 'Todos';
        const labels = options
            .filter(o => o.value !== 'all' && activeSet.has(o.value))
            .map(o => o.label);
        return labels.length ? labels.join(', ') : 'Todos';
    };

    const activeLevelLabel = formatPickerSummary(levelOptions, activeLevels);
    const activeTypeLabel = formatPickerSummary(typeOptions, activeTypes);

    const pickerOptions = APP_STATE.wixExecOpenPicker === 'level'
        ? levelOptions
        : APP_STATE.wixExecOpenPicker === 'type'
            ? typeOptions
            : null;
    const pickerActiveSet = APP_STATE.wixExecOpenPicker === 'level' ? activeLevels : activeTypes;

    const pickerGridHtml = pickerOptions
        ? `<div data-wix-exec-picker-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:0.35rem;flex-basis:100%;padding-top:0.35rem;border-top:1px solid var(--border);">${
            pickerOptions.map(opt => {
                const isSelected = pickerActiveSet.has(opt.value);
                const c = opt.color || '#14b8a6';
                const btnStyle = isSelected
                    ? `border-color:${c};border-left:4px solid ${c};background:color-mix(in srgb, ${c} 22%, transparent);color:#fff;outline:1px solid ${c};`
                    : `border-color:color-mix(in srgb, ${c} 55%, var(--border));border-left:4px solid ${c};background:color-mix(in srgb, ${c} 8%, transparent);`;
                return `<button type="button" class="btn-teal btn-sm ${isSelected ? 'active-mode' : ''}" data-wix-exec-option="${escapeHtmlBasic(opt.value)}" style="${btnStyle}"><span>${escapeHtmlBasic(opt.label)}</span></button>`;
            }).join('')
        }</div>`
        : '';

    const eyeIconClass = APP_STATE.showHiddenNoisyWixLogs ? 'fa-eye-slash' : 'fa-eye';

    const filterBarHtml = `
        <div class="batch-bar" style="display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;margin-bottom:0.65rem;">
            <input type="search" data-wix-exec-search class="grid-input" placeholder="Buscar en execution logs..." value="${escapeHtmlBasic(searchQuery || '')}" style="flex:1;min-width:190px;padding:0.35rem 0.6rem;" />
            <button type="button" class="btn-teal btn-sm ${APP_STATE.wixExecOpenPicker === 'level' ? 'active-mode' : ''}" data-wix-exec-toggle="level"><span>Nivel: ${escapeHtmlBasic(activeLevelLabel)}</span></button>
            <button type="button" class="btn-teal btn-sm ${APP_STATE.wixExecOpenPicker === 'type' ? 'active-mode' : ''}" data-wix-exec-toggle="type"><span>Tipo: ${escapeHtmlBasic(activeTypeLabel)}</span></button>
            <button type="button" class="btn-teal btn-sm" data-wix-toggle-noisy title="Ocultos: ${hiddenNoisyCount}"><i class="fa-solid ${eyeIconClass}"></i> <span>Todos</span></button>
            <button type="button" class="btn-teal btn-sm" data-wix-refresh-logs><i class="fa-solid fa-rotate"></i> <span>Actualizar logs</span></button>
            <span data-wix-refresh-slot style="display:inline-flex;align-items:center;"></span>
            ${pickerGridHtml}
        </div>
    `;

    const listHtml = !totalItems
        ? '<span class="mono-tag">Sin logs que coincidan con el filtro</span>'
        : (() => {
            const startIdx = (currentPage - 1) * WIX_LOGS_PAGE_SIZE;
            const pageSlice = filtered.slice(startIdx, startIdx + WIX_LOGS_PAGE_SIZE);

            const itemsHtml = pageSlice.map((entry, idx) => {
                const globalIdx = startIdx + idx;
                const sev = classifyLogSeverity(entry);
                const srcLabel = entry.source || entry.origin || entry.module || entry.component || entry.tag || 'WIX';
                const isWebhookRow = String(srcLabel).toLowerCase() === 'post_brevowebhook';
                const isDeletedRow = String(srcLabel).toUpperCase() === 'DELETED_SCHEDULE';
                const delMeta = isDeletedRow ? getDeletedScheduleMeta(entry) : null;
                const specialMeta = !delMeta ? getLogSpecialStyleMeta(srcLabel, sev) : null;
                const styleMeta = delMeta || specialMeta;
                const logKey = String(entry._id || `${srcLabel}_${entry.timestamp || entry._createdDate || globalIdx}_${globalIdx}`);
                const isOpen = expandedSet.has(logKey);
                const tsFormatted = formatTijuanaLogTimestamp(entry.timestamp || entry.dateIso || entry.date || entry.createdAt || entry._createdDate || '');
                const rawMsg = entry.message ?? entry.msg ?? entry.text ?? entry.log ?? entry.details ?? entry.error ?? entry.description ?? entry;
                const fullRawMsg = typeof rawMsg === 'string' ? rawMsg : JSON.stringify(rawMsg);

                const logType = resolveLogTypeStyle(entry, fullRawMsg);
                const whResolved = isWebhookRow ? resolveWebhookLogInfo(entry, fullRawMsg) : null;
                const displayPlain = isWebhookRow ? whResolved.summary : `${srcLabel}: ${summarizeLogMessage(fullRawMsg)}`;
                const detailPlain = isWebhookRow ? whResolved.detailText : fullRawMsg;

                const displayHtml = isWebhookRow
                    ? formatWebhookSummaryHtml(displayPlain)
                    : `<span class="log-tok-plain">${escapeHtmlBasic(displayPlain)}</span>`;
                const detailHtml = formatLogDetailHtml(detailPlain);

                const borderColor = logType.key === 'unsub'
                    ? '#ff2a55'
                    : (styleMeta ? styleMeta.rowBorder : (sev.isError ? '#f43f5e' : 'var(--border)'));
                const accentLeft = logType.key === 'unsub'
                    ? '#ff2a55'
                    : (styleMeta ? styleMeta.rowBorder : (sev.isError ? '#f43f5e' : (logType.color || 'var(--border)')));
                const bgColor = logType.key === 'unsub'
                    ? 'rgba(255, 42, 85, 0.18)'
                    : (styleMeta ? styleMeta.rowBg : 'transparent');
                const tagLabel = logType.key === 'unsub' ? 'BAJA / REBOTE' : (styleMeta ? styleMeta.badgeText : sev.label);
                const rowToneColor = logType.key === 'unsub' ? '#ff5c7c' : (styleMeta ? styleMeta.accent : '');
                const filterStyle = styleMeta && styleMeta.grayscale ? 'filter:grayscale(100%);' : '';
                const typeDotHtml = logType.color
                    ? `<span title="${escapeHtmlBasic(logType.label || logType.key)}" style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${escapeHtmlBasic(logType.color)};opacity:0.95;flex-shrink:0;"></span>`
                    : '';

                return `
                    <div class="wix-log-item ${sev.isError || logType.key === 'unsub' ? 'is-error' : ''}" data-log-key="${escapeHtmlBasic(logKey)}" style="border:1px solid ${borderColor};border-left:4px solid ${accentLeft};background:${bgColor};${filterStyle}">
                        <div class="wix-log-head" data-toggle-log="${escapeHtmlBasic(logKey)}" style="cursor:pointer;">
                            <div class="wix-log-head-left">
                                <span class="mono-tag">#${globalIdx + 1}</span>
                                ${typeDotHtml}
                                <span class="mono-tag" style="${rowToneColor ? `color:${rowToneColor};border-color:${rowToneColor};` : ''}">[${escapeHtmlBasic(tagLabel)}]</span>
                                <strong class="wix-log-summary" style="${rowToneColor ? `color:${rowToneColor};` : ''}">${displayHtml}</strong>
                            </div>
                            <div class="wix-log-head-right">
                                <span>${escapeHtmlBasic(tsFormatted)}</span>
                                <button type="button" class="btn-teal btn-sm wix-log-toggle-btn" data-toggle-log-btn="${escapeHtmlBasic(logKey)}">
                                    <span>${isOpen ? 'Ocultar' : 'Detalle'}</span>
                                </button>
                            </div>
                        </div>
                        <div class="wix-log-msg wix-log-detail-box" data-log-detail style="display:${isOpen ? 'block' : 'none'};">${detailHtml}</div>
                    </div>
                `;
            }).join('');

            const paginationHtml = `
                <div class="batch-bar wix-logs-sticky-pager" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                    <span class="mono-tag">Mostrando ${startIdx + 1}–${Math.min(startIdx + pageSlice.length, totalItems)} de ${totalItems}</span>
                    <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
                        <button type="button" class="btn-teal btn-sm" data-wix-collapse-all><span>Colapsar todos</span></button>
                        <button type="button" class="btn-gold btn-sm" data-wix-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''} style="width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;" title="Página anterior"><i class="fa-solid fa-chevron-left"></i></button>
                        <button type="button" class="btn-gold btn-sm" data-wix-page="1" ${currentPage <= 1 ? 'disabled' : ''} style="width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;" title="Primera página"><i class="fa-solid fa-angles-left"></i></button>
                        <span class="mono-tag" style="min-width:52px;text-align:center;">${currentPage}/${totalPages}</span>
                        <button type="button" class="btn-gold btn-sm" data-wix-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''} style="width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;" title="Página siguiente"><i class="fa-solid fa-chevron-right"></i></button>
                        <button type="button" class="btn-gold btn-sm" data-wix-page="${totalPages}" ${currentPage >= totalPages ? 'disabled' : ''} style="width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;" title="Última página"><i class="fa-solid fa-angles-right"></i></button>
                    </div>
                </div>
            `;

            return `${paginationHtml}<div class="stack-list">${itemsHtml}</div>`;
        })();

    let barEl = container.querySelector('[data-wix-exec-bar]');
    let bodyEl = container.querySelector('[data-wix-exec-body]');

    const toggleMultiVal = (currentArr, val) => {
        if (val === 'all') return ['all'];
        const next = new Set((currentArr || []).filter(x => x !== 'all'));
        if (next.has(val)) next.delete(val);
        else next.add(val);
        return next.size ? Array.from(next) : ['all'];
    };

    if (!barEl || !bodyEl) {
        container.innerHTML = `<div data-wix-exec-bar>${filterBarHtml}</div><div data-wix-exec-body>${listHtml}</div>`;
        barEl = container.querySelector('[data-wix-exec-bar]');
        bodyEl = container.querySelector('[data-wix-exec-body]');

        barEl.addEventListener('input', ev => {
            if (!ev.target.matches('[data-wix-exec-search]')) return;
            APP_STATE.wixLogSearchQuery = ev.target.value || '';
            saveWixLogPage(1);
            renderFilteredWixLogs({
                containerId,
                badgeId,
                logsList: APP_STATE.wixLogs || [],
                levelFilter: APP_STATE.wixLogLevelFilters,
                searchQuery: APP_STATE.wixLogSearchQuery
            });
            const nextSearch = container.querySelector('[data-wix-exec-search]');
            if (nextSearch) {
                nextSearch.focus();
                const len = nextSearch.value.length;
                nextSearch.setSelectionRange(len, len);
            }
        });

        barEl.addEventListener('click', ev => {
            const toggleBtn = ev.target.closest('[data-wix-exec-toggle]');
            if (toggleBtn) {
                const kind = toggleBtn.dataset.wixExecToggle;
                APP_STATE.wixExecOpenPicker = APP_STATE.wixExecOpenPicker === kind ? '' : kind;
                renderFilteredWixLogs({
                    containerId,
                    badgeId,
                    logsList: APP_STATE.wixLogs || [],
                    levelFilter: APP_STATE.wixLogLevelFilters,
                    searchQuery: APP_STATE.wixLogSearchQuery || ''
                });
                return;
            }

            const optBtn = ev.target.closest('[data-wix-exec-option]');
            if (optBtn) {
                const val = optBtn.dataset.wixExecOption;
                if (APP_STATE.wixExecOpenPicker === 'level') {
                    APP_STATE.wixLogLevelFilters = toggleMultiVal(APP_STATE.wixLogLevelFilters, val);
                    APP_STATE.wixLogLevelFilter = APP_STATE.wixLogLevelFilters.length === 1 ? APP_STATE.wixLogLevelFilters[0] : 'all';
                } else if (APP_STATE.wixExecOpenPicker === 'type') {
                    APP_STATE.wixLogTypeFilters = toggleMultiVal(APP_STATE.wixLogTypeFilters, val);
                    APP_STATE.wixLogTypeFilter = APP_STATE.wixLogTypeFilters.length === 1 ? APP_STATE.wixLogTypeFilters[0] : 'all';
                }
                saveWixLogPage(1);
                renderFilteredWixLogs({
                    containerId,
                    badgeId,
                    logsList: APP_STATE.wixLogs || [],
                    levelFilter: APP_STATE.wixLogLevelFilters,
                    searchQuery: APP_STATE.wixLogSearchQuery || ''
                });
                return;
            }

            if (ev.target.closest('[data-wix-toggle-noisy]')) {
                APP_STATE.showHiddenNoisyWixLogs = !APP_STATE.showHiddenNoisyWixLogs;
                saveWixLogPage(1);
                renderFilteredWixLogs({
                    containerId,
                    badgeId,
                    logsList: APP_STATE.wixLogs || [],
                    levelFilter: APP_STATE.wixLogLevelFilters,
                    searchQuery: APP_STATE.wixLogSearchQuery || ''
                });
                return;
            }

            if (ev.target.closest('[data-wix-refresh-logs]')) {
                fetchWixLogs(true);
            }
        });
    } else {
        const batchBar = barEl.querySelector('.batch-bar');
        if (batchBar) {
            const refreshBtn = document.getElementById('refreshWixLogsButton');
            const prevSlot = batchBar.querySelector('[data-wix-refresh-slot]');
            if (refreshBtn && prevSlot && refreshBtn.parentElement === prevSlot) {
                document.body.appendChild(refreshBtn);
            }
            batchBar.outerHTML = filterBarHtml;
        }
        const searchEl = barEl.querySelector('[data-wix-exec-search]');
        if (searchEl && document.activeElement !== searchEl && searchEl.value !== (searchQuery || '')) {
            searchEl.value = searchQuery || '';
        }
    }

    const refreshBtn = document.getElementById('refreshWixLogsButton');
    const refreshSlot = barEl.querySelector('[data-wix-refresh-slot]');
    if (refreshBtn && refreshSlot && refreshBtn.parentElement !== refreshSlot) {
        refreshSlot.appendChild(refreshBtn);
    }

    bodyEl.innerHTML = listHtml;

    const toggleLogDetail = (key, itemEl) => {
        if (!key || !itemEl) return;
        const detailEl = itemEl.querySelector('[data-log-detail]');
        const btnSpan = itemEl.querySelector('[data-toggle-log-btn] span');
        const nowExpanded = !expandedSet.has(key);
        if (nowExpanded) expandedSet.add(key);
        else expandedSet.delete(key);
        APP_STATE.expandedWixLogIds = Array.from(expandedSet);
        if (detailEl) detailEl.style.display = nowExpanded ? 'block' : 'none';
        if (btnSpan) btnSpan.textContent = nowExpanded ? 'Ocultar' : 'Detalle';
    };

    bodyEl.querySelectorAll('[data-toggle-log]').forEach(headEl => {
        headEl.addEventListener('click', ev => {
            ev.stopPropagation();
            const key = headEl.dataset.toggleLog;
            const itemEl = headEl.closest('.wix-log-item');
            toggleLogDetail(key, itemEl);
        });
    });

    bodyEl.querySelectorAll('.wix-log-item').forEach(itemEl => {
        itemEl.addEventListener('click', ev => {
            if (ev.target.closest('[data-log-detail]')) return;
            const key = itemEl.dataset.logKey;
            toggleLogDetail(key, itemEl);
        });
    });

    bodyEl.querySelectorAll('[data-wix-collapse-all]').forEach(btn => {
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            expandedSet.clear();
            APP_STATE.expandedWixLogIds = [];
            renderFilteredWixLogs({
                containerId,
                badgeId,
                logsList: APP_STATE.wixLogs || [],
                levelFilter: APP_STATE.wixLogLevelFilters,
                searchQuery: APP_STATE.wixLogSearchQuery || ''
            });
        });
    });

    bodyEl.querySelectorAll('[data-wix-page]').forEach(btn => {
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (btn.disabled) return;
            saveWixLogPage(Number(btn.dataset.wixPage));
            renderFilteredWixLogs({
                containerId,
                badgeId,
                logsList: APP_STATE.wixLogs || [],
                levelFilter: APP_STATE.wixLogLevelFilters,
                searchQuery: APP_STATE.wixLogSearchQuery || ''
            });
        });
    });
}

function ensureWixCampaignLogsSection() {
    const section = document.getElementById('section-wixlogs');
    if (!section) return;

    const actionRow = section.querySelector('.panel-head .action-row');
    if (actionRow && !document.getElementById('wixCampaignStatusFilter')) {
        const statusSel = document.createElement('select');
        statusSel.id = 'wixCampaignStatusFilter';
        statusSel.className = 'grid-input compact-select';
        statusSel.innerHTML = `
            <option value="all">Todas las campañas</option>
            <option value="ok">Enviadas OK</option>
            <option value="partial">Parciales</option>
            <option value="error">Con error</option>
        `;
        statusSel.addEventListener('change', ev => {
            APP_STATE.wixCampaignStatusFilter = ev.target.value;
            renderSentCampaignLogs();
        });
        const refreshBtn = document.getElementById('refreshWixLogsButton');
        if (refreshBtn) {
            actionRow.insertBefore(statusSel, refreshBtn);
        } else {
            actionRow.appendChild(statusSel);
        }
    }

    if (!document.getElementById('wixCampaignLogsPanel')) {
        const campPanel = document.createElement('div');
        campPanel.id = 'wixCampaignLogsPanel';
        campPanel.className = 'grid-panel panel-pad';
        campPanel.style.marginBottom = '1rem';
        campPanel.innerHTML = `
            <div class="panel-bar">
                <span class="badge-teal">CAMPAÑAS ENVIADAS</span>
                <span id="wixCampaignLogsCountBadge" class="mono-tag">0</span>
            </div>
            <div id="wixCampaignLogsContainer" class="grid-cards"></div>
        `;
        const execPanel = section.querySelector('.grid-panel.panel-pad');
        if (execPanel) {
            section.insertBefore(campPanel, execPanel);
        } else {
            section.appendChild(campPanel);
        }
    }

    ensureWixCampaignLogsFilters();

    if (!Array.isArray(APP_STATE.wixLogs)) {
        APP_STATE.wixLogs = [];
    }
    if (!APP_STATE.wixLogLevelFilter) {
        APP_STATE.wixLogLevelFilter = 'all';
    }
    if (typeof APP_STATE.wixLogSearchQuery !== 'string') {
        APP_STATE.wixLogSearchQuery = '';
    }
    renderSentCampaignLogs();
    renderFilteredWixLogs();
    if (!section.dataset.wixLogsFetchedOnce) {
        section.dataset.wixLogsFetchedOnce = '1';
        fetchWixLogs(false);
    }
}



const refreshBtnEl = document.getElementById('refreshWixLogsButton');
if (refreshBtnEl) {
    refreshBtnEl.addEventListener('click', () => fetchWixLogs(true));
}

const levelFilterEl = document.getElementById('wixLogLevelFilter');
if (levelFilterEl) {
    levelFilterEl.addEventListener('change', ev => {
        APP_STATE.wixLogLevelFilter = ev.target.value;
        saveWixLogPage(1);
        renderFilteredWixLogs();
    });
}

const searchInputEl = document.getElementById('wixLogSearchInput');
if (searchInputEl) {
    searchInputEl.addEventListener('input', ev => {
        APP_STATE.wixLogSearchQuery = ev.target.value;
        saveWixLogPage(1);
        renderSentCampaignLogs();
        renderFilteredWixLogs();
    });
}

ensureWixLogsAutoRefresh();