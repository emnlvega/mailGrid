const APP_CONFIG = {
    endpointBase: 'https://solark.mx/_functions',
    sessionStorageKey: 'mailgrid_session_token'
};

const CATEGORY_COLOR_PRESETS = [
    '#5aa9d6', '#38bdf8', '#0ea5e9', '#0284c7',
    '#34d399', '#10b981', '#14b8a6', '#22c55e',
    '#84cc16', '#eab308', '#f59e0b', '#f97316',
    '#ef4444', '#f43f5e', '#ec4899', '#a855f7',
    '#8b5cf6', '#6366f1'
];

const COMPANY_META = {
    solark: { label: 'SolarK', color: '#ffce03' },
    grupo6: { label: 'Grupo6', color: '#9cd900' }
};

function getCompanyMeta(companyKey) {
    const key = String(companyKey || 'grupo6').trim().toLowerCase();
    return COMPANY_META[key] || COMPANY_META.grupo6;
}

function computeContentHash(str) {
    const text = String(str || '');
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

const APP_STATE = {
    sessionToken: null,
    activeSection: 'schedules',
    selectedFilterCategory: '',
    contactSearchQuery: '',
    wixLogLevelFilter: 'all',
    wixLogSearchQuery: '',
    previewViewport: 'edit',
    previewDarkMode: false,
    selectedTimelineEventId: null,
    pickedScheduleCategories: new Set(),
    pickedScheduleDays: new Set(),
    pickedScheduleHours: new Set(),
    schedulePeriod: 'AM',
    buttonPresets: loadButtonPresets(),
    wixLogs: [],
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

function closeAllCustomDropdowns(exceptEl = null) {
    document.querySelectorAll('.mg-dropdown.is-open').forEach(dd => {
        if (dd !== exceptEl) dd.classList.remove('is-open');
    });
}

function createCustomDropdown({ options, value, onChange, renderOptionContent, renderTriggerContent }) {
    const wrapper = document.createElement('div');
    wrapper.className = 'mg-dropdown';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'mg-dropdown-trigger';

    const menu = document.createElement('div');
    menu.className = 'mg-dropdown-menu';

    let currentValue = value;

    const updateTrigger = () => {
        const selectedOpt = options.find(o => String(o.value) === String(currentValue)) || options[0];
        if (!selectedOpt) return;
        if (typeof renderTriggerContent === 'function') {
            renderTriggerContent(trigger, selectedOpt);
        } else {
            trigger.innerHTML = '';
            const span = document.createElement('span');
            span.textContent = selectedOpt.label;
            if (selectedOpt.fontFamily) span.style.fontFamily = selectedOpt.fontFamily;
            const icon = document.createElement('i');
            icon.className = 'fa-solid fa-chevron-down';
            trigger.appendChild(span);
            trigger.appendChild(icon);
        }
    };

    options.forEach(opt => {
        const itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = 'mg-dropdown-option';
        if (String(opt.value) === String(currentValue)) itemBtn.classList.add('is-selected');
        if (opt.fontFamily) itemBtn.style.fontFamily = opt.fontFamily;

        if (typeof renderOptionContent === 'function') {
            renderOptionContent(itemBtn, opt);
        } else {
            itemBtn.textContent = opt.label;
        }

        itemBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            currentValue = opt.value;
            menu.querySelectorAll('.mg-dropdown-option').forEach(b => b.classList.remove('is-selected'));
            itemBtn.classList.add('is-selected');
            updateTrigger();
            wrapper.classList.remove('is-open');
            if (typeof onChange === 'function') onChange(opt.value, opt);
        });

        menu.appendChild(itemBtn);
    });

    trigger.addEventListener('click', ev => {
        ev.stopPropagation();
        const willOpen = !wrapper.classList.contains('is-open');
        closeAllCustomDropdowns(wrapper);
        wrapper.classList.toggle('is-open', willOpen);
    });

    updateTrigger();
    wrapper.appendChild(trigger);
    wrapper.appendChild(menu);
    return wrapper;
}

