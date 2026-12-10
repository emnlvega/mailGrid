const APP_CONFIG = {
    endpointBase: 'https://solark.mx/_functions',
    sessionStorageKey: 'mailgrid_session_token',
    buttonPresetsStorageKey: 'mailgrid_button_presets'
};

const DEFAULT_BUTTON_PRESETS = [
    { id: 'emerald', name: 'Esmeralda', bgColor: '#059669', textColor: '#ffffff', radius: 4, borderWidth: 0, borderColor: '#059669' },
    { id: 'obsidian', name: 'Obsidiana', bgColor: '#111827', textColor: '#a7f3d0', radius: 0, borderWidth: 1, borderColor: '#34d399' },
    { id: 'outline', name: 'Contorno', bgColor: '#ffffff', textColor: '#059669', radius: 6, borderWidth: 2, borderColor: '#059669' },
    { id: 'ocean', name: 'Oceano', bgColor: '#0284c7', textColor: '#ffffff', radius: 999, borderWidth: 0, borderColor: '#0284c7' }
];

const COMPANY_META = {
    solark: { label: 'SolarK', color: '#ffce03' },
    grupo6: { label: 'Grupo6', color: '#9cd900' }
};

function getCompanyMeta(companyKey) {
    const key = String(companyKey || 'grupo6').trim().toLowerCase();
    return COMPANY_META[key] || COMPANY_META.grupo6;
}

function setSelectedCompany(companyKey) {
    const normalized = getCompanyMeta(companyKey) === COMPANY_META.solark ? 'solark' : 'grupo6';
    const input = document.getElementById('campaignCompanyInput');
    if (input) input.value = normalized;
    document.querySelectorAll('.company-choice-btn').forEach(btn => {
        btn.classList.toggle('is-selected', btn.dataset.company === normalized);
    });
}

function loadButtonPresets() {
    try {
        const raw = localStorage.getItem(APP_CONFIG.buttonPresetsStorageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) return parsed;
        }
    } catch (e) {
        return DEFAULT_BUTTON_PRESETS.slice();
    }
    return DEFAULT_BUTTON_PRESETS.slice();
}

const APP_STATE = {
    sessionToken: null,
    activeSection: 'schedules',
    selectedFilterCategory: '',
    selectedTimelineEventId: null,
    pickedScheduleCategories: new Set(),
    pickedScheduleDays: new Set(),
    pickedScheduleHours: new Set(),
    schedulePeriod: 'AM',
    buttonPresets: loadButtonPresets(),
    viewMode: {
        categories: 'grid',
        contacts: 'grid'
    },
    selectedIds: {
        categories: new Set(),
        contacts: new Set()
    },
    dragSelect: {
        active: false,
        targetKind: null,
        mode: 'add'
    },
    cornerDrag: null,
    builder: {
        blocks: [],
        selectedBlockId: null,
        draggedBlockType: null,
        reorderingId: null,
        imageDragMode: 'scale'
    },
    csvHeaders: [],
    csvRows: [],
    records: {
        categories: [],
        contacts: [],
        campaigns: [],
        schedules: []
    }
};

const RECORD_MODELS = {
    categories: {
        listContainerId: 'categoriesListContainer',
        countBadgeId: 'categoriesCountBadge',
        formIds: {
            _id: 'categoryIdInput',
            name: 'categoryNameInput',
            color: 'categoryColorInput'
        }
    },
    contacts: {
        listContainerId: 'contactsListContainer',
        countBadgeId: 'contactsCountBadge',
        formIds: {
            _id: 'contactIdInput',
            categoryId: 'contactCategorySelect',
            email: 'contactEmailInput',
            name: 'contactNameInput'
        }
    },
    campaigns: {
        listContainerId: 'campaignsListContainer',
        countBadgeId: 'campaignsCountBadge',
        formIds: {
            _id: 'campaignIdInput',
            title: 'campaignTitleInput',
            color: 'campaignColorInput',
            company: 'campaignCompanyInput',
            htmlContent: 'campaignHtmlInput'
        }
    },
    schedules: {
        formIds: {
            _id: 'scheduleIdInput',
            campaignId: 'scheduleCampaignSelect'
        }
    }
};

function notifyStatus(message) {
    const toast = document.getElementById('statusToast');
    const text = document.getElementById('statusToastText');
    text.textContent = message;
    toast.classList.add('visible');
    clearTimeout(notifyStatus.timer);
    notifyStatus.timer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 2800);
}

