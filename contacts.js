function normalizeSearchText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function buildContactSemanticIndex(contact) {
    const cat = resolveCategoryForContact(contact);
    const domain = String(contact.email || '').split('@')[1] || '';
    const isPaused = contact.active === false;
    const status = String(contact.status || (isPaused ? 'unsubscribed' : 'active')).toLowerCase();
    const tags = Array.isArray(contact.tags) ? contact.tags.join(' ') : '';

    return normalizeSearchText([
        contact.name,
        contact.email,
        domain,
        cat ? cat.name : 'sin categoria',
        isPaused ? 'pausado inactivo paused' : 'activo active',
        status === 'bounced' ? 'rebotado bounce bounced' : '',
        status === 'unsubscribed' ? 'baja desuscrito unsubscribed' : '',
        status,
        tags,
        contact.notes
    ].filter(Boolean).join(' '));
}

function isBlockedContactsFilterActive() {
    const filterVal = String(APP_STATE.selectedFilterCategory || '').trim();
    if (filterVal === BLOCKED_CATEGORY_ID || filterVal.toLowerCase() === 'bloqueados') return true;
    return Boolean(APP_STATE.showBlockedContacts);
}

function getContactCategoryIdsWithoutBlocked(contact) {
    const blockedIds = getBlockedCategoryIds();
    return Array.from(getContactCategoryIds(contact)).filter(
        id => !blockedIds.has(String(id).trim().toLowerCase())
    );
}

