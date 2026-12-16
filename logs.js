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
    const backdropHtml = camp && camp.htmlContent ? buildCampaignBackdropHtml(camp.htmlContent, accent) : '';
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
        // Ignorar errores de almacenamiento local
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
        // Ignorar errores de almacenamiento local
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
    const allWebhooks = Array.isArray(entry.webhookEvents)
        ? entry.webhookEvents
        : recipients.flatMap(r => (Array.isArray(r.webhookEvents) ? r.webhookEvents : []));

    const state = {
        tab: 'category',
        statusFilter: 'all',
        query: ''
    };

    const overlay = document.createElement('div');
    overlay.id = 'sentCampaignDetailModal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(5,8,12,0.86);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:1rem;';

    const dialog = document.createElement('div');
    dialog.className = 'grid-panel';
    dialog.style.cssText = `position:relative;width:min(1040px,100%);max-height:90vh;overflow:hidden;display:flex;flex-direction:column;gap:0;padding:0;border-radius:var(--radius-lg);background:var(--bg-surface);border:1px solid var(--border-strong);box-shadow:var(--shadow-elevation);--accent-color:${visual.accent};`;

    const hero = document.createElement('div');
    hero.style.cssText = 'position:relative;overflow:hidden;padding:1.15rem 1.3rem;border-bottom:1px solid var(--border);background:linear-gradient(160deg,var(--bg-elevated) 0%,var(--bg-surface) 100%);display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;';
    if (visual.backdropHtml) {
        hero.insertAdjacentHTML('afterbegin', visual.backdropHtml);
    }

    const sentCount = Number(entry.sentCount || 0);
    const failedCount = Number(entry.failedCount || 0);
    const total = Number(entry.totalAttempted || sentCount + failedCount);
    const tsFormatted = formatTijuanaLogTimestamp(entry.sentAt || entry._createdDate || '');

    const heroLeft = document.createElement('div');
    heroLeft.style.cssText = 'position:relative;z-index:1;display:flex;flex-direction:column;gap:0.45rem;';
    heroLeft.innerHTML = `
        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <span class="company-dot" style="--company-color:${escapeHtmlBasic(visual.comp.color)};"></span>
            <span class="badge-teal">${escapeHtmlBasic(visual.comp.label)}</span>
            <span class="badge-gold">${escapeHtmlBasic(String(entry.status || 'ok').toUpperCase())}</span>
            ${entry.isTest ? '<span class="mono-tag">TEST</span>' : ''}
            ${visual.isDeleted ? '<span class="mono-tag">ELIMINADA</span>' : ''}
            <span class="mono-tag">${escapeHtmlBasic(tsFormatted)}</span>
        </div>
        <h3 class="display-title" style="margin:0;font-size:1.15rem;color:var(--text-main);">${escapeHtmlBasic(entry.campaignTitle || 'Campaña sin título')}</h3>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <span class="mono-tag">Enviados: ${sentCount}/${total}</span>
            <span class="mono-tag">Fallidos: ${failedCount}</span>
            <span class="mono-tag">Destinatarios: ${recipients.length}</span>
            <span class="mono-tag">Webhooks: ${allWebhooks.length}</span>
        </div>
    `;

    const heroActions = document.createElement('div');
    heroActions.style.cssText = 'position:relative;z-index:1;display:flex;align-items:center;gap:0.45rem;flex-shrink:0;';

    const jumpStatsBtn = document.createElement('button');
    jumpStatsBtn.type = 'button';
    jumpStatsBtn.className = 'btn-teal btn-sm';
    jumpStatsBtn.innerHTML = '<i class="fa-solid fa-chart-simple"></i> <span>Stats</span>';
    jumpStatsBtn.addEventListener('click', () => openCampaignInStatsFromLogs(entry));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'timeline-mini-icon';
    closeBtn.style.cssText = 'width:32px;height:32px;';
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    closeBtn.addEventListener('click', closeSentCampaignDetailModal);

    heroActions.appendChild(jumpStatsBtn);
    heroActions.appendChild(closeBtn);

    hero.appendChild(heroLeft);
    hero.appendChild(heroActions);

    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'padding:0.8rem 1.3rem;border-bottom:1px solid var(--border);display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;justify-content:space-between;background:var(--bg-elevated);';

    const tabsWrap = document.createElement('div');
    tabsWrap.style.cssText = 'display:flex;gap:0.4rem;flex-wrap:wrap;';

    const tabDefs = [
        { id: 'category', label: 'Por categoría', icon: 'fa-layer-group' },
        { id: 'contact', label: 'Por contacto', icon: 'fa-address-book' },
        { id: 'stream', label: 'Por envío y webhook', icon: 'fa-bolt' }
    ];

    const tabButtons = new Map();
    tabDefs.forEach(t => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-teal btn-sm';
        b.innerHTML = `<i class="fa-solid ${t.icon}"></i> <span>${t.label}</span>`;
        b.addEventListener('click', () => {
            state.tab = t.id;
            syncTabStyles();
            renderBody();
        });
        tabsWrap.appendChild(b);
        tabButtons.set(t.id, b);
    });

    const filtersWrap = document.createElement('div');
    filtersWrap.style.cssText = 'display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;';

    const statusSel = document.createElement('select');
    statusSel.className = 'grid-input compact-select';
    statusSel.innerHTML = `
        <option value="all">Todos los estados</option>
        <option value="sent">Enviados</option>
        <option value="failed">Fallidos</option>
    `;
    statusSel.addEventListener('change', () => {
        state.statusFilter = statusSel.value;
        renderBody();
    });

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'grid-input';
    searchInput.placeholder = 'Buscar contacto, correo, categoría o evento...';
    searchInput.style.cssText = 'width:240px;padding:0.38rem 0.65rem;';
    searchInput.addEventListener('input', () => {
        state.query = searchInput.value;
        renderBody();
    });

    filtersWrap.appendChild(statusSel);
    filtersWrap.appendChild(searchInput);

    toolbar.appendChild(tabsWrap);
    toolbar.appendChild(filtersWrap);

    const bodyScroll = document.createElement('div');
    bodyScroll.style.cssText = 'padding:1.15rem 1.3rem;overflow-y:auto;display:flex;flex-direction:column;gap:0.85rem;flex:1;background:var(--bg-surface);';

    function syncTabStyles() {
        tabButtons.forEach((btn, id) => {
            const active = state.tab === id;
            btn.classList.toggle('active-mode', active);
        });
    }

    function renderBody() {
        const grouped = groupRecipientsForDetail(recipients, state.statusFilter, state.query);
        bodyScroll.innerHTML = '';

        if (!grouped.filtered.length) {
            bodyScroll.innerHTML = '<div class="mono-tag">Sin registros que coincidan con el filtro actual</div>';
            return;
        }

        if (state.tab === 'category') {
            grouped.byCategory.forEach(catGroup => {
                const box = document.createElement('div');
                box.style.cssText = 'border:1px solid var(--border-strong);border-radius:var(--radius-md);padding:0.85rem 1rem;background:var(--bg-elevated);display:flex;flex-direction:column;gap:0.55rem;';

                const head = document.createElement('div');
                head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;padding-bottom:0.45rem;border-bottom:1px solid var(--border);';
                head.innerHTML = `
                    <div style="display:flex;align-items:center;gap:0.45rem;">
                        <span class="color-dot" style="--accent-color:${escapeHtmlBasic(catGroup.categoryColor)};"></span>
                        <strong style="color:var(--text-main);font-size:0.92rem;">${escapeHtmlBasic(catGroup.categoryName)}</strong>
                    </div>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        <span class="mono-tag">${catGroup.items.length} registros</span>
                        <span class="mono-tag">${catGroup.sent} enviados</span>
                        <span class="mono-tag">${catGroup.failed} fallidos</span>
                    </div>
                `;
                box.appendChild(head);

                catGroup.items.forEach(item => {
                    const row = document.createElement('div');
                    row.style.cssText = 'padding:0.55rem 0.7rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border);display:flex;flex-direction:column;gap:0.25rem;';
                    const whSummary = item.webhookEvents.length
                        ? item.webhookEvents.map(w => `${w.eventType || 'event'}${w.link ? ` (${w.link})` : ''}${w.dateIso ? ` @ ${formatTijuanaLogTimestamp(w.dateIso)}` : ''}`).join(' · ')
                        : 'Sin eventos webhook';
                    row.innerHTML = `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                            <span style="color:var(--text-main);font-size:0.84rem;"><strong>${escapeHtmlBasic(item.contactName)}</strong> &lt;${escapeHtmlBasic(item.email || 'sin correo')}&gt;</span>
                            <div style="display:flex;gap:0.35rem;align-items:center;flex-wrap:wrap;">
                                <span class="mono-tag">[${escapeHtmlBasic(item.status.toUpperCase())}]</span>
                                ${item.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(item.dateStr)}</span>` : ''}
                            </div>
                        </div>
                        <div class="wix-log-msg">Webhook: ${escapeHtmlBasic(whSummary)}</div>
                        ${item.error ? `<div class="wix-log-msg" style="color:#fca5a5;">Error: ${escapeHtmlBasic(item.error)}</div>` : ''}
                    `;
                    box.appendChild(row);
                });

                bodyScroll.appendChild(box);
            });
            return;
        }

        if (state.tab === 'contact') {
            grouped.byContact.forEach(cGroup => {
                const box = document.createElement('div');
                box.style.cssText = 'border:1px solid var(--border-strong);border-radius:var(--radius-md);padding:0.85rem 1rem;background:var(--bg-elevated);display:flex;flex-direction:column;gap:0.5rem;';

                const head = document.createElement('div');
                head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;padding-bottom:0.45rem;border-bottom:1px solid var(--border);';
                head.innerHTML = `
                    <div>
                        <strong style="color:var(--text-main);font-size:0.92rem;">${escapeHtmlBasic(cGroup.contactName)}</strong>
                        <span class="mono-tag" style="margin-left:0.35rem;">${escapeHtmlBasic(cGroup.email || 'sin correo')}</span>
                    </div>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        <span class="mono-tag">${escapeHtmlBasic(cGroup.categoryName)}</span>
                        <span class="mono-tag">${cGroup.events.length} envíos</span>
                        <span class="mono-tag">${cGroup.webhookEvents.length} webhooks</span>
                    </div>
                `;
                box.appendChild(head);

                cGroup.events.forEach(evItem => {
                    const evLine = document.createElement('div');
                    evLine.style.cssText = 'padding:0.45rem 0.65rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border);font-size:0.8rem;color:var(--text-main);';
                    evLine.textContent = `Envío [${evItem.status.toUpperCase()}] ${evItem.dateStr || ''}${evItem.error ? ` — ${evItem.error}` : ''}`;
                    box.appendChild(evLine);
                });

                cGroup.webhookEvents.forEach(wh => {
                    const whLine = document.createElement('div');
                    whLine.style.cssText = 'padding:0.45rem 0.65rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-gold);font-size:0.8rem;color:var(--gold-bright);';
                    const whTime = wh.dateIso ? formatTijuanaLogTimestamp(wh.dateIso) : '';
                    whLine.textContent = `Webhook [${String(wh.eventType || 'event').toUpperCase()}] ${whTime}${wh.link ? ` · Link: ${wh.link}` : ''}${wh.reason ? ` · Motivo: ${wh.reason}` : ''}`;
                    box.appendChild(whLine);
                });

                bodyScroll.appendChild(box);
            });
            return;
        }

        grouped.filtered.forEach(item => {
            const card = document.createElement('div');
            card.style.cssText = 'border:1px solid var(--border-strong);border-radius:var(--radius-md);padding:0.75rem 0.9rem;background:var(--bg-elevated);display:flex;flex-direction:column;gap:0.35rem;';
            const whHtml = item.webhookEvents.length
                ? item.webhookEvents.map(w => `<div class="wix-log-msg">Webhook [${escapeHtmlBasic(String(w.eventType || '').toUpperCase())}] ${w.dateIso ? escapeHtmlBasic(formatTijuanaLogTimestamp(w.dateIso)) : ''} ${escapeHtmlBasic(w.link || w.reason || '')}</div>`).join('')
                : '<div class="wix-log-msg">Sin eventos webhook asociados</div>';
            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                    <span style="color:var(--text-main);font-size:0.84rem;">#${item.index} · <strong>${escapeHtmlBasic(item.contactName)}</strong> (${escapeHtmlBasic(item.email || 'sin correo')})</span>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        <span class="mono-tag">${escapeHtmlBasic(item.categoryName)}</span>
                        <span class="mono-tag">[${escapeHtmlBasic(item.status.toUpperCase())}]</span>
                        ${item.dateStr ? `<span class="mono-tag">${escapeHtmlBasic(item.dateStr)}</span>` : ''}
                    </div>
                </div>
                ${item.error ? `<div class="wix-log-msg" style="color:#fca5a5;">Error: ${escapeHtmlBasic(item.error)}</div>` : ''}
                ${whHtml}
            `;
            bodyScroll.appendChild(card);
        });
    }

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

function renderSentCampaignLogs({
    containerId = 'wixCampaignLogsContainer',
    badgeId = 'wixCampaignLogsCountBadge',
    logsList = APP_STATE.wixCampaignLogs || [],
    campaignsList = APP_STATE.records.campaigns || [],
    statusFilter = APP_STATE.wixCampaignStatusFilter || 'all',
    searchQuery = APP_STATE.wixLogSearchQuery || ''
} = {}) {
    const container = document.getElementById(containerId);
    const badge = document.getElementById(badgeId);
    if (!container || !badge) return;

    const normalizedStatus = String(statusFilter || 'all').toLowerCase();
    const q = String(searchQuery || '').trim().toLowerCase();
    const activeCampaignIds = new Set(
        (campaignsList || []).map(c => String(c._id || '').trim()).filter(Boolean)
    );

    const combinedList = mergeSentCampaignLogs(
        logsList,
        APP_STATE.records.schedules || [],
        campaignsList,
        APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
    );

    const filtered = combinedList.filter(entry => {
        const st = String(entry.status || 'ok').toLowerCase();
        if (normalizedStatus !== 'all' && st !== normalizedStatus) return false;
        if (!q) return true;
        const title = String(entry.campaignTitle || '').toLowerCase();
        const company = String(entry.campaignCompany || '').toLowerCase();
        const recText = JSON.stringify(entry.recipientLogs || '').toLowerCase();
        return title.includes(q) || company.includes(q) || st.includes(q) || recText.includes(q);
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
        const visual = getCampaignVisualMeta(entry);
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
        title.textContent = `${entry.isTest ? '[TEST] ' : ''}${entry.campaignTitle || 'Campaña sin título'}`;

        top.appendChild(compDot);
        top.appendChild(title);

        const meta = document.createElement('div');
        meta.className = 'rich-tile-meta';
        meta.textContent = `${tsFormatted} · ${visual.comp.label} · ${st.toUpperCase()}${isDeletedCampaign ? ' · ELIMINADA' : ''}`;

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
        card.addEventListener('click', () => renderSentCampaignDetailModal(entry));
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
    const events = typeof deduplicateWebhookEvents === 'function'
        ? deduplicateWebhookEvents(webhookEvents)
        : (Array.isArray(webhookEvents) ? webhookEvents : []);

    return (schedules || [])
        .map(sch => {
            const logs = parseCampaignRecipientLogs(sch.sentLogs);
            const isTest = Boolean(sch.isTest || sch.isTestCampaign);
            const statusLower = String(sch.status || '').toLowerCase();
            if (!logs.length && !isTest && statusLower !== 'sent') return null;

            const camp = campById.get(String(sch.campaignId || '')) || null;
            const sentCount = logs.filter(l => !l.status || ['sent', 'delivered'].includes(String(l.status).toLowerCase())).length;
            const failedCount = logs.filter(l => ['failed', 'error'].includes(String(l.status).toLowerCase())).length;
            const totalAttempted = Math.max(logs.length, sentCount + failedCount);
            const sentEmails = new Set(logs.map(l => String((l && l.email) || '').trim().toLowerCase()).filter(Boolean));
            const campTitle = (camp && camp.title) || (logs[0] && logs[0].subject) || 'Campaña sin título';

            const matchedWebhooks = events.filter(ev => {
                const em = String((ev && ev.email) || '').trim().toLowerCase();
                if (!em || !sentEmails.has(em)) return false;
                if (ev.subject && camp && camp.title) {
                    return String(ev.subject).trim().toLowerCase() === String(camp.title).trim().toLowerCase();
                }
                return true;
            });

            const status = failedCount > 0 && sentCount > 0
                ? 'partial'
                : failedCount > 0 && sentCount === 0
                    ? 'error'
                    : 'ok';

            const lastLogDate = logs.length ? logs[logs.length - 1].date : '';
            return {
                _id: `sch_${sch._id}`,
                scheduleId: sch._id,
                campaignId: sch.campaignId || (camp ? camp._id : ''),
                campaignTitle: campTitle,
                campaignCompany: (camp && camp.company) || 'grupo6',
                isTest,
                status,
                sentAt: lastLogDate || sch.scheduledAt || sch._createdDate || '',
                sentCount,
                failedCount,
                totalAttempted,
                recipientLogs: logs,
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

    const lvlFilter = String(levelFilter || 'all').toLowerCase();
    const q = String(searchQuery || '').trim().toLowerCase();

    const filtered = (logsList || []).filter(entry => {
        const sev = classifyLogSeverity(entry);
        if (lvlFilter !== 'all' && sev.key !== lvlFilter && String(entry.level || '').toLowerCase() !== lvlFilter) {
            return false;
        }
        if (!q) return true;
        const src = String(entry.source || '').toLowerCase();
        const msg = String(entry.message || '').toLowerCase();
        return src.includes(q) || msg.includes(q) || sev.key.includes(q);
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
        const logKey = String(entry._id || `${entry.source || 'wix'}_${entry.timestamp || entry._createdDate || globalIdx}_${globalIdx}`);
        const isOpen = expandedSet.has(logKey);
        const tsFormatted = formatTijuanaLogTimestamp(entry.timestamp || entry._createdDate || '');
        const fullMsg = typeof entry.message === 'string' ? entry.message : JSON.stringify(entry);
        const shortSummary = summarizeLogMessage(fullMsg);

        return `
            <div class="wix-log-item ${sev.isError ? 'is-error' : ''}" data-log-key="${escapeHtmlBasic(logKey)}" style="border-left:1px solid ${sev.isError ? '#f43f5e' : 'var(--border)'};">
                <div class="wix-log-head" style="gap:0.5rem;align-items:center;">
                    <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;min-width:0;">
                        <span class="mono-tag">#${globalIdx + 1}</span>
                        <span class="mono-tag">[${sev.label}]</span>
                        <strong>${escapeHtmlBasic(entry.source || 'WIX')}</strong>
                        <span class="wix-log-msg" style="margin:0;">${escapeHtmlBasic(shortSummary)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.45rem;flex-shrink:0;">
                        <span>${escapeHtmlBasic(tsFormatted)}</span>
                        <button type="button" class="btn-teal btn-sm" data-toggle-log="${escapeHtmlBasic(logKey)}" style="padding:0.2rem 0.5rem;">
                            <span>${isOpen ? 'Ocultar' : 'Detalle'}</span>
                        </button>
                    </div>
                </div>
                <div class="wix-log-msg" data-log-detail style="display:${isOpen ? 'block' : 'none'};margin-top:0.45rem;padding-top:0.45rem;border-top:1px solid var(--border);white-space:pre-wrap;word-break:break-word;">${escapeHtmlBasic(fullMsg)}</div>
            </div>
        `;
    }).join('');

    const paginationHtml = `
        <div class="batch-bar wix-logs-sticky-pager" style="position:sticky;top:0;z-index:15;margin-top:0;margin-bottom:0.65rem;display:flex;align-items:center;justify-content:space-between;gap:0.65rem;flex-wrap:wrap;background:var(--bg-elevated);border:1px solid var(--border-teal);border-radius:var(--radius-md);box-shadow:var(--shadow-elevation);">
            <span class="mono-tag">Mostrando ${startIdx + 1}–${Math.min(startIdx + pageSlice.length, totalItems)} de ${totalItems} · Auto-refresh 30s</span>
            <div class="pager-stepper" style="display:inline-flex;align-items:center;gap:0.35rem;">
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
        APP_STATE.wixLogs = Array.isArray(res.logs) ? res.logs : [];
        APP_STATE.wixCampaignLogs = mergeSentCampaignLogs(
            Array.isArray(res.campaignLogs) ? res.campaignLogs : [],
            APP_STATE.records.schedules || [],
            APP_STATE.records.campaigns || [],
            APP_STATE.records.webhookEvents || APP_STATE.webhookEvents || []
        );
        renderSentCampaignLogs();
        renderFilteredWixLogs();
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