async function callBackend(route, payload, requiresToken = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (requiresToken && APP_STATE.sessionToken) {
        headers['Authorization'] = APP_STATE.sessionToken;
    }

    const res = await fetch(`${APP_CONFIG.endpointBase}/${route}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        throw new Error('ERROR');
    }

    return res.json();
}

async function enterWorkspace(token, showToast = true) {
    APP_STATE.sessionToken = token;
    localStorage.setItem(APP_CONFIG.sessionStorageKey, token);
    document.getElementById('gateView').classList.add('hidden-view');
    document.getElementById('workspaceView').classList.remove('hidden-view');
    try {
        await loadAllRecords();
        if (showToast) notifyStatus('Sesion activa');
    } catch (err) {
        notifyStatus('Error al cargar datos del CMS');
    }
}

async function authorizeUser(username) {
    const msgEl = document.getElementById('gateMessage');
    try {
        msgEl.textContent = 'Verificando...';
        const data = await callBackend('auth', { username }, false);
        msgEl.textContent = '';
        await enterWorkspace(data.token, true);
    } catch (err) {
        msgEl.textContent = 'ERROR';
    }
}

function getContactCategoryIds(contact) {
    const ids = new Set();
    if (!contact) return ids;
    const rawList = [
        contact.categoryId,
        contact.category_id,
        contact.categoriaId,
        contact.category
    ];
    rawList.forEach(val => {
        if (!val) return;
        if (Array.isArray(val)) {
            val.forEach(v => {
                const key = typeof v === 'object' && v !== null ? (v._id || v.id || '') : v;
                if (key) ids.add(String(key).trim());
            });
            return;
        }
        if (typeof val === 'object') {
            const key = val._id || val.id || '';
            if (key) ids.add(String(key).trim());
            return;
        }
        String(val)
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .forEach(s => ids.add(s));
    });
    return ids;
}

function resolveCategoryForContact(contact) {
    const categories = APP_STATE.records.categories || [];
    const rawIds = getContactCategoryIds(contact);
    for (const cat of categories) {
        if (rawIds.has(String(cat._id)) || (cat.name && rawIds.has(String(cat.name).trim()))) {
            return cat;
        }
    }
    return null;
}

async function syncRecord(modelName, operation, payload = {}) {
    const response = await callBackend('api', {
        entity: modelName,
        action: operation,
        payload
    });

    if (operation === 'list') {
        APP_STATE.records[modelName] = response.items || [];
        if (RECORD_MODELS[modelName] && RECORD_MODELS[modelName].listContainerId) {
            renderRecordList(modelName);
        }
        if (modelName === 'contacts') {
            renderRecordList('categories');
        }
        if (modelName === 'schedules' || modelName === 'campaigns' || modelName === 'categories') {
            renderWeeklyTimeline();
        }
        return;
    }

    await syncRecord(modelName, 'list');
    if (modelName === 'categories' || modelName === 'contacts') {
        await syncRecord('contacts', 'list');
        await syncRecord('categories', 'list');
    }
    refreshSelectorOptions();
    notifyStatus(`${modelName} actualizado`);
}

async function loadAllRecords() {
    for (const key of Object.keys(RECORD_MODELS)) {
        await syncRecord(key, 'list');
    }
    refreshSelectorOptions();
    renderScheduleSelectors();
    renderWeeklyTimeline();
    renderBuilderCanvas();
}

function collectFormValues(modelName) {
    const model = RECORD_MODELS[modelName];
    const data = {};

    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (el && el.value !== '') {
            data[field] = el.value;
        }
    }

    if (modelName === 'categories' && !data.color) {
        data.color = '#5aa9d6';
    }

    if (modelName === 'campaigns') {
        if (!data.color) data.color = '#34d399';
        data.company = document.getElementById('campaignCompanyInput')?.value || 'grupo6';
        data.htmlContent = buildHtmlFromBlocks();
    }

    if (modelName === 'contacts') {
        data.active = true;
    }

    return data;
}

function toHour24(hour12, period) {
    const h = Number(hour12) % 12;
    return period === 'PM' ? h + 12 : h;
}

function fromHour24(hour24) {
    const h = Number(hour24);
    const period = h >= 12 ? 'PM' : 'AM';
    const mod = h % 12;
    const hour12 = mod === 0 ? 12 : mod;
    return { hour12, period };
}

function getScheduleHourKey(hour12, period) {
    return `${period}:${hour12}`;
}

function setSchedulePeriod(period) {
    APP_STATE.schedulePeriod = period === 'PM' ? 'PM' : 'AM';
    document.querySelectorAll('.period-toggle-btn').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.period === APP_STATE.schedulePeriod);
    });
    renderScheduleSelectors();
}

function populateFormValues(modelName, item) {
    const model = RECORD_MODELS[modelName];
    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        if (field === 'company') {
            setSelectedCompany(item.company || 'grupo6');
            continue;
        }
        el.value = item[field] || (field === 'color' ? '#34d399' : '');
    }

    if (modelName === 'schedules') {
        APP_STATE.pickedScheduleCategories = new Set(JSON.parse(item.categoryIds || '[]'));
        if (item.scheduledAt) {
            const dt = new Date(item.scheduledAt);
            const dayCode = dt.getDay();
            const parsedHour = fromHour24(dt.getHours());
            APP_STATE.schedulePeriod = parsedHour.period;
            APP_STATE.pickedScheduleDays = new Set([dayCode]);
            APP_STATE.pickedScheduleHours = new Set([getScheduleHourKey(parsedHour.hour12, parsedHour.period)]);
        }
        setSchedulePeriod(APP_STATE.schedulePeriod);
    }

    if (modelName === 'campaigns') {
        setSelectedCompany(item.company || 'grupo6');
        loadBlocksFromHtml(item.htmlContent || '');
    }
}

function resetFormValues(modelName) {
    const model = RECORD_MODELS[modelName];
    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        if (field === 'color') {
            el.value = modelName === 'categories' ? '#5aa9d6' : '#34d399';
        } else if (field === 'company') {
            setSelectedCompany('grupo6');
        } else {
            el.value = '';
        }
    }

    if (modelName === 'schedules') {
        APP_STATE.pickedScheduleCategories.clear();
        APP_STATE.pickedScheduleDays.clear();
        APP_STATE.pickedScheduleHours.clear();
        setSchedulePeriod('AM');
    }

    if (modelName === 'campaigns') {
        setSelectedCompany('grupo6');
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        renderBuilderCanvas();
        renderInspector();
    }
}

function getBaseWeekMonday() {
    const now = new Date();
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0, 0);
}

function togglePickedItem(setRef, key, forceMode = null) {
    const mode = forceMode || (setRef.has(key) ? 'remove' : 'add');
    if (mode === 'add') setRef.add(key);
    else setRef.delete(key);
    renderScheduleSelectors();
}

function renderScheduleSelectors() {
    const catWrap = document.getElementById('scheduleCategoryChips');
    const dayWrap = document.getElementById('scheduleDayGrid');
    const hourWrap = document.getElementById('scheduleHourGrid');
    if (!catWrap || !dayWrap || !hourWrap) return;

    catWrap.innerHTML = '';
    (APP_STATE.records.categories || []).forEach(cat => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn';
        btn.textContent = cat.name;
        if (APP_STATE.pickedScheduleCategories.has(cat._id)) btn.classList.add('is-picked');
        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            const mode = APP_STATE.pickedScheduleCategories.has(cat._id) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedCat', mode };
            togglePickedItem(APP_STATE.pickedScheduleCategories, cat._id, mode);
        });
        btn.addEventListener('mouseenter', () => {
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedCat') {
                togglePickedItem(APP_STATE.pickedScheduleCategories, cat._id, APP_STATE.dragSelect.mode);
            }
        });
        catWrap.appendChild(btn);
    });

    const days = [
        { code: 1, label: 'LUN' },
        { code: 2, label: 'MAR' },
        { code: 3, label: 'MIE' },
        { code: 4, label: 'JUE' },
        { code: 5, label: 'VIE' },
        { code: 6, label: 'SAB' },
        { code: 0, label: 'DOM' }
    ];
    dayWrap.innerHTML = '';
    days.forEach(d => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn';
        btn.textContent = d.label;
        if (APP_STATE.pickedScheduleDays.has(d.code)) btn.classList.add('is-picked');
        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            const mode = APP_STATE.pickedScheduleDays.has(d.code) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedDay', mode };
            togglePickedItem(APP_STATE.pickedScheduleDays, d.code, mode);
        });
        btn.addEventListener('mouseenter', () => {
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedDay') {
                togglePickedItem(APP_STATE.pickedScheduleDays, d.code, APP_STATE.dragSelect.mode);
            }
        });
        dayWrap.appendChild(btn);
    });

    const displayHours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const activePeriod = APP_STATE.schedulePeriod || 'AM';
    const periodSuffix = activePeriod.toLowerCase();
    hourWrap.innerHTML = '';
    displayHours.forEach(h12 => {
        const key = getScheduleHourKey(h12, activePeriod);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn';
        btn.textContent = `${h12}:00${periodSuffix}`;
        if (APP_STATE.pickedScheduleHours.has(key)) btn.classList.add('is-picked');
        btn.addEventListener('mousedown', ev => {
            if (ev.button !== 0) return;
            const mode = APP_STATE.pickedScheduleHours.has(key) ? 'remove' : 'add';
            APP_STATE.dragSelect = { active: true, targetKind: 'schedHour', mode };
            togglePickedItem(APP_STATE.pickedScheduleHours, key, mode);
        });
        btn.addEventListener('mouseenter', () => {
            if (APP_STATE.dragSelect.active && APP_STATE.dragSelect.targetKind === 'schedHour') {
                togglePickedItem(APP_STATE.pickedScheduleHours, key, APP_STATE.dragSelect.mode);
            }
        });
        hourWrap.appendChild(btn);
    });

    syncTestButtonVisibility();
}

async function createSchedulesFromSelection() {
    const campaignId = document.getElementById('scheduleCampaignSelect').value;
    const categoryIds = JSON.stringify(Array.from(APP_STATE.pickedScheduleCategories));
    const editId = document.getElementById('scheduleIdInput').value;

    if (!campaignId || !APP_STATE.pickedScheduleDays.size || !APP_STATE.pickedScheduleHours.size) {
        notifyStatus('Selecciona campana, dia y hora');
        return;
    }

    const monday = getBaseWeekMonday();
    const batchItems = [];
    const hour24List = Array.from(APP_STATE.pickedScheduleHours).map(entry => {
        const [per, hStr] = String(entry).split(':');
        return toHour24(Number(hStr), per);
    });

    APP_STATE.pickedScheduleDays.forEach(dayCode => {
        const offsetFromMonday = dayCode === 0 ? 6 : dayCode - 1;
        hour24List.forEach(hourVal => {
            const dt = new Date(
                monday.getFullYear(),
                monday.getMonth(),
                monday.getDate() + offsetFromMonday,
                hourVal,
                0,
                0,
                0
            );
            batchItems.push({
                campaignId,
                categoryIds,
                scheduledAt: dt.toISOString(),
                status: 'pending',
                sentLogs: '[]'
            });
        });
    });

    if (editId && batchItems.length === 1) {
        await syncRecord('schedules', 'save', { _id: editId, ...batchItems[0] });
    } else {
        if (editId) {
            await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: editId } });
        }
        await syncRecord('schedules', 'bulkInsert', { items: batchItems });
    }

    resetFormValues('schedules');
    notifyStatus('Schedule guardado');
}

async function clearSchedulesForDay(dayIndexFromMonday) {
    const monday = getBaseWeekMonday();
    const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIndexFromMonday, 0, 0, 0, 0);
    const dayEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIndexFromMonday, 23, 59, 59, 999);

    const targets = (APP_STATE.records.schedules || []).filter(s => {
        const dt = new Date(s.scheduledAt);
        return dt >= dayStart && dt <= dayEnd;
    });

    for (const sch of targets) {
        await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: sch._id } });
    }
    await syncRecord('schedules', 'list');
    notifyStatus('Dia limpiado');
}

async function clearEntireWeekSchedules() {
    const all = APP_STATE.records.schedules || [];
    for (const sch of all) {
        await callBackend('api', { entity: 'schedules', action: 'remove', payload: { _id: sch._id } });
    }
    await syncRecord('schedules', 'list');
    notifyStatus('Semana limpiada');
}

function renderWeeklyTimeline() {
    const container = document.getElementById('weeklyTimelineContainer');
    if (!container) return;

    const monday = getBaseWeekMonday();
    const dayNames = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'];
    const schedules = (APP_STATE.records.schedules || []).slice().sort((a, b) =>
        new Date(a.scheduledAt) - new Date(b.scheduledAt)
    );

    container.innerHTML = '';

    for (let i = 0; i < 7; i++) {
        const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 0, 0, 0, 0);
        const dayEnd = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 23, 59, 59, 999);

        const col = document.createElement('div');
        col.className = 'timeline-day-col';

        const header = document.createElement('div');
        header.className = 'timeline-day-header';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'timeline-day-name';
        titleSpan.textContent = dayNames[i];

        const daySchedules = schedules.filter(s => {
            const dt = new Date(s.scheduledAt);
            return dt >= dayStart && dt <= dayEnd;
        });

        const countPill = document.createElement('span');
        countPill.className = 'timeline-day-count';
        countPill.textContent = String(daySchedules.length);

        header.appendChild(titleSpan);
        header.appendChild(countPill);

        const eventsWrap = document.createElement('div');
        eventsWrap.className = 'timeline-day-events';

        if (!daySchedules.length) {
            const emptySlot = document.createElement('div');
            emptySlot.className = 'timeline-empty-slot';
            emptySlot.textContent = 'Libre';
            eventsWrap.appendChild(emptySlot);
        }

        daySchedules.forEach(sch => {
            const dt = new Date(sch.scheduledAt);
            const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
            const campColor = (camp && camp.color) || '#34d399';
            const comp = getCompanyMeta(camp && camp.company);
            const catIds = JSON.parse(sch.categoryIds || '[]');
            const catNames = catIds
                .map(id => (APP_STATE.records.categories || []).find(c => c._id === id)?.name)
                .filter(Boolean)
                .join(', ');

            const evCard = document.createElement('div');
            evCard.className = 'timeline-event-card';
            evCard.style.setProperty('--camp-color', campColor);

            const headRow = document.createElement('div');
            headRow.className = 'timeline-event-head';

            const timeWrap = document.createElement('div');
            timeWrap.className = 'timeline-event-time-wrap';

            const compDot = document.createElement('span');
            compDot.className = 'company-dot';
            compDot.style.setProperty('--company-color', comp.color);

            const timeTag = document.createElement('span');
            timeTag.className = 'timeline-event-time';
            timeTag.textContent = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            timeWrap.appendChild(compDot);
            timeWrap.appendChild(timeTag);
            headRow.appendChild(timeWrap);

            const titleEl = document.createElement('div');
            titleEl.className = 'timeline-event-title';
            titleEl.textContent = camp ? camp.title : 'Campana';

            const catsEl = document.createElement('div');
            catsEl.className = 'timeline-event-cats';
            catsEl.textContent = catNames || 'Todas';

            evCard.appendChild(headRow);
            evCard.appendChild(titleEl);
            evCard.appendChild(catsEl);

            if (APP_STATE.selectedTimelineEventId === sch._id) {
                const toolbar = document.createElement('div');
                toolbar.className = 'timeline-event-toolbar';

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'timeline-mini-icon';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                editBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    populateFormValues('schedules', sch);
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'timeline-mini-icon';
                delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                delBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    if (APP_STATE.selectedTimelineEventId === sch._id) {
                        APP_STATE.selectedTimelineEventId = null;
                    }
                    deleteRecordClick('schedules', sch._id);
                });

                toolbar.appendChild(editBtn);
                toolbar.appendChild(delBtn);
                evCard.appendChild(toolbar);
            }

            evCard.addEventListener('click', ev => {
                ev.stopPropagation();
                APP_STATE.selectedTimelineEventId =
                    APP_STATE.selectedTimelineEventId === sch._id ? null : sch._id;
                renderWeeklyTimeline();
            });

            eventsWrap.appendChild(evCard);
        });

        const footer = document.createElement('div');
        footer.className = 'timeline-day-footer';

        const clearDayBtn = document.createElement('button');
        clearDayBtn.type = 'button';
        clearDayBtn.className = 'timeline-clear-day-btn';
        clearDayBtn.innerHTML = '<i class="fa-solid fa-broom"></i>';
        clearDayBtn.addEventListener('click', () => clearSchedulesForDay(i));
        footer.appendChild(clearDayBtn);

        col.appendChild(header);
        col.appendChild(eventsWrap);
        col.appendChild(footer);
        container.appendChild(col);
    }
}

function updateSelectionCounters() {
    document.getElementById('selectedCategoriesCount').textContent = `${APP_STATE.selectedIds.categories.size} sel`;
    document.getElementById('selectedContactsCount').textContent = `${APP_STATE.selectedIds.contacts.size} seleccionados`;
}

function applySelectionState(entity, id, forceMode = null) {
    const set = APP_STATE.selectedIds[entity];
    if (!id) return;
    const mode = forceMode || (set.has(id) ? 'remove' : 'add');
    if (mode === 'add') set.add(id);
    else set.delete(id);

    const container = document.getElementById(RECORD_MODELS[entity].listContainerId);
    const card = container.querySelector(`[data-id="${id}"]`);
    if (card) card.classList.toggle('is-selected', set.has(id));
    updateSelectionCounters();
}

function buildTileContent(modelName, item) {
    if (modelName === 'campaigns') {
        const comp = getCompanyMeta(item.company);
        return {
            accent: item.color || '#34d399',
            companyColor: comp.color,
            title: item.title || 'Sin asunto',
            meta: 'Campana',
            badge: 'HTML'
        };
    }
    if (modelName === 'categories') {
        const catId = String(item._id || '').trim();
        const catName = String(item.name || '').trim().toLowerCase();
        const count = (APP_STATE.records.contacts || []).filter(c => {
            const ids = getContactCategoryIds(c);
            if (catId && ids.has(catId)) return true;
            if (catName) {
                for (const v of ids) {
                    if (v.toLowerCase() === catName) return true;
                }
            }
            return false;
        }).length;
        return {
            accent: item.color || '#5aa9d6',
            title: item.name || 'Sin nombre',
            meta: `${count} ${count === 1 ? 'contacto' : 'contactos'}`,
            badge: 'CAT'
        };
    }
    const cat = resolveCategoryForContact(item);
    return {
        accent: (cat && cat.color) || '#5aa9d6',
        title: item.email || '',
        meta: `${item.name || 'Sin nombre'} | ${cat ? cat.name : 'Sin categoria'}`,
        badge: cat ? cat.name : 'GENERAL'
    };
}

function renderRecordList(modelName) {
    const model = RECORD_MODELS[modelName];
    if (!model || !model.listContainerId) return;
    const listEl = document.getElementById(model.listContainerId);
    const badgeEl = document.getElementById(model.countBadgeId);

    let items = APP_STATE.records[modelName] || [];
    if (modelName === 'contacts' && APP_STATE.selectedFilterCategory) {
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

    if (APP_STATE.viewMode[modelName]) {
        listEl.classList.toggle('grid-cards', APP_STATE.viewMode[modelName] === 'grid');
        listEl.classList.toggle('stack-list', APP_STATE.viewMode[modelName] === 'list');
    }

    badgeEl.textContent = String(items.length);
    listEl.innerHTML = '';

    items.forEach(item => {
        const infoData = buildTileContent(modelName, item);
        const card = document.createElement('div');
        card.className = 'rich-tile';
        card.dataset.id = item._id;
        card.style.setProperty('--accent-color', infoData.accent);

        if (APP_STATE.selectedIds[modelName] && APP_STATE.selectedIds[modelName].has(item._id)) {
            card.classList.add('is-selected');
        }

        const topRow = document.createElement('div');
        topRow.className = 'rich-tile-top';

        const dot = document.createElement('span');
        dot.className = 'color-dot';

        const titleDiv = document.createElement('div');
        titleDiv.className = 'rich-tile-title';
        titleDiv.textContent = infoData.title;

        topRow.appendChild(dot);
        topRow.appendChild(titleDiv);

        if (infoData.companyColor) {
            const compDot = document.createElement('span');
            compDot.className = 'company-dot';
            compDot.style.setProperty('--company-color', infoData.companyColor);
            topRow.appendChild(compDot);
        }

        const metaDiv = document.createElement('div');
        metaDiv.className = 'rich-tile-meta';
        metaDiv.textContent = infoData.meta;

        const bodyWrap = document.createElement('div');
        bodyWrap.appendChild(topRow);
        bodyWrap.appendChild(metaDiv);

        const footer = document.createElement('div');
        footer.className = 'rich-tile-footer';

        const tag = document.createElement('span');
        tag.className = 'mono-tag';
        tag.textContent = infoData.badge;

        const actions = document.createElement('div');
        actions.className = 'rich-tile-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn-danger-sm';
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            editRecordClick(modelName, item);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-danger-sm';
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            deleteRecordClick(modelName, item._id);
        });

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        footer.appendChild(tag);
        footer.appendChild(actions);

        if (modelName === 'contacts' || modelName === 'categories') {
            card.addEventListener('mousedown', ev => {
                if (ev.button !== 0 || ev.target.closest('button')) return;
                const willAdd = !APP_STATE.selectedIds[modelName].has(item._id);
                APP_STATE.dragSelect = {
                    active: true,
                    targetKind: modelName,
                    mode: willAdd ? 'add' : 'remove'
                };
                applySelectionState(modelName, item._id, APP_STATE.dragSelect.mode);
            });

            card.addEventListener('mouseenter', () => {
                if (!APP_STATE.dragSelect.active || APP_STATE.dragSelect.targetKind !== modelName) return;
                applySelectionState(modelName, item._id, APP_STATE.dragSelect.mode);
            });
        }

        card.appendChild(bodyWrap);
        card.appendChild(footer);
        listEl.appendChild(card);
    });

    if (modelName === 'contacts' || modelName === 'categories') {
        updateSelectionCounters();
    }
}

function refreshSelectorOptions() {
    const categories = APP_STATE.records.categories || [];
    const campaigns = APP_STATE.records.campaigns || [];
    const catOptions = `<option value="">-- Sin categoria --</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');

    const contactCatSel = document.getElementById('contactCategorySelect');
    const prevContactCat = contactCatSel.value;
    contactCatSel.innerHTML = catOptions;
    if (prevContactCat) contactCatSel.value = prevContactCat;

    const batchCatSel = document.getElementById('batchCategorySelect');
    const prevBatchCat = batchCatSel.value;
    batchCatSel.innerHTML = categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
    if (prevBatchCat) batchCatSel.value = prevBatchCat;

    const scheduleCampSel = document.getElementById('scheduleCampaignSelect');
    const prevCamp = scheduleCampSel.value;
    scheduleCampSel.innerHTML = campaigns.map(c => `<option value="${c._id}">${c.title}</option>`).join('');
    if (prevCamp) scheduleCampSel.value = prevCamp;

    const filterCatSel = document.getElementById('filterCategorySelect');
    filterCatSel.innerHTML = `<option value="">Todas las categorias</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
    filterCatSel.value = APP_STATE.selectedFilterCategory;

    renderScheduleSelectors();
}

function createDefaultBlock(type) {
    const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (type === 'heading') {
        return { id, type, text: 'Titulo de la Campana', color: '#111827', align: 'left', size: 28 };
    }
    if (type === 'text') {
        return { id, type, text: 'Escribe aqui el contenido del correo para tus suscriptores.', color: '#374151', align: 'left', size: 15 };
    }
    if (type === 'image') {
        return {
            id,
            type,
            src: '',
            alt: 'Imagen',
            widthPercent: 80,
            cropTop: 0,
            cropRight: 0,
            cropBottom: 0,
            cropLeft: 0,
            align: 'center'
        };
    }
    if (type === 'button') {
        const firstPreset = APP_STATE.buttonPresets[0] || DEFAULT_BUTTON_PRESETS[0];
        return {
            id,
            type,
            label: 'Ver mas',
            url: 'https://solark.mx',
            bgColor: firstPreset.bgColor,
            textColor: firstPreset.textColor,
            radius: firstPreset.radius,
            borderWidth: firstPreset.borderWidth,
            borderColor: firstPreset.borderColor,
            align: 'center'
        };
    }
    return { id, type: 'divider', color: '#d1d5db' };
}

function sanitizeImageSrc(src) {
    const clean = String(src || '').trim();
    if (!clean) {
        return 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="480" height="180"><rect width="100%25" height="100%25" fill="%23e5e7eb"/><text x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23374151" font-family="sans-serif" font-size="16">Imagen o GIF</text></svg>';
    }
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:image/')) {
        return clean;
    }
    const wixMatch = clean.match(/^wix:image:\/\/v1\/([^/]+)\//);
    if (wixMatch && wixMatch[1]) {
        return `https://static.wixstatic.com/media/${wixMatch[1]}`;
    }
    return 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="480" height="180"><rect width="100%25" height="100%25" fill="%23e5e7eb"/><text x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23374151" font-family="sans-serif" font-size="16">URL no valida</text></svg>';
}