function syncCustomDropdownFromSelect(selectEl, onChange) {
    if (!selectEl) return null;
    const prevDropdown = selectEl.parentElement?.querySelector(`.mg-dropdown[data-for="${selectEl.id}"]`);
    if (prevDropdown) prevDropdown.remove();

    const opts = Array.from(selectEl.options).map(o => ({
        value: o.value,
        label: o.textContent
    }));
    if (!opts.length) return null;

    selectEl.style.display = 'none';
    const dd = createCustomDropdown({
        options: opts,
        value: selectEl.value,
        onChange: val => {
            selectEl.value = val;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            if (typeof onChange === 'function') onChange(val);
        }
    });
    dd.setAttribute('data-for', selectEl.id);
    selectEl.insertAdjacentElement('afterend', dd);
    return dd;
}

function syncColorPresetActiveState(inputEl, containerEl) {
    if (!inputEl || !containerEl) return;
    const current = String(inputEl.value || '').trim().toLowerCase();
    containerEl.querySelectorAll('.color-preset-swatch').forEach(btn => {
        const swatchColor = String(btn.dataset.color || '').trim().toLowerCase();
        btn.classList.toggle('is-active', swatchColor === current);
    });
}

function initColorPresets(containerId, inputId, colors) {
    const container = document.getElementById(containerId);
    const input = document.getElementById(inputId);
    if (!container || !input) return;

    container.innerHTML = '';
    colors.forEach(hex => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-preset-swatch';
        btn.dataset.color = hex;
        btn.style.setProperty('--swatch-color', hex);
        btn.setAttribute('aria-label', `Color ${hex}`);
        btn.addEventListener('click', () => {
            input.value = hex;
            syncColorPresetActiveState(input, container);
        });
        container.appendChild(btn);
    });

    input.addEventListener('input', () => syncColorPresetActiveState(input, container));
    syncColorPresetActiveState(input, container);
}

function refreshAllColorPresets() {
    syncColorPresetActiveState(
        document.getElementById('campaignColorInput'),
        document.getElementById('campaignColorPresets')
    );
    syncColorPresetActiveState(
        document.getElementById('categoryColorInput'),
        document.getElementById('categoryColorPresets')
    );
}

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
        renderStatsSection();
        await fetchWixLogs(false);
        if (showToast) notifyStatus('Sesión activa');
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
        if (modelName === 'campaigns') {
            renderScheduleCampaignPicker();
        }
        if (modelName === 'schedules' || modelName === 'campaigns' || modelName === 'categories') {
            renderWeeklyTimeline();
        }
        renderStatsSection();
        return;
    }

    await syncRecord(modelName, 'list');
    if (modelName === 'categories' || modelName === 'contacts') {
        await syncRecord('contacts', 'list');
        await syncRecord('categories', 'list');
    }
    refreshSelectorOptions();
    renderStatsSection();
    notifyStatus(`${modelName} actualizado`);
}