async function runBatchWithProgress({ title, items, concurrency = 2, chunkDelayMs = 650, maxRetries = 4, getLabel, worker }) {
    const list = Array.isArray(items) ? items : [];
    const total = list.length;
    if (!total) return [];

    let overlay = document.getElementById('batchProgressOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'batchProgressOverlay';
        overlay.className = 'sched-wh-overlay';
        overlay.innerHTML = `
            <div class="sched-wh-dialog" style="width:min(520px,100%);padding:1.25rem;gap:0.85rem;">
                <div class="csv-summary-head">
                    <span id="batchProgressTitle" class="badge-gold">PROCESANDO</span>
                    <span id="batchProgressPct" class="mono-tag">0%</span>
                </div>
                <div class="cat-progress-track" style="height:10px;margin-top:0;">
                    <div id="batchProgressBar" class="cat-progress-fill" style="width:0%;"></div>
                </div>
                <div id="batchProgressCurrent" class="mono-tag" style="color:var(--text-main);word-break:break-word;">Preparando...</div>
                <div id="batchProgressCounts" class="muted-copy">0 / ${total}</div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    const titleEl = document.getElementById('batchProgressTitle');
    const pctEl = document.getElementById('batchProgressPct');
    const barEl = document.getElementById('batchProgressBar');
    const curEl = document.getElementById('batchProgressCurrent');
    const cntEl = document.getElementById('batchProgressCounts');

    if (titleEl) titleEl.textContent = title || 'PROCESANDO';

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    const runWithRetry = async (item, idx) => {
        let attempt = 0;
        while (true) {
            try {
                return await worker(item, idx);
            } catch (err) {
                attempt++;
                if (attempt > maxRetries) throw err;
                const waitMs = Math.min(15000, 1200 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 400);
                updateProgress(`Cuota Wix (WDE0014), reintento ${attempt}/${maxRetries} en ${Math.round(waitMs / 1000)}s...`);
                await sleep(waitMs);
            }
        }
    };

    let done = 0;
    const results = [];

    const updateProgress = label => {
        const pct = Math.min(100, Math.round((done / total) * 100));
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (barEl) barEl.style.width = `${pct}%`;
        if (curEl) curEl.textContent = label;
        if (cntEl) cntEl.textContent = `${done} / ${total}`;
    };

    overlay.classList.remove('hidden-view');
    updateProgress('Iniciando lote...');

    for (let i = 0; i < total; i += concurrency) {
        const chunk = list.slice(i, i + concurrency);
        const firstLabel = getLabel ? getLabel(chunk[0], i) : String(chunk[0]);
        updateProgress(`Procesando (${done + 1}-${Math.min(total, done + chunk.length)} de ${total}): ${firstLabel}`);

        const settled = await Promise.allSettled(
            chunk.map((item, idx) => runWithRetry(item, i + idx))
        );
        results.push(...settled);

        done += chunk.length;
        const lastLabel = getLabel ? getLabel(chunk[chunk.length - 1], i + chunk.length - 1) : String(chunk[chunk.length - 1]);
        updateProgress(`Completados ${done}/${total}: ${lastLabel}`);

        if (i + concurrency < total && chunkDelayMs > 0) {
            await sleep(chunkDelayMs);
        }
    }

    updateProgress('Actualizando lista...');
    overlay.classList.add('hidden-view');
    return results;
}

async function unblockContactsToUncategorized(contactsList) {
    const items = (Array.isArray(contactsList) ? contactsList : [contactsList]).filter(Boolean);
    if (!items.length) return;

    const blockedIds = getBlockedCategoryIds();
    await runContactsBatchAction({
        title: 'DESBLOQUEANDO',
        items,
        action: 'bulkUpdate',
        chunkDelayMs: 700,
        buildItemPayload: contact => {
            const remainingIds = Array.from(getContactCategoryIds(contact)).filter(
                id => !blockedIds.has(String(id).trim().toLowerCase())
            );
            return {
                ...contact,
                _id: contact._id,
                categoryId: '',
                category_id: '',
                categoriaId: '',
                category: '',
                categoryIds: remainingIds,
                blocked: false,
                isBlocked: false,
                active: true,
                status: 'active'
            };
        }
    });

    const clearedIds = new Set(items.map(c => String(c._id)));
    const blockedSet = new Set(Array.from(blockedIds).map(id => String(id).trim().toLowerCase()));
    APP_STATE.records.contacts = (APP_STATE.records.contacts || []).map(c => {
        if (!clearedIds.has(String(c._id))) return c;
        const rem = Array.from(getContactCategoryIds(c)).filter(id => !blockedSet.has(String(id).trim().toLowerCase()));
        return {
            ...c,
            categoryId: '',
            category_id: '',
            categoriaId: '',
            category: '',
            categoryIds: rem,
            blocked: false,
            isBlocked: false,
            active: true,
            status: 'active'
        };
    });

    renderRecordList('contacts');
    renderRecordList('categories');
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    renderRecordList('contacts');
    renderRecordList('categories');
    notifyStatus('Contactos desbloqueados');
}


function syncBlockedContactsButtonState() {
    const btn = document.getElementById('toggleBlockedContactsBtn');
    if (!btn) return;
    const active = isBlockedContactsFilterActive();
    btn.classList.toggle('active-mode', active);
    btn.setAttribute('aria-pressed', String(active));
}

function isProblematicContact(contact) {
    if (!contact) return false;
    if (contact.active === false) return true;
    const st = String(contact.status || '').trim().toLowerCase();
    const bounceType = String(contact.bounceType || contact.bounce_type || '').trim().toLowerCase();
    const problematicSet = new Set([
        'bounced',
        'soft_bounce',
        'hard_bounce',
        'soft-bounce',
        'hard-bounce',
        'unsubscribed',
        'invalid',
        'spam'
    ]);
    return problematicSet.has(st) || bounceType === 'soft' || bounceType === 'hard';
}

function scheduleContactsRefresh(delayMs = 250) {
    clearTimeout(scheduleContactsRefresh.timer);
    scheduleContactsRefresh.timer = setTimeout(() => {
        refreshContactsFromBackend();
    }, delayMs);
}

async function refreshContactsFromBackend() {
    if (APP_STATE.isRefreshingContacts) {
        APP_STATE.pendingContactsRefresh = true;
        return;
    }
    APP_STATE.isRefreshingContacts = true;
    try {
        await Promise.all([
            syncRecord('contacts', 'list'),
            syncRecord('categories', 'list')
        ]);
    } finally {
        APP_STATE.isRefreshingContacts = false;
        if (APP_STATE.pendingContactsRefresh) {
            APP_STATE.pendingContactsRefresh = false;
            scheduleContactsRefresh(120);
        }
    }
}

function getSelectedFilterCategories() {
    if (!Array.isArray(APP_STATE.selectedFilterCategories)) {
        APP_STATE.selectedFilterCategories = [];
        const legacy = String(APP_STATE.selectedFilterCategory || '').trim();
        if (legacy && legacy !== BLOCKED_CATEGORY_ID && legacy.toLowerCase() !== 'bloqueados') {
            APP_STATE.selectedFilterCategories = [legacy];
        }
    }
    return APP_STATE.selectedFilterCategories;
}

function syncSubscriberCategoryButtonsState() {
    const selected = new Set(getSelectedFilterCategories().map(v => String(v)));
    const container = document.getElementById('subscriberCategoryFilterRow');
    if (!container) return;
    container.querySelectorAll('[data-filter-cat]').forEach(btn => {
        const val = String(btn.dataset.filterCat || '');
        const isActive = val === '__all__' ? selected.size === 0 : selected.has(val);
        btn.classList.toggle('is-picked', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });
}

function renderSubscriberCategoryFilterRow(row) {
    if (!row) return;
    ensureSubscriberCategoryFilterStyles();

    const removeSelectControl = el => {
        if (!el) return;
        const wrap = el.closest('.custom-select-wrap, .dropdown, .select-wrap, .field-group, label');
        if (wrap && wrap !== row && !wrap.contains(row)) {
            wrap.remove();
        } else {
            el.remove();
        }
    };

    const catSelect = document.getElementById('filterCategorySelect');
    const tagSelect = document.getElementById('filterContactTagSelect');
    removeSelectControl(catSelect);
    removeSelectControl(tagSelect);
    row.querySelectorAll('[data-for="filterCategorySelect"], [data-for="filterContactTagSelect"]').forEach(el => el.remove());

    let topRow = row.querySelector('.subscribers-filters-top-row');
    if (!topRow) {
        topRow = document.createElement('div');
        topRow.className = 'subscribers-filters-top-row';
        const existingChildren = Array.from(row.children).filter(el => el.id !== 'subscriberCategoryFilterRow');
        existingChildren.forEach(el => topRow.appendChild(el));
        row.prepend(topRow);
    }

    const sortSelect = document.getElementById('contactSortSelect');
    const sortWrap = sortSelect?.closest('.custom-select-wrap, .dropdown, .select-wrap') || sortSelect;
    if (sortWrap && sortWrap.parentElement !== topRow) {
        topRow.appendChild(sortWrap);
    }

    let container = document.getElementById('subscriberCategoryFilterRow');
    if (!container) {
        container = document.createElement('div');
        container.id = 'subscriberCategoryFilterRow';
        container.className = 'subscribers-cat-pills-row';
        row.appendChild(container);
    }

    const categories = getVisibleCategories();

    const makeBtn = (val, label, color) => {
        const fullLabel = String(label || 'Categoría');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.filterCat = val;
        btn.className = 'sub-cat-pill';
        btn.title = fullLabel;
        if (color) btn.style.setProperty('--cat-color', color);
        btn.innerHTML = `<span class="sub-cat-pill-label">${fullLabel}</span>`;
        btn.addEventListener('click', () => {
            APP_STATE.showBlockedContacts = false;
            if (APP_STATE.selectedFilterCategory === BLOCKED_CATEGORY_ID) {
                APP_STATE.selectedFilterCategory = '';
            }
            const current = new Set(getSelectedFilterCategories().map(v => String(v)));
            if (val === '__all__') {
                current.clear();
            } else if (current.has(val)) {
                current.delete(val);
            } else {
                current.add(val);
            }
            APP_STATE.selectedFilterCategories = Array.from(current);
            APP_STATE.selectedFilterCategory = APP_STATE.selectedFilterCategories.length === 1
                ? APP_STATE.selectedFilterCategories[0]
                : '';
            APP_STATE.contactsPage = 1;
            syncBlockedContactsButtonState();
            syncSubscriberCategoryButtonsState();
            renderRecordList('contacts');
        });
        return btn;
    };

    container.innerHTML = '';
    container.appendChild(makeBtn('__all__', 'Todas', '#94a3b8'));
    container.appendChild(makeBtn('__none__', 'Sin categoría', '#64748b'));
    categories.forEach(cat => {
        container.appendChild(makeBtn(String(cat._id), cat.name || 'Categoría', cat.color || '#5aa9d6'));
    });

    syncSubscriberCategoryButtonsState();
}

function replaceProblematicWithBlockedButton() {
    const probBtn = document.querySelector('[data-contact-status-filter="problematic"]');
    const row = probBtn?.parentElement || document.querySelector('.subscribers-filters-row');
    if (!row) return;

    let btn = document.getElementById('toggleBlockedContactsBtn');
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'toggleBlockedContactsBtn';
        btn.className = 'btn-teal btn-sm';
        btn.innerHTML = '<i class="fa-solid fa-user-lock"></i><span>Bloqueados</span>';
        btn.addEventListener('click', () => {
            const next = !isBlockedContactsFilterActive();
            APP_STATE.showBlockedContacts = next;
            APP_STATE.selectedFilterCategories = [];
            APP_STATE.selectedFilterCategory = next ? BLOCKED_CATEGORY_ID : '';
            APP_STATE.contactsPage = 1;
            syncBlockedContactsButtonState();
            syncSubscriberCategoryButtonsState();
            renderRecordList('contacts');
            scheduleContactsRefresh(0);
        });
    }

    btn.style.borderColor = '#ff1e1e';
    btn.style.color = '#ff4d4d';

    if (probBtn && probBtn.parentElement === row) {
        row.replaceChild(btn, probBtn);
    } else if (!btn.parentElement) {
        row.appendChild(btn);
    }
    renderSubscriberCategoryFilterRow(row);
    syncBlockedContactsButtonState();
}

function ensureBlockedContactsButton() {
    replaceProblematicWithBlockedButton();
}

function ensureSubscriberCategoryFilterStyles() {
    if (document.getElementById('subscriberCategoryFilterStyles')) return;
    const style = document.createElement('style');
    style.id = 'subscriberCategoryFilterStyles';
    style.textContent = `
        .subscribers-filters-row {
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 0.45rem;
        }
        .subscribers-filters-top-row {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.35rem;
            width: 100%;
        }
        .subscribers-filters-top-row > .custom-select-wrap,
        .subscribers-filters-top-row > .dropdown,
        .subscribers-filters-top-row > .select-wrap,
        .subscribers-filters-top-row > select {
            margin-left: auto;
        }
        .subscribers-cat-pills-row {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.3rem;
            width: 100%;
            min-width: 0;
        }
        .sub-cat-pill {
            display: inline-flex;
            align-items: center;
            height: 24px;
            max-width: 155px;
            padding: 0 0.55rem;
            border-radius: var(--radius-sm, 6px);
            border: 1px solid color-mix(in srgb, var(--cat-color, #5aa9d6) 65%, transparent);
            background: color-mix(in srgb, var(--cat-color, #5aa9d6) 14%, transparent);
            color: var(--text-main);
            font-family: var(--font-mono);
            font-size: 0.69rem;
            font-weight: 500;
            line-height: 1;
            cursor: pointer;
            transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
        }
        .sub-cat-pill:hover {
            border-color: var(--cat-color, #5aa9d6);
            background: color-mix(in srgb, var(--cat-color, #5aa9d6) 24%, transparent);
        }
        .sub-cat-pill.is-picked {
            border-color: var(--cat-color, #5aa9d6);
            background: color-mix(in srgb, var(--cat-color, #5aa9d6) 36%, transparent);
            color: #ffffff;
            font-weight: 700;
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cat-color, #5aa9d6) 75%, transparent);
        }
        .sub-cat-pill-label {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            min-width: 0;
        }
    `;
    document.head.appendChild(style);
}

function getFilteredSortedContacts() {
    let items = [...(APP_STATE.records.contacts || [])];
    const blockedMode = isBlockedContactsFilterActive();
    const selectedCats = getSelectedFilterCategories();

    if (blockedMode) {
        items = items.filter(c => isContactInBlockedCategory(c));
    } else if (selectedCats.length) {
        const includeNone = selectedCats.includes('__none__');
        const targetIds = selectedCats.filter(v => v !== '__none__').map(v => String(v));
        const targetNames = new Set(
            targetIds
                .map(id => (APP_STATE.records.categories || []).find(c => String(c._id) === id))
                .filter(Boolean)
                .map(c => String(c.name || '').trim().toLowerCase())
        );
        items = items.filter(c => {
            if (isContactInBlockedCategory(c)) return false;
            if (includeNone && !resolveCategoryForContact(c)) return true;
            const ids = getContactCategoryIds(c);
            if (targetIds.some(id => ids.has(id))) return true;
            for (const v of ids) {
                if (targetNames.has(v.toLowerCase())) return true;
            }
            return false;
        });
    } else if (APP_STATE.selectedFilterCategory === '__none__') {
        items = items.filter(c => !resolveCategoryForContact(c) && !isContactInBlockedCategory(c));
    } else if (APP_STATE.selectedFilterCategory) {
        const filterCat = (APP_STATE.records.categories || []).find(
            c => String(c._id) === String(APP_STATE.selectedFilterCategory)
        );
        const filterName = filterCat ? String(filterCat.name || '').trim().toLowerCase() : '';
        items = items.filter(c => {
            const ids = getContactCategoryIds(c);
            if (ids.has(String(APP_STATE.selectedFilterCategory))) return true;
            if (filterName) {
                for (const v of ids) {
                    if (v.toLowerCase() === filterName) return true;
                }
            }
            return false;
        });
    } else {
        items = items.filter(c => !isContactInBlockedCategory(c));
    }

    if (APP_STATE.selectedContactTag) {
        const targetTag = normalizeSearchText(APP_STATE.selectedContactTag);
        items = items.filter(c =>
            Array.isArray(c.tags) && c.tags.some(t => normalizeSearchText(t) === targetTag)
        );
    }

    const statusFilter = APP_STATE.contactStatusFilter || 'all';
    if (!blockedMode) {
        if (statusFilter === 'active') {
            items = items.filter(c => !isProblematicContact(c));
        } else if (statusFilter === 'paused') {
            items = items.filter(c => c.active === false);
        } else if (statusFilter === 'problematic' || APP_STATE.onlyProblematicContacts) {
            items = items.filter(c => isProblematicContact(c));
        } else if (statusFilter === 'uncategorized') {
            items = items.filter(c => !resolveCategoryForContact(c));
        }
    }

    const tokens = normalizeSearchText(APP_STATE.contactSearchQuery)
        .split(/\s+/)
        .filter(Boolean);

    if (tokens.length) {
        items = items.filter(c => {
            const corpus = buildContactSemanticIndex(c);
            return tokens.every(tok => corpus.includes(tok));
        });
    }

    const sortBy = APP_STATE.contactSortBy || 'recent';
    if (sortBy === 'name_asc') {
        items.sort((a, b) => String(a.name || a.email || '').localeCompare(String(b.name || b.email || ''), 'es', { sensitivity: 'base' }));
    } else if (sortBy === 'email_asc') {
        items.sort((a, b) => String(a.email || '').localeCompare(String(b.email || ''), 'es', { sensitivity: 'base' }));
    }

    return items;
}

function getPaginatedContacts(filteredItems) {
    const pageSize = Number(APP_STATE.contactsPageSize || 24);
    const total = filteredItems.length;
    if (pageSize <= 0) {
        return { pageItems: filteredItems, total, page: 1, totalPages: 1, startIdx: total ? 1 : 0, endIdx: total };
    }
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, Number(APP_STATE.contactsPage || 1)), totalPages);
    APP_STATE.contactsPage = page;
    const start = (page - 1) * pageSize;
    const pageItems = filteredItems.slice(start, start + pageSize);
    return {
        pageItems,
        total,
        page,
        totalPages,
        startIdx: total ? start + 1 : 0,
        endIdx: start + pageItems.length
    };
}

function selectContactRange(visibleIds, anchorId, targetId, mode = 'add') {
    const a = visibleIds.indexOf(anchorId);
    const b = visibleIds.indexOf(targetId);
    if (a === -1 || b === -1) {
        applySelectionState('contacts', targetId, mode);
        return;
    }
    const [from, to] = a < b ? [a, b] : [b, a];
    for (let i = from; i <= to; i++) {
        applySelectionState('contacts', visibleIds[i], mode);
    }
}

function selectContactsScope(scope = 'page') {
    const filtered = getFilteredSortedContacts();
    const targetList = scope === 'all' ? filtered : getPaginatedContacts(filtered).pageItems;
    if (!targetList.length) return;
    const allSelected = targetList.every(item => APP_STATE.selectedIds.contacts.has(item._id));
    const mode = allSelected ? 'remove' : 'add';
    targetList.forEach(item => applySelectionState('contacts', item._id, mode));
    notifyStatus(allSelected ? `${targetList.length} contactos deseleccionados` : `${targetList.length} contactos seleccionados`);
}

function renderContactsPaginationBar(meta) {
    const bar = document.getElementById('contactsPaginationBar');
    if (!bar) return;
    const allPageSelected = meta.pageItems.length > 0 && meta.pageItems.every(c => APP_STATE.selectedIds.contacts.has(c._id));
    const currentSize = Number(APP_STATE.contactsPageSize || 24);
    const scalePct = Math.round((APP_STATE.contactsCardScale || 1) * 100);
    const presets = [12, 24, 48, 96, 200];

    bar.innerHTML = `
        <div class="subbar-left">
            <button type="button" id="selectPageContactsButton" class="subbar-select-all ${allPageSelected ? 'is-active' : ''}" aria-pressed="${allPageSelected}" title="Seleccionar o deseleccionar esta página">
                <i class="${allPageSelected ? 'fa-solid fa-square-check' : 'fa-regular fa-square'}"></i>
                <span>Página (${meta.startIdx}-${meta.endIdx} de ${meta.total})</span>
            </button>
            <button type="button" id="quickSelectAllContactsLink" class="subbar-link-btn">
                Seleccionar todos (${meta.total})
            </button>
        </div>
        <div class="subbar-right" role="navigation" aria-label="Paginación de contactos">
            <div class="card-scale-stepper" title="Tamaño de tarjetas">
                <button type="button" id="contactCardSmallerBtn" class="pager-btn" aria-label="Hacer tarjetas más pequeñas">
                    <i class="fa-solid fa-minus"></i>
                </button>
                <span id="contactCardScaleLabel" class="mono-tag pager-label">${scalePct}%</span>
                <button type="button" id="contactCardBiggerBtn" class="pager-btn" aria-label="Hacer tarjetas más grandes">
                    <i class="fa-solid fa-plus"></i>
                </button>
            </div>
            <input type="number" id="contactsPageSizeInput" class="grid-input compact-select custom-page-size-input" min="1" max="5000" value="${currentSize > 0 ? currentSize : 24}" aria-label="Cantidad por página">
            <div class="pager-stepper">
                <button type="button" id="contactsPrevPageBtn" class="pager-btn" aria-label="Página anterior">
                    <i class="fa-solid fa-chevron-left"></i>
                </button>
                <span class="mono-tag pager-label" style="display:inline-flex;align-items:center;gap:2px;">
                    <span id="contactsPageJumpTrigger" contenteditable="true" spellcheck="false" role="textbox" aria-label="Número de página" style="outline:none;border:none;background:transparent;color:inherit;font:inherit;padding:0;margin:0;min-width:1ch;text-align:right;cursor:text;">${meta.page}</span>
                    <span>/ ${meta.totalPages}</span>
                </span>
                <button type="button" id="contactsNextPageBtn" class="pager-btn" aria-label="Página siguiente">
                    <i class="fa-solid fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `;

    applyContactCardScale(APP_STATE.contactsCardScale || 1);

    document.getElementById('contactCardSmallerBtn')?.addEventListener('click', () => {
        applyContactCardScale((APP_STATE.contactsCardScale || 1) - 0.1);
    });
    document.getElementById('contactCardBiggerBtn')?.addEventListener('click', () => {
        applyContactCardScale((APP_STATE.contactsCardScale || 1) + 0.1);
    });
    document.getElementById('selectPageContactsButton')?.addEventListener('click', () => {
        selectContactsScope('page');
        renderContactsPaginationBar(meta);
    });
    document.getElementById('quickSelectAllContactsLink')?.addEventListener('click', () => {
        selectContactsScope('all');
        renderContactsPaginationBar(meta);
    });

    const sizeInput = document.getElementById('contactsPageSizeInput');
    if (sizeInput) {
        let prevVal = Number(sizeInput.value) || currentSize || 24;
        sizeInput.addEventListener('input', ev => {
            const raw = String(ev.target.value || '').trim();
            if (!raw) return;
            const parsed = Math.max(1, Number(raw));
            if (!Number.isFinite(parsed)) return;
            const delta = parsed - prevVal;
            if (Math.abs(delta) === 1 && presets.includes(prevVal)) {
                const idx = presets.indexOf(prevVal);
                const nextPreset = presets[Math.max(0, Math.min(presets.length - 1, idx + (delta > 0 ? 1 : -1)))];
                ev.target.value = String(nextPreset);
                prevVal = nextPreset;
                APP_STATE.contactsPageSize = nextPreset;
            } else {
                prevVal = parsed;
                APP_STATE.contactsPageSize = parsed;
            }
            APP_STATE.contactsPage = 1;
            renderRecordList('contacts');
        });
    }

    document.getElementById('contactsPrevPageBtn')?.addEventListener('click', () => {
        APP_STATE.contactsPage = APP_STATE.contactsPage <= 1 ? meta.totalPages : APP_STATE.contactsPage - 1;
        renderRecordList('contacts');
    });
    document.getElementById('contactsNextPageBtn')?.addEventListener('click', () => {
        APP_STATE.contactsPage = APP_STATE.contactsPage >= meta.totalPages ? 1 : APP_STATE.contactsPage + 1;
        renderRecordList('contacts');
    });

    const pageJump = document.getElementById('contactsPageJumpTrigger');
    if (pageJump) {
        const commitJump = () => {
            const digits = String(pageJump.textContent || '').replace(/\D+/g, '');
            if (!digits) {
                pageJump.textContent = String(meta.page);
                return;
            }
            const nextPage = Math.min(meta.totalPages, Math.max(1, Number(digits)));
            pageJump.textContent = String(nextPage);
            if (nextPage !== APP_STATE.contactsPage) {
                APP_STATE.contactsPage = nextPage;
                renderRecordList('contacts');
            }
        };
        pageJump.addEventListener('keydown', ev => {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                commitJump();
                pageJump.blur();
            } else if (ev.key === 'Escape') {
                ev.preventDefault();
                pageJump.textContent = String(meta.page);
                pageJump.blur();
            }
        });
        pageJump.addEventListener('blur', commitJump);
    }
}

function parseCsvLine(line, delimiter = ',') {
    const cells = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === delimiter && !inQuotes) {
            cells.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}

function parseCsvContent(rawText) {
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return { headers: [], rows: [] };

    const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    const headers = parseCsvLine(lines[0], delimiter);
    const rows = lines.slice(1).map(line => {
        const values = parseCsvLine(line, delimiter);
        const obj = {};
        headers.forEach((h, idx) => {
            obj[h] = values[idx] || '';
        });
        return obj;
    });

    return { headers, rows };
}

function extractEmailsFromRowValues(row) {
    if (!row || typeof row !== 'object') return [];
    const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
    const found = [];
    const seen = new Set();

    Object.values(row).forEach(val => {
        const text = String(val ?? '');
        if (!text.includes('@')) return;
        const matches = text.match(emailRegex) || [];
        matches.forEach(raw => {
            const normalized = normalizeEmail(raw);
            if (!normalized || !isValidEmail(normalized) || seen.has(normalized)) return;
            seen.add(normalized);
            found.push({ email: normalized, raw: String(raw).trim() });
        });
    });

    return found;
}

function renderCategoryGridSelector({ containerId, selectedValue, onSelect, includeAddNew = false }) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const categories = getVisibleCategories();
    const currentVal = String(selectedValue || '');
    container.className = 'csv-category-grid';
    container.innerHTML = '';

    const getCategoryCount = catId => {
        const key = String(catId || '').trim();
        if (!key) return 0;
        return (APP_STATE.records.contacts || []).filter(c => getContactCategoryIds(c).has(key)).length;
    };

    const buildCard = (val, title, metaText, color, isAddNew = false) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'category-mini-card';
        if (color) btn.style.setProperty('--cat-color', color);
        if (isAddNew) btn.classList.add('is-add-new');
        if (String(val) === currentVal) btn.classList.add('is-picked');
        btn.innerHTML = `
            <div class="category-mini-top">
                <span class="category-mini-dot"></span>
                <span class="category-mini-title">${title}</span>
            </div>
            <div class="category-mini-footer">
                <span class="category-mini-meta">${metaText}</span>
            </div>
        `;
        btn.addEventListener('click', () => onSelect(val));
        container.appendChild(btn);
    };

    const uncategorizedCount = (APP_STATE.records.contacts || []).filter(c => !resolveCategoryForContact(c) && !isContactInBlockedCategory(c)).length;
    buildCard('', 'Sin categoría', `${uncategorizedCount} cont.`, '#64748b', false);

    categories.forEach(cat => {
        const count = getCategoryCount(cat._id);
        buildCard(
            String(cat._id),
            cat.name || 'Categoría',
            `${count} ${count === 1 ? 'cont.' : 'cont.'}`,
            cat.color || '#5aa9d6',
            false
        );
    });

    if (includeAddNew) {
        buildCard('__add_new__', '+ Nueva categoría', 'Crear', '#f59e0b', true);
    }
}

function getNameExtractorConfig() {
    const sourceColEl = document.getElementById('csvNameSourceColumn');
    const casingEl = document.getElementById('csvNameCasing');
    const stripNumsEl = document.getElementById('csvNameStripNumbers');
    const firstOnlyEl = document.getElementById('csvNameFirstTokenOnly');
    const customDelimEl = document.getElementById('csvNameCustomDelimiter');
    const useCustomEl = document.getElementById('csvNameDelimCustom');

    const atEl = document.getElementById('csvNameDelimAt');
    const dotEl = document.getElementById('csvNameDelimDot');
    const underEl = document.getElementById('csvNameDelimUnderscore');
    const hyphenEl = document.getElementById('csvNameDelimHyphen');

    const hasDelimControls = Boolean(atEl || dotEl || underEl || hyphenEl || useCustomEl);
    const delimiters = [];
    if (!hasDelimControls) {
        delimiters.push('@', '.', '_', '-');
    } else {
        if (atEl?.checked) delimiters.push('@');
        if (dotEl?.checked) delimiters.push('.');
        if (underEl?.checked) delimiters.push('_');
        if (hyphenEl?.checked) delimiters.push('-');
        if (useCustomEl?.checked && customDelimEl?.value) {
            for (const ch of customDelimEl.value) {
                if (!delimiters.includes(ch)) delimiters.push(ch);
            }
        }
    }

    return {
        sourceColIndex: sourceColEl ? sourceColEl.value : '__email__',
        delimiters,
        casing: casingEl ? casingEl.value : 'title',
        stripNumbers: stripNumsEl ? Boolean(stripNumsEl.checked) : false,
        firstTokenOnly: firstOnlyEl ? Boolean(firstOnlyEl.checked) : false
    };
}

function escapeRegexChars(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatNameToken(token, casing, stripNumbers) {
    let text = String(token || '').trim();
    if (stripNumbers) {
        text = text.replace(/\d+/g, '').trim();
    }
    if (!text) return '';
    if (casing === 'title') {
        return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
    }
    if (casing === 'upper') {
        return text.toUpperCase();
    }
    if (casing === 'lower') {
        return text.toLowerCase();
    }
    return text;
}

function deriveNameFromFieldValue(rawValue, emailFallback, config = getNameExtractorConfig()) {
    const cfg = {
        sourceColIndex: '__email__',
        delimiters: ['@', '.', '_', '-'],
        casing: 'title',
        stripNumbers: false,
        firstTokenOnly: false,
        ...config
    };

    let sourceText = String(rawValue || '').trim();
    if (!sourceText && cfg.sourceColIndex === '__email__') {
        sourceText = String(emailFallback || '').trim();
    }
    if (!sourceText) return '';

    let working = sourceText;
    if (working.includes('@') && (cfg.delimiters.includes('@') || cfg.sourceColIndex === '__email__')) {
        working = working.split('@')[0];
    }

    const otherDelims = cfg.delimiters.filter(d => d !== '@');
    let parts = [working];
    if (otherDelims.length) {
        const escaped = otherDelims.map(d => String(d).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
        parts = working.split(new RegExp(`[${escaped}]+`)).filter(Boolean);
    }

    if (cfg.firstTokenOnly && parts.length > 1) {
        parts = [parts[0]];
    }

    return parts
        .map(rawPart => {
            let token = String(rawPart || '').trim();
            if (cfg.stripNumbers) token = token.replace(/\d+/g, '').trim();
            if (!token) return '';
            if (cfg.casing === 'title') return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
            if (cfg.casing === 'upper') return token.toUpperCase();
            if (cfg.casing === 'lower') return token.toLowerCase();
            return token;
        })
        .filter(Boolean)
        .join(' ');
}

function resolveContactNameForRow(row, nCol, eCol, config = getNameExtractorConfig()) {
    const explicitName = nCol ? String(row[nCol] || '').trim() : '';
    if (explicitName) return explicitName;

    const fallbackCfg = {
        sourceColIndex: '__email__',
        delimiters: ['@', '.', '_', '-'],
        casing: 'title',
        stripNumbers: false,
        firstTokenOnly: false,
        ...(config || {})
    };
    const srcCol = fallbackCfg.sourceColIndex && fallbackCfg.sourceColIndex !== '__email__'
        ? APP_STATE.csvHeaders[Number(fallbackCfg.sourceColIndex)] || ''
        : eCol;
    const rawSource = srcCol ? row[srcCol] : '';
    const rawEmail = eCol ? row[eCol] : (extractEmailsFromRowValues(row)[0]?.email || '');
    return deriveNameFromFieldValue(rawSource, rawEmail, fallbackCfg);
}

async function quickCreateCategoryFromCsv() {
    const nameInput = document.getElementById('csvQuickCategoryName');
    const colorInput = document.getElementById('csvQuickCategoryColor');
    const name = String(nameInput?.value || '').trim();
    const color = String(colorInput?.value || '#5aa9d6').trim() || '#5aa9d6';
    if (!name) {
        notifyStatus('Escribe un nombre de categoría');
        return;
    }

    await syncRecord('categories', 'save', { name, color });
    await syncRecord('categories', 'list');
    refreshSelectorOptions();
    if (nameInput) nameInput.value = '';

    const created = (APP_STATE.records.categories || []).find(
        c => String(c.name || '').trim().toLowerCase() === name.toLowerCase()
    );
    const createdId = created ? String(created._id) : '';
    const applyToAllSheets = document.getElementById('csvQuickCategoryApplyAllSheets')?.checked;

    if (createdId) {
        const activeSheet = getActiveXlsxSheet();
        if (activeSheet) activeSheet.categoryId = createdId;
        if (applyToAllSheets && Array.isArray(APP_STATE.xlsxSheets)) {
            APP_STATE.xlsxSheets.forEach(s => { s.categoryId = createdId; });
        }
    }

    const contactCatSel = document.getElementById('contactCategorySelect');
    if (createdId && contactCatSel) {
        contactCatSel.value = createdId;
        syncCustomDropdownFromSelect(contactCatSel);
    }

    syncCsvQuickCategoryDropdown();
    renderCsvMapper();
    syncQuickCategoryCreatorVisibility();
    renderCsvPreview();
}

function syncCsvQuickCategoryDropdown() {
    const sel = document.getElementById('csvQuickCategorySelect');
    const nameInput = document.getElementById('csvQuickCategoryName');
    const colorInput = document.getElementById('csvQuickCategoryColor');
    if (!sel) return;

    const categories = APP_STATE.records.categories || [];
    sel.innerHTML = `<option value="">-- Nueva categoría --</option>` +
        categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');

    sel.onchange = () => {
        const chosen = categories.find(c => String(c._id) === String(sel.value));
        if (chosen) {
            if (nameInput) nameInput.value = chosen.name || '';
            if (colorInput && chosen.color) {
                colorInput.value = chosen.color;
                syncColorPresetActiveState(colorInput, document.getElementById('csvQuickCategoryColorPresets'));
            }
            const contactCatSel = document.getElementById('contactCategorySelect');
            if (contactCatSel) {
                contactCatSel.value = String(chosen._id);
                syncCustomDropdownFromSelect(contactCatSel);
            }
            renderCsvPreview();
        }
    };

    syncCustomDropdownFromSelect(sel);
}

function syncQuickCategoryCreatorVisibility() {
    const catSel = document.getElementById('mapCategorySelect');
    const creatorBox = document.getElementById('csvQuickCategoryPanel');
    if (!creatorBox) return;
    creatorBox.classList.toggle('hidden-view', catSel?.value !== '__add_new__');
}

function syncContactsTopPanelsHeight() {
    const topGrid = document.getElementById('contactsTopSplitLayout');
    if (!topGrid) return;
    const panels = Array.from(topGrid.querySelectorAll(':scope > .grid-panel'));
    if (panels.length < 2) return;

    panels.forEach(p => {
        p.style.minHeight = '';
    });

    if (window.innerWidth < 1040) return;

    const maxH = Math.max(...panels.map(p => p.getBoundingClientRect().height));
    if (maxH > 0) {
        panels.forEach(p => {
            p.style.minHeight = `${Math.ceil(maxH)}px`;
        });
    }
}

function syncNameExtractorVisibility() {
    const activeSheet = getActiveXlsxSheet();
    const mode = activeSheet?.extractMode || 'auto';
    const nameSel = document.getElementById('mapNameSelect');
    const panel = document.getElementById('csvNameExtractorBox');
    if (!panel) return;
    const show = mode === 'manual' || nameSel?.value === '' || nameSel?.value === '__extract__';
    panel.classList.toggle('hidden-view', !show);
    syncContactsTopPanelsHeight();
}

function applyContactCardScale(scaleValue) {
    const clamped = Math.max(0.7, Math.min(1.35, Number(scaleValue) || 1));
    APP_STATE.contactsCardScale = clamped;
    const listEl = document.getElementById(RECORD_MODELS.contacts.listContainerId);
    if (listEl) {
        listEl.style.setProperty('--contact-card-scale', String(clamped));
        const minW = Math.round(220 * clamped);
        if (APP_STATE.viewMode.contacts === 'grid') {
            listEl.style.gridTemplateColumns = `repeat(auto-fill, minmax(${minW}px, 1fr))`;
        } else {
            listEl.style.gridTemplateColumns = '';
        }
    }
    const label = document.getElementById('contactCardScaleLabel');
    if (label) label.textContent = `${Math.round(clamped * 100)}%`;
}

function ensureContactsTopGridAndQuickCreator() {
    initContactFieldHelpObserver();
    const section = document.getElementById('section-contacts');
    if (!section) return;

    let topSplit = document.getElementById('contactsTopSplitLayout');
    const panels = Array.from(section.querySelectorAll(':scope > .grid-panel, :scope > .split-layout > .grid-panel'));
    const csvDropzone = document.getElementById('csvDropzone');
    const mapperBox = document.getElementById('csvMapperBox');
    const singleForm = document.getElementById('saveContactButton')?.closest('.grid-panel');
    const subscribersPanel = document.getElementById('contactsListContainer')?.closest('.grid-panel');

    if (!topSplit && singleForm && (csvDropzone || mapperBox)) {
        const csvSourcePanel = csvDropzone?.closest('.grid-panel') || mapperBox?.closest('.grid-panel');
        topSplit = document.createElement('div');
        topSplit.id = 'contactsTopSplitLayout';
        topSplit.className = 'contacts-top-grid';

        const anchor = panels[0] || singleForm;
        anchor.parentElement.insertBefore(topSplit, anchor);

        if (csvSourcePanel && csvSourcePanel !== singleForm) {
            topSplit.appendChild(csvSourcePanel);
        }
        topSplit.appendChild(singleForm);
        if (subscribersPanel) {
            topSplit.insertAdjacentElement('afterend', subscribersPanel);
            subscribersPanel.classList.add('contacts-subscribers-full');
        }
    }

    if (singleForm) {
        singleForm.classList.add('single-contact-panel');
        const emailInput = document.getElementById(RECORD_MODELS.contacts.formIds.email);
        const nameInput = document.getElementById(RECORD_MODELS.contacts.formIds.name);
        const catSelect = document.getElementById('contactCategorySelect');
        let pairRow = document.getElementById('contactIdentityRow');
        if (!pairRow && emailInput && nameInput) {
            pairRow = document.createElement('div');
            pairRow.id = 'contactIdentityRow';
            pairRow.className = 'contact-pair-row';
            emailInput.parentElement.insertAdjacentElement('beforebegin', pairRow);
            pairRow.appendChild(emailInput.parentElement);
            pairRow.appendChild(nameInput.parentElement);
        }
        const tagsGroup = document.getElementById('contactTagsInput')?.parentElement;
        const notesGroup = document.getElementById('contactNotesInput')?.parentElement;
        let metaRow = document.getElementById('contactMetaRow');
        if (!metaRow && tagsGroup && notesGroup) {
            metaRow = document.createElement('div');
            metaRow.id = 'contactMetaRow';
            metaRow.className = 'contact-pair-row';
            tagsGroup.insertAdjacentElement('beforebegin', metaRow);
            metaRow.appendChild(tagsGroup);
            metaRow.appendChild(notesGroup);
        }
        if (catSelect && catSelect.parentElement) {
            catSelect.parentElement.classList.add('contact-cat-group');
        }

        const catWrapper = catSelect?.closest('.custom-select-wrap, .dropdown, .select-wrap') || catSelect?.parentElement;
        if (catWrapper) {
            catWrapper.addEventListener('click', () => {
                const isOpen = Boolean(catWrapper.querySelector('.custom-select-menu.is-open, .custom-select-options.is-open, .dropdown-menu.show, .is-open'));
                singleForm.classList.toggle('has-open-cat-dropdown', isOpen);
                if (topSplit) topSplit.classList.toggle('has-open-cat-dropdown', isOpen);
            });
        }
    }

    if (mapperBox && !document.getElementById('csvQuickCategoryPanel')) {
        const quickBox = document.createElement('div');
        quickBox.id = 'csvQuickCategoryPanel';
        quickBox.className = 'csv-quick-creator-standalone hidden-view';
        quickBox.innerHTML = `
            <div class="csv-extractor-header">
                <span class="badge-gold">NUEVA CATEGORÍA</span>
            </div>
            <div class="csv-quick-cat-row">
                <input type="text" id="csvQuickCategoryName" class="grid-input" placeholder="Nombre de categoría">
                <div class="color-picker-row">
                    <div class="color-square-wrap">
                        <input type="color" id="csvQuickCategoryColor" class="color-square-input" value="#5aa9d6">
                    </div>
                    <button type="button" id="csvQuickCategorySaveBtn" class="btn-gold btn-sm">Crear</button>
                </div>
            </div>
            <div class="csv-check-row">
                <label class="mg-check-pill"><input type="checkbox" id="csvQuickCategoryApplyAllSheets"><span>Aplicar a todas las hojas</span></label>
            </div>
            <div id="csvQuickCategoryColorPresets" class="color-presets-row"></div>
        `;
        const catGroup = document.getElementById('mapCategorySelect')?.closest('.mapper-row') || mapperBox;
        catGroup.appendChild(quickBox);
        initColorPresets('csvQuickCategoryColorPresets', 'csvQuickCategoryColor', CATEGORY_COLOR_PRESETS);

        document.getElementById('csvQuickCategorySaveBtn')?.addEventListener('click', quickCreateCategoryFromCsv);
    }

    attachContactFieldHelpIcons();
}

const CONTACT_FIELD_HELP = {
    extractMode: {
        title: 'Modo de extracción',
        summary: 'Elige si el importador detecta correos y nombres automáticamente o si tú defines las columnas.',
        effect: 'En automático escanea el archivo; en manual respeta las columnas elegidas.',
        demoType: 'extractMode'
    },
    nameCol: {
        title: 'Columna nombre',
        summary: 'Indica de qué columna tomar el nombre o si se extrae con delimitadores.',
        effect: 'Si queda vacía, se arma el nombre desde el campo origen.',
        demoType: 'nameCol'
    },
    emailCol: {
        title: 'Columna correo',
        summary: 'Columna principal donde se buscan las direcciones de correo en modo manual.',
        effect: 'Valida formato y detecta duplicados antes de importar.',
        demoType: 'emailCol'
    },
    category: {
        title: 'Categoría destino',
        summary: 'Asigna una categoría a los contactos importados o crea una nueva al instante.',
        effect: 'Agrupa los registros para filtrarlos y programar envíos.',
        demoType: 'category'
    },
    extractor: {
        title: 'Extractor de nombre',
        summary: 'Separa y limpia el texto antes de la arroba o del campo elegido usando delimitadores.',
        effect: 'Aplica formato, quita números o conserva solo el primer bloque.',
        demoType: 'extractor'
    },
    tagsNotes: {
        title: 'Etiquetas y notas',
        summary: 'Agrega etiquetas separadas por coma y una nota común para todo el lote.',
        effect: 'Se guardan en cada contacto nuevo o actualizado.',
        demoType: 'tagsNotes'
    },
    preview: {
        title: 'Vista previa',
        summary: 'Muestra filas iniciales y aleatorias con el resultado final antes de confirmar.',
        effect: 'Permite detectar columnas cruzadas o formatos raros.',
        demoType: 'preview'
    },
    dupAction: {
        title: 'Acción para duplicados',
        summary: 'Define qué hacer cuando un correo ya existe en tu lista.',
        effect: 'Puedes omitir, mover, actualizar, reemplazar o agregar de nuevo.',
        demoType: 'dupAction'
    },
    contactName: {
        title: 'Nombre del contacto',
        summary: 'Nombre visible para identificar al suscriptor en listas y envíos.',
        effect: 'Se guarda junto con el correo en el registro individual.',
        demoType: 'nameCol'
    },
    contactEmail: {
        title: 'Correo del contacto',
        summary: 'Dirección única para identificar y enviar campañas al contacto.',
        effect: 'Se normaliza al guardar y se revisa contra duplicados.',
        demoType: 'emailCol'
    },
    contactCategory: {
        title: 'Categoría del contacto',
        summary: 'Clasifica el contacto individual dentro de un grupo de envío.',
        effect: 'Facilita segmentar listas y lotes.',
        demoType: 'category'
    },
    contactTags: {
        title: 'Etiquetas del contacto',
        summary: 'Palabras clave separadas por coma para filtrar o agrupar suscriptores.',
        effect: 'Aparecen en el buscador y en los filtros de contactos.',
        demoType: 'tagsNotes'
    },
    contactNotes: {
        title: 'Notas del contacto',
        summary: 'Contexto interno o recordatorio ligado al suscriptor.',
        effect: 'Queda disponible al editar o revisar el registro.',
        demoType: 'tagsNotes'
    },
    subscribersSearch: {
        title: 'Buscar suscriptores',
        summary: 'Filtra por nombre, correo, dominio, categoría, estado o etiquetas.',
        effect: 'Actualiza la lista y la paginación al instante.',
        demoType: 'preview'
    },
    subscribersFilters: {
        title: 'Filtros y orden',
        summary: 'Separa activos, pausados, bloqueados, sin categoría o por etiqueta y orden.',
        effect: 'Define qué registros entran en la selección masiva.',
        demoType: 'category'
    },
    subscribersBatch: {
        title: 'Acciones en lote',
        summary: 'Asigna o quita categorías, cambia estado o elimina los contactos seleccionados.',
        effect: 'Aplica a todos los elementos marcados en la selección actual.',
        demoType: 'dupAction'
    }
};

function closeContactFieldHelpModal() {
    const existing = document.getElementById('contactFieldHelpModal');
    if (existing) existing.remove();
    document.removeEventListener('pointerdown', handleContactHelpOutsideClick, true);
    document.removeEventListener('keydown', handleContactHelpEscKey);
}

function handleContactHelpOutsideClick(ev) {
    const modal = document.getElementById('contactFieldHelpModal');
    if (!modal) return;
    if (ev.target.closest('#contactFieldHelpModal') || ev.target.closest('.contact-help-btn')) return;
    closeContactFieldHelpModal();
}

function handleContactHelpEscKey(ev) {
    if (ev.key === 'Escape') closeContactFieldHelpModal();
}

function buildContactHelpDemo(type) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;padding:0.45rem;border-radius:6px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);';

    if (type === 'extractMode') {
        wrap.innerHTML = '<div style="display:flex;gap:0.3rem;"><span class="mono-tag" style="border-color:#34d399;color:#34d399;">Auto</span><span class="mono-tag" style="opacity:0.65;">Manual</span></div>';
    } else if (type === 'extractor') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">ana.lopez@empresa.mx -> Ana Lopez</span>';
    } else if (type === 'category') {
        wrap.innerHTML = '<div style="display:flex;gap:0.3rem;flex-wrap:wrap;"><span class="mono-tag" style="border-color:#34d399;color:#34d399;">Clientes</span><span class="mono-tag">+ Nueva</span></div>';
    } else if (type === 'tagsNotes') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">vip, tijuana · Feria 2026</span>';
    } else if (type === 'dupAction') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">Omitir · Mover · Actualizar</span>';
    } else if (type === 'preview') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">3 primeras + 3 al azar</span>';
    } else {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">nombre@dominio.com</span>';
    }
    return wrap;
}

function openContactFieldHelpModal(key, anchorEl) {
    const info = CONTACT_FIELD_HELP[key];
    if (!info || !anchorEl) return;

    const prevKey = document.getElementById('contactFieldHelpModal')?.dataset.helpKey;
    closeContactFieldHelpModal();
    if (prevKey === key) return;

    const modal = document.createElement('div');
    modal.id = 'contactFieldHelpModal';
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
    closeBtn.addEventListener('click', closeContactFieldHelpModal);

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
    modal.appendChild(buildContactHelpDemo(info.demoType));
    modal.appendChild(p2);

    document.body.appendChild(modal);

    const rect = anchorEl.getBoundingClientRect();
    const mRect = modal.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - mRect.width - 8));
    const top = Math.max(8, Math.min(rect.top, window.innerHeight - mRect.height - 8));
    modal.style.left = `${Math.round(left)}px`;
    modal.style.top = `${Math.round(top)}px`;

    requestAnimationFrame(() => {
        document.addEventListener('pointerdown', handleContactHelpOutsideClick, true);
        document.addEventListener('keydown', handleContactHelpEscKey);
    });
}

function createContactHelpButton(key, labelText) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'contact-help-btn';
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
        openContactFieldHelpModal(key, icon);
    });
    return btn;
}