function renderBlockHtml(block) {
    if (block.type === 'heading') {
        return `<h2 style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;">${block.text}</h2>`;
    }
    if (block.type === 'text') {
        return `<p style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;line-height:1.6;">${block.text}</p>`;
    }
    if (block.type === 'image') {
        const clip = `inset(${block.cropTop}% ${block.cropRight}% ${block.cropBottom}% ${block.cropLeft}%)`;
        const src = sanitizeImageSrc(block.src);
        return `<div style="text-align:${block.align};"><img src="${src}" alt="${block.alt}" style="width:${block.widthPercent}%;max-width:100%;height:auto;clip-path:${clip};display:inline-block;"></div>`;
    }
    if (block.type === 'button') {
        const r = block.radius !== undefined ? block.radius : 4;
        const bw = block.borderWidth !== undefined ? block.borderWidth : 0;
        const bc = block.borderColor || block.bgColor;
        return `<div style="text-align:${block.align};"><a href="${block.url}" style="display:inline-block;padding:10px 22px;background:${block.bgColor};color:${block.textColor};border:${bw}px solid ${bc};border-radius:${r}px;text-decoration:none;font-weight:700;">${block.label}</a></div>`;
    }
    return `<hr style="border:none;border-top:1px solid ${block.color};margin:8px 0;">`;
}

