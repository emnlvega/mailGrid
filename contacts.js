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

function getFilteredSortedContacts() {
    const problematicSet = new Set(['bounced', 'unsubscribed', 'invalid', 'spam']);
    let items = [...(APP_STATE.records.contacts || [])];

    if (APP_STATE.selectedFilterCategory === '__none__') {
        items = items.filter(c => !resolveCategoryForContact(c));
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
    }

    if (APP_STATE.selectedContactTag) {
        const targetTag = normalizeSearchText(APP_STATE.selectedContactTag);
        items = items.filter(c =>
            Array.isArray(c.tags) && c.tags.some(t => normalizeSearchText(t) === targetTag)
        );
    }

    const statusFilter = APP_STATE.contactStatusFilter || 'all';
    if (statusFilter === 'active') {
        items = items.filter(c => c.active !== false && !problematicSet.has(String(c.status || '').toLowerCase()));
    } else if (statusFilter === 'paused') {
        items = items.filter(c => c.active === false);
    } else if (statusFilter === 'problematic' || APP_STATE.onlyProblematicContacts) {
        items = items.filter(c => {
            const st = String(c.status || '').trim().toLowerCase();
            return c.active === false || problematicSet.has(st);
        });
    } else if (statusFilter === 'uncategorized') {
        items = items.filter(c => !resolveCategoryForContact(c));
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
    targetList.forEach(item => applySelectionState('contacts', item._id, 'add'));
    notifyStatus(`${targetList.length} contactos seleccionados`);
}

function renderContactsPaginationBar(meta) {
    const bar = document.getElementById('contactsPaginationBar');
    if (!bar) return;
    const allPageSelected = meta.pageItems.length > 0 && meta.pageItems.every(c => APP_STATE.selectedIds.contacts.has(c._id));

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
            <select id="contactsPageSizeSelect" class="grid-input compact-select" aria-label="Contactos por página">
                <option value="24" ${APP_STATE.contactsPageSize === 24 ? 'selected' : ''}>24</option>
                <option value="48" ${APP_STATE.contactsPageSize === 48 ? 'selected' : ''}>48</option>
                <option value="96" ${APP_STATE.contactsPageSize === 96 ? 'selected' : ''}>96</option>
                <option value="0" ${APP_STATE.contactsPageSize === 0 ? 'selected' : ''}>Todos</option>
            </select>
            <div class="pager-stepper">
                <button type="button" id="contactsPrevPageBtn" class="pager-btn" ${meta.page <= 1 ? 'disabled' : ''} aria-label="Página anterior">
                    <i class="fa-solid fa-chevron-left"></i>
                </button>
                <span class="mono-tag pager-label">${meta.page} / ${meta.totalPages}</span>
                <button type="button" id="contactsNextPageBtn" class="pager-btn" ${meta.page >= meta.totalPages ? 'disabled' : ''} aria-label="Página siguiente">
                    <i class="fa-solid fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `;

    document.getElementById('selectPageContactsButton')?.addEventListener('click', () => {
        if (allPageSelected) {
            meta.pageItems.forEach(item => applySelectionState('contacts', item._id, 'remove'));
        } else {
            selectContactsScope('page');
        }
        renderContactsPaginationBar(meta);
    });
    document.getElementById('quickSelectAllContactsLink')?.addEventListener('click', () => {
        selectContactsScope('all');
        renderContactsPaginationBar(meta);
    });
    document.getElementById('contactsPageSizeSelect')?.addEventListener('change', ev => {
        APP_STATE.contactsPageSize = Number(ev.target.value);
        APP_STATE.contactsPage = 1;
        renderRecordList('contacts');
    });
    document.getElementById('contactsPrevPageBtn')?.addEventListener('click', () => {
        APP_STATE.contactsPage = Math.max(1, APP_STATE.contactsPage - 1);
        renderRecordList('contacts');
    });
    document.getElementById('contactsNextPageBtn')?.addEventListener('click', () => {
        APP_STATE.contactsPage = Math.min(meta.totalPages, APP_STATE.contactsPage + 1);
        renderRecordList('contacts');
    });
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

function renderCsvMapper() {
    const mapperBox = document.getElementById('csvMapperBox');
    if (!APP_STATE.csvHeaders.length) {
        mapperBox.classList.add('hidden-view');
        return;
    }

    mapperBox.classList.remove('hidden-view');
    const emailSel = document.getElementById('mapEmailSelect');
    const nameSel = document.getElementById('mapNameSelect');
    const catSel = document.getElementById('mapCategorySelect');

    const options = APP_STATE.csvHeaders.map((h, idx) => `<option value="${idx}">${h}</option>`).join('');
    emailSel.innerHTML = options;
    nameSel.innerHTML = `<option value="">-- Omitir --</option>${options}`;
    catSel.innerHTML = `<option value="">-- Usar categoría del formulario --</option>${options}`;

    const lower = APP_STATE.csvHeaders.map(h => h.toLowerCase());
    const eIdx = lower.findIndex(h => h.includes('email') || h.includes('correo') || h.includes('mail'));
    const nIdx = lower.findIndex(h => h.includes('name') || h.includes('nombre'));
    const cIdx = lower.findIndex(h => h.includes('cat') || h.includes('rubro') || h.includes('especialidad'));

    if (eIdx >= 0) emailSel.value = String(eIdx);
    if (nIdx >= 0) nameSel.value = String(nIdx);
    if (cIdx >= 0) catSel.value = String(cIdx);

    syncCustomDropdownFromSelect(emailSel, renderCsvPreview);
    syncCustomDropdownFromSelect(nameSel, renderCsvPreview);
    syncCustomDropdownFromSelect(catSel, renderCsvPreview);

    renderCsvPreview();
}

function renderCsvPreview() {
    const previewBox = document.getElementById('csvPreviewBox');
    const eIdx = document.getElementById('mapEmailSelect').value;
    const nIdx = document.getElementById('mapNameSelect').value;
    const cIdx = document.getElementById('mapCategorySelect').value;

    const eCol = eIdx !== '' ? APP_STATE.csvHeaders[Number(eIdx)] : '';
    const nCol = nIdx !== '' ? APP_STATE.csvHeaders[Number(nIdx)] : '';
    const cCol = cIdx !== '' ? APP_STATE.csvHeaders[Number(cIdx)] : '';

    const rowsHtml = APP_STATE.csvRows.slice(0, 5).map(r => `
        <tr>
            <td>${eCol ? (r[eCol] || '-') : '-'}</td>
            <td>${nCol ? (r[nCol] || '-') : '-'}</td>
            <td>${cCol ? (r[cCol] || '-') : 'Default'}</td>
        </tr>
    `).join('');

    previewBox.innerHTML = `
        <table class="preview-table">
            <thead>
                <tr>
                    <th>email</th>
                    <th>name</th>
                    <th>category</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
}

async function processMappedCsvImport() {
    const eIdx = document.getElementById('mapEmailSelect').value;
    const nIdx = document.getElementById('mapNameSelect').value;
    const cIdx = document.getElementById('mapCategorySelect').value;
    const fallbackCatId = document.getElementById('contactCategorySelect').value;

    if (eIdx === '') return;

    const eCol = APP_STATE.csvHeaders[Number(eIdx)];
    const nCol = nIdx !== '' ? APP_STATE.csvHeaders[Number(nIdx)] : '';
    const cCol = cIdx !== '' ? APP_STATE.csvHeaders[Number(cIdx)] : '';

    const catLookup = new Map(
        (APP_STATE.records.categories || []).map(c => [String(c.name || '').toLowerCase().trim(), c._id])
    );
    const existingByEmail = new Map(
        (APP_STATE.records.contacts || []).map(c => [normalizeEmail(c.email), c])
    );
    const seenCsvEmails = new Set();

    const valid = [];
    const duplicates = [];
    const invalid = [];

    (APP_STATE.csvRows || []).forEach((row, idx) => {
        const rawEmail = String(row[eCol] || '').trim();
        const email = normalizeEmail(rawEmail);
        const name = nCol ? String(row[nCol] || '').trim() : '';
        let catId = fallbackCatId;
        if (cCol) {
            const rawCat = String(row[cCol] || '').toLowerCase().trim();
            if (catLookup.has(rawCat)) catId = catLookup.get(rawCat);
        }
        const entry = { email, name, categoryId: catId || '', active: true, _rowIndex: idx + 2, _rawEmail: rawEmail };

        if (!isValidEmail(email)) {
            invalid.push(entry);
            return;
        }
        if (existingByEmail.has(email) || seenCsvEmails.has(email)) {
            duplicates.push({ ...entry, _existing: existingByEmail.get(email) || null });
            return;
        }
        seenCsvEmails.add(email);
        valid.push(entry);
    });

    if (!valid.length && !duplicates.length && !invalid.length) {
        notifyStatus('Sin filas válidas');
        return;
    }

    let modal = document.getElementById('csvImportSummaryModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'csvImportSummaryModal';
        modal.className = 'grid-panel panel-pad';
        document.getElementById('csvMapperBox')?.insertAdjacentElement('afterend', modal);
    }

    const fmtSample = arr => arr.slice(0, 5).map(r => `<li>${r._rawEmail || r.email || '(vacío)'}</li>`).join('') || '<li>-</li>';
    modal.classList.remove('hidden-view');
    modal.innerHTML = `
        <div class="panel-bar"><span class="badge-gold">RESUMEN CSV</span></div>
        <p>Válidos: <strong>${valid.length}</strong> | Duplicados: <strong>${duplicates.length}</strong> | Inválidos: <strong>${invalid.length}</strong></p>
        <div><strong>Válidos (primeros 5):</strong><ul>${fmtSample(valid)}</ul></div>
        <div><strong>Duplicados (primeros 5):</strong><ul>${fmtSample(duplicates)}</ul></div>
        <div><strong>Inválidos (primeros 5):</strong><ul>${fmtSample(invalid)}</ul></div>
        <label><input type="checkbox" id="csvUpdateExistingCheckbox"> Actualizar existentes</label>
        <div class="action-row">
            <button type="button" id="confirmCsvSummaryBtn" class="btn-gold btn-sm">Ejecutar importación</button>
            <button type="button" id="cancelCsvSummaryBtn" class="btn-teal btn-sm">Cancelar</button>
        </div>
    `;

    document.getElementById('cancelCsvSummaryBtn').addEventListener('click', () => {
        modal.classList.add('hidden-view');
    });

    document.getElementById('confirmCsvSummaryBtn').addEventListener('click', async () => {
        const updateExisting = Boolean(document.getElementById('csvUpdateExistingCheckbox')?.checked);
        const cleanValid = valid.map(({ email, name, categoryId, active }) => ({ email, name, categoryId, active }));

        if (cleanValid.length) {
            await syncRecord('contacts', 'bulkInsert', { items: cleanValid });
        }

        if (updateExisting && duplicates.length) {
            for (const dup of duplicates) {
                if (dup._existing && dup._existing._id) {
                    await syncRecord('contacts', 'save', {
                        _id: dup._existing._id,
                        email: dup.email,
                        name: dup.name || dup._existing.name || '',
                        categoryId: dup.categoryId || dup._existing.categoryId || '',
                        active: dup._existing.active !== false
                    });
                }
            }
        }

        modal.classList.add('hidden-view');
        document.getElementById('csvFileInput').value = '';
        document.getElementById('csvFileMeta').textContent = 'Sin archivo cargado';
        APP_STATE.csvHeaders = [];
        APP_STATE.csvRows = [];
        renderCsvMapper();
        notifyStatus(`${cleanValid.length} contactos importados`);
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
        renderCsvMapper();
    };
    reader.readAsText(file);
}

async function batchAssignContactsCategory() {
    const targetCatId = document.getElementById('batchCategorySelect').value;
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!targetCatId || !ids.length) return;

    for (const id of ids) {
        const contact = (APP_STATE.records.contacts || []).find(c => c._id === id);
        if (!contact) continue;
        await callBackend('api', {
            entity: 'contacts',
            action: 'save',
            payload: { ...contact, categoryId: targetCatId }
        });
    }

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Categoría asignada en lote');
}

async function batchRemoveContactsCategory() {
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!ids.length) return;

    for (const id of ids) {
        const contact = (APP_STATE.records.contacts || []).find(c => c._id === id);
        if (!contact) continue;
        await callBackend('api', {
            entity: 'contacts',
            action: 'save',
            payload: { ...contact, categoryId: '' }
        });
    }

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Categoría removida en lote');
}

async function batchDeleteSelected(entity) {
    const ids = Array.from(APP_STATE.selectedIds[entity]);
    if (!ids.length) return;

    for (const id of ids) {
        await callBackend('api', {
            entity,
            action: 'remove',
            payload: { _id: id }
        });
    }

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