function appendContactHelpToTarget(target, key) {
    if (!target || target.querySelector('.contact-help-btn')) return;
    const text = String(target.textContent || '').trim();
    target.style.display = 'inline-flex';
    target.style.alignItems = 'center';
    target.style.justifyContent = 'flex-start';
    target.style.gap = '0.3rem';
    target.style.width = 'auto';
    target.appendChild(createContactHelpButton(key, text));
}

function initContactFieldHelpObserver() {
    if (window.__contactHelpInitDone) return;
    window.__contactHelpInitDone = true;

    const run = () => attachContactFieldHelpIcons();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run, { once: true });
    } else {
        run();
    }

    const section = document.getElementById('section-contacts') || document.body;
    const observer = new MutationObserver(() => {
        if (observer._raf) return;
        observer._raf = requestAnimationFrame(() => {
            observer._raf = null;
            run();
        });
    });
    observer.observe(section, { childList: true, subtree: true });
}

function attachContactFieldHelpIcons() {
    const emailInput = document.getElementById(RECORD_MODELS?.contacts?.formIds?.email || 'contactEmailInput');
    const nameInput = document.getElementById(RECORD_MODELS?.contacts?.formIds?.name || 'contactNameInput');
    const singlePanel = document.getElementById('saveContactButton')?.closest('.grid-panel') || document.querySelector('.single-contact-panel');
    const subscribersPanel = document.getElementById('contactsListContainer')?.closest('.grid-panel');

    const findLabelFor = input => {
        if (!input) return null;
        if (input.id) {
            const byFor = document.querySelector(`label[for="${input.id}"]`);
            if (byFor) return byFor;
        }
        const wrap = input.closest('.field-group, .compact-field, .form-group, div');
        return wrap?.querySelector(':scope > label') || wrap?.previousElementSibling?.tagName === 'LABEL' ? wrap.previousElementSibling : null;
    };

    const targets = [
        { key: 'extractMode', el: document.querySelector('#csvExtractModeBar .badge-teal') },
        { key: 'nameCol', el: document.querySelector('label[for="mapNameSelect"]') },
        { key: 'emailCol', el: document.querySelector('label[for="mapEmailSelect"]') },
        { key: 'category', el: document.querySelector('label[for="mapCategorySelect"]') },
        { key: 'extractor', el: document.querySelector('#csvNameExtractorBox .badge-gold') },
        { key: 'tagsNotes', el: document.querySelector('#csvTagsNotesSection .badge-teal') },
        { key: 'contactName', el: findLabelFor(nameInput) },
        { key: 'contactEmail', el: findLabelFor(emailInput) },
        { key: 'contactCategory', el: document.querySelector('label[for="contactCategorySelect"]') || document.getElementById('contactCategorySelect')?.closest('.field-group, .compact-field, div')?.querySelector(':scope > label') },
        { key: 'contactTags', el: document.querySelector('label[for="contactTagsInput"]') || findLabelFor(document.getElementById('contactTagsInput')) },
        { key: 'contactNotes', el: document.querySelector('label[for="contactNotesInput"]') || findLabelFor(document.getElementById('contactNotesInput')) },
        { key: 'subscribersSearch', el: document.getElementById('contactSearchInput')?.closest('.field-group, .compact-field, div')?.querySelector(':scope > label') || subscribersPanel?.querySelector('.subscribers-toolbar .badge-teal, .subscribers-search-label') },
        { key: 'subscribersFilters', el: subscribersPanel?.querySelector('.subscribers-filters-row')?.previousElementSibling },
        { key: 'subscribersBatch', el: document.getElementById('batchAssignCategoryButton')?.closest('.batch-actions-bar, .subscribers-batch-bar, .action-row')?.querySelector('.badge-gold, .badge-teal') }
    ];

    targets.forEach(({ key, el }) => appendContactHelpToTarget(el, key));

    if (singlePanel) {
        const heading = singlePanel.querySelector('h2, h3, .panel-title, .badge-gold, .badge-teal');
        if (heading && !heading.querySelector('.contact-help-btn')) {
            appendContactHelpToTarget(heading, 'contactEmail');
        }
    }
    if (subscribersPanel) {
        const heading = subscribersPanel.querySelector('h2, h3, .panel-title, .badge-gold, .badge-teal');
        if (heading && !heading.querySelector('.contact-help-btn')) {
            appendContactHelpToTarget(heading, 'subscribersSearch');
        }
    }
}