function buildHtmlFromBlocks() {
    return APP_STATE.builder.blocks.map(renderBlockHtml).join('\n');
}

function loadBlocksFromHtml(html) {
    if (!html.trim()) {
        APP_STATE.builder.blocks = [];
    } else {
        APP_STATE.builder.blocks = [
            {
                id: `blk_${Date.now()}`,
                type: 'text',
                text: html,
                color: '#111827',
                align: 'left',
                size: 14
            }
        ];
    }
    document.getElementById('campaignHtmlInput').value = html;
    renderBuilderCanvas();
    renderInspector();
}

function removeBlockById(blockId) {
    APP_STATE.builder.blocks = APP_STATE.builder.blocks.filter(b => b.id !== blockId);
    if (APP_STATE.builder.selectedBlockId === blockId) {
        APP_STATE.builder.selectedBlockId = null;
    }
    renderBuilderCanvas();
    renderInspector();
}

function insertBlockAtIndex(type, index) {
    const blk = createDefaultBlock(type);
    const safeIdx = Math.max(0, Math.min(APP_STATE.builder.blocks.length, index));
    APP_STATE.builder.blocks.splice(safeIdx, 0, blk);
    APP_STATE.builder.selectedBlockId = blk.id;
    renderBuilderCanvas();
    renderInspector();
}