async function loadAllRecords() {
    for (const key of Object.keys(RECORD_MODELS)) {
        await syncRecord(key, 'list');
    }
    refreshSelectorOptions();
    renderScheduleCampaignPicker();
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

function setSelectedScheduleCampaign(campaignId) {
    const input = document.getElementById('scheduleCampaignSelect');
    if (input) input.value = campaignId || '';
    renderScheduleCampaignPicker();
    updateScheduleValidationBanner();
}

function countActiveContactsForCategories(catIds) {
    const contacts = APP_STATE.records.contacts || [];
    const active = contacts.filter(c => c.active !== false);
    if (!catIds || !catIds.length) return active.length;
    const allowed = new Set(catIds.map(String));
    return active.filter(c => {
        const ids = getContactCategoryIds(c);
        for (const id of ids) {
            if (allowed.has(String(id))) return true;
        }
        return false;
    }).length;
}

function updateScheduleValidationBanner() {
    const banner = document.getElementById('scheduleValidationBanner');
    if (!banner) return;

    const campaignId = document.getElementById('scheduleCampaignSelect')?.value;
    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    const catIds = Array.from(APP_STATE.pickedScheduleCategories);
    const warnings = [];

    if (!camp) {
        warnings.push('No hay campaña seleccionada.');
    } else {
        if (!String(camp.title || '').trim()) warnings.push('La campaña no tiene asunto.');
        if (!String(camp.htmlContent || '').trim()) warnings.push('La campaña no tiene contenido HTML.');
    }

    const activeCount = countActiveContactsForCategories(catIds);
    if (activeCount === 0) {
        warnings.push(catIds.length ? 'Las categorías seleccionadas no tienen contactos activos.' : 'No hay contactos activos.');
    }

    if (!warnings.length) {
        banner.classList.add('hidden-view');
        banner.textContent = '';
    } else {
        banner.classList.remove('hidden-view');
        banner.textContent = `Validación: ${warnings.join(' · ')} (${activeCount} contactos activos)`;
    }
}

function renderScheduleCampaignPicker() {
    const grid = document.getElementById('scheduleCampaignGrid');
    const input = document.getElementById('scheduleCampaignSelect');
    if (!grid || !input) return;

    const campaigns = APP_STATE.records.campaigns || [];
    if (!campaigns.length) {
        grid.innerHTML = '<span class="mono-tag">No hay campañas guardadas</span>';
        input.value = '';
        updateScheduleValidationBanner();
        return;
    }

    if (!input.value || !campaigns.some(c => c._id === input.value)) {
        input.value = campaigns[0]._id;
    }

    grid.innerHTML = '';
    campaigns.forEach(camp => {
        const accent = camp.color || '#34d399';
        const comp = getCompanyMeta(camp.company);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'campaign-choice-card';
        btn.style.setProperty('--camp-accent', accent);
        if (input.value === camp._id) btn.classList.add('is-picked');

        const left = document.createElement('span');
        left.className = 'campaign-choice-left';

        const dot = document.createElement('span');
        dot.className = 'campaign-choice-dot';

        const title = document.createElement('span');
        title.className = 'campaign-choice-title';
        title.textContent = camp.title || 'Sin asunto';

        left.appendChild(dot);
        left.appendChild(title);

        const compDot = document.createElement('span');
        compDot.className = 'company-dot';
        compDot.style.setProperty('--company-color', comp.color);

        btn.appendChild(left);
        btn.appendChild(compDot);

        btn.addEventListener('click', () => {
            setSelectedScheduleCampaign(camp._id);
        });

        grid.appendChild(btn);
    });

    updateScheduleValidationBanner();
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
        setSelectedScheduleCampaign(item.campaignId || '');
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

    refreshAllColorPresets();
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
        renderScheduleCampaignPicker();
        setSchedulePeriod('AM');
    }

    if (modelName === 'campaigns') {
        setSelectedCompany('grupo6');
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        renderBuilderCanvas();
        renderInspector();
    }

    refreshAllColorPresets();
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
    updateScheduleValidationBanner();
}