function ensureNameExtractorControls() {
    ensureContactsTopGridAndQuickCreator();
    const mapperBox = document.getElementById('csvMapperBox');
    if (!mapperBox) return;

    const activeSheet = getActiveXlsxSheet();
    const mode = activeSheet?.extractMode || 'auto';

    let modeBar = document.getElementById('csvExtractModeBar');
    if (!modeBar) {
        modeBar = document.createElement('div');
        modeBar.id = 'csvExtractModeBar';
        modeBar.className = 'csv-extract-mode-bar';
        modeBar.innerHTML = `
            <span class="badge-teal">MODO DE EXTRACCIÓN</span>
            <div class="csv-mode-toggle-group" role="group" aria-label="Modo de extracción">
                <button type="button" id="csvModeAutoBtn" class="btn-sm ${mode === 'auto' ? 'btn-gold is-active' : 'btn-teal'}">Automático</button>
                <button type="button" id="csvModeManualBtn" class="btn-sm ${mode === 'manual' ? 'btn-gold is-active' : 'btn-teal'}">Manual</button>
            </div>
        `;
        const sheetsBar = document.getElementById('xlsxSheetTabsBar');
        if (sheetsBar && sheetsBar.parentElement === mapperBox) {
            sheetsBar.insertAdjacentElement('afterend', modeBar);
        } else {
            mapperBox.prepend(modeBar);
        }

        const setMode = nextMode => {
            const sheet = getActiveXlsxSheet();
            if (sheet) sheet.extractMode = nextMode;
            renderCsvMapper();
        };
        document.getElementById('csvModeAutoBtn')?.addEventListener('click', () => setMode('auto'));
        document.getElementById('csvModeManualBtn')?.addEventListener('click', () => setMode('manual'));
    } else {
        const autoBtn = document.getElementById('csvModeAutoBtn');
        const manualBtn = document.getElementById('csvModeManualBtn');
        if (autoBtn) {
            autoBtn.className = `btn-sm ${mode === 'auto' ? 'btn-gold is-active' : 'btn-teal'}`;
        }
        if (manualBtn) {
            manualBtn.className = `btn-sm ${mode === 'manual' ? 'btn-gold is-active' : 'btn-teal'}`;
        }
    }

    let horizStrip = document.getElementById('csvHorizontalFieldsStrip');
    const nameSel = document.getElementById('mapNameSelect');
    const emailSel = document.getElementById('mapEmailSelect');
    const catSel = document.getElementById('mapCategorySelect');
    if (nameSel && emailSel && catSel) {
        const nameGroup = nameSel.closest('.field-group') || nameSel.parentElement;
        const emailGroup = emailSel.closest('.field-group') || emailSel.parentElement;
        const catMapperRow = catSel.closest('.mapper-row');
        const catGroup = catMapperRow || catSel.closest('.field-group') || catSel.parentElement;

        if (!horizStrip) {
            horizStrip = document.createElement('div');
            horizStrip.id = 'csvHorizontalFieldsStrip';
            horizStrip.className = 'csv-horizontal-fields-strip';
            modeBar.insertAdjacentElement('afterend', horizStrip);
        }

        if (nameGroup && horizStrip !== nameGroup.parentElement) horizStrip.appendChild(nameGroup);
        if (emailGroup && horizStrip !== emailGroup.parentElement) horizStrip.appendChild(emailGroup);
        if (catGroup && horizStrip !== catGroup.parentElement) horizStrip.appendChild(catGroup);

        if (catMapperRow) {
            catMapperRow.style.display = 'flex';
            catMapperRow.style.flexDirection = 'column';
            catMapperRow.style.gridTemplateColumns = '1fr';
            catMapperRow.querySelectorAll('.mapper-target, .mapper-arrow').forEach(el => {
                el.style.display = 'none';
            });
        }
        catSel.style.display = 'none';
        catSel.parentElement?.querySelectorAll(`.mg-dropdown[data-for="${catSel.id}"]`).forEach(dd => dd.remove());

        if (nameGroup) nameGroup.classList.toggle('hidden-view', mode !== 'manual');
        if (emailGroup) emailGroup.classList.toggle('hidden-view', mode !== 'manual');

        if (catGroup) {
            catGroup.classList.add('csv-category-grid-group');
            let gridEl = document.getElementById('csvCategoryGridSelector');
            if (!gridEl) {
                gridEl = document.createElement('div');
                gridEl.id = 'csvCategoryGridSelector';
                catGroup.appendChild(gridEl);
            }

            const quickCatPanel = document.getElementById('csvQuickCategoryPanel');
            if (quickCatPanel) {
                gridEl.insertAdjacentElement('afterend', quickCatPanel);
            }

            const onCategoryGridSelect = val => {
                catSel.value = val;
                const sheet = getActiveXlsxSheet();
                if (sheet && val !== '__add_new__') sheet.categoryId = val;
                const contactCatSel = document.getElementById('contactCategorySelect');
                if (contactCatSel && val !== '__add_new__') {
                    contactCatSel.value = val;
                    syncCustomDropdownFromSelect(contactCatSel);
                }
                renderCategoryGridSelector({
                    containerId: 'csvCategoryGridSelector',
                    selectedValue: val,
                    includeAddNew: true,
                    onSelect: onCategoryGridSelect
                });
                syncQuickCategoryCreatorVisibility();
                renderCsvPreview();
                syncContactsTopPanelsHeight();
            };

            renderCategoryGridSelector({
                containerId: 'csvCategoryGridSelector',
                selectedValue: catSel.value,
                includeAddNew: true,
                onSelect: onCategoryGridSelect
            });
        }
    }

    const colOptions = [`<option value="__email__">Columna correo (antes de @)</option>`]
        .concat(APP_STATE.csvHeaders.map((h, idx) => `<option value="${idx}">${h}</option>`))
        .join('');

    if (!document.getElementById('csvNameExtractorCard')) {
        const card = document.createElement('div');
        card.id = 'csvNameExtractorCard';
        card.className = 'csv-extractor-card';

        card.innerHTML = `
            <div id="csvNameExtractorBox" class="csv-extractor-section hidden-view">
                <div class="csv-extractor-header">
                    <span class="badge-gold">EXTRACTOR DE NOMBRE</span>
                </div>
                <div class="csv-extractor-grid-2">
                    <div class="field-group">
                        <label for="csvNameSourceColumn">Campo origen</label>
                        <select id="csvNameSourceColumn" class="grid-input">${colOptions}</select>
                    </div>
                    <div class="field-group">
                        <label for="csvNameCasing">Formato de texto</label>
                        <select id="csvNameCasing" class="grid-input">
                            <option value="title">Nombre Propio</option>
                            <option value="preserve">Mantener original</option>
                            <option value="upper">MAYÚSCULAS</option>
                            <option value="lower">minúsculas</option>
                        </select>
                    </div>
                </div>
                <div class="csv-check-row">
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameDelimAt" checked><span>@</span></label>
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameDelimDot" checked><span>.</span></label>
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameDelimUnderscore" checked><span>_</span></label>
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameDelimHyphen" checked><span>-</span></label>
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameDelimCustom"><span>Otro</span></label>
                    <input type="text" id="csvNameCustomDelimiter" class="grid-input csv-custom-delim-input" placeholder="+ /">
                </div>
                <div class="csv-check-row">
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameStripNumbers"><span>Quitar números</span></label>
                    <label class="mg-check-pill"><input type="checkbox" id="csvNameFirstTokenOnly"><span>Solo primer bloque</span></label>
                </div>
            </div>
            <div id="csvTagsNotesSection" class="csv-extractor-section">
                <div class="csv-extractor-header">
                    <span class="badge-teal">ETIQUETAS Y NOTAS</span>
                </div>
                <div class="csv-extractor-grid-2">
                    <div class="field-group">
                        <label for="csvBatchTagsInput">Etiquetas</label>
                        <input type="text" id="csvBatchTagsInput" class="grid-input" placeholder="vip, cliente, tijuana">
                    </div>
                    <div class="field-group">
                        <label for="csvBatchNotesInput">Notas</label>
                        <input type="text" id="csvBatchNotesInput" class="grid-input" placeholder="Notas para la importación">
                    </div>
                </div>
            </div>
        `;

        const previewBox = document.getElementById('csvPreviewBox');
        if (previewBox) {
            mapperBox.insertBefore(card, previewBox);
        } else {
            mapperBox.appendChild(card);
        }

        [
            'csvNameSourceColumn',
            'csvNameCasing',
            'csvNameStripNumbers',
            'csvNameFirstTokenOnly',
            'csvNameDelimAt',
            'csvNameDelimDot',
            'csvNameDelimUnderscore',
            'csvNameDelimHyphen',
            'csvNameDelimCustom',
            'csvNameCustomDelimiter',
            'csvBatchTagsInput',
            'csvBatchNotesInput'
        ].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', renderCsvPreview);
                el.addEventListener('change', renderCsvPreview);
            }
        });
    } else {
        const srcSel = document.getElementById('csvNameSourceColumn');
        if (srcSel) {
            const prevVal = srcSel.value;
            srcSel.innerHTML = colOptions;
            if (prevVal) srcSel.value = prevVal;
            syncCustomDropdownFromSelect(srcSel, renderCsvPreview);
        }
        const casingSel = document.getElementById('csvNameCasing');
        if (casingSel && !casingSel.dataset.initializedTitle) {
            casingSel.value = 'title';
            casingSel.dataset.initializedTitle = '1';
        }
    }

    attachContactFieldHelpIcons();
    syncNameExtractorVisibility();
    syncQuickCategoryCreatorVisibility();
}