function appendBlockToCanvas(type) {
    if (!type) return;
    insertBlockAtIndex(type, APP_STATE.builder.blocks.length);
}

async function uploadImageToWix(file, block) {
    const reader = new FileReader();
    reader.onload = async () => {
        const resultStr = String(reader.result || '');
        block.src = resultStr;
        renderBuilderCanvas();

        const base64Data = resultStr.includes(',') ? resultStr.split(',')[1] : '';
        if (!base64Data) return;

        try {
            const res = await callBackend('api', {
                action: 'uploadImage',
                payload: {
                    fileName: file.name,
                    mimeType: file.type || 'image/png',
                    base64Data
                }
            });
            if (res && res.url) {
                block.src = res.url;
                renderBuilderCanvas();
                renderInspector();
                notifyStatus('Archivo guardado en Wix');
            }
        } catch (err) {
            notifyStatus('Vista previa local activa');
        }
    };
    reader.readAsDataURL(file);
}

function createDropSlot(insertIndex) {
    const slot = document.createElement('div');
    slot.className = 'drop-slot-zone';

    slot.addEventListener('dragover', ev => {
        ev.preventDefault();
        slot.classList.add('is-slot-active');
    });

    slot.addEventListener('dragleave', () => {
        slot.classList.remove('is-slot-active');
    });

    slot.addEventListener('drop', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        slot.classList.remove('is-slot-active');

        if (APP_STATE.builder.draggedBlockType) {
            insertBlockAtIndex(APP_STATE.builder.draggedBlockType, insertIndex);
            APP_STATE.builder.draggedBlockType = null;
            return;
        }

        if (APP_STATE.builder.reorderingId) {
            const fromIdx = APP_STATE.builder.blocks.findIndex(b => b.id === APP_STATE.builder.reorderingId);
            if (fromIdx >= 0) {
                const [moved] = APP_STATE.builder.blocks.splice(fromIdx, 1);
                const adjIdx = fromIdx < insertIndex ? insertIndex - 1 : insertIndex;
                APP_STATE.builder.blocks.splice(Math.max(0, adjIdx), 0, moved);
            }
            APP_STATE.builder.reorderingId = null;
            renderBuilderCanvas();
        }
    });

    return slot;
}

function renderBuilderCanvas() {
    const canvas = document.getElementById('emailBuilderCanvas');
    canvas.innerHTML = '';

    if (!APP_STATE.builder.blocks.length) {
        const emptySlot = createDropSlot(0);
        emptySlot.style.height = '180px';
        emptySlot.style.display = 'flex';
        emptySlot.style.alignItems = 'center';
        emptySlot.style.justifyContent = 'center';
        emptySlot.style.color = '#6b7280';
        emptySlot.textContent = 'Haz click o arrastra bloques aqui para armar tu correo';
        canvas.appendChild(emptySlot);
        document.getElementById('campaignHtmlInput').value = '';
        return;
    }

    canvas.appendChild(createDropSlot(0));

    APP_STATE.builder.blocks.forEach((block, idx) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'canvas-block';
        wrapper.draggable = true;
        const isSelected = block.id === APP_STATE.builder.selectedBlockId;
        if (isSelected) {
            wrapper.classList.add('is-selected');
        }

        const content = document.createElement('div');
        content.innerHTML = renderBlockHtml(block);

        if (block.type === 'image') {
            const imgEl = content.querySelector('img');
            if (imgEl) {
                const stage = document.createElement('div');
                stage.className = 'image-stage-box';
                stage.style.width = `${block.widthPercent}%`;
                imgEl.style.width = '100%';
                stage.appendChild(imgEl);

                if (isSelected) {
                    ['tl', 'tr', 'bl', 'br'].forEach(corner => {
                        const handle = document.createElement('span');
                        handle.className = `crop-corner-handle ${corner}`;
                        handle.addEventListener('mousedown', ev => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            APP_STATE.cornerDrag = {
                                block,
                                corner,
                                mode: APP_STATE.builder.imageDragMode,
                                startX: ev.clientX,
                                startY: ev.clientY,
                                rect: stage.getBoundingClientRect(),
                                origWidth: block.widthPercent,
                                origCropTop: block.cropTop,
                                origCropRight: block.cropRight,
                                origCropBottom: block.cropBottom,
                                origCropLeft: block.cropLeft
                            };
                        });
                        stage.appendChild(handle);
                    });
                }

                content.innerHTML = '';
                content.style.textAlign = block.align;
                content.appendChild(stage);
            }
        }

        const controls = document.createElement('div');
        controls.className = 'canvas-block-controls';

        if (block.type === 'image' && isSelected) {
            const modeBtn = document.createElement('button');
            modeBtn.type = 'button';
            modeBtn.className = 'canvas-mini-btn';
            modeBtn.textContent = APP_STATE.builder.imageDragMode === 'scale' ? 'Drag: Escala' : 'Drag: Recorte';
            modeBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                APP_STATE.builder.imageDragMode = APP_STATE.builder.imageDragMode === 'scale' ? 'crop' : 'scale';
                renderBuilderCanvas();
            });
            controls.appendChild(modeBtn);
        }

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'canvas-mini-btn';
        upBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
        upBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (idx > 0) {
                [APP_STATE.builder.blocks[idx - 1], APP_STATE.builder.blocks[idx]] =
                    [APP_STATE.builder.blocks[idx], APP_STATE.builder.blocks[idx - 1]];
                renderBuilderCanvas();
            }
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'canvas-mini-btn';
        downBtn.innerHTML = '<i class="fa-solid fa-arrow-down"></i>';
        downBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (idx < APP_STATE.builder.blocks.length - 1) {
                [APP_STATE.builder.blocks[idx + 1], APP_STATE.builder.blocks[idx]] =
                    [APP_STATE.builder.blocks[idx], APP_STATE.builder.blocks[idx + 1]];
                renderBuilderCanvas();
            }
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'canvas-mini-btn danger';
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            removeBlockById(block.id);
        });

        controls.appendChild(upBtn);
        controls.appendChild(downBtn);
        controls.appendChild(delBtn);

        wrapper.addEventListener('click', ev => {
            ev.stopPropagation();
            APP_STATE.builder.selectedBlockId = block.id;
            renderBuilderCanvas();
            renderInspector();
        });

        wrapper.addEventListener('dragstart', () => {
            APP_STATE.builder.reorderingId = block.id;
        });

        wrapper.appendChild(content);
        wrapper.appendChild(controls);
        canvas.appendChild(wrapper);
        canvas.appendChild(createDropSlot(idx + 1));
    });

    document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
}

