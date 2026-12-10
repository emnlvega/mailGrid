const APP_CONFIG = {
    endpointBase: 'https://solark.mx/_functions',
    sessionStorageKey: 'mailgrid_session_token',
    buttonPresetsStorageKey: 'mailgrid_button_presets'
};

const DEFAULT_BUTTON_PRESETS = [
    { id: 'emerald', name: 'Esmeralda', bgColor: '#059669', textColor: '#ffffff', radius: 4, borderWidth: 0, borderColor: '#059669' },
    { id: 'obsidian', name: 'Obsidiana', bgColor: '#111827', textColor: '#a7f3d0', radius: 0, borderWidth: 1, borderColor: '#34d399' },
    { id: 'outline', name: 'Contorno', bgColor: '#ffffff', textColor: '#059669', radius: 6, borderWidth: 2, borderColor: '#059669' },
    { id: 'ocean', name: 'Océano', bgColor: '#0284c7', textColor: '#ffffff', radius: 999, borderWidth: 0, borderColor: '#0284c7' },
    { id: 'solar', name: 'Solar', bgColor: '#ffce03', textColor: '#111827', radius: 6, borderWidth: 0, borderColor: '#ffce03' },
    { id: 'lime', name: 'Lima', bgColor: '#9cd900', textColor: '#111827', radius: 8, borderWidth: 0, borderColor: '#9cd900' },
    { id: 'crimson', name: 'Carmesí', bgColor: '#e11d48', textColor: '#ffffff', radius: 6, borderWidth: 0, borderColor: '#e11d48' },
    { id: 'royal', name: 'Índigo', bgColor: '#4f46e5', textColor: '#ffffff', radius: 10, borderWidth: 0, borderColor: '#4f46e5' },
    { id: 'amber', name: 'Ámbar', bgColor: '#f59e0b', textColor: '#111827', radius: 999, borderWidth: 0, borderColor: '#f59e0b' },
    { id: 'slate', name: 'Pizarra', bgColor: '#334155', textColor: '#f8fafc', radius: 4, borderWidth: 1, borderColor: '#64748b' },
    { id: 'ghostDark', name: 'Fantasma', bgColor: '#f8fafc', textColor: '#0f172a', radius: 0, borderWidth: 2, borderColor: '#0f172a' },
    { id: 'violet', name: 'Violeta', bgColor: '#7c3aed', textColor: '#ffffff', radius: 14, borderWidth: 0, borderColor: '#7c3aed' }
];

const CAMPAIGN_COLOR_PRESETS = [
    '#34d399', '#10b981', '#059669', '#14b8a6',
    '#38bdf8', '#0284c7', '#3b82f6', '#6366f1',
    '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e',
    '#ef4444', '#f97316', '#f59e0b', '#ffce03',
    '#9cd900', '#84cc16'
];

const CATEGORY_COLOR_PRESETS = [
    '#5aa9d6', '#38bdf8', '#0ea5e9', '#0284c7',
    '#34d399', '#10b981', '#14b8a6', '#22c55e',
    '#84cc16', '#eab308', '#f59e0b', '#f97316',
    '#ef4444', '#f43f5e', '#ec4899', '#a855f7',
    '#8b5cf6', '#6366f1'
];

const BUTTON_BG_COLOR_PRESETS = [
    '#059669', '#10b981', '#34d399', '#0284c7',
    '#3b82f6', '#4f46e5', '#7c3aed', '#e11d48',
    '#f97316', '#f59e0b', '#ffce03', '#9cd900',
    '#111827', '#334155', '#ffffff', '#f1f5f9'
];

const BUTTON_TEXT_COLOR_PRESETS = [
    '#ffffff', '#f8fafc', '#111827', '#0f172a',
    '#a7f3d0', '#fef08a', '#bae6fd', '#059669',
    '#0284c7', '#e11d48'
];