function renderCsvMapper() {
    const mapperBox = document.getElementById('csvMapperBox');
    if (!APP_STATE.csvHeaders.length) {
        mapperBox.classList.add('hidden-view');
        document.getElementById('xlsxSheetTabsBar')?.remove();
        syncContactsTopPanelsHeight();
        return;
    }

    mapperBox.classList.remove('hidden-view');
    renderXlsxSheetTabsBar();

    const activeSheet = getActiveXlsxSheet();
    const emailSel = document.getElementById('mapEmailSelect');
    const nameSel = document.getElementById('mapNameSelect');
    const catSel = document.getElementById('mapCategorySelect');

    const options = APP_STATE.csvHeaders.map((h, idx) => `<option value="${idx}">${h}</option>`).join('');
    emailSel.innerHTML = options;
    nameSel.innerHTML = `<option value="__extract__">Extraer con delimitadores</option><option value="">-- Omitir (extraer del campo) --</option>${options}`;

    const categories = getVisibleCategories();
    const currentCat = activeSheet?.categoryId || document.getElementById('contactCategorySelect')?.value || catSel.value || '';
    catSel.innerHTML =
        `<option value="">-- Sin categoría --</option>` +
        `<option value="__add_new__">+ Agregar nueva categoría...</option>` +
        categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
    if (currentCat && Array.from(catSel.options).some(o => o.value === String(currentCat))) {
        catSel.value = String(currentCat);
    }

    const lower = APP_STATE.csvHeaders.map(h => h.toLowerCase());
    const eIdx = lower.findIndex(h => h.includes('email') || h.includes('correo') || h.includes('mail'));
    const nIdx = lower.findIndex(h => h.includes('name') || h.includes('nombre'));

    emailSel.value = activeSheet?.emailCol ?? (eIdx >= 0 ? String(eIdx) : '0');
    nameSel.value = activeSheet?.nameCol ?? (nIdx >= 0 ? String(nIdx) : '__extract__');

    ensureNameExtractorControls();

    const tagsInput = document.getElementById('csvBatchTagsInput');
    const notesInput = document.getElementById('csvBatchNotesInput');
    if (tagsInput && activeSheet) tagsInput.value = activeSheet.tags || '';
    if (notesInput && activeSheet) notesInput.value = activeSheet.notes || '';

    syncCustomDropdownFromSelect(emailSel, () => {
        saveCurrentMapperIntoActiveSheet();
        renderCsvPreview();
        syncContactsTopPanelsHeight();
    });
    syncCustomDropdownFromSelect(nameSel, () => {
        saveCurrentMapperIntoActiveSheet();
        syncNameExtractorVisibility();
        renderCsvPreview();
    });
    syncCustomDropdownFromSelect(catSel, () => {
        saveCurrentMapperIntoActiveSheet();
        const contactCatSel = document.getElementById('contactCategorySelect');
        if (contactCatSel && catSel.value !== '__add_new__') {
            contactCatSel.value = catSel.value;
            syncCustomDropdownFromSelect(contactCatSel);
        }
        renderCategoryGridSelector({
            containerId: 'csvCategoryGridSelector',
            selectedValue: catSel.value,
            includeAddNew: true,
            onSelect: val => {
                catSel.value = val;
                syncCustomDropdownFromSelect(catSel);
                if (activeSheet && val !== '__add_new__') activeSheet.categoryId = val;
                if (contactCatSel && val !== '__add_new__') {
                    contactCatSel.value = val;
                    syncCustomDropdownFromSelect(contactCatSel);
                }
                syncQuickCategoryCreatorVisibility();
                renderCsvPreview();
                syncContactsTopPanelsHeight();
            }
        });
        syncQuickCategoryCreatorVisibility();
        renderCsvPreview();
        syncContactsTopPanelsHeight();
    });

    syncNameExtractorVisibility();
    syncQuickCategoryCreatorVisibility();
    renderCsvPreview();
    syncContactsTopPanelsHeight();
}