function renderInspector() {
    const panel = document.getElementById('blockInspectorPanel');
    const body = document.getElementById('inspectorControls');
    const block = APP_STATE.builder.blocks.find(b => b.id === APP_STATE.builder.selectedBlockId);

    if (!block) {
        panel.classList.add('hidden-view');
        body.innerHTML = '';
        return;
    }

    panel.classList.remove('hidden-view');
    body.innerHTML = '';

    const stage = document.createElement('div');
    stage.className = 'inspector-live-stage';
    stage.innerHTML = renderBlockHtml(block);
    body.appendChild(stage);

    const makeAlignBar = () => {
        const bar = document.createElement('div');
        bar.className = 'inspector-align-group';
        [
            { val: 'left', icon: 'fa-align-left' },
            { val: 'center', icon: 'fa-align-center' },
            { val: 'right', icon: 'fa-align-right' }
        ].forEach(a => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inspector-align-btn';
            if ((block.align || 'center') === a.val) btn.classList.add('is-active');
            btn.innerHTML = `<i class="fa-solid ${a.icon}"></i>`;
            btn.addEventListener('click', () => {
                block.align = a.val;
                renderBuilderCanvas();
                renderInspector();
            });
            bar.appendChild(btn);
        });
        return bar;
    };

    const makeSwatch = (value, onChange) => {
        const wrap = document.createElement('div');
        wrap.className = 'inspector-swatch-pill';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = value || '#34d399';
        inp.addEventListener('input', () => {
            onChange(inp.value);
            renderBuilderCanvas();
            stage.innerHTML = renderBlockHtml(block);
        });
        wrap.appendChild(inp);
        return wrap;
    };

    const makeSliderCard = (labelText, min, max, value, onChange) => {
        const cell = document.createElement('div');
        cell.className = 'inspector-crop-cell';
        const head = document.createElement('div');
        head.className = 'inspector-crop-head';
        const lbl = document.createElement('span');
        lbl.textContent = labelText;
        const valSpan = document.createElement('span');
        valSpan.className = 'inspector-crop-val';
        valSpan.textContent = `${value}%`;
        head.appendChild(lbl);
        head.appendChild(valSpan);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = String(min);
        slider.max = String(max);
        slider.value = String(value);
        slider.className = 'styled-range';
        slider.addEventListener('input', () => {
            const num = Number(slider.value);
            valSpan.textContent = `${num}%`;
            onChange(num);
            renderBuilderCanvas();
            stage.innerHTML = renderBlockHtml(block);
        });

        cell.appendChild(head);
        cell.appendChild(slider);
        return cell;
    };

    if (block.type === 'heading' || block.type === 'text') {
        const txtInp = document.createElement('input');
        txtInp.type = 'text';
        txtInp.value = block.text;
        txtInp.className = 'grid-input';
        txtInp.addEventListener('input', () => {
            block.text = txtInp.value;
            renderBuilderCanvas();
            stage.innerHTML = renderBlockHtml(block);
        });

        const row = document.createElement('div');
        row.className = 'inspector-visual-row';
        row.appendChild(makeSwatch(block.color, v => block.color = v));
        row.appendChild(makeSliderCard('Tamano', 12, 48, block.size || 16, v => block.size = v));

        body.appendChild(txtInp);
        body.appendChild(makeAlignBar());
        body.appendChild(row);
    } else if (block.type === 'image') {
        const uploadLabel = document.createElement('label');
        uploadLabel.className = 'btn-teal btn-sm btn-full';
        uploadLabel.style.marginBottom = '0.75rem';
        uploadLabel.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> <span>Elegir Imagen o GIF</span>';
        const fileUp = document.createElement('input');
        fileUp.type = 'file';
        fileUp.accept = 'image/*,.gif';
        fileUp.className = 'sr-file-input';
        fileUp.addEventListener('change', () => {
            const f = fileUp.files && fileUp.files[0];
            if (f) uploadImageToWix(f, block);
        });
        uploadLabel.appendChild(fileUp);
        body.appendChild(uploadLabel);

        body.appendChild(makeAlignBar());

        const scaleCard = makeSliderCard('Escala', 20, 100, block.widthPercent, v => block.widthPercent = v);
        scaleCard.style.marginBottom = '0.7rem';
        body.appendChild(scaleCard);

        const cropGrid = document.createElement('div');
        cropGrid.className = 'inspector-crop-pad';
        cropGrid.appendChild(makeSliderCard('Arriba', 0, 40, block.cropTop, v => block.cropTop = v));
        cropGrid.appendChild(makeSliderCard('Abajo', 0, 40, block.cropBottom, v => block.cropBottom = v));
        cropGrid.appendChild(makeSliderCard('Izquierda', 0, 40, block.cropLeft, v => block.cropLeft = v));
        cropGrid.appendChild(makeSliderCard('Derecha', 0, 40, block.cropRight, v => block.cropRight = v));
        body.appendChild(cropGrid);
    } else if (block.type === 'button') {
        const presetsGrid = document.createElement('div');
        presetsGrid.className = 'style-presets-grid';

        APP_STATE.buttonPresets.forEach(pr => {
            const pBtn = document.createElement('button');
            pBtn.type = 'button';
            pBtn.className = 'preset-btn';
            pBtn.style.background = pr.bgColor;
            pBtn.style.color = pr.textColor;
            pBtn.style.borderRadius = `${Math.min(12, pr.radius || 0)}px`;
            pBtn.textContent = pr.name;
            if (pr.bgColor === block.bgColor && pr.textColor === block.textColor && pr.radius === block.radius) {
                pBtn.classList.add('is-active');
            }
            pBtn.addEventListener('click', () => {
                block.bgColor = pr.bgColor;
                block.textColor = pr.textColor;
                block.radius = pr.radius;
                block.borderWidth = pr.borderWidth;
                block.borderColor = pr.borderColor;
                renderBuilderCanvas();
                renderInspector();
            });
            presetsGrid.appendChild(pBtn);
        });
        body.appendChild(presetsGrid);

        const lblInp = document.createElement('input');
        lblInp.type = 'text';
        lblInp.value = block.label;
        lblInp.placeholder = 'Texto del boton';
        lblInp.className = 'grid-input';
        lblInp.style.marginBottom = '0.5rem';
        lblInp.addEventListener('input', () => {
            block.label = lblInp.value;
            renderBuilderCanvas();
            stage.innerHTML = renderBlockHtml(block);
        });

        const urlInp = document.createElement('input');
        urlInp.type = 'text';
        urlInp.value = block.url;
        urlInp.placeholder = 'https://...';
        urlInp.className = 'grid-input';
        urlInp.style.marginBottom = '0.65rem';
        urlInp.addEventListener('input', () => {
            block.url = urlInp.value;
            renderBuilderCanvas();
        });

        const colorRow = document.createElement('div');
        colorRow.className = 'inspector-visual-row';
        colorRow.appendChild(makeSwatch(block.bgColor, v => block.bgColor = v));
        colorRow.appendChild(makeSwatch(block.textColor, v => block.textColor = v));
        colorRow.appendChild(makeSliderCard('Radio', 0, 24, block.radius || 0, v => block.radius = v));

        const saveRow = document.createElement('div');
        saveRow.className = 'inspector-visual-row';
        const customNameInp = document.createElement('input');
        customNameInp.type = 'text';
        customNameInp.placeholder = 'Nombre de preset';
        customNameInp.className = 'grid-input';
        const saveStyleBtn = document.createElement('button');
        saveStyleBtn.type = 'button';
        saveStyleBtn.className = 'btn-teal btn-sm';
        saveStyleBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i>';
        saveStyleBtn.addEventListener('click', () => {
            const styleName = customNameInp.value.trim() || `Estilo ${APP_STATE.buttonPresets.length + 1}`;
            APP_STATE.buttonPresets.push({
                id: `custom_${Date.now()}`,
                name: styleName,
                bgColor: block.bgColor,
                textColor: block.textColor,
                radius: block.radius || 0,
                borderWidth: block.borderWidth || 0,
                borderColor: block.borderColor || block.bgColor
            });
            localStorage.setItem(APP_CONFIG.buttonPresetsStorageKey, JSON.stringify(APP_STATE.buttonPresets));
            renderInspector();
            notifyStatus('Estilo guardado');
        });
        saveRow.appendChild(customNameInp);
        saveRow.appendChild(saveStyleBtn);

        body.appendChild(lblInp);
        body.appendChild(urlInp);
        body.appendChild(makeAlignBar());
        body.appendChild(colorRow);
        body.appendChild(saveRow);
    }
}