function renderScheduleSelectors() {
    const catWrap = document.getElementById('scheduleCategoryChips');
    const dayWrap = document.getElementById('scheduleDayGrid');
    const hourWrap = document.getElementById('scheduleHourGrid');
    if (!catWrap || !dayWrap || !hourWrap) return;

    catWrap.innerHTML = '';
    (APP_STATE.records.categories || []).forEach(cat => {
        const catColor = cat.color || '#5aa9d6';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grid-cell-btn category-chip-colored';
        btn.style.setProperty('--cat-color', catColor);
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
        { code: 1, label: 'Lunes' },
        { code: 2, label: 'Martes' },
        { code: 3, label: 'Miércoles' },
        { code: 4, label: 'Jueves' },
        { code: 5, label: 'Viernes' },
        { code: 6, label: 'Sábado' },
        { code: 0, label: 'Domingo' }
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
    const catArray = Array.from(APP_STATE.pickedScheduleCategories);
    const categoryIds = JSON.stringify(catArray);
    const editId = document.getElementById('scheduleIdInput').value;

    if (!campaignId || !APP_STATE.pickedScheduleDays.size || !APP_STATE.pickedScheduleHours.size) {
        notifyStatus('Selecciona campaña, día y hora');
        return;
    }

    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    const activeCount = countActiveContactsForCategories(catArray);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
    } else if (activeCount === 0) {
        notifyStatus('Aviso: no hay contactos activos para esa selección');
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

async function cloneScheduleSingle(sch, daysOffset = 7) {
    const dt = new Date(sch.scheduledAt);
    const nextDt = new Date(dt.getTime() + daysOffset * 24 * 60 * 60 * 1000);
    await syncRecord('schedules', 'save', {
        campaignId: sch.campaignId,
        categoryIds: sch.categoryIds || '[]',
        scheduledAt: nextDt.toISOString(),
        status: 'pending',
        sentLogs: '[]'
    });
    notifyStatus(`Schedule clonado (+${daysOffset} días)`);
}

async function cloneWeekSchedulesToNextWeek() {
    const all = APP_STATE.records.schedules || [];
    if (!all.length) {
        notifyStatus('No hay schedules para clonar');
        return;
    }
    const items = all.map(sch => {
        const dt = new Date(sch.scheduledAt);
        const nextDt = new Date(dt.getTime() + 7 * 24 * 60 * 60 * 1000);
        return {
            campaignId: sch.campaignId,
            categoryIds: sch.categoryIds || '[]',
            scheduledAt: nextDt.toISOString(),
            status: 'pending',
            sentLogs: '[]'
        };
    });
    await syncRecord('schedules', 'bulkInsert', { items });
    notifyStatus(`${items.length} schedules clonados a la siguiente semana`);
}

async function runScheduleNow(sch) {
    if (!sch || !sch._id) return;
    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === sch.campaignId);
    const catIds = JSON.parse(sch.categoryIds || '[]');
    const activeCount = countActiveContactsForCategories(catIds);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('No se puede ejecutar: campaña sin asunto o HTML');
        return;
    }
    if (activeCount === 0) {
        notifyStatus('No se puede ejecutar: sin contactos activos');
        return;
    }

    const tempWrap = document.createElement('div');
    tempWrap.innerHTML = camp.htmlContent || '';
    const rawVars = (camp.htmlContent || '').match(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g) || [];
    const samples = getSampleVariables();
    const missing = Array.from(new Set(rawVars.map(v => v.replace(/\{\{|\}\}/g, '').trim()))).filter(k => !samples[k]);
    if (missing.length) {
        notifyStatus(`Aviso: variables sin ejemplo (${missing.join(', ')})`);
    }

    try {
        notifyStatus('Ejecutando schedule ahora...');
        const res = await callBackend('api', {
            entity: 'schedules',
            action: 'runScheduleNow',
            payload: {
                scheduleId: sch._id,
                subjectSnapshot: camp.title,
                contentHash: computeContentHash(camp.htmlContent)
            }
        });
        await syncRecord('schedules', 'list');
        await fetchWixLogs(false);
        notifyStatus(`Ejecutado: ${res.sentCount || 0} enviados`);
    } catch (err) {
        notifyStatus('ERROR al ejecutar schedule');
    }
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
    notifyStatus('Día limpiado');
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
    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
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
            titleEl.textContent = camp ? camp.title : 'Campaña';

            const catsEl = document.createElement('div');
            catsEl.className = 'timeline-event-cats';
            catsEl.textContent = `${catNames || 'Todas'} · ${sch.status || 'pending'}`;

            evCard.appendChild(headRow);
            evCard.appendChild(titleEl);
            evCard.appendChild(catsEl);

            if (APP_STATE.selectedTimelineEventId === sch._id) {
                const toolbar = document.createElement('div');
                toolbar.className = 'timeline-event-toolbar';

                const runBtn = document.createElement('button');
                runBtn.type = 'button';
                runBtn.className = 'timeline-mini-icon';
                runBtn.title = 'Ejecutar ahora';
                runBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
                runBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    runScheduleNow(sch);
                });

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'timeline-mini-icon';
                editBtn.title = 'Editar';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                editBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    populateFormValues('schedules', sch);
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'timeline-mini-icon';
                delBtn.title = 'Eliminar';
                delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                delBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    if (APP_STATE.selectedTimelineEventId === sch._id) {
                        APP_STATE.selectedTimelineEventId = null;
                    }
                    deleteRecordClick('schedules', sch._id);
                });

                toolbar.appendChild(runBtn);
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
            meta: 'Campaña',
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
        meta: `${item.name || 'Sin nombre'} | ${cat ? cat.name : 'Sin categoría'}`,
        badge: cat ? cat.name : 'GENERAL'
    };
}