function renderCsvPreview() {
    ensureNameExtractorControls();
    syncNameExtractorVisibility();
    syncQuickCategoryCreatorVisibility();

    const previewBox = document.getElementById('csvPreviewBox');
    const activeSheet = getActiveXlsxSheet();
    const isAuto = (activeSheet?.extractMode || 'auto') === 'auto';
    const eIdx = document.getElementById('mapEmailSelect').value;
    const nIdx = document.getElementById('mapNameSelect').value;
    const cVal = document.getElementById('mapCategorySelect').value;

    const eCol = eIdx !== '' ? APP_STATE.csvHeaders[Number(eIdx)] : '';
    const nCol = (!isAuto && nIdx !== '' && nIdx !== '__extract__') ? APP_STATE.csvHeaders[Number(nIdx)] : '';
    const extractorCfg = isAuto
        ? { sourceColIndex: '__email__', delimiters: ['@', '.', '_', '-'], casing: 'title', stripNumbers: false, firstTokenOnly: false }
        : getNameExtractorConfig();

    const catObj = (APP_STATE.records.categories || []).find(c => String(c._id) === String(cVal));
    const catLabel = cVal === '__add_new__'
        ? 'Nueva categoría'
        : (catObj ? catObj.name : 'Sin categoría');

    const rawTags = document.getElementById('csvBatchTagsInput')?.value || '';
    const tagsPreview = Array.from(new Set(String(rawTags).split(',').map(t => t.trim().toLowerCase()).filter(Boolean))).join(', ');
    const notesPreview = String(document.getElementById('csvBatchNotesInput')?.value || '').trim();

    const allRows = APP_STATE.csvRows || [];
    const firstThree = allRows.slice(0, 3);
    const pool = allRows.slice(3);
    if (!Array.isArray(APP_STATE.csvRandomSampleRows) || APP_STATE.csvRandomSampleRows.length === 0) {
        APP_STATE.csvRandomSampleRows = [];
        if (pool.length) {
            for (let i = 0; i < 3; i++) {
                APP_STATE.csvRandomSampleRows.push(pool[Math.floor(Math.random() * pool.length)]);
            }
        }
    }
    const sampleRows = firstThree.concat(APP_STATE.csvRandomSampleRows);

    const previewEntries = [];
    sampleRows.forEach(r => {
        const scannedEmails = extractEmailsFromRowValues(r);
        if (isAuto) {
            if (!scannedEmails.length) return;
            scannedEmails.forEach(hit => {
                previewEntries.push({
                    name: deriveNameFromFieldValue(hit.email, hit.email, extractorCfg),
                    email: hit.email
                });
            });
            return;
        }
        const emailPreview = eCol ? (r[eCol] || scannedEmails[0]?.email || '-') : '-';
        const resolvedName = resolveContactNameForRow(r, nCol, eCol, extractorCfg);
        previewEntries.push({
            name: resolvedName || '-',
            email: emailPreview
        });
    });

    const rowsHtml = previewEntries.map(entry => `
        <tr>
            <td>${entry.name || '-'}</td>
            <td>${entry.email}</td>
            <td>${catLabel}</td>
            <td>${tagsPreview || '-'}</td>
            <td>${notesPreview || '-'}</td>
        </tr>
    `).join('');

    previewBox.innerHTML = `
        <div class="csv-extractor-header" style="margin-bottom:0.4rem;">
            <span class="badge-teal" id="csvPreviewHelpBadge">VISTA PREVIA</span>
        </div>
        <table class="preview-table">
            <thead>
                <tr>
                    <th>name</th>
                    <th>email</th>
                    <th>category</th>
                    <th>tags</th>
                    <th>notes</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
    appendContactHelpToTarget(document.getElementById('csvPreviewHelpBadge'), 'preview');
    syncContactsTopPanelsHeight();
}

function buildCsvImportProgressKey(analyses) {
    const sig = (analyses || []).map(a => {
        const vCount = (a.valid || []).length;
        const dCount = (a.duplicates || []).length;
        const cat = String(a.targetCatId || '');
        const act = String(a.sheet?.dupAction || 'skip');
        return `${a.sheet?.sheetName || ''}:${vCount}:${dCount}:${cat}:${act}`;
    }).join('|');
    return `mailgrid_csv_import_progress_${computeContentHash(sig)}`;
}

function loadCsvImportProgress(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
        return null;
    }
}

function saveCsvImportProgress(key, state) {
    try {
        localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
    }
}

function clearCsvImportProgress(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {
    }
}

function analyzeSheetImportRows(sheet, categoriesById, existingByEmail, fallbackCatId, seenAcrossSheets = null) {
    const isAuto = (sheet.extractMode || 'auto') === 'auto';
    const eIdx = sheet.emailCol;
    const nIdx = sheet.nameCol;
    const eCol = (!isAuto && eIdx !== '' && eIdx !== undefined) ? sheet.headers[Number(eIdx)] : '';
    const nCol = (!isAuto && nIdx !== '' && nIdx !== undefined && nIdx !== '__extract__') ? sheet.headers[Number(nIdx)] : '';
    const targetCatId = (sheet.categoryId && sheet.categoryId !== '__add_new__')
        ? sheet.categoryId
        : (fallbackCatId || '');
    const sheetTags = Array.from(new Set(
        String(sheet.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
    ));
    const sheetNotes = String(sheet.notes || '').trim();
    const cfg = isAuto
        ? { sourceColIndex: '__email__', delimiters: ['@', '.', '_', '-'], casing: 'title', stripNumbers: false, firstTokenOnly: false }
        : (sheet.extractor || getNameExtractorConfig());

    const lastRowByEmail = new Map();
    const invalid = [];

    (sheet.rows || []).forEach((row, idx) => {
        const scanned = extractEmailsFromRowValues(row);
        if (isAuto) {
            if (!scanned.length) return;
            scanned.forEach(hit => {
                const name = deriveNameFromFieldValue(hit.email, hit.email, cfg);
                const entry = {
                    email: hit.email,
                    name,
                    categoryId: targetCatId,
                    tags: sheetTags,
                    notes: sheetNotes,
                    active: true,
                    _rowIndex: idx + 2,
                    _rawEmail: hit.raw,
                    _sheetName: sheet.sheetName
                };
                lastRowByEmail.set(hit.email, entry);
            });
            return;
        }

        const rawEmail = eCol ? String(row[eCol] || '').trim() : '';
        if (!rawEmail.includes('@')) return;
        const email = normalizeEmail(rawEmail);
        const name = resolveContactNameForRow(row, nCol, eCol, cfg);
        const entry = {
            email,
            name,
            categoryId: targetCatId,
            tags: sheetTags,
            notes: sheetNotes,
            active: true,
            _rowIndex: idx + 2,
            _rawEmail: rawEmail,
            _sheetName: sheet.sheetName
        };
        if (!isValidEmail(email)) {
            invalid.push(entry);
            return;
        }
        lastRowByEmail.set(email, entry);
    });

    const valid = [];
    const duplicates = [];

    lastRowByEmail.forEach((entry, email) => {
        if (existingByEmail.has(email)) {
            const ex = existingByEmail.get(email) || null;
            const exCatId = String(ex?.categoryId || ex?.category_id || '').trim();
            const exCatName = exCatId ? (categoriesById.get(exCatId) || exCatId) : 'Sin categoría';
            duplicates.push({ ...entry, _existing: ex, _existingCatName: exCatName, _dupSource: 'backend' });
            if (seenAcrossSheets && !seenAcrossSheets.has(email)) {
                seenAcrossSheets.set(email, { sheetName: sheet.sheetName, source: 'backend' });
            }
            return;
        }

        if (seenAcrossSheets && seenAcrossSheets.has(email)) {
            const prev = seenAcrossSheets.get(email);
            duplicates.push({
                ...entry,
                _existing: null,
                _existingCatName: `Hoja previa: ${prev.sheetName}`,
                _dupSource: 'sheet',
                _firstSheetName: prev.sheetName
            });
            return;
        }

        valid.push(entry);
        if (seenAcrossSheets) {
            seenAcrossSheets.set(email, { sheetName: sheet.sheetName, source: 'sheet' });
        }
    });

    return { valid, duplicates, invalid, targetCatId };
}

async function processMappedCsvImport() {
    saveCurrentMapperIntoActiveSheet();
    const allSheets = (APP_STATE.xlsxSheets || []).filter(s => (s.rows || []).length > 0);
    const requiresSheetSelection = allSheets.length > 1;
    const selectedSheets = !allSheets.length
        ? [createSheetTabState('CSV', APP_STATE.csvHeaders || [], APP_STATE.csvRows || [], 0, true)]
        : (requiresSheetSelection ? allSheets.filter(s => s.selected) : allSheets);

    if (!selectedSheets.length) {
        notifyStatus('Selecciona al menos una hoja');
        return;
    }

    const categoriesById = new Map(
        (APP_STATE.records.categories || []).map(cat => [String(cat._id), cat.name || ''])
    );
    const existingByEmail = new Map(
        (APP_STATE.records.contacts || []).map(c => [normalizeEmail(c.email), c])
    );
    const fallbackCatId = document.getElementById('contactCategorySelect')?.value || '';
    const seenAcrossSheets = new Map();

    const analyses = selectedSheets.map(sheet => ({
        sheet,
        ...analyzeSheetImportRows(sheet, categoriesById, existingByEmail, fallbackCatId, seenAcrossSheets)
    }));

    const totals = analyses.reduce((acc, a) => {
        acc.valid += a.valid.length;
        acc.duplicates += a.duplicates.length;
        acc.invalid += a.invalid.length;
        return acc;
    }, { valid: 0, duplicates: 0, invalid: 0 });

    if ((totals.valid + totals.duplicates + totals.invalid) === 0) {
        notifyStatus('Sin filas válidas');
        return;
    }

    let modal = document.getElementById('csvImportSummaryModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'csvImportSummaryModal';
        modal.className = 'csv-summary-card';
        document.getElementById('csvMapperBox')?.insertAdjacentElement('afterend', modal);
    }

    const subscribersPanel = document.getElementById('contactsListContainer')?.closest('.grid-panel');
    const topSplit = document.getElementById('contactsTopSplitLayout');
    const section = document.getElementById('section-contacts');

    let activeSummaryId = analyses[0].sheet.id;
    let dupPage = 1;
    const dupPageSize = 12;

    const fmtSample = arr => arr.slice(0, 5)
        .map(r => `<span class="csv-sample-chip">${r._rawEmail || r.email || '(vacío)'}</span>`)
        .join('') || '<span class="muted-copy">-</span>';

    modal.classList.remove('hidden-view');
    modal.innerHTML = `
        <div class="csv-summary-head">
            <span class="badge-gold">CONFIRMACIÓN (${analyses.length} HOJAS)</span>
            <span class="mono-tag">Revisa cada hoja antes de importar</span>
        </div>
        <div id="csvSummarySheetTabs" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:0.4rem;margin:0.65rem 0;"></div>
        <div id="csvSummaryActiveSheetBody"></div>
        <div id="csvSummaryTotalsSlot">${buildImportTotalesHtml(totals)}</div>
        <div class="csv-summary-footer" style="margin-top:0.85rem;">
            <div class="action-row">
                <button type="button" id="confirmCsvSummaryBtn" class="btn-gold btn-sm">Confirmar e importar</button>
                <button type="button" id="cancelCsvSummaryBtn" class="btn-teal btn-sm">Cancelar</button>
            </div>
        </div>
    `;

    const renderActiveSummaryTab = () => {
        const current = analyses.find(a => a.sheet.id === activeSummaryId) || analyses[0];
        activeSummaryId = current.sheet.id;
        const totalSheet = current.valid.length + current.duplicates.length + current.invalid.length;
        const pct = n => totalSheet ? Math.round((n / totalSheet) * 100) : 0;
        const catLabel = current.targetCatId
            ? (categoriesById.get(String(current.targetCatId)) || current.targetCatId)
            : 'Sin categoría';

        const totalDupPages = Math.max(1, Math.ceil(current.duplicates.length / dupPageSize));
        dupPage = Math.min(Math.max(1, dupPage), totalDupPages);
        const start = (dupPage - 1) * dupPageSize;
        const dupPageItems = current.duplicates.slice(start, start + dupPageSize);

        const dupHtml = current.duplicates.length ? `
            <div style="margin-top:0.65rem;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:0.4rem;">
                    <span class="mono-tag">Conflictos (${start + 1}-${start + dupPageItems.length} de ${current.duplicates.length})</span>
                    <div class="pager-stepper">
                        <button type="button" id="csvDupPrevBtn" class="pager-btn" ${dupPage <= 1 ? 'disabled' : ''}>&lt;</button>
                        <span class="mono-tag pager-label">${dupPage} / ${totalDupPages}</span>
                        <button type="button" id="csvDupNextBtn" class="pager-btn" ${dupPage >= totalDupPages ? 'disabled' : ''}>&gt;</button>
                    </div>
                </div>
                <div class="csv-conflicts-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0.45rem;">
                    ${dupPageItems.map(d => `
                        <div class="csv-conflict-item" style="padding:7px 9px;border:1px solid var(--border-subtle,#334155);border-radius:4px;">
                            <div class="mono-tag">${d.email}</div>
                            <div class="muted-copy">${d._existing?.name || d.name || '-'}</div>
                            <div class="badge-teal">Actual: ${d._existingCatName}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : '';

        document.getElementById('csvSummaryActiveSheetBody').innerHTML = `
            <div class="csv-summary-head" style="margin-bottom:0.5rem;">
                <span class="badge-teal">Categoría: ${catLabel}</span>
                <span class="mono-tag">${totalSheet} contactos en ${current.sheet.sheetName}</span>
            </div>
            <div class="csv-summary-kpis">
                <div class="csv-kpi-box is-valid"><span class="csv-kpi-label">Válidos</span><strong class="csv-kpi-num">${current.valid.length}</strong><span class="mono-tag">${pct(current.valid.length)}%</span></div>
                <div class="csv-kpi-box is-dup"><span class="csv-kpi-label">Duplicados</span><strong class="csv-kpi-num">${current.duplicates.length}</strong><span class="mono-tag">${pct(current.duplicates.length)}%</span></div>
                <div class="csv-kpi-box is-invalid"><span class="csv-kpi-label">Inválidos</span><strong class="csv-kpi-num">${current.invalid.length}</strong><span class="mono-tag">${pct(current.invalid.length)}%</span></div>
            </div>
            <div class="csv-summary-samples">
                <div class="csv-sample-group"><span class="csv-sample-title">Válidos (primeros 5)</span><div class="csv-sample-list">${fmtSample(current.valid)}</div></div>
                <div class="csv-sample-group"><span class="csv-sample-title">Duplicados (primeros 5)</span><div class="csv-sample-list">${fmtSample(current.duplicates)}</div></div>
                <div class="csv-sample-group"><span class="csv-sample-title">Inválidos (primeros 5)</span><div class="csv-sample-list">${fmtSample(current.invalid)}</div></div>
            </div>
            ${dupHtml}
            <div class="field-group" style="margin-top:0.65rem;">
                <label for="csvDupActionSelect">Acción para duplicados en ${current.sheet.sheetName}</label>
                <select id="csvDupActionSelect" class="grid-input compact-select">
                    <option value="skip">Omitir existentes</option>
                    <option value="add_anyway">Agregar de todos modos (múltiples categorías)</option>
                    <option value="replace_old">Borrar viejos e importar nuevos</option>
                    <option value="move">Mover a categoría de esta hoja</option>
                    <option value="update">Actualizar datos y categoría de esta hoja</option>
                </select>
            </div>
        `;

        appendContactHelpToTarget(document.querySelector('label[for="csvDupActionSelect"]'), 'dupAction');

        const dupSel = document.getElementById('csvDupActionSelect');
        if (dupSel) {
            dupSel.value = current.sheet.dupAction || 'skip';
            dupSel.addEventListener('change', () => {
                current.sheet.dupAction = dupSel.value;
            });
            syncCustomDropdownFromSelect(dupSel, val => {
                current.sheet.dupAction = val;
            });
        }

        document.getElementById('csvDupPrevBtn')?.addEventListener('click', () => {
            dupPage = Math.max(1, dupPage - 1);
            renderActiveSummaryTab();
        });
        document.getElementById('csvDupNextBtn')?.addEventListener('click', () => {
            dupPage = Math.min(totalDupPages, dupPage + 1);
            renderActiveSummaryTab();
        });

        renderSummarySheetTabs(
            document.getElementById('csvSummarySheetTabs'),
            analyses,
            activeSummaryId,
            nextId => {
                activeSummaryId = nextId;
                dupPage = 1;
                renderActiveSummaryTab();
            }
        );
    };

    renderActiveSummaryTab();

    [section, topSplit, modal].forEach(el => {
        if (!el) return;
        el.style.overflow = 'visible';
        el.style.transform = 'none';
    });
    if (subscribersPanel) {
        subscribersPanel.style.position = 'relative';
        subscribersPanel.style.zIndex = '0';
    }

    document.getElementById('cancelCsvSummaryBtn').addEventListener('click', resetCsvImporterToDefault);

    document.getElementById('confirmCsvSummaryBtn').addEventListener('click', async () => {
        const removeTargets = [];
        const updateEntries = [];
        const insertItems = [];

        analyses.forEach(a => {
            const dupAction = a.sheet.dupAction || 'skip';
            const catId = a.targetCatId || '';

            a.valid.forEach(v => {
                insertItems.push({
                    email: v.email,
                    name: v.name,
                    categoryId: catId,
                    tags: v.tags,
                    notes: v.notes,
                    active: true
                });
            });

            a.duplicates.forEach(d => {
                if (d._dupSource === 'sheet') {
                    if (dupAction === 'add_anyway') {
                        insertItems.push({
                            email: d.email,
                            name: d.name || '',
                            categoryId: catId,
                            tags: d.tags || [],
                            notes: d.notes || '',
                            active: true
                        });
                    }
                    return;
                }

                if (dupAction === 'replace_old') {
                    if (d._existing?._id) removeTargets.push(d._existing);
                    insertItems.push({
                        email: d.email,
                        name: d.name || d._existing?.name || '',
                        categoryId: catId || d._existing?.categoryId || '',
                        tags: d.tags?.length ? d.tags : (d._existing?.tags || []),
                        notes: d.notes || d._existing?.notes || '',
                        active: true
                    });
                } else if (dupAction === 'add_anyway') {
                    insertItems.push({
                        email: d.email,
                        name: d.name || d._existing?.name || '',
                        categoryId: catId,
                        tags: d.tags?.length ? d.tags : (d._existing?.tags || []),
                        notes: d.notes || d._existing?.notes || '',
                        active: true
                    });
                } else if (dupAction === 'move' || dupAction === 'update') {
                    if (d._existing?._id) {
                        updateEntries.push({ d, dupAction, catId });
                    }
                }
            });
        });

        const chunkSize = 25;
        const insertChunks = [];
        for (let i = 0; i < insertItems.length; i += chunkSize) {
            insertChunks.push({
                index: insertChunks.length,
                items: insertItems.slice(i, i + chunkSize)
            });
        }

        const progressKey = buildCsvImportProgressKey(analyses);
        const savedProgress = loadCsvImportProgress(progressKey);
        const doneRemoveIds = new Set(savedProgress?.removedIds || []);
        const doneInsertBatches = new Set(savedProgress?.insertedBatches || []);
        const doneUpdateIds = new Set(savedProgress?.updatedIds || []);

        const persistProgress = () => {
            saveCsvImportProgress(progressKey, {
                removedIds: Array.from(doneRemoveIds),
                insertedBatches: Array.from(doneInsertBatches),
                updatedIds: Array.from(doneUpdateIds)
            });
        };

        const remainingRemoves = removeTargets.filter(ex => !doneRemoveIds.has(String(ex._id)));
        const remainingChunks = insertChunks.filter(ch => !doneInsertBatches.has(ch.index));
        const remainingUpdates = updateEntries.filter(u => !doneUpdateIds.has(String(u.d._existing._id)));

        const steps = [
            ...remainingRemoves.map(existing => ({
                kind: 'remove',
                label: `Eliminando: ${existing.email}`,
                run: async () => {
                    await callBackend('api', { entity: 'contacts', action: 'remove', payload: { _id: existing._id } });
                    doneRemoveIds.add(String(existing._id));
                    persistProgress();
                }
            })),
            ...remainingChunks.map(ch => ({
                kind: 'insert',
                label: `Agregando lote ${ch.index + 1}/${insertChunks.length}: ${ch.items[0]?.email || ''}`,
                run: async () => {
                    await syncRecord('contacts', 'bulkInsert', { items: ch.items });
                    doneInsertBatches.add(ch.index);
                    persistProgress();
                }
            })),
            ...remainingUpdates.map(({ d, dupAction, catId }) => ({
                kind: 'update',
                label: `Actualizando: ${d.email}`,
                run: async () => {
                    const nextCat = catId || d._existing.categoryId || '';
                    await syncRecord('contacts', 'save', {
                        _id: d._existing._id,
                        email: d.email,
                        name: dupAction === 'update' ? (d.name || d._existing.name || '') : (d._existing.name || d.name || ''),
                        categoryId: nextCat,
                        category_id: nextCat,
                        categoryIds: nextCat ? [nextCat] : [],
                        tags: dupAction === 'update' && d.tags?.length ? d.tags : (d._existing.tags || []),
                        notes: dupAction === 'update' ? (d.notes || d._existing.notes || '') : (d._existing.notes || ''),
                        active: d._existing.active !== false
                    });
                    doneUpdateIds.add(String(d._existing._id));
                    persistProgress();
                }
            }))
        ];

        if (!steps.length) {
            clearCsvImportProgress(progressKey);
            resetCsvImporterToDefault();
            notifyStatus('Importación ya completada');
            return;
        }

        const results = await runBatchWithProgress({
            title: 'IMPORTANDO CONTACTOS',
            items: steps,
            concurrency: 1,
            chunkDelayMs: 650,
            maxRetries: 6,
            getLabel: step => step.label,
            worker: step => step.run()
        });

        const failedCount = results.filter(r => r.status === 'rejected').length;
        if (failedCount > 0) {
            notifyStatus(`Progreso guardado: ${steps.length - failedCount}/${steps.length} listos, ${failedCount} pendientes`);
            return;
        }

        clearCsvImportProgress(progressKey);
        resetCsvImporterToDefault();
        notifyStatus(`${insertItems.length + updateEntries.length} contactos procesados`);
    });
}

function ensureXlsxLibrary() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
        const existing = document.getElementById('sheetjsLibScript');
        if (existing) {
            existing.addEventListener('load', () => resolve(window.XLSX));
            existing.addEventListener('error', () => reject(new Error('XLSX_LOAD_FAILED')));
            return;
        }
        const script = document.createElement('script');
        script.id = 'sheetjsLibScript';
        script.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('XLSX_LOAD_FAILED'));
        document.head.appendChild(script);
    });
}

function analyzeSheetImportRows(sheet, categoriesById, existingByEmail, fallbackCatId) {
    const isAuto = (sheet.extractMode || 'auto') === 'auto';
    const eIdx = sheet.emailCol;
    const nIdx = sheet.nameCol;
    const eCol = (!isAuto && eIdx !== '' && eIdx !== undefined) ? sheet.headers[Number(eIdx)] : '';
    const nCol = (!isAuto && nIdx !== '' && nIdx !== undefined && nIdx !== '__extract__') ? sheet.headers[Number(nIdx)] : '';
    const targetCatId = (sheet.categoryId && sheet.categoryId !== '__add_new__')
        ? sheet.categoryId
        : (fallbackCatId || '');
    const sheetTags = Array.from(new Set(
        String(sheet.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
    ));
    const sheetNotes = String(sheet.notes || '').trim();
    const cfg = isAuto
        ? { sourceColIndex: '__email__', delimiters: ['@', '.', '_', '-'], casing: 'title', stripNumbers: false, firstTokenOnly: false }
        : (sheet.extractor || getNameExtractorConfig());

    const lastRowByEmail = new Map();
    const invalid = [];

    (sheet.rows || []).forEach((row, idx) => {
        const scanned = extractEmailsFromRowValues(row);
        if (isAuto) {
            if (!scanned.length) return;
            scanned.forEach(hit => {
                const name = deriveNameFromFieldValue(hit.email, hit.email, cfg);
                const entry = {
                    email: hit.email,
                    name,
                    categoryId: targetCatId,
                    tags: sheetTags,
                    notes: sheetNotes,
                    active: true,
                    _rowIndex: idx + 2,
                    _rawEmail: hit.raw,
                    _sheetName: sheet.sheetName
                };
                lastRowByEmail.set(hit.email, entry);
            });
            return;
        }

        const rawEmail = eCol ? String(row[eCol] || '').trim() : '';
        if (!rawEmail.includes('@')) return;
        const email = normalizeEmail(rawEmail);
        const name = resolveContactNameForRow(row, nCol, eCol, cfg);
        const entry = {
            email,
            name,
            categoryId: targetCatId,
            tags: sheetTags,
            notes: sheetNotes,
            active: true,
            _rowIndex: idx + 2,
            _rawEmail: rawEmail,
            _sheetName: sheet.sheetName
        };
        if (!isValidEmail(email)) {
            invalid.push(entry);
            return;
        }
        lastRowByEmail.set(email, entry);
    });

    const valid = [];
    const duplicates = [];

    lastRowByEmail.forEach((entry, email) => {
        if (existingByEmail.has(email)) {
            const ex = existingByEmail.get(email) || null;
            const exCatId = String(ex?.categoryId || ex?.category_id || '').trim();
            const exCatName = exCatId ? (categoriesById.get(exCatId) || exCatId) : 'Sin categoría';
            duplicates.push({ ...entry, _existing: ex, _existingCatName: exCatName });
        } else {
            valid.push(entry);
        }
    });

    return { valid, duplicates, invalid, targetCatId };
}

function buildImportTotalesHtml(totals) {
    const total = totals.valid + totals.duplicates + totals.invalid;
    const pct = n => total ? Math.round((n / total) * 100) : 0;
    return `
        <div class="csv-summary-head" style="margin-top:0.85rem;">
            <span class="badge-gold">TOTALES</span>
            <span class="mono-tag">${total} filas analizadas</span>
        </div>
        <div class="csv-summary-kpis">
            <div class="csv-kpi-box is-valid">
                <span class="csv-kpi-label">Válidos</span>
                <strong class="csv-kpi-num">${totals.valid}</strong>
                <span class="mono-tag">${pct(totals.valid)}%</span>
            </div>
            <div class="csv-kpi-box is-dup">
                <span class="csv-kpi-label">Duplicados</span>
                <strong class="csv-kpi-num">${totals.duplicates}</strong>
                <span class="mono-tag">${pct(totals.duplicates)}%</span>
            </div>
            <div class="csv-kpi-box is-invalid">
                <span class="csv-kpi-label">Inválidos</span>
                <strong class="csv-kpi-num">${totals.invalid}</strong>
                <span class="mono-tag">${pct(totals.invalid)}%</span>
            </div>
        </div>
    `;
}

function renderSummarySheetTabs(container, analyses, activeId, onSelect) {
    if (!container) return;
    container.innerHTML = analyses.map(a => {
        const isActive = a.sheet.id === activeId;
        const total = a.valid.length + a.duplicates.length + a.invalid.length;
        return `
            <button type="button" class="btn-sm ${isActive ? 'btn-gold' : 'btn-teal'}" data-summary-sheet="${a.sheet.id}" title="${a.sheet.sheetName} (${a.valid.length} válidos / ${total} filas)" style="display:flex;justify-content:space-between;gap:0.4rem;min-width:0;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.sheet.sheetName}</span>
                <span class="mono-tag" style="flex:0 0 auto;">${a.valid.length}/${total}</span>
            </button>
        `;
    }).join('');
    container.querySelectorAll('[data-summary-sheet]').forEach(btn => {
        btn.addEventListener('click', () => onSelect(btn.getAttribute('data-summary-sheet')));
    });
}

function detectEmailColumnIndex(headers, rows) {
    const lower = (headers || []).map(h => String(h || '').toLowerCase());
    const headerIdx = lower.findIndex(h => h.includes('email') || h.includes('correo') || h.includes('mail'));
    if (headerIdx >= 0) return String(headerIdx);

    const sample = (rows || []).slice(0, 25);
    let bestIdx = -1;
    let bestHits = 0;

    for (let i = 0; i < (headers || []).length; i++) {
        const key = headers[i] || `col_${i}`;
        const hits = sample.reduce((acc, r) => acc + (String(r?.[key] || '').includes('@') ? 1 : 0), 0);
        if (hits > bestHits) {
            bestHits = hits;
            bestIdx = i;
        }
    }
    return bestIdx >= 0 ? String(bestIdx) : (headers?.length ? '0' : '');
}

function createSheetTabState(sheetName, headers, rows, index = 0, isFirstNonEmpty = false) {
    const lower = headers.map(h => String(h || '').toLowerCase());
    const eIdx = detectEmailColumnIndex(headers, rows);
    const nIdx = lower.findIndex(h => h.includes('name') || h.includes('nombre'));
    return {
        id: `sheet_${index}_${Date.now()}`,
        sheetName: sheetName || `Hoja ${index + 1}`,
        headers,
        rows,
        selected: Boolean(isFirstNonEmpty),
        extractMode: 'auto',
        emailCol: eIdx,
        nameCol: nIdx >= 0 ? String(nIdx) : '__extract__',
        categoryId: '',
        tags: '',
        notes: '',
        dupAction: 'skip',
        sampleRows: [],
        extractor: {
            sourceColIndex: '__email__',
            delimiters: ['@', '.', '_', '-'],
            casing: 'title',
            stripNumbers: false,
            firstTokenOnly: false,
            customDelimiter: ''
        }
    };
}

function getActiveXlsxSheet() {
    const sheets = APP_STATE.xlsxSheets || [];
    if (!sheets.length) return null;
    return sheets.find(s => s.id === APP_STATE.activeXlsxSheetId) || sheets[0];
}

function saveCurrentMapperIntoActiveSheet() {
    const sheet = getActiveXlsxSheet();
    if (!sheet) return;
    const eSel = document.getElementById('mapEmailSelect');
    const nSel = document.getElementById('mapNameSelect');
    const cSel = document.getElementById('mapCategorySelect');
    if (!sheet.extractMode) sheet.extractMode = 'auto';
    if (eSel) sheet.emailCol = eSel.value;
    if (nSel) sheet.nameCol = nSel.value;
    if (cSel && cSel.value !== '__add_new__') sheet.categoryId = cSel.value;
    sheet.tags = document.getElementById('csvBatchTagsInput')?.value ?? sheet.tags;
    sheet.notes = document.getElementById('csvBatchNotesInput')?.value ?? sheet.notes;
    sheet.extractor = {
        ...getNameExtractorConfig(),
        customDelimiter: document.getElementById('csvNameCustomDelimiter')?.value || ''
    };
}

function resetCsvImporterToDefault() {
    const modal = document.getElementById('csvImportSummaryModal');
    const subscribersPanel = document.getElementById('contactsListContainer')?.closest('.grid-panel');
    if (modal) modal.classList.add('hidden-view');
    if (subscribersPanel) subscribersPanel.style.zIndex = '';

    const fileInput = document.getElementById('csvFileInput');
    if (fileInput) fileInput.value = '';
    const fileMeta = document.getElementById('csvFileMeta');
    if (fileMeta) fileMeta.textContent = 'Sin archivo cargado';

    APP_STATE.xlsxSheets = [];
    APP_STATE.activeXlsxSheetId = null;
    APP_STATE.csvHeaders = [];
    APP_STATE.csvRows = [];
    APP_STATE.csvRandomSampleRows = [];
    renderCsvMapper();
    notifyStatus('Importador reiniciado');
}

async function runImportStepWithRetry(label, fn, updateProgress, maxRetries = 4) {
    let attempt = 0;
    while (true) {
        try {
            return await fn();
        } catch (err) {
            attempt++;
            if (attempt > maxRetries) throw err;
            const waitMs = Math.min(15000, 1200 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 400);
            updateProgress(`${label} - reintento ${attempt}/${maxRetries} en ${Math.round(waitMs / 1000)}s...`);
            await new Promise(resolve => setTimeout(resolve, waitMs));
        }
    }
}

function renderXlsxSheetTabsBar() {
    const mapperBox = document.getElementById('csvMapperBox');
    const categoriesById = new Map(
        (APP_STATE.records.categories || []).map(cat => [String(cat._id), cat.name || ''])
    );
    const existingByEmail = new Map(
        (APP_STATE.records.contacts || []).map(c => [normalizeEmail(c.email), c])
    );
    const fallbackCatId = document.getElementById('contactCategorySelect')?.value || '';
    const seenAcrossSheets = new Map();

    const sheets = (APP_STATE.xlsxSheets || [])
        .filter(s => (s.rows || []).length > 0)
        .map(s => {
            const analysis = analyzeSheetImportRows(s, categoriesById, existingByEmail, fallbackCatId, seenAcrossSheets);
            const detectedCount = analysis.valid.length + analysis.duplicates.length + analysis.invalid.length;
            return { sheet: s, detectedCount };
        })
        .filter(item => item.detectedCount > 0);

    if (!mapperBox || sheets.length <= 1) {
        document.getElementById('xlsxSheetTabsBar')?.remove();
        return;
    }

    let bar = document.getElementById('xlsxSheetTabsBar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'xlsxSheetTabsBar';
        mapperBox.prepend(bar);
    }

    bar.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0.45rem;align-items:stretch;margin-bottom:0.85rem;';
    const allSelected = sheets.every(item => item.sheet.selected);

    const toggleHtml = `
        <button type="button" id="xlsxToggleAllSheetsBtn" class="btn-teal btn-sm" style="height:36px;justify-content:center;white-space:nowrap;">
            ${allSelected ? 'Desmarcar todas' : 'Seleccionar todas'}
        </button>
    `;

    const tabsHtml = sheets.map(({ sheet: s, detectedCount }) => {
        const isActive = s.id === APP_STATE.activeXlsxSheetId;
        const isSelected = Boolean(s.selected);
        const bgStyle = isSelected
            ? 'border-color:#22c55e;background:linear-gradient(155deg,rgba(34,197,94,0.22),rgba(10,22,16,0.96));box-shadow:inset 0 0 0 1px rgba(74,222,128,0.55);'
            : 'border-color:var(--border-subtle,#334155);background:rgba(10,15,22,0.75);';
        const activeRing = isActive ? 'outline:2px solid #ffffff;outline-offset:-2px;border-color:#ffffff;' : '';
        return `
            <div data-sheet-id="${s.id}" style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;height:36px;padding:0 0.5rem;border:1px solid;border-radius:var(--radius-sm,6px);cursor:pointer;min-width:0;${bgStyle}${activeRing}">
                <span style="font-family:var(--font-mono);font-size:0.78rem;color:${isActive ? '#ffffff' : (isSelected ? '#86efac' : 'var(--text-main)')};font-weight:${isSelected || isActive ? '700' : '500'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.sheetName}</span>
                <div style="display:flex;align-items:center;gap:0.3rem;flex:0 0 auto;">
                    <span class="mono-tag" title="${s.rows.length} filas" style="padding:0.1rem 0.35rem;font-size:0.72rem;border-color:${isActive ? '#ffffff' : 'var(--border-subtle,#334155)'};color:${isActive ? '#ffffff' : 'var(--text-muted)'};">${detectedCount}</span>
                    <button type="button" class="btn-teal btn-sm xlsx-inspect-btn" data-inspect-sheet="${s.id}" aria-label="Inspeccionar ${s.sheetName}" style="padding:0.2rem 0.45rem;height:26px;${isActive ? 'border-color:#ffffff;color:#ffffff;' : ''}">
                        <i class="fa-solid fa-eye"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    bar.innerHTML = toggleHtml + tabsHtml;

    const inspectSheet = target => {
        if (!target || !target.rows.length) return;
        saveCurrentMapperIntoActiveSheet();
        APP_STATE.activeXlsxSheetId = target.id;
        APP_STATE.csvHeaders = target.headers;
        APP_STATE.csvRows = target.rows;
        APP_STATE.csvRandomSampleRows = target.sampleRows;
        renderCsvMapper();
    };

    document.getElementById('xlsxToggleAllSheetsBtn')?.addEventListener('click', () => {
        const next = !sheets.every(item => item.sheet.selected);
        sheets.forEach(item => { item.sheet.selected = next; });
        renderXlsxSheetTabsBar();
    });

    bar.querySelectorAll('[data-sheet-id]').forEach(pill => {
        const id = pill.getAttribute('data-sheet-id');
        pill.addEventListener('click', () => {
            const target = sheets.find(item => item.sheet.id === id)?.sheet;
            if (!target || !target.rows.length) return;
            if (target.selected) {
                target.selected = false;
                renderXlsxSheetTabsBar();
                return;
            }
            target.selected = true;
            inspectSheet(target);
        });
    });

    bar.querySelectorAll('[data-inspect-sheet]').forEach(btn => {
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            const id = btn.getAttribute('data-inspect-sheet');
            const target = sheets.find(item => item.sheet.id === id)?.sheet;
            inspectSheet(target);
        });
    });
}