const GMAIL_SAFE_FONTS = [
    { label: 'Arial (Gmail)', value: 'Arial, Helvetica, sans-serif' },
    { label: 'Georgia (Clásica)', value: 'Georgia, serif' },
    { label: 'Tahoma (Limpia)', value: 'Tahoma, Geneva, sans-serif' },
    { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
    { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Courier New (Mono)', value: '"Courier New", Courier, monospace' }
];

const LIST_BULLET_STYLES = [
    { id: 'disc', symbol: '•', label: 'Punto', listStyleType: 'disc' },
    { id: 'circle', symbol: '◦', label: 'Círculo', listStyleType: 'circle' },
    { id: 'square', symbol: '▪', label: 'Cuadrado', listStyleType: 'square' },
    { id: 'check', symbol: '✓', label: 'Check', listStyleType: 'none' },
    { id: 'arrow', symbol: '→', label: 'Flecha', listStyleType: 'none' },
    { id: 'decimal', symbol: '1.', label: 'Número', listStyleType: 'decimal' }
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
            if (Array.isArray(parsed) && parsed.length >= DEFAULT_BUTTON_PRESETS.length) return parsed;
        }
    } catch (e) {
        return DEFAULT_BUTTON_PRESETS.slice();
    }
    return DEFAULT_BUTTON_PRESETS.slice();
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

async function duplicateCampaignItem(item) {
    const copyTitle = `${item.title || 'Campaña'} (Copia)`;
    await syncRecord('campaigns', 'save', {
        title: copyTitle,
        color: item.color || '#34d399',
        company: item.company || 'grupo6',
        htmlContent: item.htmlContent || ''
    });
    notifyStatus('Campaña duplicada');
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

function escapeHtmlBasic(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function formatBoldBeforeColon(lineText) {
    const raw = String(lineText || '');
    const colonIdx = raw.indexOf(':');
    if (colonIdx <= 0) {
        return escapeHtmlBasic(raw);
    }
    const prefix = escapeHtmlBasic(raw.slice(0, colonIdx + 1));
    const rest = escapeHtmlBasic(raw.slice(colonIdx + 1));
    return `<strong>${prefix}</strong>${rest}`;
}

function getSelectedRangeWithin(containerEl) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    if (!containerEl.contains(range.commonAncestorContainer)) return null;
    return range.cloneRange();
}

function applyStyleSpanToRange(range, styleProp, styleVal) {
    if (!range) return;
    const span = document.createElement('span');
    span.style[styleProp] = styleVal;
    const extracted = range.extractContents();
    span.appendChild(extracted);
    range.insertNode(span);
    const sel = window.getSelection();
    if (sel) {
        sel.removeAllRanges();
        const nextRange = document.createRange();
        nextRange.selectNodeContents(span);
        sel.addRange(nextRange);
    }
}

function triggerImagePickerForBlock(block) {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/*,.gif';
    picker.style.display = 'none';
    picker.addEventListener('change', () => {
        const file = picker.files && picker.files[0];
        if (file) uploadImageToWix(file, block);
        picker.remove();
    });
    document.body.appendChild(picker);
    picker.click();
}

function createDefaultBlock(type) {
    const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (type === 'heading') {
        return {
            id,
            type,
            text: 'Título de la Campaña',
            color: '#111827',
            align: 'left',
            size: 28,
            fontFamily: 'Arial, Helvetica, sans-serif',
            bold: true,
            italic: false,
            underline: false
        };
    }
    if (type === 'text') {
        return {
            id,
            type,
            text: 'Escribe aquí el contenido del correo para tus suscriptores.',
            color: '#374151',
            align: 'left',
            size: 15,
            fontFamily: 'Arial, Helvetica, sans-serif',
            bold: false,
            italic: false,
            underline: false
        };
    }
    if (type === 'image') {
        return {
            id,
            type,
            src: '',
            linkUrl: '',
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
            label: 'Ver más',
            url: 'https://solark.mx',
            bgColor: firstPreset.bgColor,
            textColor: firstPreset.textColor,
            radius: firstPreset.radius,
            borderWidth: firstPreset.borderWidth,
            borderColor: firstPreset.borderColor,
            widthPx: 0,
            heightPx: 0,
            fontSize: 15,
            align: 'center'
        };
    }
    if (type === 'spacer') {
        return { id, type: 'spacer', height: 24 };
    }
    if (type === 'badge') {
        return {
            id,
            type: 'badge',
            text: 'NOVEDAD',
            bgColor: '#059669',
            textColor: '#ffffff',
            size: 12,
            align: 'left'
        };
    }
    if (type === 'callout') {
        return {
            id,
            type: 'callout',
            text: 'Dato importante o promoción destacada para tu lista.',
            bgColor: '#f0fdf4',
            textColor: '#111827',
            accentColor: '#059669',
            size: 14
        };
    }
    if (type === 'list') {
        return {
            id,
            type: 'list',
            itemsText: 'Elementos: caja, circulo\nBeneficio: ahorro energético\nPaso: agenda tu visita',
            color: '#1f2937',
            size: 14,
            bulletStyle: 'disc',
            boldBeforeColon: true
        };
    }
    return { id, type: 'divider', color: '#d1d5db' };
}

function sanitizeImageSrc(src) {
    const clean = String(src || '').trim();
    if (!clean) return '';
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:image/')) {
        return clean;
    }
    const wixMatch = clean.match(/^wix:image:\/\/v1\/([^/]+)\//);
    if (wixMatch && wixMatch[1]) {
        return `https://static.wixstatic.com/media/${wixMatch[1]}`;
    }
    return '';
}

function buildTextStyle(block, defaultWeight = 'normal') {
    const ff = block.fontFamily || 'Arial, Helvetica, sans-serif';
    const fw = block.bold === undefined ? defaultWeight : (block.bold ? '700' : '400');
    const fs = block.italic ? 'italic' : 'normal';
    const td = block.underline ? 'underline' : 'none';
    return `font-family:${ff};font-weight:${fw};font-style:${fs};text-decoration:${td};`;
}

function renderBlockHtml(block) {
    if (block.type === 'heading') {
        return `<h2 style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;${buildTextStyle(block, '700')}">${block.text}</h2>`;
    }
    if (block.type === 'text') {
        return `<p style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;line-height:1.6;${buildTextStyle(block, '400')}">${block.text}</p>`;
    }
    if (block.type === 'image') {
        const clip = `inset(${block.cropTop}% ${block.cropRight}% ${block.cropBottom}% ${block.cropLeft}%)`;
        const src = sanitizeImageSrc(block.src);
        if (!src) {
            return `<div style="text-align:${block.align};"><div class="image-empty-slot" style="width:${block.widthPercent}%;max-width:100%;display:inline-block;">Haz clic para subir imagen o GIF</div></div>`;
        }
        const imgTag = `<img src="${src}" alt="${block.alt}" style="width:${block.widthPercent}%;max-width:100%;height:auto;clip-path:${clip};display:inline-block;">`;
        const wrappedImg = block.linkUrl
            ? `<a href="${block.linkUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;">${imgTag}</a>`
            : imgTag;
        return `<div style="text-align:${block.align};">${wrappedImg}</div>`;
    }
    if (block.type === 'button') {
        const r = block.radius !== undefined ? block.radius : 4;
        const bw = block.borderWidth !== undefined ? block.borderWidth : 0;
        const bc = block.borderColor || block.bgColor;
        const fs = block.fontSize || 15;
        const wStyle = Number(block.widthPx) > 0
            ? `width:${Number(block.widthPx)}px;box-sizing:border-box;text-align:center;`
            : '';
        const hStyle = Number(block.heightPx) > 0
            ? `height:${Number(block.heightPx)}px;line-height:${Number(block.heightPx)}px;padding-top:0;padding-bottom:0;`
            : 'padding:10px 22px;';
        return `<div style="text-align:${block.align || 'center'};"><a href="${block.url}" target="_blank" rel="noopener noreferrer" style="display:inline-block;${hStyle}${wStyle}background:${block.bgColor};color:${block.textColor};border:${bw}px solid ${bc};border-radius:${r}px;text-decoration:none;font-weight:700;font-size:${fs}px;font-family:Arial,Helvetica,sans-serif;">${block.label}</a></div>`;
    }
    if (block.type === 'spacer') {
        const h = block.height || 24;
        return `<div style="height:${h}px;line-height:${h}px;font-size:1px;">&nbsp;</div>`;
    }
    if (block.type === 'badge') {
        return `<div style="text-align:${block.align || 'left'};"><span class="gmail-badge-preview" style="background:${block.bgColor || '#059669'};color:${block.textColor || '#ffffff'};font-size:${block.size || 12}px;padding:4px 10px;border-radius:4px;font-family:Arial,Helvetica,sans-serif;">${block.text || 'ETIQUETA'}</span></div>`;
    }
    if (block.type === 'callout') {
        return `<div class="gmail-callout-preview" style="background:${block.bgColor || '#f0fdf4'};color:${block.textColor || '#111827'};border-color:${block.accentColor || '#059669'};font-size:${block.size || 14}px;font-family:Arial,Helvetica,sans-serif;">${block.text || ''}</div>`;
    }
    if (block.type === 'list') {
        const styleDef = LIST_BULLET_STYLES.find(s => s.id === block.bulletStyle) || LIST_BULLET_STYLES[0];
        const lines = String(block.itemsText || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        const isOrdered = styleDef.id === 'decimal';
        const tag = isOrdered ? 'ol' : 'ul';
        const hasCustomSymbol = !isOrdered && styleDef.listStyleType === 'none';
        const listStyleType = hasCustomSymbol ? 'none' : styleDef.listStyleType;
        const lis = lines.map(item => {
            const formatted = block.boldBeforeColon ? formatBoldBeforeColon(item) : escapeHtmlBasic(item);
            const prefix = hasCustomSymbol
                ? `<span style="margin-right:6px;font-weight:700;">${styleDef.symbol}</span>`
                : '';
            return `<li>${prefix}${formatted}</li>`;
        }).join('');
        return `<${tag} class="gmail-list-preview" style="list-style-type:${listStyleType};color:${block.color || '#1f2937'};font-size:${block.size || 14}px;font-family:Arial,Helvetica,sans-serif;">${lis}</${tag}>`;
    }
    return `<hr style="border:none;border-top:1px solid ${block.color};margin:8px 0;">`;
}

function buildHtmlFromBlocks() {
    return APP_STATE.builder.blocks.map(renderBlockHtml).join('\n');
}

function parseColorToHex(rawColor, fallbackHex) {
    const val = String(rawColor || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) return val;
    const rgbMatch = val.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
        const toHex = n => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
        return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
    }
    return fallbackHex;
}

function parsePxNumber(rawVal, fallbackNum) {
    const m = String(rawVal || '').match(/-?\d+(\.\d+)?/);
    return m ? Math.round(Number(m[0])) : fallbackNum;
}

function loadBlocksFromHtml(html) {
    const cleanHtml = String(html || '').trim();
    if (!cleanHtml) {
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        document.getElementById('campaignHtmlInput').value = '';
        renderBuilderCanvas();
        renderInspector();
        return;
    }

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = cleanHtml;
    const parsedBlocks = [];
    const topNodes = Array.from(tempDiv.children);

    topNodes.forEach((node, i) => {
        const id = `blk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
        const tag = node.tagName.toLowerCase();

        if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
            parsedBlocks.push({
                id,
                type: 'heading',
                text: node.innerHTML || node.textContent || '',
                color: parseColorToHex(node.style.color, '#111827'),
                align: node.style.textAlign || 'left',
                size: parsePxNumber(node.style.fontSize, 28),
                fontFamily: node.style.fontFamily || 'Arial, Helvetica, sans-serif',
                bold: node.style.fontWeight !== '400',
                italic: node.style.fontStyle === 'italic',
                underline: String(node.style.textDecoration || '').includes('underline')
            });
            return;
        }

        if (tag === 'hr') {
            parsedBlocks.push({
                id,
                type: 'divider',
                color: parseColorToHex(node.style.borderTopColor || node.style.color, '#d1d5db')
            });
            return;
        }

        if (tag === 'ul' || tag === 'ol') {
            const lines = Array.from(node.querySelectorAll('li')).map(li => li.textContent.trim()).filter(Boolean);
            const lstType = String(node.style.listStyleType || '').toLowerCase();
            let bulletStyle = tag === 'ol' ? 'decimal' : 'disc';
            if (tag !== 'ol') {
                if (lstType === 'circle') bulletStyle = 'circle';
                else if (lstType === 'square') bulletStyle = 'square';
                else if (lstType === 'none') {
                    const firstText = node.querySelector('li')?.textContent || '';
                    if (firstText.includes('✓')) bulletStyle = 'check';
                    else if (firstText.includes('→')) bulletStyle = 'arrow';
                }
            }
            parsedBlocks.push({
                id,
                type: 'list',
                itemsText: lines.join('\n'),
                color: parseColorToHex(node.style.color, '#1f2937'),
                size: parsePxNumber(node.style.fontSize, 14),
                bulletStyle,
                boldBeforeColon: Boolean(node.querySelector('li strong'))
            });
            return;
        }

        if (node.classList && node.classList.contains('gmail-callout-preview')) {
            parsedBlocks.push({
                id,
                type: 'callout',
                text: node.textContent || '',
                bgColor: parseColorToHex(node.style.backgroundColor, '#f0fdf4'),
                textColor: parseColorToHex(node.style.color, '#111827'),
                accentColor: parseColorToHex(node.style.borderColor || node.style.borderLeftColor, '#059669'),
                size: parsePxNumber(node.style.fontSize, 14)
            });
            return;
        }

        const badgeEl = node.querySelector ? node.querySelector('.gmail-badge-preview') : null;
        if (badgeEl) {
            parsedBlocks.push({
                id,
                type: 'badge',
                text: badgeEl.textContent || 'ETIQUETA',
                bgColor: parseColorToHex(badgeEl.style.backgroundColor, '#059669'),
                textColor: parseColorToHex(badgeEl.style.color, '#ffffff'),
                size: parsePxNumber(badgeEl.style.fontSize, 12),
                align: node.style.textAlign || 'left'
            });
            return;
        }

        if ((node.textContent || '').trim() === '' && !node.querySelector('img,a') && parsePxNumber(node.style.height, 0) > 0) {
            parsedBlocks.push({
                id,
                type: 'spacer',
                height: parsePxNumber(node.style.height, 24)
            });
            return;
        }

        const anchor = tag === 'a' ? node : node.querySelector('a');
        const img = node.querySelector('img');

        if (img) {
            let cropTop = 0;
            let cropRight = 0;
            let cropBottom = 0;
            let cropLeft = 0;
            const insetMatch = String(img.style.clipPath || '').match(/inset\(([^)]+)\)/);
            if (insetMatch) {
                const parts = insetMatch[1].trim().split(/\s+/).map(p => parsePxNumber(p, 0));
                if (parts.length === 1) cropTop = cropRight = cropBottom = cropLeft = parts[0];
                else if (parts.length === 2) {
                    cropTop = cropBottom = parts[0];
                    cropLeft = cropRight = parts[1];
                } else if (parts.length >= 4) {
                    cropTop = parts[0];
                    cropRight = parts[1];
                    cropBottom = parts[2];
                    cropLeft = parts[3];
                }
            }
            const rawSrc = img.getAttribute('src') || '';
            parsedBlocks.push({
                id,
                type: 'image',
                src: rawSrc.includes('Sin imagen cargada') ? '' : rawSrc,
                linkUrl: anchor ? (anchor.getAttribute('href') || '') : '',
                alt: img.getAttribute('alt') || 'Imagen',
                widthPercent: parsePxNumber(img.style.width, 80),
                cropTop,
                cropRight,
                cropBottom,
                cropLeft,
                align: node.style.textAlign || 'center'
            });
            return;
        }

        if (anchor && !img) {
            const firstPreset = APP_STATE.buttonPresets[0] || DEFAULT_BUTTON_PRESETS[0];
            parsedBlocks.push({
                id,
                type: 'button',
                label: anchor.textContent || 'Ver más',
                url: anchor.getAttribute('href') || 'https://solark.mx',
                bgColor: parseColorToHex(anchor.style.backgroundColor || anchor.style.background, firstPreset.bgColor),
                textColor: parseColorToHex(anchor.style.color, firstPreset.textColor),
                radius: parsePxNumber(anchor.style.borderRadius, firstPreset.radius),
                borderWidth: parsePxNumber(anchor.style.borderWidth, firstPreset.borderWidth),
                borderColor: parseColorToHex(anchor.style.borderColor, firstPreset.borderColor),
                widthPx: parsePxNumber(anchor.style.width, 0),
                heightPx: parsePxNumber(anchor.style.height, 0),
                fontSize: parsePxNumber(anchor.style.fontSize, 15),
                align: node.style.textAlign || 'center'
            });
            return;
        }

        parsedBlocks.push({
            id,
            type: 'text',
            text: node.innerHTML !== undefined ? node.innerHTML : cleanHtml,
            color: parseColorToHex(node.style.color, '#374151'),
            align: node.style.textAlign || 'left',
            size: parsePxNumber(node.style.fontSize, 15),
            fontFamily: node.style.fontFamily || 'Arial, Helvetica, sans-serif',
            bold: node.style.fontWeight === '700' || node.style.fontWeight === 'bold',
            italic: node.style.fontStyle === 'italic',
            underline: String(node.style.textDecoration || '').includes('underline')
        });
    });

    if (!parsedBlocks.length) {
        parsedBlocks.push({
            id: `blk_${Date.now()}`,
            type: 'text',
            text: cleanHtml,
            color: '#374151',
            align: 'left',
            size: 15,
            fontFamily: 'Arial, Helvetica, sans-serif',
            bold: false,
            italic: false,
            underline: false
        });
    }

    APP_STATE.builder.blocks = parsedBlocks;
    APP_STATE.builder.selectedBlockId = parsedBlocks[0] ? parsedBlocks[0].id : null;
    document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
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

function syncCanvasPreviewFrame() {
    const frame = document.getElementById('canvasViewportFrame');
    const editBtn = document.getElementById('previewViewportEditBtn');
    const desktopBtn = document.getElementById('previewViewportDesktopBtn');
    const mobileBtn = document.getElementById('previewViewportMobileBtn');
    const themeLabel = document.getElementById('previewThemeLabel');
    if (!frame) return;

    const mode = APP_STATE.previewViewport || 'edit';
    frame.classList.toggle('is-edit', mode === 'edit');
    frame.classList.toggle('is-desktop', mode === 'desktop');
    frame.classList.toggle('is-mobile', mode === 'mobile');
    frame.classList.toggle('is-dark', APP_STATE.previewDarkMode);
    frame.classList.toggle('is-light', !APP_STATE.previewDarkMode);

    if (editBtn) editBtn.classList.toggle('active-mode', mode === 'edit');
    if (desktopBtn) desktopBtn.classList.toggle('active-mode', mode === 'desktop');
    if (mobileBtn) mobileBtn.classList.toggle('active-mode', mode === 'mobile');
    if (themeLabel) themeLabel.textContent = APP_STATE.previewDarkMode ? 'Oscuro' : 'Claro';
}

function renderInspector() {
    const panel = document.getElementById('blockInspectorPanel');
    const body = document.getElementById('inspectorControls');
    const block = APP_STATE.builder.blocks.find(b => b.id === APP_STATE.builder.selectedBlockId);

    if (!block || block.type === 'spacer') {
        panel.classList.add('hidden-view');
        body.innerHTML = '';
        return;
    }

    panel.classList.remove('hidden-view');
    body.innerHTML = '';

    const stage = document.createElement('div');
    stage.className = 'inspector-live-stage';

    const syncCanvasOnly = () => {
        renderBuilderCanvas();
        document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
    };

    const makeLabeledField = (labelText, controlEl) => {
        const group = document.createElement('div');
        group.className = 'inspector-field-group';
        const lbl = document.createElement('span');
        lbl.className = 'inspector-mini-label';
        lbl.textContent = labelText;
        group.appendChild(lbl);
        group.appendChild(controlEl);
        return group;
    };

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
                syncCanvasOnly();
                renderInspector();
            });
            bar.appendChild(btn);
        });
        return makeLabeledField('Alineación', bar);
    };

    const makeSinglePalette = (labelText, value, presetColors, onChange) => {
        const wrap = document.createElement('div');
        wrap.className = 'inspector-color-block';

        const lbl = document.createElement('span');
        lbl.className = 'inspector-mini-label';
        lbl.textContent = labelText;
        wrap.appendChild(lbl);

        const row = document.createElement('div');
        row.className = 'color-picker-row';

        const sqWrap = document.createElement('div');
        sqWrap.className = 'color-square-wrap';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.className = 'color-square-input';
        inp.value = parseColorToHex(value, '#34d399');
        sqWrap.appendChild(inp);

        const presetsRow = document.createElement('div');
        presetsRow.className = 'color-presets-row';

        const syncSwatches = () => {
            const cur = String(inp.value || '').trim().toLowerCase();
            presetsRow.querySelectorAll('.color-preset-swatch').forEach(sBtn => {
                sBtn.classList.toggle('is-active', String(sBtn.dataset.color || '').toLowerCase() === cur);
            });
        };

        presetColors.forEach(hex => {
            const sBtn = document.createElement('button');
            sBtn.type = 'button';
            sBtn.className = 'color-preset-swatch';
            sBtn.dataset.color = hex;
            sBtn.style.setProperty('--swatch-color', hex);
            sBtn.addEventListener('click', () => {
                inp.value = hex;
                onChange(hex);
                syncSwatches();
            });
            presetsRow.appendChild(sBtn);
        });

        inp.addEventListener('input', () => {
            onChange(inp.value);
            syncSwatches();
        });

        syncSwatches();
        row.appendChild(sqWrap);
        row.appendChild(presetsRow);
        wrap.appendChild(row);
        return wrap;
    };

    const makeSliderCard = (labelText, min, max, value, unit, onChange) => {
        const cell = document.createElement('div');
        cell.className = 'inspector-crop-cell';
        const head = document.createElement('div');
        head.className = 'inspector-crop-head';
        const lbl = document.createElement('span');
        lbl.textContent = labelText;
        const valSpan = document.createElement('span');
        valSpan.className = 'inspector-crop-val';
        valSpan.textContent = `${value}${unit}`;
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
            valSpan.textContent = `${num}${unit}`;
            onChange(num);
        });

        cell.appendChild(head);
        cell.appendChild(slider);
        return cell;
    };

    if (block.type === 'heading' || block.type === 'text') {
        stage.innerHTML = renderBlockHtml(block);
        const editableTarget = stage.querySelector('h2, p') || stage;
        editableTarget.contentEditable = 'true';
        editableTarget.style.outline = 'none';
        editableTarget.addEventListener('input', () => {
            block.text = editableTarget.innerHTML;
            syncCanvasOnly();
        });
        body.appendChild(stage);

        const fontDropdown = createCustomDropdown({
            options: GMAIL_SAFE_FONTS.map(f => ({
                value: f.value,
                label: f.label,
                fontFamily: f.value
            })),
            value: block.fontFamily || GMAIL_SAFE_FONTS[0].value,
            onChange: val => {
                const range = getSelectedRangeWithin(editableTarget);
                if (range) {
                    applyStyleSpanToRange(range, 'fontFamily', val);
                    block.text = editableTarget.innerHTML;
                } else {
                    block.fontFamily = val;
                    editableTarget.style.fontFamily = val;
                }
                syncCanvasOnly();
            }
        });
        body.appendChild(makeLabeledField('Fuente', fontDropdown));

        const styleRow = document.createElement('div');
        styleRow.className = 'inspector-style-row';
        [
            { cmd: 'bold', label: 'B' },
            { cmd: 'italic', label: 'I' },
            { cmd: 'underline', label: 'U' }
        ].forEach(st => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inspector-style-btn';
            btn.textContent = st.label;
            btn.addEventListener('click', () => {
                const range = getSelectedRangeWithin(editableTarget);
                if (range) {
                    const sel = window.getSelection();
                    sel.removeAllRanges();
                    sel.addRange(range);
                    document.execCommand(st.cmd, false, null);
                    block.text = editableTarget.innerHTML;
                } else {
                    block[st.cmd] = !block[st.cmd];
                    editableTarget.style[st.cmd === 'bold' ? 'fontWeight' : st.cmd === 'italic' ? 'fontStyle' : 'textDecoration'] =
                        st.cmd === 'bold' ? (block.bold ? '700' : '400') :
                        st.cmd === 'italic' ? (block.italic ? 'italic' : 'normal') :
                        (block.underline ? 'underline' : 'none');
                }
                syncCanvasOnly();
            });
            styleRow.appendChild(btn);
        });
        body.appendChild(makeLabeledField('Estilo', styleRow));
        body.appendChild(makeAlignBar());

        body.appendChild(
            makeSinglePalette('Paleta de color', block.color, BUTTON_BG_COLOR_PRESETS, hex => {
                const range = getSelectedRangeWithin(editableTarget);
                if (range) {
                    applyStyleSpanToRange(range, 'color', hex);
                    block.text = editableTarget.innerHTML;
                } else {
                    block.color = hex;
                    editableTarget.style.color = hex;
                }
                syncCanvasOnly();
            })
        );

        body.appendChild(
            makeSliderCard('Tamaño de fuente', 12, 48, block.size || 16, 'px', v => {
                const range = getSelectedRangeWithin(editableTarget);
                if (range) {
                    applyStyleSpanToRange(range, 'fontSize', `${v}px`);
                    block.text = editableTarget.innerHTML;
                } else {
                    block.size = v;
                    editableTarget.style.fontSize = `${v}px`;
                }
                syncCanvasOnly();
            })
        );
    } else if (block.type === 'image') {
        stage.innerHTML = renderBlockHtml(block);
        stage.style.cursor = 'pointer';
        const slotText = stage.querySelector('.image-empty-slot');
        if (slotText) {
            slotText.textContent = 'Haz clic aquí para subir una imagen o GIF';
        } else {
            const note = document.createElement('div');
            note.className = 'inspector-mini-label';
            note.style.marginTop = '0.35rem';
            note.style.textAlign = 'center';
            note.textContent = 'Haz clic aquí para reemplazar la imagen';
            stage.appendChild(note);
        }
        stage.addEventListener('click', () => triggerImagePickerForBlock(block));
        body.appendChild(stage);

        const imgUrlInp = document.createElement('input');
        imgUrlInp.type = 'text';
        imgUrlInp.value = block.linkUrl || '';
        imgUrlInp.placeholder = 'https://... (opcional al hacer clic)';
        imgUrlInp.className = 'grid-input';
        imgUrlInp.addEventListener('input', () => {
            block.linkUrl = imgUrlInp.value;
            syncCanvasOnly();
        });
        body.appendChild(makeLabeledField('Enlace al hacer clic en la imagen', imgUrlInp));
        body.appendChild(makeAlignBar());

        const scaleCard = makeSliderCard('Escala de la imagen', 20, 100, block.widthPercent, '%', v => {
            block.widthPercent = v;
            syncCanvasOnly();
        });
        scaleCard.style.marginBottom = '0.7rem';
        body.appendChild(scaleCard);

        const cropGrid = document.createElement('div');
        cropGrid.className = 'inspector-crop-pad';
        cropGrid.appendChild(makeSliderCard('Recorte arriba', 0, 40, block.cropTop, '%', v => { block.cropTop = v; syncCanvasOnly(); }));
        cropGrid.appendChild(makeSliderCard('Recorte abajo', 0, 40, block.cropBottom, '%', v => { block.cropBottom = v; syncCanvasOnly(); }));
        cropGrid.appendChild(makeSliderCard('Recorte izquierda', 0, 40, block.cropLeft, '%', v => { block.cropLeft = v; syncCanvasOnly(); }));
        cropGrid.appendChild(makeSliderCard('Recorte derecha', 0, 40, block.cropRight, '%', v => { block.cropRight = v; syncCanvasOnly(); }));
        body.appendChild(cropGrid);
    } else if (block.type === 'button') {
        stage.innerHTML = renderBlockHtml(block);
        stage.querySelectorAll('a').forEach(a => a.addEventListener('click', ev => ev.preventDefault()));
        body.appendChild(stage);

        let activeTab = 'style';
        const tabsBar = document.createElement('div');
        tabsBar.className = 'inspector-mini-grid-3';
        tabsBar.style.marginBottom = '0.65rem';

        const tabContent = document.createElement('div');

        const refreshStage = () => {
            stage.innerHTML = renderBlockHtml(block);
            stage.querySelectorAll('a').forEach(a => a.addEventListener('click', ev => ev.preventDefault()));
            syncCanvasOnly();
        };

        const renderButtonTab = () => {
            tabContent.innerHTML = '';

            if (activeTab === 'style') {
                const presetsGrid = document.createElement('div');
                presetsGrid.className = 'preset-square-grid';
                APP_STATE.buttonPresets.forEach(pr => {
                    const pBtn = document.createElement('button');
                    pBtn.type = 'button';
                    pBtn.className = 'preset-square-btn';
                    pBtn.style.background = pr.bgColor;
                    pBtn.style.borderRadius = `${Math.min(14, pr.radius || 0)}px`;
                    pBtn.style.border = `${Math.max(1, pr.borderWidth || 1)}px solid ${pr.borderColor || pr.bgColor}`;
                    if (pr.bgColor === block.bgColor && pr.textColor === block.textColor && pr.radius === block.radius) {
                        pBtn.classList.add('is-active');
                    }
                    pBtn.addEventListener('click', () => {
                        block.bgColor = pr.bgColor;
                        block.textColor = pr.textColor;
                        block.radius = pr.radius;
                        block.borderWidth = pr.borderWidth;
                        block.borderColor = pr.borderColor || pr.bgColor;
                        refreshStage();
                        renderButtonTab();
                    });
                    presetsGrid.appendChild(pBtn);
                });
                tabContent.appendChild(makeLabeledField('Presets', presetsGrid));

                const lblInp = document.createElement('input');
                lblInp.type = 'text';
                lblInp.value = block.label;
                lblInp.className = 'grid-input';
                lblInp.addEventListener('input', () => {
                    block.label = lblInp.value;
                    refreshStage();
                });
                tabContent.appendChild(makeLabeledField('Texto', lblInp));

                const urlInp = document.createElement('input');
                urlInp.type = 'text';
                urlInp.value = block.url;
                urlInp.className = 'grid-input';
                urlInp.addEventListener('input', () => {
                    block.url = urlInp.value;
                    refreshStage();
                });
                tabContent.appendChild(makeLabeledField('URL', urlInp));
                tabContent.appendChild(makeAlignBar());
            } else if (activeTab === 'color') {
                let btnPart = 'bg';
                const partGrid = document.createElement('div');
                partGrid.className = 'inspector-mini-grid-3';
                [
                    { key: 'bg', label: 'Fondo' },
                    { key: 'text', label: 'Texto' },
                    { key: 'border', label: 'Borde' }
                ].forEach(p => {
                    const pBtn = document.createElement('button');
                    pBtn.type = 'button';
                    pBtn.className = 'inspector-mini-choice';
                    if (btnPart === p.key) pBtn.classList.add('is-active');
                    pBtn.textContent = p.label;
                    pBtn.addEventListener('click', () => {
                        btnPart = p.key;
                        partGrid.querySelectorAll('.inspector-mini-choice').forEach(b => b.classList.remove('is-active'));
                        pBtn.classList.add('is-active');
                        renderColorPicker();
                    });
                    partGrid.appendChild(pBtn);
                });
                tabContent.appendChild(makeLabeledField('Parte', partGrid));

                const paletteSlot = document.createElement('div');
                tabContent.appendChild(paletteSlot);

                const renderColorPicker = () => {
                    paletteSlot.innerHTML = '';
                    const currentPartColor = btnPart === 'text'
                        ? block.textColor
                        : btnPart === 'border'
                            ? (block.borderColor || block.bgColor)
                            : block.bgColor;

                    paletteSlot.appendChild(
                        makeSinglePalette('Color', currentPartColor, BUTTON_BG_COLOR_PRESETS, hex => {
                            if (btnPart === 'text') block.textColor = hex;
                            else if (btnPart === 'border') {
                                block.borderColor = hex;
                                if (!block.borderWidth) block.borderWidth = 2;
                            } else block.bgColor = hex;
                            refreshStage();
                        })
                    );
                };

                renderColorPicker();
            } else if (activeTab === 'size') {
                tabContent.appendChild(makeSliderCard('Radio', 0, 24, block.radius || 0, 'px', v => {
                    block.radius = v;
                    refreshStage();
                }));
                tabContent.appendChild(makeSliderCard('Borde', 0, 6, block.borderWidth || 0, 'px', v => {
                    block.borderWidth = v;
                    refreshStage();
                }));
                tabContent.appendChild(makeSliderCard('Letra', 11, 28, block.fontSize || 15, 'px', v => {
                    block.fontSize = v;
                    refreshStage();
                }));
                tabContent.appendChild(makeSliderCard('Ancho', 0, 420, block.widthPx || 0, 'px', v => {
                    block.widthPx = v;
                    refreshStage();
                }));
                tabContent.appendChild(makeSliderCard('Alto', 0, 90, block.heightPx || 0, 'px', v => {
                    block.heightPx = v;
                    refreshStage();
                }));
            }
        };

        [
            { key: 'style', label: 'Estilo' },
            { key: 'color', label: 'Color' },
            { key: 'size', label: 'Medidas' }
        ].forEach(t => {
            const tBtn = document.createElement('button');
            tBtn.type = 'button';
            tBtn.className = 'inspector-mini-choice';
            if (t.key === activeTab) tBtn.classList.add('is-active');
            tBtn.textContent = t.label;
            tBtn.addEventListener('click', () => {
                activeTab = t.key;
                tabsBar.querySelectorAll('.inspector-mini-choice').forEach(b => b.classList.remove('is-active'));
                tBtn.classList.add('is-active');
                renderButtonTab();
            });
            tabsBar.appendChild(tBtn);
        });

        body.appendChild(tabsBar);
        body.appendChild(tabContent);
        renderButtonTab();
    } else if (block.type === 'badge') {
        stage.innerHTML = renderBlockHtml(block);
        body.appendChild(stage);

        const badgeInp = document.createElement('input');
        badgeInp.type = 'text';
        badgeInp.value = block.text || '';
        badgeInp.className = 'grid-input';
        badgeInp.addEventListener('input', () => {
            block.text = badgeInp.value;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        });
        body.appendChild(makeLabeledField('Texto de la etiqueta', badgeInp));
        body.appendChild(makeAlignBar());

        let badgePart = 'bg';
        const badgeGrid = document.createElement('div');
        badgeGrid.className = 'inspector-mini-grid-2';
        [
            { key: 'bg', label: 'Fondo' },
            { key: 'text', label: 'Texto' }
        ].forEach(p => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'inspector-mini-choice';
            if (badgePart === p.key) b.classList.add('is-active');
            b.textContent = p.label;
            b.addEventListener('click', () => {
                badgePart = p.key;
                badgeGrid.querySelectorAll('.inspector-mini-choice').forEach(x => x.classList.remove('is-active'));
                b.classList.add('is-active');
            });
            badgeGrid.appendChild(b);
        });
        body.appendChild(makeLabeledField('Elemento a colorear', badgeGrid));
        body.appendChild(makeSinglePalette('Paleta de color', badgePart === 'text' ? block.textColor : block.bgColor, BUTTON_BG_COLOR_PRESETS, hex => {
            if (badgePart === 'text') block.textColor = hex;
            else block.bgColor = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
    } else if (block.type === 'callout') {
        stage.innerHTML = renderBlockHtml(block);
        body.appendChild(stage);

        const callInp = document.createElement('input');
        callInp.type = 'text';
        callInp.value = block.text || '';
        callInp.className = 'grid-input';
        callInp.addEventListener('input', () => {
            block.text = callInp.value;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        });
        body.appendChild(makeLabeledField('Texto de la caja', callInp));

        let callPart = 'accent';
        const callGrid = document.createElement('div');
        callGrid.className = 'inspector-mini-grid-3';
        [
            { key: 'accent', label: 'Borde' },
            { key: 'bg', label: 'Fondo' },
            { key: 'text', label: 'Texto' }
        ].forEach(p => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'inspector-mini-choice';
            if (callPart === p.key) b.classList.add('is-active');
            b.textContent = p.label;
            b.addEventListener('click', () => {
                callPart = p.key;
                callGrid.querySelectorAll('.inspector-mini-choice').forEach(x => x.classList.remove('is-active'));
                b.classList.add('is-active');
            });
            callGrid.appendChild(b);
        });
        body.appendChild(makeLabeledField('Elemento a colorear', callGrid));
        body.appendChild(makeSinglePalette('Paleta de color', callPart === 'bg' ? block.bgColor : callPart === 'text' ? block.textColor : block.accentColor, BUTTON_BG_COLOR_PRESETS, hex => {
            if (callPart === 'bg') block.bgColor = hex;
            else if (callPart === 'text') block.textColor = hex;
            else block.accentColor = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
    } else if (block.type === 'list') {
        stage.innerHTML = renderBlockHtml(block);
        body.appendChild(stage);

        const bulletGrid = document.createElement('div');
        bulletGrid.className = 'inspector-mini-grid-3';
        LIST_BULLET_STYLES.forEach(st => {
            const bBtn = document.createElement('button');
            bBtn.type = 'button';
            bBtn.className = 'inspector-mini-choice';
            if ((block.bulletStyle || 'disc') === st.id) bBtn.classList.add('is-active');
            bBtn.textContent = `${st.symbol} ${st.label}`;
            bBtn.addEventListener('click', () => {
                block.bulletStyle = st.id;
                block.ordered = st.id === 'decimal';
                stage.innerHTML = renderBlockHtml(block);
                syncCanvasOnly();
                renderInspector();
            });
            bulletGrid.appendChild(bBtn);
        });
        body.appendChild(makeLabeledField('Estilo de viñeta / numeración', bulletGrid));

        const boldColonBtn = document.createElement('button');
        boldColonBtn.type = 'button';
        boldColonBtn.className = `btn-teal btn-sm btn-full ${block.boldBeforeColon ? 'active-mode' : ''}`;
        boldColonBtn.style.marginBottom = '0.55rem';
        boldColonBtn.textContent = block.boldBeforeColon ? 'Negrita hasta ":" : Activada' : 'Negrita hasta ":" : Desactivada';
        boldColonBtn.addEventListener('click', () => {
            block.boldBeforeColon = !block.boldBeforeColon;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
            renderInspector();
        });
        body.appendChild(boldColonBtn);

        const listArea = document.createElement('textarea');
        listArea.className = 'grid-input code-area';
        listArea.rows = 4;
        listArea.value = block.itemsText || '';
        listArea.addEventListener('input', () => {
            block.itemsText = listArea.value;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        });
        body.appendChild(makeLabeledField('Elementos (uno por línea)', listArea));

        body.appendChild(makeSinglePalette('Paleta de color', block.color || '#1f2937', BUTTON_TEXT_COLOR_PRESETS, hex => {
            block.color = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
    } else if (block.type === 'divider') {
        body.appendChild(makeSinglePalette('Paleta de color', block.color || '#d1d5db', BUTTON_BG_COLOR_PRESETS, hex => {
            block.color = hex;
            syncCanvasOnly();
        }));
    }
}

function renderBuilderCanvas() {
    syncCanvasPreviewFrame();
    const canvas = document.getElementById('emailBuilderCanvas');
    canvas.innerHTML = '';

    const isEditMode = (APP_STATE.previewViewport || 'edit') === 'edit';

    if (!APP_STATE.builder.blocks.length) {
        const emptySlot = createDropSlot(0);
        emptySlot.style.height = '180px';
        emptySlot.style.display = 'flex';
        emptySlot.style.alignItems = 'center';
        emptySlot.style.justifyContent = 'center';
        emptySlot.style.color = '#6b7280';
        emptySlot.textContent = 'Haz clic o arrastra bloques aquí para armar tu correo';
        canvas.appendChild(emptySlot);
        document.getElementById('campaignHtmlInput').value = '';
        return;
    }

    if (isEditMode) {
        canvas.appendChild(createDropSlot(0));
    }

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

        content.querySelectorAll('a').forEach(linkEl => {
            linkEl.addEventListener('click', ev => {
                ev.preventDefault();
            });
        });

        if (block.type === 'image') {
            const hasImage = Boolean(sanitizeImageSrc(block.src));
            const emptySlot = content.querySelector('.image-empty-slot');
            if (emptySlot) {
                emptySlot.style.cursor = 'pointer';
                emptySlot.addEventListener('click', ev => {
                    ev.stopPropagation();
                    APP_STATE.builder.selectedBlockId = block.id;
                    triggerImagePickerForBlock(block);
                });
            }

            const imgEl = content.querySelector('img');
            if (imgEl) {
                imgEl.style.cursor = 'pointer';
                imgEl.addEventListener('click', ev => {
                    ev.stopPropagation();
                    APP_STATE.builder.selectedBlockId = block.id;
                    renderInspector();
                    triggerImagePickerForBlock(block);
                });

                const stage = document.createElement('div');
                stage.className = 'image-stage-box';
                stage.style.width = `${block.widthPercent}%`;
                imgEl.style.width = '100%';
                stage.appendChild(imgEl);

                if (isSelected && isEditMode) {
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
            } else if (!hasImage) {
                content.style.cursor = 'pointer';
                content.addEventListener('click', ev => {
                    ev.stopPropagation();
                    APP_STATE.builder.selectedBlockId = block.id;
                    triggerImagePickerForBlock(block);
                });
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
        if (isEditMode) {
            canvas.appendChild(createDropSlot(idx + 1));
        }
    });

    document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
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
        if (!String(values.title || '').trim() || !String(values.htmlContent || '').trim()) {
            notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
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

document.getElementById('saveCampaignButton').addEventListener('click', () => saveRecordClick('campaigns'));
document.getElementById('saveCampaignTopButton').addEventListener('click', () => saveRecordClick('campaigns'));
document.getElementById('resetCampaignButton').addEventListener('click', () => resetRecordClick('campaigns'));
document.getElementById('copyCanvasHtmlButton').addEventListener('click', copyCanvasHtmlButtonClick);
document.getElementById('toggleRawHtmlButton').addEventListener('click', toggleRawHtmlButtonClick);
document.getElementById('applyRawHtmlButton').addEventListener('click', applyRawHtmlButtonClick);
document.getElementById('removeBlockButton').addEventListener('click', removeBlockButtonClick);
document.getElementById('refreshWixLogsButton').addEventListener('click', () => fetchWixLogs(true));

document.getElementById('previewViewportDesktopBtn').addEventListener('click', () => {
    APP_STATE.previewViewport = 'desktop';
    syncCanvasPreviewFrame();
    renderBuilderCanvas();
});
document.getElementById('previewViewportMobileBtn').addEventListener('click', () => {
    APP_STATE.previewViewport = 'mobile';
    syncCanvasPreviewFrame();
    renderBuilderCanvas();
});
document.getElementById('previewViewportEditBtn').addEventListener('click', () => {
    APP_STATE.previewViewport = 'edit';
    syncCanvasPreviewFrame();
    renderBuilderCanvas();
});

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

initColorPresets('campaignColorPresets', 'campaignColorInput', CAMPAIGN_COLOR_PRESETS);
initColorPresets('categoryColorPresets', 'categoryColorInput', CATEGORY_COLOR_PRESETS);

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

refreshSelectorOptions();
syncCanvasPreviewFrame();
renderBuilderCanvas();

const savedSession = localStorage.getItem(APP_CONFIG.sessionStorageKey);
if (savedSession) {
    enterWorkspace(savedSession, false);
}