function isOnlyAdminPickedInSchedule() {
    const adminIds = new Set(
        (APP_STATE.records.categories || [])
            .filter(c => String(c.name || '').trim().toUpperCase() === 'ADMIN')
            .map(c => c._id)
    );
    if (!adminIds.size) return false;
    if (APP_STATE.pickedScheduleCategories.size !== 1) return false;
    const onlyId = Array.from(APP_STATE.pickedScheduleCategories)[0];
    return adminIds.has(onlyId);
}

function syncTestButtonVisibility() {
    const btn = document.getElementById('sendTestAdminButton');
    if (!btn) return;
    btn.classList.toggle('hidden-view', !isOnlyAdminPickedInSchedule());
}

async function sendTestAdminButtonClick() {
    const campaignId = document.getElementById('scheduleCampaignSelect')?.value;
    if (!campaignId) {
        notifyStatus('Selecciona una campana primero');
        return;
    }
    if (!isOnlyAdminPickedInSchedule()) {
        notifyStatus('Selecciona solo ADMIN');
        return;
    }

    try {
        notifyStatus('Enviando prueba a ADMIN...');
        const res = await callBackend('api', {
            entity: 'campaigns',
            action: 'sendTestCampaign',
            payload: { campaignId }
        });
        notifyStatus(`Enviados: ${res.sentCount || 0} / ${res.contactsMatched || 0} ADMIN`);
    } catch (err) {
        notifyStatus('ERROR');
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
    catSel.innerHTML = `<option value="">-- Usar categoria del formulario --</option>${options}`;

    const lower = APP_STATE.csvHeaders.map(h => h.toLowerCase());
    const eIdx = lower.findIndex(h => h.includes('email') || h.includes('correo') || h.includes('mail'));
    const nIdx = lower.findIndex(h => h.includes('name') || h.includes('nombre'));
    const cIdx = lower.findIndex(h => h.includes('cat') || h.includes('rubro') || h.includes('especialidad'));

    if (eIdx >= 0) emailSel.value = String(eIdx);
    if (nIdx >= 0) nameSel.value = String(nIdx);
    if (cIdx >= 0) catSel.value = String(cIdx);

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

    const items = APP_STATE.csvRows.map(row => {
        const email = String(row[eCol] || '').trim();
        if (!email) return null;
        const name = nCol ? String(row[nCol] || '').trim() : '';
        let catId = fallbackCatId;
        if (cCol) {
            const rawCat = String(row[cCol] || '').toLowerCase().trim();
            if (catLookup.has(rawCat)) catId = catLookup.get(rawCat);
        }
        return { email, name, categoryId: catId || '', active: true };
    }).filter(Boolean);

    if (!items.length) {
        notifyStatus('Sin filas validas');
        return;
    }

    await syncRecord('contacts', 'bulkInsert', { items });
    document.getElementById('csvFileInput').value = '';
    document.getElementById('csvFileMeta').textContent = 'Sin archivo cargado';
    APP_STATE.csvHeaders = [];
    APP_STATE.csvRows = [];
    renderCsvMapper();
    notifyStatus(`${items.length} contactos importados`);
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
    notifyStatus('Categoria asignada en lote');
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
    notifyStatus('Categoria removida en lote');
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

function switchSectionView(sectionName) {
    APP_STATE.activeSection = sectionName;
    document.querySelectorAll('.nav-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.section === sectionName);
    });
    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.toggle('active-panel', panel.id === `section-${sectionName}`);
    });
}

function verifyButtonClick() {
    const user = document.getElementById('gateUserInput').value.trim();
    if (user) authorizeUser(user);
}

function signOutButtonClick() {
    localStorage.removeItem(APP_CONFIG.sessionStorageKey);
    APP_STATE.sessionToken = null;
    location.reload();
}

async function saveRecordClick(modelName) {
    if (modelName === 'schedules') {
        await createSchedulesFromSelection();
        return;
    }
    const values = collectFormValues(modelName);
    if (modelName === 'campaigns') {
        values.htmlContent = buildHtmlFromBlocks();
    }
    await syncRecord(modelName, 'save', values);
    resetFormValues(modelName);
}

function resetRecordClick(modelName) {
    resetFormValues(modelName);
}

function editRecordClick(modelName, item) {
    populateFormValues(modelName, item);
    if (modelName === 'campaigns') switchSectionView('campaigns');
    if (modelName === 'schedules') switchSectionView('schedules');
}