async function loadSpreadsheetFile(file) {
    if (!file) return;
    document.getElementById('csvFileMeta').textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
    const isXlsx = /\.(xlsx|xls|ods)$/i.test(file.name || '');

    if (!isXlsx) {
        loadCsvFile(file);
        return;
    }

    try {
        const XLSX = await ensureXlsxLibrary();
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        let firstNonEmptyAssigned = false;
        const sheets = wb.SheetNames
            .map((name, idx) => {
                const ws = wb.Sheets[name];
                const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                const headers = (matrix[0] || []).map(h => String(h || '').trim());
                const rows = matrix.slice(1)
                    .filter(r => r.some(cell => String(cell || '').trim() !== ''))
                    .map(r => {
                        const obj = {};
                        headers.forEach((h, i) => { obj[h || `col_${i}`] = String(r[i] ?? '').trim(); });
                        return obj;
                    });
                const isFirst = rows.length > 0 && !firstNonEmptyAssigned;
                if (isFirst) firstNonEmptyAssigned = true;
                return createSheetTabState(name, headers, rows, idx, isFirst);
            })
            .filter(s => s.rows.length > 0);

        APP_STATE.xlsxSheets = sheets;
        APP_STATE.activeXlsxSheetId = sheets[0]?.id || null;
        const first = getActiveXlsxSheet();
        APP_STATE.csvHeaders = first?.headers || [];
        APP_STATE.csvRows = first?.rows || [];
        APP_STATE.csvRandomSampleRows = [];
        renderCsvMapper();
        notifyStatus(`${sheets.length} hojas con datos cargadas`);
    } catch (err) {
        notifyStatus('ERROR');
    }
}

function loadCsvFile(file) {
    if (!file) return;
    if (/\.(xlsx|xls|ods)$/i.test(file.name || '')) {
        loadSpreadsheetFile(file);
        return;
    }
    document.getElementById('csvFileMeta').textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
    const reader = new FileReader();
    reader.onload = e => {
        const parsed = parseCsvContent(String(e.target.result || ''));
        const singleSheet = createSheetTabState(file.name, parsed.headers, parsed.rows, 0, parsed.rows.length > 0);
        APP_STATE.xlsxSheets = [singleSheet];
        APP_STATE.activeXlsxSheetId = singleSheet.id;
        APP_STATE.csvHeaders = parsed.headers;
        APP_STATE.csvRows = parsed.rows;
        APP_STATE.csvRandomSampleRows = [];
        renderCsvMapper();
    };
    reader.readAsText(file);
}

function getSelectedContactsScope(ids) {
    const idList = Array.isArray(ids) ? ids : Array.from(ids || []);
    const byId = new Map((APP_STATE.records.contacts || []).map(c => [String(c._id), c]));
    return idList.map(id => byId.get(String(id))).filter(Boolean);
}

async function confirmAndUnblockContactsIfNeeded(contactsList, actionDescription) {
    const items = (Array.isArray(contactsList) ? contactsList : []).filter(Boolean);
    const blockedContacts = items.filter(c => isContactInBlockedCategory(c));
    if (!blockedContacts.length) return true;

    const dialogResult = await showAppDialog({
        variant: 'warning',
        title: 'Contactos bloqueados',
        message: `Hay ${blockedContacts.length} contacto(s) bloqueados en la selección. ¿Estás seguro de ${actionDescription}? Primero se desbloquearán y luego se aplicará la categoría.`,
        confirmLabel: 'Sí, continuar',
        cancelLabel: 'Cancelar'
    });
    if (dialogResult !== 'ok') return false;

    await unblockContactsToUncategorized(blockedContacts);
    return true;
}

async function runContactsBatchAction({ title, items, action, chunkSize = 25, chunkDelayMs = 650, maxRetries = 5, buildItemPayload }) {
    const list = (Array.isArray(items) ? items : []).filter(Boolean);
    if (!list.length) return [];

    const chunks = [];
    for (let i = 0; i < list.length; i += chunkSize) {
        chunks.push(list.slice(i, i + chunkSize));
    }

    const isRemove = action === 'bulkRemove';
    const apiAction = isRemove ? 'bulkRemove' : 'bulkUpdate';

    return runBatchWithProgress({
        title,
        items: chunks,
        concurrency: 1,
        chunkDelayMs,
        maxRetries,
        getLabel: chunk => `${chunk[0]?.email || chunk[0]?._id || ''} (${chunk.length})`,
        worker: chunk => callBackend('api', {
            entity: 'contacts',
            action: apiAction,
            payload: isRemove
                ? { ids: chunk.map(contact => contact._id) }
                : { items: chunk.map(buildItemPayload) }
        })
    });
}