function renderRecordList(modelName) {
    const model = RECORD_MODELS[modelName];
    if (!model || !model.listContainerId) return;
    const listEl = document.getElementById(model.listContainerId);
    const badgeEl = document.getElementById(model.countBadgeId);

    let items = APP_STATE.records[modelName] || [];
    if (modelName === 'contacts') {
        if (APP_STATE.selectedFilterCategory) {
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
        const q = String(APP_STATE.contactSearchQuery || '').trim().toLowerCase();
        if (q) {
            items = items.filter(c =>
                String(c.name || '').toLowerCase().includes(q) ||
                String(c.email || '').toLowerCase().includes(q)
            );
        }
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

        if (modelName === 'campaigns') {
            const dupBtn = document.createElement('button');
            dupBtn.type = 'button';
            dupBtn.className = 'btn-danger-sm';
            dupBtn.title = 'Duplicar campaña';
            dupBtn.innerHTML = '<i class="fa-solid fa-copy"></i>';
            dupBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                duplicateCampaignItem(item);
            });
            actions.appendChild(dupBtn);
        }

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

        if (modelName === 'campaigns') {
            card.addEventListener('click', ev => {
                if (ev.target.closest('button')) return;
                editRecordClick('campaigns', item);
            });
        }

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
    const catOptions = `<option value="">-- Sin categoría --</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');

    const contactCatSel = document.getElementById('contactCategorySelect');
    const prevContactCat = contactCatSel.value;
    contactCatSel.innerHTML = catOptions;
    if (prevContactCat) contactCatSel.value = prevContactCat;
    syncCustomDropdownFromSelect(contactCatSel);

    const batchCatSel = document.getElementById('batchCategorySelect');
    const prevBatchCat = batchCatSel.value;
    batchCatSel.innerHTML = categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
    if (prevBatchCat) batchCatSel.value = prevBatchCat;
    syncCustomDropdownFromSelect(batchCatSel);

    const filterCatSel = document.getElementById('filterCategorySelect');
    filterCatSel.innerHTML = `<option value="">Todas las categorías</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
    filterCatSel.value = APP_STATE.selectedFilterCategory;
    syncCustomDropdownFromSelect(filterCatSel);

    const logLevelSel = document.getElementById('wixLogLevelFilter');
    if (logLevelSel) {
        logLevelSel.value = APP_STATE.wixLogLevelFilter;
        syncCustomDropdownFromSelect(logLevelSel);
    }

    renderScheduleCampaignPicker();
    renderScheduleSelectors();
}

