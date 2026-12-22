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

    await runBatchWithProgress({
        title: 'DESBLOQUEANDO',
        items,
        concurrency: 2,
        chunkDelayMs: 700,
        maxRetries: 5,
        getLabel: contact => contact.email || contact.name || contact._id,
        worker: contact => {
            const remainingIds = Array.from(getContactCategoryIds(contact)).filter(
                id => !blockedIds.has(String(id).trim().toLowerCase())
            );
            const nextCatId = remainingIds[0] || '';
            return callBackend('api', {
                entity: 'contacts',
                action: 'save',
                payload: {
                    ...contact,
                    _id: contact._id,
                    categoryId: nextCatId,
                    category_id: nextCatId,
                    categoriaId: nextCatId,
                    category: nextCatId,
                    categoryIds: remainingIds,
                    blocked: false,
                    isBlocked: false,
                    active: true,
                    status: 'active'
                }
            });
        }
    });

    const clearedIds = new Set(items.map(c => String(c._id)));
    const blockedSet = new Set(Array.from(blockedIds).map(id => String(id).trim().toLowerCase()));
    APP_STATE.records.contacts = (APP_STATE.records.contacts || []).map(c => {
        if (!clearedIds.has(String(c._id))) return c;
        const rem = Array.from(getContactCategoryIds(c)).filter(id => !blockedSet.has(String(id).trim().toLowerCase()));
        const nextCat = rem[0] || '';
        return {
            ...c,
            categoryId: nextCat,
            category_id: nextCat,
            categoriaId: nextCat,
            category: nextCat,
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
            APP_STATE.selectedFilterCategory = next ? BLOCKED_CATEGORY_ID : '';
            const filterSel = document.getElementById('filterCategorySelect');
            if (filterSel) {
                filterSel.value = APP_STATE.selectedFilterCategory;
                syncCustomDropdownFromSelect(filterSel);
            }
            APP_STATE.contactsPage = 1;
            syncBlockedContactsButtonState();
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
    syncBlockedContactsButtonState();
}

function ensureBlockedContactsButton() {
    replaceProblematicWithBlockedButton();
}

function getFilteredSortedContacts() {
    let items = [...(APP_STATE.records.contacts || [])];
    const blockedMode = isBlockedContactsFilterActive();

    if (blockedMode) {
        items = items.filter(c => isContactInBlockedCategory(c));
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



function getNameExtractorConfig() {
    const sourceColEl = document.getElementById('csvNameSourceColumn');
    const casingEl = document.getElementById('csvNameCasing');
    const stripNumsEl = document.getElementById('csvNameStripNumbers');
    const firstOnlyEl = document.getElementById('csvNameFirstTokenOnly');
    const customDelimEl = document.getElementById('csvNameCustomDelimiter');
    const useCustomEl = document.getElementById('csvNameDelimCustom');

    const delimiters = [];
    if (document.getElementById('csvNameDelimAt')?.checked) delimiters.push('@');
    if (document.getElementById('csvNameDelimDot')?.checked) delimiters.push('.');
    if (document.getElementById('csvNameDelimUnderscore')?.checked) delimiters.push('_');
    if (document.getElementById('csvNameDelimHyphen')?.checked) delimiters.push('-');
    if (useCustomEl?.checked && customDelimEl?.value) {
        for (const ch of customDelimEl.value) {
            if (!delimiters.includes(ch)) delimiters.push(ch);
        }
    }

    return {
        sourceColIndex: sourceColEl ? sourceColEl.value : '__email__',
        delimiters,
        casing: casingEl ? casingEl.value : 'preserve',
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
        casing: 'preserve',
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
    const rawEmail = eCol ? row[eCol] : '';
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
    const mapCatSel = document.getElementById('mapCategorySelect');
    const contactCatSel = document.getElementById('contactCategorySelect');
    if (created) {
        if (mapCatSel) {
            mapCatSel.value = String(created._id);
            syncCustomDropdownFromSelect(mapCatSel, () => {
                syncQuickCategoryCreatorVisibility();
                renderCsvPreview();
                syncContactsTopPanelsHeight();
            });
        }
        if (contactCatSel) {
            contactCatSel.value = String(created._id);
            syncCustomDropdownFromSelect(contactCatSel);
        }
    }
    syncCsvQuickCategoryDropdown();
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
    const nameSel = document.getElementById('mapNameSelect');
    const panel = document.getElementById('csvNameExtractorBox');
    if (!panel) return;
    const show = nameSel?.value === '' || nameSel?.value === '__extract__';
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
            <div id="csvQuickCategoryColorPresets" class="color-presets-row"></div>
        `;
        mapperBox.appendChild(quickBox);
        initColorPresets('csvQuickCategoryColorPresets', 'csvQuickCategoryColor', CATEGORY_COLOR_PRESETS);

        document.getElementById('csvQuickCategorySaveBtn')?.addEventListener('click', quickCreateCategoryFromCsv);
    }
}

function ensureNameExtractorControls() {
    ensureContactsTopGridAndQuickCreator();
    const mapperBox = document.getElementById('csvMapperBox');
    if (!mapperBox) return;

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

        const quickCatPanel = document.getElementById('csvQuickCategoryPanel');
        const tagsNotesSec = document.getElementById('csvTagsNotesSection');
        if (quickCatPanel && tagsNotesSec) {
            card.insertBefore(quickCatPanel, tagsNotesSec);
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
        const card = document.getElementById('csvNameExtractorCard');
        const quickCatPanel = document.getElementById('csvQuickCategoryPanel');
        const tagsNotesSec = document.getElementById('csvTagsNotesSection');
        if (card && quickCatPanel && tagsNotesSec && quickCatPanel.parentElement !== card) {
            card.insertBefore(quickCatPanel, tagsNotesSec);
        }
    }

    syncNameExtractorVisibility();
    syncQuickCategoryCreatorVisibility();
}

function renderCsvMapper() {
    const mapperBox = document.getElementById('csvMapperBox');
    if (!APP_STATE.csvHeaders.length) {
        mapperBox.classList.add('hidden-view');
        syncContactsTopPanelsHeight();
        return;
    }

    mapperBox.classList.remove('hidden-view');
    const emailSel = document.getElementById('mapEmailSelect');
    const nameSel = document.getElementById('mapNameSelect');
    const catSel = document.getElementById('mapCategorySelect');

    const options = APP_STATE.csvHeaders.map((h, idx) => `<option value="${idx}">${h}</option>`).join('');
    emailSel.innerHTML = options;
    nameSel.innerHTML = `<option value="__extract__">Extraer con delimitadores</option><option value="">-- Omitir (extraer del campo) --</option>${options}`;

    const categories = APP_STATE.records.categories || [];
    const currentCat = document.getElementById('contactCategorySelect')?.value || catSel.value || '';
    catSel.innerHTML =
        `<option value="">-- Sin categoría --</option>` +
        categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('') +
        `<option value="__add_new__">+ Agregar nueva categoría...</option>`;
    if (currentCat && Array.from(catSel.options).some(o => o.value === String(currentCat))) {
        catSel.value = String(currentCat);
    }

    const lower = APP_STATE.csvHeaders.map(h => h.toLowerCase());
    const eIdx = lower.findIndex(h => h.includes('email') || h.includes('correo') || h.includes('mail'));
    const nIdx = lower.findIndex(h => h.includes('name') || h.includes('nombre'));

    if (eIdx >= 0) emailSel.value = String(eIdx);
    if (nIdx >= 0) {
        nameSel.value = String(nIdx);
    } else {
        nameSel.value = '__extract__';
    }

    ensureNameExtractorControls();

    syncCustomDropdownFromSelect(emailSel, () => {
        renderCsvPreview();
        syncContactsTopPanelsHeight();
    });
    syncCustomDropdownFromSelect(nameSel, () => {
        syncNameExtractorVisibility();
        renderCsvPreview();
    });
    syncCustomDropdownFromSelect(catSel, () => {
        const contactCatSel = document.getElementById('contactCategorySelect');
        if (contactCatSel && catSel.value !== '__add_new__') {
            contactCatSel.value = catSel.value;
            syncCustomDropdownFromSelect(contactCatSel);
        }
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
    const eIdx = document.getElementById('mapEmailSelect').value;
    const nIdx = document.getElementById('mapNameSelect').value;
    const cVal = document.getElementById('mapCategorySelect').value;

    const eCol = eIdx !== '' ? APP_STATE.csvHeaders[Number(eIdx)] : '';
    const nCol = (nIdx !== '' && nIdx !== '__extract__') ? APP_STATE.csvHeaders[Number(nIdx)] : '';
    const extractorCfg = getNameExtractorConfig();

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

    const rowsHtml = sampleRows.map(r => {
        const resolvedName = resolveContactNameForRow(r, nCol, eCol, extractorCfg);
        return `
        <tr>
            <td>${resolvedName || '-'}</td>
            <td>${eCol ? (r[eCol] || '-') : '-'}</td>
            <td>${catLabel}</td>
            <td>${tagsPreview || '-'}</td>
            <td>${notesPreview || '-'}</td>
        </tr>
    `;
    }).join('');

    previewBox.innerHTML = `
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
    syncContactsTopPanelsHeight();
}

async function processMappedCsvImport() {
    const eIdx = document.getElementById('mapEmailSelect').value;
    const nIdx = document.getElementById('mapNameSelect').value;
    const mappedCatVal = document.getElementById('mapCategorySelect').value;
    const targetCatId = (mappedCatVal && mappedCatVal !== '__add_new__')
        ? mappedCatVal
        : (document.getElementById('contactCategorySelect').value || '');

    if (eIdx === '') return;

    const eCol = APP_STATE.csvHeaders[Number(eIdx)];
    const nCol = (nIdx !== '' && nIdx !== '__extract__') ? APP_STATE.csvHeaders[Number(nIdx)] : '';
    const extractorCfg = getNameExtractorConfig();

    const prevTagsVal = document.getElementById('contactTagsInput')?.value || '';
    const prevNotesVal = document.getElementById('contactNotesInput')?.value || '';
    const csvTagsVal = document.getElementById('csvBatchTagsInput')?.value ?? prevTagsVal;
    const csvNotesVal = document.getElementById('csvBatchNotesInput')?.value ?? prevNotesVal;
    const parsedExtra = collectFormValues('contacts');
    const sharedTags = Array.from(new Set(String(csvTagsVal).split(',').map(t => t.trim().toLowerCase()).filter(Boolean)));
    const sharedNotes = String(csvNotesVal).trim() || parsedExtra.notes || '';

    const categoriesById = new Map(
        (APP_STATE.records.categories || []).map(cat => [String(cat._id), cat.name || ''])
    );
    const existingByEmail = new Map(
        (APP_STATE.records.contacts || []).map(c => [normalizeEmail(c.email), c])
    );

    const lastCsvRowByEmail = new Map();
    const invalid = [];

    (APP_STATE.csvRows || []).forEach((row, idx) => {
        const rawEmail = String(row[eCol] || '').trim();
        if (!rawEmail.includes('@')) return;

        const email = normalizeEmail(rawEmail);
        const name = resolveContactNameForRow(row, nCol, eCol, extractorCfg);
        const entry = {
            email,
            name,
            categoryId: targetCatId,
            tags: sharedTags,
            notes: sharedNotes,
            active: true,
            _rowIndex: idx + 2,
            _rawEmail: rawEmail
        };

        if (!isValidEmail(email)) {
            invalid.push(entry);
            return;
        }
        lastCsvRowByEmail.set(email, entry);
    });

    const valid = [];
    const duplicates = [];

    lastCsvRowByEmail.forEach((entry, email) => {
        if (existingByEmail.has(email)) {
            const ex = existingByEmail.get(email) || null;
            const exCatId = String(ex?.categoryId || ex?.category_id || '').trim();
            const exCatName = exCatId ? (categoriesById.get(exCatId) || exCatId) : 'Sin categoría';
            duplicates.push({ ...entry, _existing: ex, _existingCatName: exCatName });
        } else {
            valid.push(entry);
        }
    });

    if (!valid.length && !duplicates.length && !invalid.length) {
        notifyStatus('Sin filas válidas');
        return;
    }

    const otherCategoryDups = duplicates.filter(d => {
        const exCat = String(d._existing?.categoryId || d._existing?.category_id || '').trim();
        return exCat && (!targetCatId || exCat !== String(targetCatId));
    });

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

    const totalRows = valid.length + duplicates.length + invalid.length;
    const pct = n => totalRows ? Math.round((n / totalRows) * 100) : 0;
    const fmtSample = arr => arr.slice(0, 5).map(r => `<span class="csv-sample-chip">${r._rawEmail || r.email || '(vacío)'}</span>`).join('') || '<span class="muted-copy">-</span>';

    let dupPage = 1;
    const dupPageSize = 12;

    const renderConflictsSection = () => {
        if (!duplicates.length) return '';
        const totalPages = Math.max(1, Math.ceil(duplicates.length / dupPageSize));
        dupPage = Math.min(Math.max(1, dupPage), totalPages);
        const start = (dupPage - 1) * dupPageSize;
        const pageItems = duplicates.slice(start, start + dupPageSize);

        const cardsHtml = pageItems.map(d => `
            <div class="csv-conflict-item" style="padding:8px 10px;border:1px solid var(--border-subtle,#334155);border-radius:4px;">
                <div class="mono-tag">${d.email}</div>
                <div class="muted-copy">${d._existing?.name || d.name || '-'}</div>
                <div class="badge-teal">Actual: ${d._existingCatName}</div>
            </div>
        `).join('');

        return `
            <div id="csvConflictsWrapper" style="margin-top:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                    <span class="mono-tag">Conflictos (${start + 1}-${start + pageItems.length} de ${duplicates.length})</span>
                    <div class="pager-stepper">
                        <button type="button" id="csvDupPrevBtn" class="pager-btn" ${dupPage <= 1 ? 'disabled' : ''} aria-label="Página anterior">&lt;</button>
                        <span class="mono-tag pager-label">${dupPage} / ${totalPages}</span>
                        <button type="button" id="csvDupNextBtn" class="pager-btn" ${dupPage >= totalPages ? 'disabled' : ''} aria-label="Página siguiente">&gt;</button>
                    </div>
                </div>
                <div class="csv-conflicts-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
                    ${cardsHtml}
                </div>
            </div>
        `;
    };

    modal.classList.remove('hidden-view');
    modal.innerHTML = `
        <div class="csv-summary-head">
            <span class="badge-gold">RESUMEN CSV</span>
            <span class="mono-tag">${totalRows} filas analizadas</span>
        </div>
        <div class="csv-summary-kpis">
            <div class="csv-kpi-box is-valid">
                <span class="csv-kpi-label">Válidos</span>
                <strong class="csv-kpi-num">${valid.length}</strong>
                <span class="mono-tag">${pct(valid.length)}%</span>
            </div>
            <div class="csv-kpi-box is-dup">
                <span class="csv-kpi-label">Duplicados</span>
                <strong class="csv-kpi-num">${duplicates.length}</strong>
                <span class="mono-tag">${pct(duplicates.length)}%</span>
            </div>
            <div class="csv-kpi-box is-invalid">
                <span class="csv-kpi-label">Inválidos</span>
                <strong class="csv-kpi-num">${invalid.length}</strong>
                <span class="mono-tag">${pct(invalid.length)}%</span>
            </div>
        </div>
        <div class="csv-summary-samples">
            <div class="csv-sample-group">
                <span class="csv-sample-title">Válidos (primeros 5)</span>
                <div class="csv-sample-list">${fmtSample(valid)}</div>
            </div>
            <div class="csv-sample-group">
                <span class="csv-sample-title">Duplicados (primeros 5)</span>
                <div class="csv-sample-list">${fmtSample(duplicates)}</div>
            </div>
            <div class="csv-sample-group">
                <span class="csv-sample-title">Inválidos (primeros 5)</span>
                <div class="csv-sample-list">${fmtSample(invalid)}</div>
            </div>
        </div>
        <div id="csvConflictsSlot">${renderConflictsSection()}</div>
        <div class="csv-summary-footer">
            <div class="field-group">
                <label for="csvDupActionSelect">Contactos ya existentes (${duplicates.length}, en otra categoría: ${otherCategoryDups.length})</label>
                <select id="csvDupActionSelect" class="grid-input compact-select">
                    <option value="skip">Omitir existentes</option>
                    <option value="add_anyway">Agregar de todos modos (múltiples categorías)</option>
                    <option value="replace_old">Borrar viejos e importar nuevos</option>
                    <option value="move">Mover a nueva categoría (sin duplicar)</option>
                    <option value="update">Actualizar datos y categoría</option>
                </select>
            </div>
            <div class="action-row">
                <button type="button" id="confirmCsvSummaryBtn" class="btn-gold btn-sm">Ejecutar importación</button>
                <button type="button" id="cancelCsvSummaryBtn" class="btn-teal btn-sm">Cancelar</button>
            </div>
        </div>
    `;

    const bindConflictPager = () => {
        const slot = document.getElementById('csvConflictsSlot');
        if (!slot) return;
        slot.innerHTML = renderConflictsSection();
        document.getElementById('csvDupPrevBtn')?.addEventListener('click', () => {
            dupPage = Math.max(1, dupPage - 1);
            bindConflictPager();
            syncContactsTopPanelsHeight();
        });
        document.getElementById('csvDupNextBtn')?.addEventListener('click', () => {
            const totalPages = Math.max(1, Math.ceil(duplicates.length / dupPageSize));
            dupPage = Math.min(totalPages, dupPage + 1);
            bindConflictPager();
            syncContactsTopPanelsHeight();
        });
    };
    bindConflictPager();

    [section, topSplit, modal].forEach(el => {
        if (!el) return;
        el.style.overflow = 'visible';
        el.style.transform = 'none';
    });
    if (subscribersPanel) {
        subscribersPanel.style.position = 'relative';
        subscribersPanel.style.zIndex = '0';
    }

    const dupSel = document.getElementById('csvDupActionSelect');
    if (dupSel) {
        syncCustomDropdownFromSelect(dupSel);
        const dupWrap = dupSel.closest('.mg-dropdown, .custom-select-wrap, .dropdown, .select-wrap') || dupSel.parentElement;
        if (dupWrap) {
            const menu = dupWrap.querySelector('.mg-dropdown-menu, .custom-select-menu, .custom-select-options, .dropdown-menu, [role="listbox"]');
            const positionMenu = () => {
                if (!menu) return;
                const rect = dupWrap.getBoundingClientRect();
                menu.style.position = 'fixed';
                menu.style.top = `${Math.round(rect.bottom + 4)}px`;
                menu.style.left = `${Math.round(rect.left)}px`;
                menu.style.width = `${Math.round(rect.width)}px`;
                menu.style.right = 'auto';
                menu.style.bottom = 'auto';
                menu.style.zIndex = '2147483647';
            };
            dupWrap.addEventListener('click', () => requestAnimationFrame(positionMenu));
            window.addEventListener('scroll', positionMenu, { passive: true });
            window.addEventListener('resize', positionMenu, { passive: true });
        }
    }
    syncContactsTopPanelsHeight();

    const cleanupModal = () => {
        modal.classList.add('hidden-view');
        if (subscribersPanel) subscribersPanel.style.zIndex = '';
        syncContactsTopPanelsHeight();
    };

    document.getElementById('cancelCsvSummaryBtn').addEventListener('click', cleanupModal);

    document.getElementById('confirmCsvSummaryBtn').addEventListener('click', async () => {
        const dupAction = document.getElementById('csvDupActionSelect')?.value || 'skip';
        const cleanValid = valid.map(({ email, name, categoryId, tags, notes, active }) => ({
            email,
            name,
            categoryId,
            tags,
            notes,
            active
        }));

        const removeTargets = (dupAction === 'replace_old' && duplicates.length)
            ? duplicates.filter(d => d._existing && d._existing._id)
            : [];
        const updateTargets = (dupAction !== 'replace_old' && duplicates.length && (dupAction === 'move' || dupAction === 'update'))
            ? duplicates.filter(d => d._existing && d._existing._id)
            : [];
        const insertItems = (dupAction === 'replace_old' && duplicates.length)
            ? cleanValid.concat(
                duplicates.map(d => ({
                    email: d.email,
                    name: d.name || d._existing?.name || '',
                    categoryId: targetCatId || d._existing?.categoryId || '',
                    tags: d.tags?.length ? d.tags : (d._existing?.tags || []),
                    notes: d.notes || d._existing?.notes || '',
                    active: true
                }))
            )
            : (dupAction === 'add_anyway' && duplicates.length)
                ? cleanValid.concat(
                    duplicates.map(d => ({
                        email: d.email,
                        name: d.name || d._existing?.name || '',
                        categoryId: targetCatId,
                        tags: d.tags?.length ? d.tags : (d._existing?.tags || []),
                        notes: d.notes || d._existing?.notes || '',
                        active: true
                    }))
                )
                : cleanValid;

        const chunkSize = 25;
        const insertChunks = [];
        for (let i = 0; i < insertItems.length; i += chunkSize) {
            insertChunks.push(insertItems.slice(i, i + chunkSize));
        }

        const totalSteps = removeTargets.length + insertChunks.length + updateTargets.length;
        let doneSteps = 0;

        let progressOverlay = document.getElementById('csvImportProgressOverlay');
        if (!progressOverlay) {
            progressOverlay = document.createElement('div');
            progressOverlay.id = 'csvImportProgressOverlay';
            progressOverlay.className = 'sched-wh-overlay';
            progressOverlay.innerHTML = `
                <div class="sched-wh-dialog" style="width:min(520px,100%);padding:1.25rem;gap:0.85rem;">
                    <div class="csv-summary-head">
                        <span class="badge-gold">IMPORTANDO CSV</span>
                        <span id="csvImportProgressPct" class="mono-tag">0%</span>
                    </div>
                    <div class="cat-progress-track" style="height:10px;margin-top:0;">
                        <div id="csvImportProgressBar" class="cat-progress-fill" style="width:0%;"></div>
                    </div>
                    <div id="csvImportProgressCurrent" class="mono-tag" style="color:var(--text-main);word-break:break-word;">Preparando...</div>
                    <div id="csvImportProgressCounts" class="muted-copy">0 / ${totalSteps}</div>
                </div>
            `;
            document.body.appendChild(progressOverlay);
        }

        const pctEl = document.getElementById('csvImportProgressPct');
        const barEl = document.getElementById('csvImportProgressBar');
        const curEl = document.getElementById('csvImportProgressCurrent');
        const cntEl = document.getElementById('csvImportProgressCounts');

        const updateProgress = label => {
            const pctVal = totalSteps ? Math.min(100, Math.round((doneSteps / totalSteps) * 100)) : 100;
            if (pctEl) pctEl.textContent = `${pctVal}%`;
            if (barEl) barEl.style.width = `${pctVal}%`;
            if (curEl) curEl.textContent = label;
            if (cntEl) cntEl.textContent = `${doneSteps} / ${totalSteps}`;
        };

        progressOverlay.classList.remove('hidden-view');
        updateProgress('Iniciando importación...');

        for (const dup of removeTargets) {
            updateProgress(`Eliminando: ${dup.email}`);
            await callBackend('api', {
                entity: 'contacts',
                action: 'remove',
                payload: { _id: dup._existing._id }
            });
            doneSteps++;
            updateProgress(`Eliminado: ${dup.email}`);
        }

        for (let i = 0; i < insertChunks.length; i++) {
            const batch = insertChunks[i];
            const firstLabel = batch[0]?.email || '';
            updateProgress(`Agregando lote ${i + 1}/${insertChunks.length}: ${firstLabel}`);
            await syncRecord('contacts', 'bulkInsert', { items: batch });
            doneSteps++;
            updateProgress(`Lote ${i + 1}/${insertChunks.length} completado`);
        }

        for (const dup of updateTargets) {
            const nextCat = targetCatId || dup._existing.categoryId || '';
            updateProgress(`Actualizando: ${dup.email}`);
            await syncRecord('contacts', 'save', {
                _id: dup._existing._id,
                email: dup.email,
                name: dupAction === 'update' ? (dup.name || dup._existing.name || '') : (dup._existing.name || dup.name || ''),
                categoryId: nextCat,
                category_id: nextCat,
                categoryIds: nextCat ? [nextCat] : [],
                tags: dupAction === 'update' && dup.tags?.length ? dup.tags : (dup._existing.tags || []),
                notes: dupAction === 'update' ? (dup.notes || dup._existing.notes || '') : (dup._existing.notes || ''),
                active: dup._existing.active !== false
            });
            doneSteps++;
            updateProgress(`Actualizado: ${dup.email}`);
        }

        updateProgress('Finalizando...');
        progressOverlay.classList.add('hidden-view');

        cleanupModal();
        document.getElementById('csvFileInput').value = '';
        document.getElementById('csvFileMeta').textContent = 'Sin archivo cargado';
        APP_STATE.csvHeaders = [];
        APP_STATE.csvRows = [];
        renderCsvMapper();
        notifyStatus(`${insertItems.length} contactos importados`);
    });
}

function loadCsvFile(file) {
    if (!file) return;
    document.getElementById('csvFileMeta').textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
    const reader = new FileReader();
    reader.onload = e => {
        const parsed = parseCsvContent(String(e.target.result || ''));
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

async function batchAssignContactsCategory() {
    const targetCatId = document.getElementById('batchCategorySelect').value;
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!targetCatId || !ids.length) return;

    const targets = getSelectedContactsScope(ids);
    const canProceed = await confirmAndUnblockContactsIfNeeded(targets, 'asignarles esta categoría');
    if (!canProceed) return;

    const refreshedTargets = getSelectedContactsScope(ids);

    await runBatchWithProgress({
        title: 'ASIGNANDO CATEGORÍA',
        items: refreshedTargets,
        concurrency: 2,
        chunkDelayMs: 700,
        maxRetries: 5,
        getLabel: contact => contact.email || contact.name || contact._id,
        worker: contact => callBackend('api', {
            entity: 'contacts',
            action: 'save',
            payload: { ...contact, categoryId: targetCatId, category_id: targetCatId, categoryIds: [targetCatId] }
        })
    });

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Categoría asignada en lote');
}

async function batchRemoveContactsCategory() {
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!ids.length) return;

    const contacts = getSelectedContactsScope(ids);

    if (isBlockedContactsFilterActive()) {
        APP_STATE.selectedIds.contacts.clear();
        await unblockContactsToUncategorized(contacts);
        return;
    }

    const canProceed = await confirmAndUnblockContactsIfNeeded(contacts, 'quitarles la categoría');
    if (!canProceed) return;

    const refreshedContacts = getSelectedContactsScope(ids);

    await runBatchWithProgress({
        title: 'QUITANDO CATEGORÍA',
        items: refreshedContacts,
        concurrency: 8,
        getLabel: contact => contact.email || contact.name || contact._id,
        worker: contact => callBackend('api', {
            entity: 'contacts',
            action: 'save',
            payload: { ...contact, categoryId: '', category_id: '', categoryIds: [] }
        })
    });

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Categoría removida en lote');
}

async function batchDeleteSelected(entity) {
    const ids = Array.from(APP_STATE.selectedIds[entity]);
    if (!ids.length) return;

    const dialogResult = await showAppDialog({
        variant: 'delete',
        title: 'Confirmar eliminación',
        message: `¿Eliminar ${ids.length} elemento(s) seleccionados?`,
        confirmLabel: 'Sí, borrar',
        cancelLabel: 'Cancelar'
    });
    if (dialogResult !== 'ok') return;

    const byId = new Map((APP_STATE.records[entity] || []).map(r => [String(r._id), r]));

    await runBatchWithProgress({
        title: 'ELIMINANDO',
        items: ids,
        concurrency: 8,
        getLabel: id => {
            const rec = byId.get(String(id));
            return rec?.email || rec?.name || id;
        },
        worker: id => callBackend('api', {
            entity,
            action: 'remove',
            payload: { _id: id }
        })
    });

    APP_STATE.selectedIds[entity].clear();
    await syncRecord(entity, 'list');
    refreshSelectorOptions();
    notifyStatus('Elementos eliminados');
}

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