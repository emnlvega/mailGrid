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

function parseCampaignRecipientLogs(rawLogs) {
    if (Array.isArray(rawLogs)) return rawLogs;
    if (!rawLogs) return [];
    try {
        const parsed = typeof rawLogs === 'string' ? JSON.parse(rawLogs) : rawLogs;
        return Array.isArray(parsed) ? parsed : [];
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

    const state = {
        tab: 'category',
        statusFilter: 'all',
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

    const heroLeft = document.createElement('div');
    heroLeft.className = 'sched-wh-title-group scd-hero-left';
    heroLeft.innerHTML = `
        <div class="sched-wh-badges">
            <span class="company-dot" style="--company-color:${escapeHtmlBasic(visual.comp.color)};"></span>
            <span class="badge-teal">${escapeHtmlBasic(visual.comp.label)}</span>
            <span class="badge-gold">${escapeHtmlBasic(String(entry.status || 'ok').toUpperCase())}</span>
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
        const grouped = groupRecipientsForDetail(recipients, state.statusFilter, state.query);
        bodyScroll.innerHTML = '';

        if (!grouped.filtered.length) {
            bodyScroll.innerHTML = '<div class="contacts-empty-state"><span class="mono-tag">Sin registros que coincidan con el filtro actual</span></div>';
            return;
        }

        const listLayoutClass = state.layoutMode === 'grid' ? 'scd-cards-grid' : 'scd-cards-stack';
        const groupKeys = [];
        const rowKeys = [];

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

    controlsWrap.querySelector('.scd-search-input')?.addEventListener('input', ev => {
        state.query = ev.target.value || '';
        renderBody();
    });

    syncTabStyles();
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

function resolveWebhookLogInfo(entry = {}, rawMsg = '') {
    const text = String(rawMsg || '');
    const deletedSchedules = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : Array.isArray(APP_STATE.deletedSchedules)
            ? APP_STATE.deletedSchedules
            : [];
    const schedules = APP_STATE.records.schedules || [];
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
    const scheduleName = String(
        (matchedSch && matchedSch.name) ||
        (rawPrefixSch && rawPrefixSch.toLowerCase() !== 'sin schedule' ? rawPrefixSch : '') ||
        (matchedSch ? `Schedule ${String(matchedSch.originalScheduleId || matchedSch._id).slice(0, 8)}` : 'Sin schedule')
    ).trim();
    const campaignName = String(
        (prefixMatch && prefixMatch[2]) ||
        (matchedCamp && matchedCamp.title) ||
        'Sin campaña'
    ).trim();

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

    const summary = `webHook: ${scheduleName} - ${campaignName}: ${actionPhrase}`;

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

    const parsedPayloads = matchingRawEvents.map(ev => {
        let rawObj = ev;
        if (ev && typeof ev.rawPayload === 'string' && ev.rawPayload.trim()) {
            try {
                rawObj = JSON.parse(ev.rawPayload);
            } catch (e) {
                rawObj = ev;
            }
        }
        return {
            eventType: ev.eventType || rawObj.event || '',
            email: ev.email || rawObj.email || '',
            subject: ev.subject || rawObj.subject || '',
            messageId: ev.messageId || rawObj['message-id'] || '',
            link: ev.link || rawObj.link || '',
            reason: ev.reason || rawObj.reason || '',
            ip: ev.ip || rawObj.ip || '',
            userAgent: ev.userAgent || rawObj['user-agent'] || '',
            dateIso: ev.dateIso || ev.date || '',
            rawWebhook: rawObj
        };
    });

    const detailLines = [
        `Schedule: ${scheduleName}`,
        `Campaña: ${campaignName}`,
        `Contacto: ${contactName}${extractedEmail ? ` (${extractedEmail})` : ''}`,
        `Resumen: ${actionPhrase}`
    ];
    if (parsedPayloads.length) {
        parsedPayloads.forEach((p, idx) => {
            detailLines.push(`Evento #${idx + 1}: ${p.eventType || 'evento'}${p.link ? ` | Link: ${p.link}` : ''}${p.reason ? ` | Motivo: ${p.reason}` : ''}${p.ip ? ` | IP: ${p.ip}` : ''}`);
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
    const schedules = APP_STATE.records.schedules || [];
    const matchedSch = schId ? schedules.find(s => String(s._id || '') === schId) : null;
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
    const schedulesList = APP_STATE.records.schedules || [];
    const rawDeleted = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : Array.isArray(APP_STATE.deletedSchedules)
            ? APP_STATE.deletedSchedules
            : [];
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
    const sourceSchedules = [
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

            const matchedWebhooks = events.filter(ev => {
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
            const schId = String(sch._id || sch.originalScheduleId || '');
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

function mergeSentCampaignLogs(backendLogs = [], schedules = [], campaigns = [], webhookEvents = []) {
    const derived = buildDerivedSentCampaignLogs(schedules, campaigns, webhookEvents);
    const merged = [];
    const seenKeys = new Set();

    (Array.isArray(backendLogs) ? backendLogs : []).forEach(item => {
        if (!item || typeof item !== 'object') return;
        const key = String(item.scheduleId || item._id || `${item.campaignId || ''}_${item.sentAt || ''}`);
        seenKeys.add(key);
        merged.push(item);
    });

    derived.forEach(item => {
        const key = String(item.scheduleId || item._id || '');
        if (!seenKeys.has(key)) {
            seenKeys.add(key);
            merged.push(item);
        }
    });

    return merged;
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

    const rawDeleted = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : Array.isArray(APP_STATE.deletedSchedules)
            ? APP_STATE.deletedSchedules
            : [];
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

    const combinedLogs = [...(logsList || []), ...deletedLogEntries];
    const lvlFilter = String(levelFilter || 'all').toLowerCase();
    const q = String(searchQuery || '').trim().toLowerCase();

    const filtered = combinedLogs.filter(entry => {
        const sev = classifyLogSeverity(entry);
        if (lvlFilter !== 'all' && sev.key !== lvlFilter && String(entry.level || '').toLowerCase() !== lvlFilter) {
            return false;
        }
        if (!q) return true;
        const src = String(entry.source || entry.origin || entry.module || entry.component || entry.tag || entry.category || '').toLowerCase();
        const msg = String(entry.message || entry.msg || entry.text || entry.log || entry.details || entry.error || entry.description || '').toLowerCase();
        const rawJson = JSON.stringify(entry).toLowerCase();
        return src.includes(q) || msg.includes(q) || sev.key.includes(q) || rawJson.includes(q);
    });

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / WIX_LOGS_PAGE_SIZE));
    const currentPage = Math.min(Math.max(1, loadSavedWixLogPage()), totalPages);
    APP_STATE.wixLogPage = currentPage;

    badge.textContent = `${totalItems} (Pág ${currentPage}/${totalPages})`;

    if (!totalItems) {
        container.innerHTML = '<span class="mono-tag">Sin logs que coincidan con el filtro</span>';
        return;
    }

    const startIdx = (currentPage - 1) * WIX_LOGS_PAGE_SIZE;
    const pageSlice = filtered.slice(startIdx, startIdx + WIX_LOGS_PAGE_SIZE);

    const itemsHtml = pageSlice.map((entry, idx) => {
        const globalIdx = startIdx + idx;
        const sev = classifyLogSeverity(entry);
        const srcLabel = entry.source || entry.origin || entry.module || entry.component || entry.tag || 'WIX';
        const isWebhookRow = String(srcLabel).toLowerCase() === 'post_brevowebhook';
        const isDeletedRow = String(srcLabel).toUpperCase() === 'DELETED_SCHEDULE';
        const delMeta = isDeletedRow ? getDeletedScheduleMeta(entry) : null;
        const logKey = String(entry._id || `${srcLabel}_${entry.timestamp || entry._createdDate || globalIdx}_${globalIdx}`);
        const isOpen = expandedSet.has(logKey);
        const tsFormatted = formatTijuanaLogTimestamp(entry.timestamp || entry.dateIso || entry.date || entry.createdAt || entry._createdDate || '');
        const rawMsg = entry.message ?? entry.msg ?? entry.text ?? entry.log ?? entry.details ?? entry.error ?? entry.description ?? entry;
        const fullRawMsg = typeof rawMsg === 'string' ? rawMsg : JSON.stringify(rawMsg);

        const whResolved = isWebhookRow ? resolveWebhookLogInfo(entry, fullRawMsg) : null;
        const displayPlain = isWebhookRow ? whResolved.summary : `${srcLabel}: ${summarizeLogMessage(fullRawMsg)}`;
        const detailPlain = isWebhookRow ? whResolved.detailText : fullRawMsg;

        const displayHtml = isWebhookRow
            ? formatWebhookSummaryHtml(displayPlain)
            : `<span class="log-tok-plain">${escapeHtmlBasic(displayPlain)}</span>`;
        const detailHtml = formatLogDetailHtml(detailPlain);

        const borderColor = delMeta ? delMeta.rowBorder : (sev.isError ? '#f43f5e' : 'var(--border)');
        const bgColor = delMeta ? delMeta.rowBg : 'transparent';
        const tagLabel = delMeta ? delMeta.badgeText : sev.label;
        const filterStyle = delMeta && delMeta.grayscale ? 'filter:grayscale(100%);' : '';

        return `
            <div class="wix-log-item ${sev.isError ? 'is-error' : ''}" data-log-key="${escapeHtmlBasic(logKey)}" style="border:1px solid ${borderColor};border-left:4px solid ${borderColor};background:${bgColor};${filterStyle}">
                <div class="wix-log-head">
                    <div class="wix-log-head-left">
                        <span class="mono-tag">#${globalIdx + 1}</span>
                        <span class="mono-tag" style="${delMeta ? `color:${delMeta.accent};border-color:${delMeta.accent};` : ''}">[${escapeHtmlBasic(tagLabel)}]</span>
                        <strong class="wix-log-summary" style="${delMeta ? `color:${delMeta.accent};` : ''}">${displayHtml}</strong>
                    </div>
                    <div class="wix-log-head-right">
                        <span>${escapeHtmlBasic(tsFormatted)}</span>
                        <button type="button" class="btn-teal btn-sm wix-log-toggle-btn" data-toggle-log="${escapeHtmlBasic(logKey)}">
                            <span>${isOpen ? 'Ocultar' : 'Detalle'}</span>
                        </button>
                    </div>
                </div>
                <div class="wix-log-msg wix-log-detail-box" data-log-detail style="display:${isOpen ? 'block' : 'none'};">${detailHtml}</div>
            </div>
        `;
    }).join('');

    const paginationHtml = `
        <div class="batch-bar wix-logs-sticky-pager">
            <span class="mono-tag">Mostrando ${startIdx + 1}–${Math.min(startIdx + pageSlice.length, totalItems)} de ${totalItems} · Auto-refresh 30s</span>
            <div class="pager-stepper">
                <button type="button" class="pager-btn" data-wix-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''} title="Página anterior">
                    <i class="fa-solid fa-chevron-left"></i><span>&lt;</span>
                </button>
                <span class="mono-tag pager-label">Pág ${currentPage} / ${totalPages}</span>
                <button type="button" class="pager-btn" data-wix-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''} title="Página siguiente">
                    <i class="fa-solid fa-chevron-right"></i><span>&gt;</span>
                </button>
            </div>
        </div>
    `;

    container.innerHTML = `${paginationHtml}<div class="stack-list">${itemsHtml}</div>`;

    container.querySelectorAll('[data-toggle-log]').forEach(btn => {
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            const key = btn.dataset.toggleLog;
            const itemEl = btn.closest('.wix-log-item');
            const detailEl = itemEl ? itemEl.querySelector('[data-log-detail]') : null;
            const nowExpanded = !expandedSet.has(key);
            if (nowExpanded) expandedSet.add(key);
            else expandedSet.delete(key);
            APP_STATE.expandedWixLogIds = Array.from(expandedSet);
            if (detailEl) detailEl.style.display = nowExpanded ? 'block' : 'none';
            btn.querySelector('span').textContent = nowExpanded ? 'Ocultar' : 'Detalle';
        });
    });

    container.querySelectorAll('[data-wix-page]').forEach(btn => {
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (btn.disabled) return;
            saveWixLogPage(Number(btn.dataset.wixPage));
            renderFilteredWixLogs({ containerId, badgeId, logsList, levelFilter, searchQuery });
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

async function fetchWixLogs(showToast = true) {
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
        APP_STATE.wixLogs = rawLogs;
        APP_STATE.DeletedSchedules = rawDeletedSchedules;
        APP_STATE.wixCampaignLogs = mergeSentCampaignLogs(
            rawCampLogs,
            APP_STATE.records.schedules || [],
            APP_STATE.records.campaigns || [],
            APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
        );
        renderSentCampaignLogs();
        renderFilteredWixLogs();
        if (typeof renderAllSchedulesList === 'function') {
            renderAllSchedulesList();
        }
        if (showToast) notifyStatus('Wix logs actualizados');
    } catch (err) {
        APP_STATE.wixCampaignLogs = mergeSentCampaignLogs(
            [],
            APP_STATE.records.schedules || [],
            APP_STATE.records.campaigns || [],
            APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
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