function renderStatsSection() {
    const kpiGrid = document.getElementById('statsKpiGrid');
    const catBox = document.getElementById('statsByCategoryContainer');
    const campBox = document.getElementById('statsByCampaignContainer');
    const compBox = document.getElementById('statsByCompanyContainer');
    const dayBox = document.getElementById('statsByDayContainer');
    const snapBox = document.getElementById('statsSentSnapshotsContainer');
    if (!kpiGrid || !catBox || !campBox || !compBox || !dayBox) return;

    const categories = APP_STATE.records.categories || [];
    const contacts = APP_STATE.records.contacts || [];
    const campaigns = APP_STATE.records.campaigns || [];
    const schedules = APP_STATE.records.schedules || [];

    const catSentCount = new Map(categories.map(c => [c._id, 0]));
    const catTargetedCampaigns = new Map(categories.map(c => [c._id, new Set()]));
    const catSentCampaigns = new Map(categories.map(c => [c._id, new Set()]));
    const campSentCount = new Map(campaigns.map(c => [c._id, 0]));
    const campPendingCount = new Map(campaigns.map(c => [c._id, 0]));
    const companySentCount = new Map([['solark', 0], ['grupo6', 0]]);
    const dayScheduleCount = [0, 0, 0, 0, 0, 0, 0];
    const sentSnapshots = [];
    let totalEmailsSent = 0;

    schedules.forEach(sch => {
        const dt = new Date(sch.scheduledAt);
        if (!Number.isNaN(dt.getTime())) {
            const idxFromMon = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
            dayScheduleCount[idxFromMon]++;
        }

        let logs = [];
        try {
            logs = JSON.parse(sch.sentLogs || '[]');
        } catch (e) {
            logs = [];
        }
        const sentInSch = Array.isArray(logs) ? logs.length : 0;
        const isSentStatus = sch.status === 'sent' || sentInSch > 0;

        let schCats = [];
        try {
            schCats = JSON.parse(sch.categoryIds || '[]');
        } catch (e) {
            schCats = [];
        }

        schCats.forEach(catId => {
            if (catTargetedCampaigns.has(catId) && sch.campaignId) {
                catTargetedCampaigns.get(catId).add(sch.campaignId);
            }
        });

        const campObj = campaigns.find(c => c._id === sch.campaignId);
        if (isSentStatus) {
            totalEmailsSent += sentInSch;
            if (campSentCount.has(sch.campaignId)) {
                campSentCount.set(sch.campaignId, campSentCount.get(sch.campaignId) + (sentInSch || 1));
            }
            const compKey = getCompanyMeta(campObj && campObj.company) === COMPANY_META.solark ? 'solark' : 'grupo6';
            companySentCount.set(compKey, (companySentCount.get(compKey) || 0) + (sentInSch || 1));

            schCats.forEach(catId => {
                if (catSentCount.has(catId)) {
                    catSentCount.set(catId, catSentCount.get(catId) + (sentInSch || 1));
                }
                if (catSentCampaigns.has(catId) && sch.campaignId) {
                    catSentCampaigns.get(catId).add(sch.campaignId);
                }
            });

            const firstLog = logs[0] || {};
            const snapSubject = firstLog.subject || (campObj && campObj.title) || 'Sin asunto';
            const snapHash = firstLog.contentHash || (campObj ? computeContentHash(campObj.htmlContent) : '--------');
            const snapDate = firstLog.date || sch.scheduledAt || '';
            sentSnapshots.push({
                scheduleId: sch._id,
                subject: snapSubject,
                hash: snapHash,
                count: sentInSch,
                date: snapDate
            });
        } else if (campPendingCount.has(sch.campaignId)) {
            campPendingCount.set(sch.campaignId, campPendingCount.get(sch.campaignId) + 1);
        }
    });

    const activeContactsCount = contacts.filter(c => c.active !== false).length;
    const completedCategoriesCount = categories.filter(c => {
        const targeted = catTargetedCampaigns.get(c._id)?.size || 0;
        const sent = catSentCampaigns.get(c._id)?.size || 0;
        return targeted > 0 && sent >= targeted;
    }).length;

    kpiGrid.innerHTML = [
        { label: 'CORREOS ENVIADOS', value: totalEmailsSent },
        { label: 'CATEGORÍAS COMPLETADAS', value: `${completedCategoriesCount}/${categories.length}` },
        { label: 'CONTACTOS ACTIVOS', value: activeContactsCount },
        { label: 'SCHEDULES PROGRAMADOS', value: schedules.length }
    ].map(k => `
        <div class="stat-kpi-card">
            <div class="stat-kpi-label">${k.label}</div>
            <div class="stat-kpi-value">${k.value}</div>
        </div>
    `).join('');

    catBox.innerHTML = categories.length ? categories.map(cat => {
        const targetedSet = catTargetedCampaigns.get(cat._id) || new Set();
        const sentSet = catSentCampaigns.get(cat._id) || new Set();
        const totalTarget = targetedSet.size;
        const totalSentCamp = Array.from(targetedSet).filter(id => sentSet.has(id)).length;
        const pct = totalTarget > 0 ? Math.round((totalSentCamp / totalTarget) * 100) : 0;

        let pillClass = 'is-empty';
        let pillIcon = 'fa-minus';
        let pillText = 'SIN CAMPAÑAS';

        if (totalTarget > 0 && totalSentCamp >= totalTarget) {
            pillClass = 'is-complete';
            pillIcon = 'fa-circle-check';
            pillText = `TODO ENVIADO (${totalSentCamp}/${totalTarget})`;
        } else if (totalTarget > 0) {
            pillClass = 'is-pending';
            pillIcon = 'fa-clock';
            pillText = `PENDIENTE (${totalSentCamp}/${totalTarget})`;
        }

        const catContactsCount = contacts.filter(c => getContactCategoryIds(c).has(String(cat._id))).length;

        return `
            <div class="stat-row-item" style="flex-direction:column;align-items:stretch;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;">
                    <div class="stat-row-left">
                        <span class="stat-row-dot" style="background:${cat.color || '#5aa9d6'};"></span>
                        <span class="stat-row-name">${cat.name || 'Sin nombre'}</span>
                        <span class="mono-tag">${catContactsCount} contactos</span>
                    </div>
                    <span class="cat-completion-pill ${pillClass}">
                        <i class="fa-solid ${pillIcon}"></i>
                        <span>${pillText}</span>
                    </span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.25rem;">
                    <span class="mono-tag">${catSentCount.get(cat._id) || 0} correos entregados</span>
                    <span class="mono-tag">${pct}%</span>
                </div>
                <div class="cat-progress-track">
                    <div class="cat-progress-fill" style="width:${pct}%;"></div>
                </div>
            </div>
        `;
    }).join('') : '<span class="mono-tag">Sin categorías</span>';

    campBox.innerHTML = campaigns.length ? campaigns.map(camp => {
        const sent = campSentCount.get(camp._id) || 0;
        const pend = campPendingCount.get(camp._id) || 0;
        const statusTag = sent > 0 && pend === 0 ? 'ENVIADA' : pend > 0 ? 'CON PENDIENTES' : 'SIN ENVÍOS';
        return `
            <div class="stat-row-item">
                <div class="stat-row-left">
                    <span class="stat-row-dot" style="background:${camp.color || '#34d399'};"></span>
                    <span class="stat-row-name">${camp.title || 'Sin asunto'}</span>
                    <span class="mono-tag">${statusTag}</span>
                </div>
                <span class="mono-tag">${sent} envíos | ${pend} pend.</span>
            </div>
        `;
    }).join('') : '<span class="mono-tag">Sin campañas</span>';

    compBox.innerHTML = ['grupo6', 'solark'].map(key => {
        const meta = COMPANY_META[key];
        const compCampaigns = campaigns.filter(c => getCompanyMeta(c.company) === meta).length;
        return `
            <div class="stat-row-item">
                <div class="stat-row-left">
                    <span class="stat-row-dot" style="background:${meta.color};"></span>
                    <span class="stat-row-name">${meta.label}</span>
                    <span class="mono-tag">${compCampaigns} campañas</span>
                </div>
                <span class="mono-tag">${companySentCount.get(key) || 0} envíos</span>
            </div>
        `;
    }).join('');

    const dayLabels = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    dayBox.innerHTML = dayLabels.map((lbl, idx) => `
        <div class="stat-row-item">
            <div class="stat-row-left">
                <span class="stat-row-dot" style="background:#38bdf8;"></span>
                <span class="stat-row-name">${lbl}</span>
            </div>
            <span class="mono-tag">${dayScheduleCount[idx]} schedules</span>
        </div>
    `).join('');

    if (snapBox) {
        snapBox.innerHTML = sentSnapshots.length ? sentSnapshots.map(s => `
            <div class="stat-row-item">
                <div class="stat-row-left">
                    <span class="stat-row-dot" style="background:#34d399;"></span>
                    <span class="stat-row-name">${s.subject}</span>
                    <span class="mono-tag">HASH ${s.hash}</span>
                </div>
                <span class="mono-tag">${s.count} correos</span>
            </div>
        `).join('') : '<span class="mono-tag">Sin lotes enviados registrados</span>';
    }
}