async function batchAssignContactsCategory() {
    const targetCatId = document.getElementById('batchCategorySelect').value;
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!targetCatId || !ids.length) return;

    const targets = getSelectedContactsScope(ids);
    const canProceed = await confirmAndUnblockContactsIfNeeded(targets, 'asignarles esta categoría');
    if (!canProceed) return;

    const refreshedTargets = getSelectedContactsScope(ids);
    await runContactsBatchAction({
        title: 'ASIGNANDO CATEGORÍA',
        items: refreshedTargets,
        action: 'bulkUpdate',
        chunkDelayMs: 700,
        buildItemPayload: contact => ({
            ...contact,
            _id: contact._id,
            categoryId: targetCatId,
            category_id: targetCatId,
            categoriaId: targetCatId,
            category: targetCatId,
            categoryIds: [targetCatId]
        })
    });

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Categoría asignada en lote');
}

function resolveContactIdFromBlockTrigger(target) {
    const el = target.closest('[data-contact-id], [data-id], [data-record-id], tr, li, .contact-card, .record-card');
    if (!el) return '';
    return el.dataset.contactId || el.dataset.recordId || el.dataset.id || '';
}

function isBlockContactsButton(el) {
    if (!el || el.closest('#contactFieldHelpModal')) return false;
    if (el.id === 'batchBlockContactsButton') return true;
    if (el.matches('[data-action="block-contact"], [data-contact-action="block"], .btn-block-contact')) return true;
    const actionsWrap = el.closest('.rich-tile-actions');
    if (actionsWrap) {
        const btns = Array.from(actionsWrap.querySelectorAll('button'));
        return btns.indexOf(el) === 2;
    }
    return false;
}

async function blockContactsToBlockedCategory(contactsList) {
    const items = (Array.isArray(contactsList) ? contactsList : [contactsList]).filter(Boolean);
    if (!items.length) return;

    const blockedId = String(BLOCKED_CATEGORY_ID || '').trim();
    if (!blockedId) return;

    await runContactsBatchAction({
        title: 'BLOQUEANDO',
        items,
        action: 'bulkUpdate',
        chunkDelayMs: 700,
        buildItemPayload: contact => ({
            ...contact,
            _id: contact._id,
            categoryId: blockedId,
            category_id: blockedId,
            categoriaId: blockedId,
            category: blockedId,
            categoryIds: [blockedId],
            blocked: true,
            isBlocked: true,
            active: false,
            status: 'blocked'
        })
    });

    const blockedSet = new Set(items.map(c => String(c._id)));
    blockedSet.forEach(id => APP_STATE.selectedIds.contacts.delete(id));
    APP_STATE.records.contacts = (APP_STATE.records.contacts || []).map(c => {
        if (!blockedSet.has(String(c._id))) return c;
        return {
            ...c,
            categoryId: blockedId,
            category_id: blockedId,
            categoriaId: blockedId,
            category: blockedId,
            categoryIds: [blockedId],
            blocked: true,
            isBlocked: true,
            active: false,
            status: 'blocked'
        };
    });

    updateSelectionCounters();
    renderRecordList('contacts');
    renderRecordList('categories');
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    renderRecordList('contacts');
    renderRecordList('categories');
    notifyStatus('Contactos bloqueados');
}

function bindContactBlockControls() {
    if (window.__contactBlockControlsBound) return;
    window.__contactBlockControlsBound = true;

    document.getElementById('section-contacts')?.addEventListener('click', async ev => {
        const btn = ev.target.closest('button');
        if (!isBlockContactsButton(btn)) return;

        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();

        if (btn.id === 'batchBlockContactsButton') {
            const ids = Array.from(APP_STATE.selectedIds.contacts);
            if (!ids.length) return;
            const targets = getSelectedContactsScope(ids);
            const allBlocked = isBlockedContactsFilterActive() || targets.every(c => isContactInBlockedCategory(c));
            const dialogResult = await showAppDialog({
                variant: 'warning',
                title: allBlocked ? 'Desbloquear contactos' : 'Bloquear contactos',
                message: allBlocked
                    ? `¿Desbloquear ${targets.length} contacto(s) seleccionados?`
                    : `¿Bloquear ${targets.length} contacto(s) seleccionados?`,
                confirmLabel: allBlocked ? 'Sí, desbloquear' : 'Sí, bloquear',
                cancelLabel: 'Cancelar'
            });
            if (dialogResult !== 'ok') return;
            if (allBlocked) {
                APP_STATE.selectedIds.contacts.clear();
                updateSelectionCounters();
                await unblockContactsToUncategorized(targets);
            } else {
                await blockContactsToBlockedCategory(targets);
            }
            return;
        }

        const contactId = resolveContactIdFromBlockTrigger(btn);
        if (!contactId) return;
        const contact = (APP_STATE.records.contacts || []).find(c => String(c._id) === String(contactId));
        if (!contact) return;
        if (isContactInBlockedCategory(contact)) {
            await unblockContactsToUncategorized([contact]);
        } else {
            await blockContactsToBlockedCategory([contact]);
        }
    }, true);
}

async function batchRemoveContactsCategory(targetCategoryIds = null, options = {}) {
    const isCategoryCleanup = Array.isArray(targetCategoryIds) && targetCategoryIds.length > 0;
    const targetCatSet = isCategoryCleanup
        ? new Set(targetCategoryIds.map(id => String(id || '').trim().toLowerCase()).filter(Boolean))
        : null;

    const contacts = isCategoryCleanup
        ? (APP_STATE.records.contacts || []).filter(c => {
            const ids = getContactCategoryIds(c);
            for (const id of ids) {
                if (targetCatSet.has(String(id || '').trim().toLowerCase())) return true;
            }
            return false;
        })
        : getSelectedContactsScope(Array.from(APP_STATE.selectedIds.contacts));

    if (!contacts.length) return;

    if (!isCategoryCleanup && isBlockedContactsFilterActive()) {
        APP_STATE.selectedIds.contacts.clear();
        await unblockContactsToUncategorized(contacts);
        return;
    }

    if (!isCategoryCleanup) {
        const canProceed = await confirmAndUnblockContactsIfNeeded(contacts, 'quitarles la categoría');
        if (!canProceed) return;
    }

    const refreshedContacts = isCategoryCleanup
        ? contacts
        : getSelectedContactsScope(Array.from(APP_STATE.selectedIds.contacts));

    const deleteContactsMode = Boolean(options.deleteContacts);

    if (deleteContactsMode) {
        await runContactsBatchAction({
            title: 'ELIMINANDO CONTACTOS',
            items: refreshedContacts,
            action: 'bulkRemove'
        });
    } else {
        await runContactsBatchAction({
            title: 'QUITANDO CATEGORÍA',
            items: refreshedContacts,
            action: 'bulkUpdate',
            buildItemPayload: contact => {
                const remainingIds = targetCatSet
                    ? Array.from(getContactCategoryIds(contact)).filter(
                        id => !targetCatSet.has(String(id || '').trim().toLowerCase())
                    )
                    : [];
                const nextCatId = remainingIds[0] || '';
                return {
                    ...contact,
                    _id: contact._id,
                    categoryId: nextCatId,
                    category_id: nextCatId,
                    categoriaId: nextCatId,
                    category: nextCatId,
                    categoryIds: remainingIds
                };
            }
        });
    }

    if (!isCategoryCleanup) {
        APP_STATE.selectedIds.contacts.clear();
        await syncRecord('contacts', 'list');
        await syncRecord('categories', 'list');
        notifyStatus(deleteContactsMode ? 'Contactos eliminados en lote' : 'Categoría removida en lote');
    }
}

async function batchDeleteSelected(entity) {
    const ids = Array.from(APP_STATE.selectedIds[entity]);
    if (!ids.length) return;

    const byId = new Map((APP_STATE.records[entity] || []).map(r => [String(r._id), r]));
    let categoryContactAction = 'detach';

    if (entity === 'categories') {
        const catKeys = ids.flatMap(id => {
            const rec = byId.get(String(id));
            return [String(id || '').trim(), String(rec?.name || '').trim()].filter(Boolean);
        });
        const catSet = new Set(catKeys.map(k => k.toLowerCase()));
        const affectedContacts = (APP_STATE.records.contacts || []).filter(c => {
            for (const id of getContactCategoryIds(c)) {
                if (catSet.has(String(id || '').trim().toLowerCase())) return true;
            }
            return false;
        });

        if (affectedContacts.length) {
            const choice = await showAppDialog({
                variant: 'warning',
                title: 'Contactos en categorías',
                message: `Hay ${affectedContacts.length} contacto(s) en las categorías seleccionadas antes de borrarlas. ¿Qué deseas hacer?`,
                actions: [
                    { id: 'cancel', label: 'Cancelar', value: 'cancel', variant: 'teal' },
                    { id: 'detach', label: 'Dejar sin categoría', value: 'detach', variant: 'teal' },
                    { id: 'delete_contacts', label: 'Eliminar contactos', value: 'delete_contacts', variant: 'gold' }
                ]
            });
            if (choice !== 'detach' && choice !== 'delete_contacts') return;
            categoryContactAction = choice;
        } else {
            const dialogResult = await showAppDialog({
                variant: 'delete',
                title: 'Confirmar eliminación',
                message: `¿Eliminar ${ids.length} categoría(s) seleccionadas?`,
                confirmLabel: 'Sí, borrar',
                cancelLabel: 'Cancelar'
            });
            if (dialogResult !== 'ok') return;
        }

        await batchRemoveContactsCategory(catKeys, {
            deleteContacts: categoryContactAction === 'delete_contacts'
        });
    } else {
        const dialogResult = await showAppDialog({
            variant: 'delete',
            title: 'Confirmar eliminación',
            message: `¿Eliminar ${ids.length} elemento(s) seleccionados?`,
            confirmLabel: 'Sí, borrar',
            cancelLabel: 'Cancelar'
        });
        if (dialogResult !== 'ok') return;
    }

    const chunkSize = 25;
    const chunks = [];
    for (let i = 0; i < ids.length; i += chunkSize) {
        chunks.push(ids.slice(i, i + chunkSize));
    }

    await runBatchWithProgress({
        title: 'ELIMINANDO',
        items: chunks,
        concurrency: 1,
        chunkDelayMs: 650,
        maxRetries: 5,
        getLabel: chunk => {
            const rec = byId.get(String(chunk[0]));
            return `${rec?.email || rec?.name || chunk[0]} (${chunk.length})`;
        },
        worker: chunk => callBackend('api', {
            entity,
            action: 'bulkRemove',
            payload: { ids: chunk }
        })
    });

    APP_STATE.selectedIds[entity].clear();
    await syncRecord(entity, 'list');
    refreshSelectorOptions();
    notifyStatus('Elementos eliminados');
}

async function batchToggleActiveContactsClick() {
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!ids.length) return;

    const targets = getSelectedContactsScope(ids);
    await runContactsBatchAction({
        title: 'CAMBIANDO ESTADO',
        items: targets,
        action: 'bulkUpdate',
        chunkDelayMs: 650,
        buildItemPayload: contact => ({
            ...contact,
            _id: contact._id,
            active: contact.active === false
        })
    });

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    updateSelectionCounters();
}

document.getElementById('batchToggleActiveContactsButton')?.addEventListener('click', batchToggleActiveContactsClick);

document.getElementById('contactSearchInput').addEventListener('input', ev => {
    APP_STATE.contactSearchQuery = ev.target.value;
    APP_STATE.contactsPage = 1;
    renderRecordList('contacts');
});
document.getElementById('clearContactSearchBtn')?.addEventListener('click', () => {
    const input = document.getElementById('contactSearchInput');
    if (input) input.value = '';
    APP_STATE.contactSearchQuery = '';
    APP_STATE.contactsPage = 1;
    renderRecordList('contacts');
    input?.focus();
});
document.getElementById('contactSortSelect')?.addEventListener('change', ev => {
    APP_STATE.contactSortBy = ev.target.value;
    APP_STATE.contactsPage = 1;
    renderRecordList('contacts');
});
document.getElementById('filterContactTagSelect')?.addEventListener('change', ev => {
    APP_STATE.selectedContactTag = ev.target.value;
    APP_STATE.contactsPage = 1;
    renderRecordList('contacts');
});
document.querySelectorAll('[data-contact-status-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
        APP_STATE.contactStatusFilter = btn.dataset.contactStatusFilter;
        APP_STATE.contactsPage = 1;
        document.querySelectorAll('[data-contact-status-filter]').forEach(b => {
            b.classList.toggle('active-mode', b === btn);
        });
        renderRecordList('contacts');
    });
});
document.getElementById('selectPageContactsButton')?.addEventListener('click', () => selectContactsScope('page'));
document.getElementById('selectAllFilteredContactsButton')?.addEventListener('click', () => selectContactsScope('all'));
document.addEventListener('keydown', ev => {
    if (APP_STATE.activeSection !== 'contacts') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') {
        ev.preventDefault();
        selectContactsScope('all');
    } else if (ev.key === 'Escape' && APP_STATE.selectedIds.contacts.size) {
        clearSelectionClick('contacts');
    }
});
document.getElementById('saveContactButton').addEventListener('click', () => saveRecordClick('contacts'));
document.getElementById('resetContactButton').addEventListener('click', () => resetRecordClick('contacts'));
document.getElementById('contactsViewListButton').addEventListener('click', () => viewModeClick('contacts', 'list'));
document.getElementById('contactsViewGridButton').addEventListener('click', () => viewModeClick('contacts', 'grid'));
document.getElementById('clearContactsSelectionButton').addEventListener('click', () => clearSelectionClick('contacts'));
document.getElementById('batchAssignCategoryButton').addEventListener('click', batchAssignCategoryButtonClick);
document.getElementById('batchRemoveCategoryButton').addEventListener('click', batchRemoveCategoryButtonClick);
document.getElementById('batchDeleteContactsButton').addEventListener('click', () => batchDeleteButtonClick('contacts'));
const csvDropzone = document.getElementById('csvDropzone');
csvDropzone.addEventListener('dragover', ev => {
    ev.preventDefault();
    csvDropzone.classList.add('is-dragover');
});
csvDropzone.addEventListener('dragleave', () => {
    csvDropzone.classList.remove('is-dragover');
});
csvDropzone.addEventListener('drop', ev => {
    ev.preventDefault();
    csvDropzone.classList.remove('is-dragover');
    const file = ev.dataTransfer?.files?.[0];
    if (file) loadCsvFile(file);
});
document.getElementById('batchToggleActiveContactsButton')?.addEventListener('click', async () => {
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!ids.length) return;
    for (const id of ids) {
        const contact = (APP_STATE.records.contacts || []).find(c => c._id === id);
        if (!contact) continue;
        await syncRecord('contacts', 'save', {
            ...contact,
            _id: contact._id,
            active: contact.active === false
        });
    }
    APP_STATE.selectedIds.contacts.clear();
    updateSelectionCounters();
});

document.getElementById('contactSearchInput').addEventListener('input', ev => {
    APP_STATE.contactSearchQuery = ev.target.value;
    APP_STATE.contactsPage = 1;
    document.getElementById('clearContactSearchBtn')?.classList.toggle('hidden-view', !ev.target.value);
    renderRecordList('contacts');
});
document.getElementById('csvFileInput').addEventListener('change', csvFileChange);
document.getElementById('mapEmailSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapNameSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapCategorySelect').addEventListener('change', renderCsvPreview);
document.getElementById('importCsvButton').addEventListener('click', importCsvButtonClick);
document.getElementById('filterCategorySelect').addEventListener('change', () => {
    APP_STATE.contactsPage = 1;
    filterCategoryChange();
});

initContactFieldHelpObserver();
bindContactBlockControls();