async function deleteRecordClick(modelName, id) {
    if (!id) return;
    APP_STATE.selectedIds[modelName]?.delete(id);
    await syncRecord(modelName, 'remove', { _id: id });
}

function viewModeClick(entity, mode) {
    APP_STATE.viewMode[entity] = mode;
    if (entity === 'contacts') {
        document.getElementById('contactsViewListButton').classList.toggle('active-mode', mode === 'list');
        document.getElementById('contactsViewGridButton').classList.toggle('active-mode', mode === 'grid');
    } else {
        document.getElementById('categoriesViewListButton').classList.toggle('active-mode', mode === 'list');
        document.getElementById('categoriesViewGridButton').classList.toggle('active-mode', mode === 'grid');
    }
    renderRecordList(entity);
}

function clearSelectionClick(entity) {
    APP_STATE.selectedIds[entity].clear();
    renderRecordList(entity);
}

function batchAssignCategoryButtonClick() {
    batchAssignContactsCategory();
}

function batchRemoveCategoryButtonClick() {
    batchRemoveContactsCategory();
}

function batchDeleteButtonClick(entity) {
    batchDeleteSelected(entity);
}

function clearWeekSchedulesButtonClick() {
    clearEntireWeekSchedules();
}

function copyCanvasHtmlButtonClick() {
    const html = buildHtmlFromBlocks();
    navigator.clipboard.writeText(html).then(() => {
        notifyStatus('HTML copiado al portapapeles');
    }).catch(() => {
        notifyStatus('ERROR');
    });
}

function toggleRawHtmlButtonClick() {
    document.getElementById('rawHtmlDrawer').classList.toggle('hidden-view');
}

function applyRawHtmlButtonClick() {
    loadBlocksFromHtml(document.getElementById('campaignHtmlInput').value);
}

function removeBlockButtonClick() {
    if (APP_STATE.builder.selectedBlockId) {
        removeBlockById(APP_STATE.builder.selectedBlockId);
    }
}

function csvFileChange() {
    const input = document.getElementById('csvFileInput');
    if (input.files && input.files[0]) loadCsvFile(input.files[0]);
}

function importCsvButtonClick() {
    processMappedCsvImport();
}

function filterCategoryChange() {
    APP_STATE.selectedFilterCategory = document.getElementById('filterCategorySelect').value;
    renderRecordList('contacts');
}

document.addEventListener('click', () => {
    if (APP_STATE.selectedTimelineEventId !== null) {
        APP_STATE.selectedTimelineEventId = null;
        renderWeeklyTimeline();
    }
});

document.addEventListener('mousemove', ev => {
    if (!APP_STATE.cornerDrag) return;
    const d = APP_STATE.cornerDrag;
    const dxPct = ((ev.clientX - d.startX) / Math.max(1, d.rect.width)) * 100;
    const dyPct = ((ev.clientY - d.startY) / Math.max(1, d.rect.height)) * 100;

    if (d.mode === 'scale') {
        const signX = d.corner.includes('r') ? 1 : -1;
        d.block.widthPercent = Math.max(20, Math.min(100, Math.round(d.origWidth + dxPct * signX)));
    } else {
        if (d.corner.includes('t')) {
            d.block.cropTop = Math.max(0, Math.min(40, Math.round(d.origCropTop + dyPct)));
        }
        if (d.corner.includes('b')) {
            d.block.cropBottom = Math.max(0, Math.min(40, Math.round(d.origCropBottom - dyPct)));
        }
        if (d.corner.includes('l')) {
            d.block.cropLeft = Math.max(0, Math.min(40, Math.round(d.origCropLeft + dxPct)));
        }
        if (d.corner.includes('r')) {
            d.block.cropRight = Math.max(0, Math.min(40, Math.round(d.origCropRight - dxPct)));
        }
    }
    renderBuilderCanvas();
});

document.addEventListener('mouseup', () => {
    APP_STATE.dragSelect.active = false;
    APP_STATE.dragSelect.targetKind = null;
    if (APP_STATE.cornerDrag) {
        APP_STATE.cornerDrag = null;
        renderInspector();
    }
});

document.getElementById('gateUserInput').addEventListener('keydown', ev => {
    if (ev.key === 'Enter') verifyButtonClick();
});

document.getElementById('verifyButton').addEventListener('click', verifyButtonClick);
document.getElementById('signOutButton').addEventListener('click', signOutButtonClick);

document.getElementById('saveScheduleButton').addEventListener('click', () => saveRecordClick('schedules'));
document.getElementById('resetScheduleButton').addEventListener('click', () => resetRecordClick('schedules'));
document.getElementById('clearWeekSchedulesButton').addEventListener('click', clearWeekSchedulesButtonClick);
document.getElementById('sendTestAdminButton').addEventListener('click', sendTestAdminButtonClick);

document.getElementById('saveCampaignButton').addEventListener('click', () => saveRecordClick('campaigns'));
document.getElementById('resetCampaignButton').addEventListener('click', () => resetRecordClick('campaigns'));
document.getElementById('copyCanvasHtmlButton').addEventListener('click', copyCanvasHtmlButtonClick);
document.getElementById('toggleRawHtmlButton').addEventListener('click', toggleRawHtmlButtonClick);
document.getElementById('applyRawHtmlButton').addEventListener('click', applyRawHtmlButtonClick);
document.getElementById('removeBlockButton').addEventListener('click', removeBlockButtonClick);

document.querySelectorAll('.company-choice-btn').forEach(btn => {
    btn.addEventListener('click', () => setSelectedCompany(btn.dataset.company));
});

document.querySelectorAll('.palette-item').forEach(item => {
    item.addEventListener('dragstart', () => {
        APP_STATE.builder.draggedBlockType = item.dataset.blockType;
        APP_STATE.builder.reorderingId = null;
    });
    item.addEventListener('click', () => {
        appendBlockToCanvas(item.dataset.blockType);
    });
});

document.getElementById('saveCategoryButton').addEventListener('click', () => saveRecordClick('categories'));
document.getElementById('resetCategoryButton').addEventListener('click', () => resetRecordClick('categories'));
document.getElementById('categoriesViewListButton').addEventListener('click', () => viewModeClick('categories', 'list'));
document.getElementById('categoriesViewGridButton').addEventListener('click', () => viewModeClick('categories', 'grid'));
document.getElementById('clearCategoriesSelectionButton').addEventListener('click', () => clearSelectionClick('categories'));
document.getElementById('batchDeleteCategoriesButton').addEventListener('click', () => batchDeleteButtonClick('categories'));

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
document.querySelectorAll('.period-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => setSchedulePeriod(btn.dataset.period));
});
document.getElementById('csvFileInput').addEventListener('change', csvFileChange);
document.getElementById('mapEmailSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapNameSelect').addEventListener('change', renderCsvPreview);
document.getElementById('mapCategorySelect').addEventListener('change', renderCsvPreview);
document.getElementById('importCsvButton').addEventListener('click', importCsvButtonClick);
document.getElementById('filterCategorySelect').addEventListener('change', filterCategoryChange);

document.querySelectorAll('.nav-pill').forEach(btn => {
    btn.addEventListener('click', () => switchSectionView(btn.dataset.section));
});

const savedSession = localStorage.getItem(APP_CONFIG.sessionStorageKey);
if (savedSession) {
    enterWorkspace(savedSession, false);
}