function renderFilteredWixLogs() {
    const container = document.getElementById('wixLogsContainer');
    const badge = document.getElementById('wixLogsCountBadge');
    if (!container || !badge) return;

    const lvlFilter = String(APP_STATE.wixLogLevelFilter || 'all').toLowerCase();
    const q = String(APP_STATE.wixLogSearchQuery || '').trim().toLowerCase();

    const filtered = (APP_STATE.wixLogs || []).filter(entry => {
        const entryLvl = String(entry.level || 'info').toLowerCase();
        if (lvlFilter !== 'all' && entryLvl !== lvlFilter) return false;
        if (!q) return true;
        const src = String(entry.source || '').toLowerCase();
        const msg = String(entry.message || '').toLowerCase();
        return src.includes(q) || msg.includes(q) || entryLvl.includes(q);
    });

    badge.textContent = String(filtered.length);

    if (!filtered.length) {
        container.innerHTML = '<span class="mono-tag">Sin logs que coincidan con el filtro</span>';
        return;
    }

    container.innerHTML = filtered.map(entry => {
        const lvl = String(entry.level || 'info').toLowerCase();
        const isErr = lvl === 'error' || entry.status === 'error';
        return `
            <div class="wix-log-item ${isErr ? 'is-error' : ''}">
                <div class="wix-log-head">
                    <span>[${lvl.toUpperCase()}] ${entry.source || 'WIX'}</span>
                    <span>${entry.timestamp || ''}</span>
                </div>
                <div class="wix-log-msg">${entry.message || JSON.stringify(entry)}</div>
            </div>
        `;
    }).join('');
}

