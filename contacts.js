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
    renderRecordList('contacts');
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
document.getElementById('csvFileInput').addEventListener('change', csvFileChange);
document.getElementById('mapEmailSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapNameSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapCategorySelect').addEventListener('change', renderCsvPreview);
document.getElementById('importCsvButton').addEventListener('click', importCsvButtonClick);
document.getElementById('filterCategorySelect').addEventListener('change', filterCategoryChange);