async function fetchWixLogs(showToast = true) {
    const container = document.getElementById('wixLogsContainer');
    const badge = document.getElementById('wixLogsCountBadge');
    if (!container || !badge) return;

    try {
        const res = await callBackend('api', {
            entity: 'schedules',
            action: 'getWixLogs',
            payload: {}
        });
        APP_STATE.wixLogs = Array.isArray(res.logs) ? res.logs : [];
        renderFilteredWixLogs();
        if (showToast) notifyStatus('Wix logs actualizados');
    } catch (err) {
        badge.textContent = '0';
        container.innerHTML = '<span class="mono-tag">No se pudieron cargar logs de Wix</span>';
        if (showToast) notifyStatus('No se pudieron cargar logs de Wix');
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
        notifyStatus('Selecciona una campaña primero');
        return;
    }
    if (!isOnlyAdminPickedInSchedule()) {
        notifyStatus('Selecciona solo ADMIN');
        return;
    }

    const camp = (APP_STATE.records.campaigns || []).find(c => c._id === campaignId);
    if (!String(camp?.title || '').trim() || !String(camp?.htmlContent || '').trim()) {
        notifyStatus('La campaña necesita asunto y contenido HTML');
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
        await fetchWixLogs(false);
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
        notifyStatus('Sin filas válidas');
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

function switchSectionView(sectionName) {
    APP_STATE.activeSection = sectionName;
    document.querySelectorAll('.nav-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.section === sectionName);
    });
    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.toggle('active-panel', panel.id === `section-${sectionName}`);
    });
    if (sectionName === 'stats') {
        renderStatsSection();
    } else if (sectionName === 'wixlogs') {
        fetchWixLogs(false);
    }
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
        const missingVars = checkMissingSampleVariablesWarning();
        if (!String(values.title || '').trim() || !String(values.htmlContent || '').trim()) {
            notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
        } else if (missingVars.length) {
            notifyStatus(`Aviso: variables sin valor de ejemplo (${missingVars.join(', ')})`);
        }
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

document.addEventListener('click', ev => {
    if (!ev.target.closest('.mg-dropdown')) {
        closeAllCustomDropdowns();
    }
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

document.getElementById('refreshWixLogsButton').addEventListener('click', () => fetchWixLogs(true));

document.getElementById('contactSearchInput').addEventListener('input', ev => {
    APP_STATE.contactSearchQuery = ev.target.value;
    renderRecordList('contacts');
});

document.getElementById('wixLogLevelFilter').addEventListener('change', ev => {
    APP_STATE.wixLogLevelFilter = ev.target.value;
    renderFilteredWixLogs();
});

document.getElementById('wixLogSearchInput').addEventListener('input', ev => {
    APP_STATE.wixLogSearchQuery = ev.target.value;
    renderFilteredWixLogs();
});

initColorPresets('categoryColorPresets', 'categoryColorInput', CATEGORY_COLOR_PRESETS);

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

refreshSelectorOptions();
initCampaignCanvasEvents();

const savedSession = localStorage.getItem(APP_CONFIG.sessionStorageKey);
if (savedSession) {
    enterWorkspace(savedSession, false);
}