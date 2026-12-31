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

var APP_STATE = window.APP_STATE || (window.APP_STATE = {});
Object.assign(APP_STATE, {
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
    },
    contactStatusFilter: 'all',
    contactSortBy: 'recent',
    selectedContactTag: '',
    contactsPage: 1,
    contactsPageSize: 24,
    lastSelectedContactId: null
});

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
    },
    images: {
        formIds: {}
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

function initAuthGatePersistence() {
    const form = document.getElementById('authGateForm');
    const input = document.getElementById('gateUserInput');
    if (form && !form.dataset.authBound) {
        form.dataset.authBound = '1';
        form.addEventListener('submit', ev => {
            ev.preventDefault();
            verifyButtonClick();
        });
    }
    if (input && !input.dataset.syncBound) {
        input.dataset.syncBound = '1';
        const savedUser = String(localStorage.getItem('mailgrid_session_user') || '').trim();
        if (savedUser && !input.value) input.value = savedUser;
    }
    if (!document.body.dataset.sessionVisBound) {
        document.body.dataset.sessionVisBound = '1';
        document.addEventListener('visibilitychange', async () => {
            if (document.visibilityState !== 'visible' || !APP_STATE.sessionToken) return;
            const issuedAt = Number(localStorage.getItem('mailgrid_session_issued_at') || 0);
            const maxAgeMs = 12 * 60 * 60 * 1000;
            if (!issuedAt || (Date.now() - issuedAt) > maxAgeMs) {
                const refreshed = await tryRefreshSessionToken();
                if (refreshed) await loadAllRecords();
            }
        });
    }
}

async function tryRefreshSessionToken() {
    const savedUser = String(localStorage.getItem('mailgrid_session_user') || '').trim();
    if (!savedUser) return null;
    if (APP_STATE.refreshTokenPromise) {
        return APP_STATE.refreshTokenPromise;
    }
    APP_STATE.isRefreshingToken = true;
    APP_STATE.refreshTokenPromise = (async () => {
        try {
            const data = await callBackend('auth', { username: savedUser }, false, false);
            if (data && data.token) {
                APP_STATE.sessionToken = data.token;
                localStorage.setItem(APP_CONFIG.sessionStorageKey, data.token);
                localStorage.setItem('mailgrid_session_issued_at', String(Date.now()));
                return data.token;
            }
            return null;
        } catch (err) {
            return null;
        } finally {
            APP_STATE.isRefreshingToken = false;
            APP_STATE.refreshTokenPromise = null;
        }
    })();
    return APP_STATE.refreshTokenPromise;
}

async function callBackend(route, payload, requiresToken = true, allowRetry = true, retryAttempt = 0) {
    if (requiresToken && !APP_STATE.sessionToken) {
        const storedToken = String(localStorage.getItem(APP_CONFIG.sessionStorageKey) || '').trim();
        if (storedToken) {
            APP_STATE.sessionToken = storedToken;
        }
    }

    const headers = { 'Content-Type': 'application/json' };
    if (requiresToken && APP_STATE.sessionToken) {
        headers['Authorization'] = APP_STATE.sessionToken;
    }

    const res = await fetch(`${APP_CONFIG.endpointBase}/${route}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    });

    if ((res.status === 401 || res.status === 403) && requiresToken && allowRetry) {
        const refreshed = await tryRefreshSessionToken();
        if (refreshed) {
            return callBackend(route, payload, requiresToken, false, retryAttempt);
        }
        localStorage.removeItem(APP_CONFIG.sessionStorageKey);
        APP_STATE.sessionToken = null;
    }

    if (res.status === 429 && retryAttempt < 6) {
        const retryAfterSec = Number(res.headers.get('Retry-After') || 0);
        const waitMs = retryAfterSec > 0
            ? Math.min(20000, retryAfterSec * 1000)
            : Math.min(18000, 1200 * Math.pow(2, retryAttempt)) + Math.floor(Math.random() * 450);
        await new Promise(resolve => setTimeout(resolve, waitMs));
        return callBackend(route, payload, requiresToken, allowRetry, retryAttempt + 1);
    }

    if (!res.ok) {
        throw new Error('ERROR');
    }

    return res.json();
}

async function authorizeUser(username) {
    const msgEl = document.getElementById('gateMessage');
    try {
        msgEl.textContent = 'Verificando...';
        const cleanUser = String(username || '').trim();
        const data = await callBackend('auth', { username: cleanUser }, false, false);
        localStorage.setItem('mailgrid_session_user', cleanUser);
        localStorage.setItem('mailgrid_session_issued_at', String(Date.now()));
        msgEl.textContent = '';
        await enterWorkspace(data.token, true);
    } catch (err) {
        msgEl.textContent = 'ERROR';
    }
}

let scheduleCacheMemo = {
    signature: '',
    byOptions: new Map()
};

let loadAllRecordsSnapshotHash = '';

function buildScheduleCacheSignature(activeRaw, deletedRaw, campaigns, contacts, webhookEvents, categories) {
    const firstLastId = arr => {
        if (!Array.isArray(arr) || !arr.length) return '0';
        const a = arr[0];
        const b = arr[arr.length - 1];
        return `${String(a?._id || a?.originalScheduleId || '')}:${String(b?._id || b?.originalScheduleId || '')}`;
    };
    const campLogsLen = Array.isArray(APP_STATE.wixCampaignLogs) ? APP_STATE.wixCampaignLogs.length : 0;
    const delCampLen = Array.isArray(APP_STATE.deletedCampaigns) ? APP_STATE.deletedCampaigns.length : 0;
    const whLen = Array.isArray(webhookEvents) ? webhookEvents.length : 0;
    const contactsReady = Array.isArray(contacts) && contacts.length > 0 ? 1 : 0;
    return [
        activeRaw.length, firstLastId(activeRaw),
        deletedRaw.length, firstLastId(deletedRaw),
        campaigns.length, firstLastId(campaigns),
        contacts.length, contactsReady, firstLastId(contacts),
        whLen, firstLastId(Array.isArray(webhookEvents) ? webhookEvents : []),
        categories.length, firstLastId(categories),
        campLogsLen,
        delCampLen
    ].join('|');
}

function getSchedule(options = {}) {
    const opts = typeof options === 'string' ? { id: options } : (options || {});
    const targetId = String(opts.id || opts.scheduleId || '').trim();
    const includeDeleted = Boolean(opts.includeDeleted);
    const onlyDeleted = Boolean(opts.onlyDeleted);
    const skipActiveOverlap = Boolean(opts.skipActiveOverlap);
    const filters = opts.filters || {};

    const activeRaw = Array.isArray(APP_STATE.records?.schedules) ? APP_STATE.records.schedules : [];
    const deletedRaw = Array.isArray(APP_STATE.DeletedSchedules)
        ? APP_STATE.DeletedSchedules
        : (Array.isArray(APP_STATE.deletedSchedules) ? APP_STATE.deletedSchedules : []);
    const categories = APP_STATE.records?.categories || [];
    const contacts = APP_STATE.records?.contacts || [];
    const campaigns = APP_STATE.records?.campaigns || [];
    const rawWebhookEvents = APP_STATE.records?.webhookEvents || APP_STATE.webhookEvents || [];

    const sig = buildScheduleCacheSignature(
        activeRaw, deletedRaw, campaigns, contacts, rawWebhookEvents, categories
    );
    if (scheduleCacheMemo.signature !== sig) {
        scheduleCacheMemo = { signature: sig, byOptions: new Map() };
    }

    const optsKey = `${includeDeleted}|${onlyDeleted}|${skipActiveOverlap}|${filters.status || ''}|${filters.campaignId || ''}|${filters.rangeStart || ''}|${filters.rangeEnd || ''}`;
    let pool = scheduleCacheMemo.byOptions.get(optsKey);

    if (!pool) {
        const activeIds = new Set(
            activeRaw.map(s => String(s.originalScheduleId || s._id || '').trim()).filter(Boolean)
        );
        const statsBundle = (typeof buildGlobalAndScheduleStats === 'function' && !APP_STATE.__buildingScheduleCache)
            ? (() => {
                APP_STATE.__buildingScheduleCache = true;
                try {
                    return buildGlobalAndScheduleStats(
                        [...activeRaw, ...deletedRaw],
                        campaigns,
                        categories,
                        contacts,
                        rawWebhookEvents
                    );
                } finally {
                    APP_STATE.__buildingScheduleCache = false;
                }
            })()
            : { sentEntries: [] };

        const entryById = new Map(
            (statsBundle.sentEntries || []).map(e => [String(e.scheduleId || '').trim(), e])
        );

        const normalizeWithStats = (sch, isDeletedFlag) => {
            const keyId = String(sch.originalScheduleId || sch._id || '').trim();
            const statsEntry = entryById.get(keyId) || entryById.get(String(sch._id || '').trim()) || null;
            const rep = statsEntry ? statsEntry.recipientReport : null;
            const metrics = statsEntry ? statsEntry.metrics : null;
            const hasSentLogs = rep ? rep.sentCount > 0 : false;
            let frozenArch = null;
            if (isDeletedFlag && sch.archivedStats) {
                try {
                    frozenArch = typeof sch.archivedStats === 'string'
                        ? JSON.parse(sch.archivedStats)
                        : sch.archivedStats;
                } catch (_) {
                    frozenArch = null;
                }
            }
            const hasFrozen = isDeletedFlag && (
                sch.archivedSentCount !== undefined ||
                sch.archivedTotalAudience !== undefined ||
                (frozenArch && (frozenArch.sentCount !== undefined || frozenArch.total !== undefined))
            );
            const finalSent = hasFrozen
                ? Number(sch.archivedSentCount ?? frozenArch?.sentCount ?? (rep ? rep.sentCount : 0))
                : (rep ? rep.sentCount : (statsEntry ? 0 : (sch.stats?.sentCount ?? 0)));
            const finalTotal = hasFrozen
                ? Math.max(Number(sch.archivedTotalAudience ?? frozenArch?.total ?? (rep ? rep.total : 0)), finalSent)
                : (rep ? rep.total : (statsEntry ? 0 : (sch.stats?.total ?? 0)));
            const finalPending = hasFrozen
                ? Math.max(0, finalTotal - finalSent)
                : (rep ? rep.pendingCount : (statsEntry ? 0 : (sch.stats?.pendingCount ?? 0)));
            const finalPct = finalTotal > 0 ? Math.min(100, Math.round((finalSent / finalTotal) * 100)) : (rep?.pct ?? 0);
            const rawStatus = String(sch.status || '').toLowerCase();
            const wasSent = rawStatus === 'sent' || Boolean(sch.__wasSent) || hasSentLogs;

            const exportedStats = statsEntry
                ? {
                    total: finalTotal,
                    sentCount: finalSent,
                    pendingCount: finalPending,
                    pct: finalPct,
                    sentList: rep ? rep.sentList : [],
                    pendingList: rep ? rep.pendingList : [],
                    delivered: metrics ? metrics.delivered : 0,
                    opens: statsEntry.effectiveOpens ?? (metrics ? metrics.opens : 0),
                    uniqueOpens: metrics ? metrics.uniqueOpens : 0,
                    clicks: metrics ? metrics.clicks : 0,
                    softBounces: metrics ? metrics.softBounces : 0,
                    hardBounces: metrics ? metrics.hardBounces : 0,
                    blocked: metrics ? metrics.blocked : 0,
                    unsubscribes: metrics ? metrics.unsubscribes : 0,
                    spam: metrics ? metrics.spam : 0,
                    deliveryRate: statsEntry.deliveryRate || '0%',
                    openRate: statsEntry.openRate || '0%',
                    clickRate: statsEntry.clickRate || '0%',
                    ctor: statsEntry.ctor || '0%',
                    unsubRate: statsEntry.unsubRate || '0%',
                    spamRate: statsEntry.spamRate || '0%'
                }
                : (sch.stats || null);

            return {
                ...sch,
                _id: sch._id || sch.originalScheduleId || '',
                status: isDeletedFlag
                    ? (onlyDeleted ? 'eliminado' : (wasSent ? 'sent' : 'eliminado'))
                    : (sch.status || 'pending'),
                __isDeleted: isDeletedFlag,
                __wasSent: wasSent,
                stats: exportedStats,
                recipientReport: rep || sch.recipientReport || null
            };
        };

        const activeItems = onlyDeleted ? [] : activeRaw.map(sch => normalizeWithStats(sch, false));
        const deletedItems = (!includeDeleted && !onlyDeleted)
            ? []
            : deletedRaw
                .filter(sch => {
                    if (!skipActiveOverlap) return true;
                    const key = String(sch.originalScheduleId || sch._id || '').trim();
                    return !key || !activeIds.has(key);
                })
                .map(sch => normalizeWithStats(sch, true));

        pool = [...activeItems, ...deletedItems];
        if (filters.status) {
            const stFilter = String(filters.status).toLowerCase();
            pool = pool.filter(s => String(s.status || '').toLowerCase() === stFilter);
        }
        if (filters.campaignId) {
            const cId = String(filters.campaignId).trim();
            pool = pool.filter(s => String(s.campaignId || '').trim() === cId);
        }
        if (filters.rangeStart || filters.rangeEnd) {
            const startMs = filters.rangeStart ? new Date(filters.rangeStart).getTime() : -Infinity;
            const endMs = filters.rangeEnd ? new Date(filters.rangeEnd).getTime() : Infinity;
            pool = pool.filter(s => {
                const t = new Date(s.scheduledAt).getTime();
                return !Number.isNaN(t) && t >= startMs && t <= endMs;
            });
        }
        scheduleCacheMemo.byOptions.set(optsKey, pool);
    }

    if (targetId) {
        return pool.find(s =>
            String(s._id || '').trim() === targetId ||
            String(s.originalScheduleId || '').trim() === targetId
        ) || null;
    }

    return pool;
}

async function loadAllRecords(options = {}) {
    const activeSection = (window.APP_STATE || APP_STATE).activeSection || 'schedules';
    const includeContacts = options.includeContacts ?? true;
    const includeDiagnostics = options.includeDiagnostics ?? true;
    const baseModels = ['schedules', 'campaigns', 'categories'];
    if (includeContacts) baseModels.push('contacts');

    APP_STATE.__loadingAllRecords = true;
    try {
        await Promise.all(baseModels.map(key => syncRecord(key, 'list')));
        if (includeDiagnostics) {
            try {
                const [whRes, logsRes, delCampRes] = await Promise.all([
                    callBackend('api', { entity: 'webhookEvents', action: 'list', payload: {} }),
                    callBackend('api', { entity: 'schedules', action: 'getWixLogs', payload: { limit: 10000, all: true } }),
                    callBackend('api', { entity: 'campaigns', action: 'listDeleted', payload: {} }).catch(() => ({ items: [] }))
                ]);
                const payload = logsRes && logsRes.data && typeof logsRes.data === 'object' && !Array.isArray(logsRes.data)
                    ? logsRes.data
                    : (logsRes || {});
                const rawDeleted = Array.isArray(payload.deletedSchedules)
                    ? payload.deletedSchedules
                    : Array.isArray(payload.DeletedSchedules)
                        ? payload.DeletedSchedules
                        : [];
                const rawDeletedCampaigns = Array.isArray(delCampRes?.items)
                    ? delCampRes.items
                    : (Array.isArray(payload.deletedCampaigns) ? payload.deletedCampaigns : []);

                const whItems = Array.isArray(whRes.items) ? whRes.items : [];
                const logsItems = Array.isArray(payload.logs) ? payload.logs : [];
                const rawCampLogs = Array.isArray(payload.campaignLogs) ? payload.campaignLogs : [];

                const nextHash = computeContentHash(JSON.stringify({
                    sch: (APP_STATE.records.schedules || []).map(s => `${s._id}:${s.status}:${s.sentBatch}:${s.scheduledAt}`),
                    del: rawDeleted.map(s => `${s._id || s.originalScheduleId}:${s.deletedAt}`),
                    contactsLen: (APP_STATE.records.contacts || []).length,
                    whLen: whItems.length,
                    logsLen: logsItems.length,
                    campLogsLen: rawCampLogs.length
                }));

                APP_STATE.records.webhookEvents = whItems;
                APP_STATE.DeletedSchedules = rawDeleted;
                APP_STATE.deletedSchedules = rawDeleted;
                APP_STATE.records.deletedSchedules = rawDeleted;
                setDeletedCampaignsList(rawDeletedCampaigns);
                APP_STATE.wixLogs = logsItems;

                if (nextHash !== loadAllRecordsSnapshotHash || !Array.isArray(APP_STATE.wixCampaignLogs) || !APP_STATE.wixCampaignLogs.length) {
                    loadAllRecordsSnapshotHash = nextHash;
                    scheduleCacheMemo = { signature: '', byOptions: new Map() };
                    const schedulesPool = getSchedule({ includeDeleted: true });
                    APP_STATE.wixCampaignLogs = mergeSentCampaignLogs(
                        rawCampLogs,
                        schedulesPool,
                        APP_STATE.records.campaigns || [],
                        APP_STATE.records.webhookEvents || []
                    );
                    APP_STATE.records.sentCampaignLogs = APP_STATE.wixCampaignLogs;
                }
            } catch (err) {
                APP_STATE.records.webhookEvents = [];
                APP_STATE.DeletedSchedules = [];
                APP_STATE.deletedSchedules = [];
                APP_STATE.records.deletedSchedules = [];
                setDeletedCampaignsList([]);
            }
        }
        refreshSelectorOptions();
        renderScheduleCampaignPicker();
        renderScheduleSelectors();
        await loadQuotaLimitSettings();
        updateDailyQuotaFrontendUI();
        syncBatchLimitWithRemaining(true);
    } finally {
        APP_STATE.__loadingAllRecords = false;
    }
    scheduleCacheMemo = { signature: '', byOptions: new Map() };
    if (activeSection === 'schedules') renderWeeklyTimeline();
    if (activeSection === 'campaigns') renderBuilderCanvas();
    if (activeSection === 'stats') renderStatsSection();
}

function enhanceSidebarNavTiles() {
    const nav = document.querySelector('.top-rail .nav-strip');
    if (!nav) return;

    const meta = {
        schedules: { sub: 'Calendario y lotes', glow: 'rgba(16, 185, 129, 0.28)', fill: 'rgba(16, 185, 129, 0.09)', ring: 'rgba(52, 211, 153, 0.52)', iconColor: '#34d399' },
        campaigns: { sub: 'Constructor HTML', glow: 'rgba(245, 158, 11, 0.26)', fill: 'rgba(245, 158, 11, 0.08)', ring: 'rgba(251, 191, 36, 0.48)', iconColor: '#fbbf24' },
        contacts: { sub: 'Directorio y CSV', glow: 'rgba(132, 204, 22, 0.25)', fill: 'rgba(132, 204, 22, 0.08)', ring: 'rgba(163, 230, 53, 0.48)', iconColor: '#a3e635' },
        categories: { sub: 'Segmentos CMS', glow: 'rgba(14, 165, 233, 0.28)', fill: 'rgba(14, 165, 233, 0.09)', ring: 'rgba(56, 189, 248, 0.52)', iconColor: '#38bdf8' },
        stats: { sub: 'Métricas y envíos', glow: 'rgba(20, 184, 166, 0.26)', fill: 'rgba(20, 184, 166, 0.08)', ring: 'rgba(45, 212, 191, 0.5)', iconColor: '#2dd4bf' },
        wixlogs: { sub: 'Diagnóstico API', glow: 'rgba(168, 85, 247, 0.25)', fill: 'rgba(168, 85, 247, 0.08)', ring: 'rgba(192, 132, 252, 0.48)', iconColor: '#c084fc' }
    };

    if (!document.getElementById('mgSidebarTilesStyle')) {
        const style = document.createElement('style');
        style.id = 'mgSidebarTilesStyle';
        style.textContent = `
            .top-rail .rail-inner { display:flex; flex-direction:column; height:100%; min-height:0; gap:clamp(0.45rem, 1.1vh, 0.85rem); }
            .top-rail .brand-mark { flex:0 0 auto; position:relative; z-index:2; width:100%; min-height:clamp(36px, 5.5vh, 54px); padding-bottom:0.2rem; }
            .top-rail .brand-logo-wide { display:block; width:100%; height:auto; max-height:clamp(34px, 5.2vh, 52px); object-fit:contain; }
            .top-rail .nav-strip { display:grid; grid-template-rows:repeat(6, minmax(0, 1fr)); gap:clamp(0.32rem, 0.75vh, 0.55rem); flex:1 1 auto; min-height:0; margin-top:0; padding-top:0; }
            .top-rail .nav-pill { position:relative; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; gap:clamp(0.35rem, 0.9vh, 0.65rem); height:100%; min-height:0; width:100%; padding:clamp(0.55rem, 1.2vh, 0.95rem) clamp(0.7rem, 1.2vw, 1.05rem); border-radius:var(--radius-md); border:1px solid var(--border-strong); background:radial-gradient(circle at 86% 18%, var(--pill-glow), transparent 62%), linear-gradient(155deg, var(--pill-fill) 0%, rgba(12, 20, 31, 0.96) 58%, rgba(5, 8, 12, 0.99) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.07), var(--shadow-elevation); text-align:left; overflow:hidden; }
            .top-rail .nav-pill::after { content:""; position:absolute; inset:0; border-radius:inherit; background:linear-gradient(135deg, rgba(255,255,255,0.04) 0%, transparent 45%); pointer-events:none; }
            .top-rail .nav-pill i { font-size:clamp(1.45rem, 2.9vh, 2.05rem); color:var(--pill-icon); filter:drop-shadow(0 0 6px var(--pill-glow)); flex-shrink:0; }
            .top-rail .nav-pill .mg-pill-copy { min-width:0; width:100%; }
            .top-rail .nav-pill .mg-pill-title { font-family:var(--font-display); font-size:clamp(0.92rem, 1.65vh, 1.12rem); font-weight:700; color:var(--text-main); line-height:1.15; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
            .top-rail .nav-pill .mg-pill-sub { font-family:var(--font-mono); font-size:clamp(0.64rem, 1.12vh, 0.76rem); color:var(--text-muted); margin-top:0.14rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
            .top-rail .nav-pill:hover { border-color:var(--pill-ring); transform:translateY(-2px); box-shadow:inset 0 0 0 1px var(--pill-ring), 0 10px 22px -12px var(--pill-glow); }
            .top-rail .nav-pill.active { border-color:var(--pill-ring); background:radial-gradient(circle at 80% 20%, var(--pill-glow), transparent 70%), linear-gradient(155deg, var(--pill-fill) 0%, rgba(17, 29, 44, 0.96) 100%); box-shadow:inset 0 0 0 1px var(--pill-ring), var(--shadow-elevation); }
        `;
        document.head.appendChild(style);
    }

    nav.querySelectorAll('.nav-pill').forEach(btn => {
        const key = btn.dataset.section;
        const info = meta[key] || { sub: 'Sección', glow: 'rgba(16, 185, 129, 0.28)', fill: 'rgba(16, 185, 129, 0.09)', ring: 'rgba(52, 211, 153, 0.52)', iconColor: '#34d399' };
        const labelEl = btn.querySelector('span');
        const titleText = labelEl ? labelEl.textContent.trim() : key;
        btn.style.setProperty('--pill-glow', info.glow);
        btn.style.setProperty('--pill-fill', info.fill);
        btn.style.setProperty('--pill-ring', info.ring);
        btn.style.setProperty('--pill-icon', info.iconColor);
        if (!btn.querySelector('.mg-pill-copy')) {
            const icon = btn.querySelector('i');
            btn.innerHTML = '';
            if (icon) btn.appendChild(icon);
            const copy = document.createElement('div');
            copy.className = 'mg-pill-copy';
            copy.innerHTML = `<div class="mg-pill-title">${titleText}</div><div class="mg-pill-sub">${info.sub}</div>`;
            btn.appendChild(copy);
        }
    });
}

async function enterWorkspace(token, showToast = true) {
    APP_STATE.sessionToken = token;
    localStorage.setItem(APP_CONFIG.sessionStorageKey, token);
    if (!localStorage.getItem('mailgrid_session_issued_at')) {
        localStorage.setItem('mailgrid_session_issued_at', String(Date.now()));
    }
    document.getElementById('gateView').classList.add('hidden-view');
    document.getElementById('workspaceView').classList.remove('hidden-view');
    enhanceSidebarNavTiles();
    await loadAllRecords();
    if (showToast) notifyStatus('Sesión activa');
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

function getDeletedCampaignsList() {
    if (Array.isArray(APP_STATE.deletedCampaigns)) return APP_STATE.deletedCampaigns;
    if (Array.isArray(APP_STATE.deletedCampaigns)) return APP_STATE.deletedCampaigns;
    return [];
}

function setDeletedCampaignsList(list) {
    const clean = Array.isArray(list) ? list : [];
    APP_STATE.deletedCampaigns = clean;
    APP_STATE.deletedCampaigns = clean;
}

function resolveCampaignWithSnapshot(campaignId, fallbackTitle = '', fallbackSnapshot = null) {
    const idKey = String(campaignId || '').trim();
    const campaigns = APP_STATE.records.campaigns || [];
    if (idKey) {
        const direct = campaigns.find(c => String(c._id || '').trim() === idKey);
        if (direct) return { ...direct, __isDeletedCampaign: false };
    }

    const deletedList = getDeletedCampaignsList();
    if (idKey) {
        const delById = deletedList.find(
            c => String(c.originalCampaignId || c._id || '').trim() === idKey
        );
        if (delById) {
            return {
                ...delById,
                _id: delById.originalCampaignId || delById._id || idKey,
                __isDeletedCampaign: true
            };
        }
    }

    if (fallbackSnapshot && (fallbackSnapshot.htmlContent || fallbackSnapshot.title)) {
        return {
            _id: idKey || fallbackSnapshot._id || '',
            title: fallbackSnapshot.title || fallbackTitle || 'Campaña eliminada',
            color: fallbackSnapshot.color || '#94a3b8',
            company: fallbackSnapshot.company || 'grupo6',
            htmlContent: fallbackSnapshot.htmlContent || '',
            __isDeletedCampaign: true
        };
    }

    const cleanTitle = String(fallbackTitle || '').replace(/^\[PRUEBA\]\s*/i, '').trim().toLowerCase();
    if (cleanTitle) {
        const byTitle = campaigns.find(c => String(c.title || '').trim().toLowerCase() === cleanTitle);
        if (byTitle) return { ...byTitle, __isDeletedCampaign: false };
        const delByTitle = deletedList.find(c => String(c.title || '').trim().toLowerCase() === cleanTitle);
        if (delByTitle) return { ...delByTitle, __isDeletedCampaign: true };
    }

    return null;
}

async function fetchDeletedCampaignsFromBackend() {
    try {
        const res = await callBackend('api', {
            entity: 'campaigns',
            action: 'listDeleted',
            payload: {}
        });
        const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res?.deletedCampaigns) ? res.deletedCampaigns : []);
        setDeletedCampaignsList(items);
        return items;
    } catch (err) {
        return getDeletedCampaignsList();
    }
}

async function restoreDeletedCampaignItem(campaignItem) {
    const targetId = String(campaignItem?.originalCampaignId || campaignItem?._id || '').trim();
    if (!targetId && !campaignItem?.htmlContent) {
        notifyStatus('ERROR');
        return;
    }
    try {
        await callBackend('api', {
            entity: 'campaigns',
            action: 'restore',
            payload: {
                _id: campaignItem._id,
                originalCampaignId: targetId,
                item: campaignItem
            }
        });
        await Promise.all([
            syncRecord('campaigns', 'list'),
            fetchDeletedCampaignsFromBackend()
        ]);
        renderScheduleCampaignPicker();
        renderWeeklyTimeline();
        renderStatsSection();
        notifyStatus('Campaña restaurada');
    } catch (err) {
        notifyStatus('ERROR');
    }
}

async function syncRecord(modelName, operation, payload = {}) {
    const response = await callBackend('api', {
        entity: modelName,
        action: operation,
        payload
    });

    if (operation === 'list') {
        APP_STATE.records[modelName] = response.items || [];
        if (Array.isArray(response.deletedCampaigns)) {
            setDeletedCampaignsList(response.deletedCampaigns);
        }
        if (RECORD_MODELS[modelName] && RECORD_MODELS[modelName].listContainerId && RECORD_MODELS[modelName].countBadgeId) {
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
        if (modelName === 'schedules') {
            updateDailyQuotaFrontendUI();
            syncBatchLimitWithRemaining(false);
        }
        if (!APP_STATE.__loadingAllRecords) {
            renderStatsSection();
        }
        return response;
    }

    if (modelName === 'campaigns' && (operation === 'remove' || operation === 'delete')) {
        const deletedSnap = response?.deletedCampaign || response?.item || payload;
        if (deletedSnap && (deletedSnap.htmlContent || deletedSnap.title)) {
            const currentDeleted = getDeletedCampaignsList().slice();
            const snapId = String(deletedSnap.originalCampaignId || deletedSnap._id || '').trim();
            const filtered = currentDeleted.filter(
                d => String(d.originalCampaignId || d._id || '').trim() !== snapId
            );
            filtered.unshift({
                ...deletedSnap,
                originalCampaignId: snapId || deletedSnap._id,
                deletedAt: deletedSnap.deletedAt || new Date().toISOString()
            });
            setDeletedCampaignsList(filtered);
        }
    }

    await syncRecord(modelName, 'list');
    if (modelName === 'campaigns') {
        await fetchDeletedCampaignsFromBackend();
    }
    if (modelName === 'categories' || modelName === 'contacts') {
        await syncRecord('contacts', 'list');
        await syncRecord('categories', 'list');
    }
    refreshSelectorOptions();
    renderStatsSection();
    notifyStatus(`${modelName} actualizado`);
    return response;
}


function normalizeEmail(str) {
    return String(str || '').trim().toLowerCase();
}

function isValidEmail(str) {
    const val = normalizeEmail(str);
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
}

function collectFormValues(modelName) {
    const model = RECORD_MODELS[modelName];
    const data = {};

    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        if (modelName === 'contacts' && field === 'categoryId') {
            data.categoryId = String(el.value || '').trim();
            continue;
        }
        if (el.value !== '') {
            data[field] = el.value;
        }
    }

    if (modelName === 'categories' && !data.color) {
        data.color = '#5aa9d6';
    }

    if (modelName === 'campaigns') {
        if (!data.color) data.color = '#34d399';
        data.company = document.getElementById('campaignCompanyInput')?.value || 'grupo6';
        data.htmlContent = buildCampaignHtmlForSave('{{contactId}}');
    }

    if (modelName === 'contacts') {
        data.email = normalizeEmail(data.email);
        data.active = true;
        data.status = data.status || 'active';
        const cleanCat = String(data.categoryId || '').trim();
        data.categoryId = cleanCat;
        data.category_id = cleanCat;
        data.categoriaId = cleanCat;
        data.category = cleanCat;
        data.categoryIds = cleanCat ? [cleanCat] : [];
        const rawTags = document.getElementById('contactTagsInput')?.value || '';
        data.tags = Array.from(
            new Set(
                String(rawTags)
                    .split(',')
                    .map(t => t.trim().toLowerCase())
                    .filter(Boolean)
            )
        );
        data.notes = String(document.getElementById('contactNotesInput')?.value || '').trim();
    }

    if (modelName === 'schedules') {
        const dailyLimit = Number(document.getElementById('globalDailyLimitInput')?.value ?? APP_STATE.dailyEmailLimit ?? 300);
        const cleanDaily = Number.isFinite(dailyLimit) && dailyLimit >= 0 ? Math.floor(dailyLimit) : 300;
        const rawBatch = Number(document.getElementById('scheduleBatchLimitInput')?.value);
        data.batchLimit = Number.isFinite(rawBatch) && rawBatch > 0 ? Math.floor(rawBatch) : cleanDaily;
        data.autoNextDay = true;
    }

    return data;
}

function fillEntityForm(modelName, item) {
    if ((modelName === 'campaigns' || modelName === 'schedules') && typeof populateFormValues === 'function') {
        populateFormValues(modelName, item);
        return;
    }

    const model = RECORD_MODELS[modelName];
    if (!model || !model.formIds || !item) return;

    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        el.value = item[field] !== undefined && item[field] !== null ? String(item[field]) : '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (modelName === 'categories') {
        refreshAllColorPresets();
        document.getElementById('categoryNameInput')?.focus();
    }
}

function clearEntityForm(modelName) {
    if (modelName === 'schedules' && typeof resetFormValues === 'function') {
        resetFormValues(modelName);
        return;
    }

    const model = RECORD_MODELS[modelName];
    if (!model || !model.formIds) return;

    for (const [field, elId] of Object.entries(model.formIds)) {
        const el = document.getElementById(elId);
        if (!el) continue;
        el.value = modelName === 'categories' && field === 'color' ? '#5aa9d6' : '';
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (modelName === 'categories') {
        refreshAllColorPresets();
    }
}

async function batchBlockSelectedContacts() {
    const ids = Array.from(APP_STATE.selectedIds.contacts);
    if (!ids.length) return;

    const dialogResult = await showAppDialog({
        variant: 'warning',
        title: 'Bloquear contactos',
        message: `¿Bloquear ${ids.length} contacto(s) seleccionados?`,
        confirmLabel: 'Sí, bloquear',
        cancelLabel: 'Cancelar'
    });
    if (dialogResult !== 'ok') return;

    const targets = getSelectedContactsScope(ids);

    await runBatchWithProgress({
        title: 'BLOQUEANDO',
        items: targets,
        concurrency: 8,
        getLabel: contact => contact.email || contact.name || contact._id,
        worker: contact => moveToBlockedButtonClick(contact, 'blocked')
    });

    APP_STATE.selectedIds.contacts.clear();
    await syncRecord('contacts', 'list');
    await syncRecord('categories', 'list');
    notifyStatus('Contactos bloqueados en lote');
}

function updateSelectionCounters() {
    const count = APP_STATE.selectedIds.contacts.size;
    document.getElementById('selectedCategoriesCount').textContent = `${APP_STATE.selectedIds.categories.size} sel`;
    document.getElementById('selectedContactsCount').textContent = `${count} seleccionados`;

    const batchDock = document.querySelector('.subscribers-batch-dock') || document.getElementById('contactsBatchBar');
    if (batchDock) {
        batchDock.classList.toggle('hidden-view', count === 0);

        const controlsContainer = document.getElementById('contactsBatchControls') || batchDock.querySelector('.batch-dock-right') || batchDock;
        const deleteBtn = document.getElementById('batchDeleteContactsButton');
        const clearBtn = document.getElementById('clearContactsSelectionButton');

        let blockBtn = document.getElementById('batchBlockContactsButton');
        if (!blockBtn) {
            blockBtn = document.createElement('button');
            blockBtn.type = 'button';
            blockBtn.id = 'batchBlockContactsButton';
            blockBtn.innerHTML = '<i class="fa-solid fa-user-lock"></i><span>Bloquear</span>';
            blockBtn.addEventListener('click', batchBlockSelectedContacts);
        }

        blockBtn.className = 'btn-teal btn-sm subscribers-dock-block-btn';
        blockBtn.removeAttribute('style');

        if (deleteBtn && deleteBtn.parentElement === controlsContainer) {
            deleteBtn.insertAdjacentElement('afterend', blockBtn);
        } else if (clearBtn && clearBtn.parentElement === controlsContainer) {
            controlsContainer.insertBefore(blockBtn, clearBtn);
        } else {
            controlsContainer.appendChild(blockBtn);
        }
    }
}

function applySelectionState(entity, id, forceMode = null) {
    if (entity === 'categories' && String(id || '').trim() === BLOCKED_CATEGORY_ID) return;
    const set = APP_STATE.selectedIds[entity];
    if (!id) return;
    const mode = forceMode || (set.has(id) ? 'remove' : 'add');
    if (mode === 'add') set.add(id);
    else set.delete(id);

    const container = document.getElementById(RECORD_MODELS[entity].listContainerId);
    const card = container?.querySelector(`[data-id="${id}"]`);
    if (card) {
        const selected = set.has(id);
        card.classList.toggle('is-selected', selected);
        card.setAttribute('aria-selected', String(selected));
        const checkBtn = card.querySelector('.tile-select-check');
        if (checkBtn) {
            checkBtn.setAttribute('aria-pressed', String(selected));
            checkBtn.innerHTML = selected
                ? '<i class="fa-solid fa-square-check"></i>'
                : '<i class="fa-regular fa-square"></i>';
        }
    }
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
    const isBlocked = isContactInBlockedCategory(item);
    const isPaused = item.active === false;
    const rawStatus = String(item.status || (isPaused ? 'paused' : 'active')).toLowerCase();
    const st = isBlocked ? 'blocked' : (isPaused ? 'paused' : rawStatus);
    const badge = isBlocked ? 'blocked' : (isPaused ? 'paused' : st);
    const statusColors = {
        active: '#34d399',
        paused: '#94a3b8',
        blocked: '#ff1e1e',
        bounced: '#f59e0b',
        unsubscribed: '#ef4444',
        invalid: '#f43f5e',
        spam: '#a855f7'
    };
    return {
        accent: isBlocked ? '#ff1e1e' : ((cat && cat.color) || '#5aa9d6'),
        title: item.email || '',
        meta: `${item.name || 'Sin nombre'} | ${isBlocked ? 'Bloqueados' : (cat ? cat.name : 'Sin categoría')}`,
        badge,
        status: st,
        statusColor: statusColors[st] || '#5aa9d6',
        isPaused,
        isBlocked
    };
}

function openCategoryInContactsButtonClick(category) {
    if (!category) return;
    const isBlocked = String(category._id || '').trim() === BLOCKED_CATEGORY_ID || isBlockedCategory(category);
    const targetFilter = isBlocked ? BLOCKED_CATEGORY_ID : String(category._id || '');

    APP_STATE.showBlockedContacts = isBlocked;
    APP_STATE.selectedFilterCategory = targetFilter;
    APP_STATE.contactsPage = 1;

    const filterSel = document.getElementById('filterCategorySelect');
    if (filterSel) {
        filterSel.value = targetFilter;
        syncCustomDropdownFromSelect(filterSel);
    }

    switchSectionView('contacts');
    syncBlockedContactsButtonState();
    renderRecordList('contacts');
}

function renderRecordList(modelName) {
    const model = RECORD_MODELS[modelName];
    if (!model || !model.listContainerId) return;
    const listEl = document.getElementById(model.listContainerId);
    const badgeEl = model.countBadgeId ? document.getElementById(model.countBadgeId) : null;
    if (!listEl) return;

    let items = APP_STATE.records[modelName] || [];
    let visibleIds = [];

    if (modelName === 'contacts') {
        ensureBlockedContactsButton();
        const nameInput = document.getElementById(RECORD_MODELS.contacts.formIds.name);
        if (nameInput && !document.getElementById('contactTagsInput')) {
            const tagsGroup = document.createElement('div');
            tagsGroup.className = 'field-group';
            tagsGroup.innerHTML = `<label for="contactTagsInput">Etiquetas</label><input type="text" id="contactTagsInput" class="grid-input" placeholder="vip, cliente, tijuana">`;
            nameInput.parentElement.insertAdjacentElement('afterend', tagsGroup);
        }
        if (nameInput && !document.getElementById('contactNotesInput')) {
            const notesGroup = document.createElement('div');
            notesGroup.className = 'field-group';
            notesGroup.innerHTML = `<label for="contactNotesInput">Notas</label><input type="text" id="contactNotesInput" class="grid-input" placeholder="Notas internas del contacto">`;
            (document.getElementById('contactTagsInput')?.parentElement || nameInput.parentElement).insertAdjacentElement('afterend', notesGroup);
        }

        const tagFilterSel = document.getElementById('filterContactTagSelect');
        if (tagFilterSel) {
            const allTags = Array.from(
                new Set(
                    (APP_STATE.records.contacts || []).flatMap(c =>
                        Array.isArray(c.tags)
                            ? c.tags.map(t => String(t || '').trim().toLowerCase()).filter(Boolean)
                            : []
                    )
                )
            ).sort();
            tagFilterSel.innerHTML = `<option value="">Todas las etiquetas</option>` +
                allTags.map(t => `<option value="${t}">${t}</option>`).join('');
            tagFilterSel.value = APP_STATE.selectedContactTag || '';
        }

        const filteredItems = getFilteredSortedContacts();
        const pageMeta = getPaginatedContacts(filteredItems);
        items = pageMeta.pageItems;
        visibleIds = items.map(c => c._id);
        if (badgeEl) badgeEl.textContent = `${pageMeta.total} total`;
        renderContactsPaginationBar(pageMeta);
    } else if (badgeEl) {
        badgeEl.textContent = String(items.length);
    }

    if (APP_STATE.viewMode[modelName]) {
        listEl.classList.toggle('grid-cards', APP_STATE.viewMode[modelName] === 'grid');
        listEl.classList.toggle('stack-list', APP_STATE.viewMode[modelName] === 'list');
    }

    listEl.setAttribute('role', 'listbox');
    listEl.setAttribute('aria-multiselectable', 'true');
    listEl.innerHTML = '';

    if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'contacts-empty-state';
        empty.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i><span>Sin resultados con los filtros actuales</span>`;
        listEl.appendChild(empty);
        if (modelName === 'contacts' || modelName === 'categories') updateSelectionCounters();
        return;
    }

    items.forEach(item => {
        const isLockedBlockedCategory = modelName === 'categories' && (String(item._id || '').trim() === BLOCKED_CATEGORY_ID || isBlockedCategory(item));
        if (isLockedBlockedCategory) APP_STATE.selectedIds.categories.delete(item._id);
        const infoData = buildTileContent(modelName, item);
        const isSelected = Boolean(APP_STATE.selectedIds[modelName]?.has(item._id));
        const card = document.createElement('div');
        card.className = 'rich-tile';
        card.dataset.id = item._id;
        card.style.setProperty('--accent-color', infoData.accent);
        card.setAttribute('role', 'option');
        card.setAttribute('aria-selected', String(isSelected));
        card.setAttribute('tabindex', '0');

        if (modelName === 'campaigns') {
            card.style.position = 'relative';
            card.style.overflow = 'hidden';
            const backdropHtml = buildCampaignBackdropHtml(item, infoData.accent);
            if (backdropHtml) {
                card.insertAdjacentHTML('afterbegin', backdropHtml);
            }
        }

        if (modelName === 'contacts' && item.notes) {
            card.title = String(item.notes);
        }

        if (modelName === 'contacts' && infoData.isBlocked) {
            card.classList.add('is-blocked');
            card.style.borderColor = '#ff1e1e';
            card.style.background = 'linear-gradient(155deg, rgba(255, 30, 30, 0.24) 0%, rgba(42, 6, 10, 0.96) 100%)';
            card.style.boxShadow = 'inset 0 0 0 1px rgba(255, 30, 30, 0.65)';
        } else if (modelName === 'contacts' && item.active === false) {
            card.classList.add('is-paused');
            card.style.filter = 'grayscale(100%)';
            card.style.opacity = '0.78';
        }

        if (isSelected) {
            card.classList.add('is-selected');
        }

        const topRow = document.createElement('div');
        topRow.className = 'rich-tile-top';

        if ((modelName === 'contacts' || modelName === 'categories') && !isLockedBlockedCategory) {
            const checkBtn = document.createElement('button');
            checkBtn.type = 'button';
            checkBtn.className = 'tile-select-check';
            checkBtn.setAttribute('aria-label', `Seleccionar ${infoData.title}`);
            checkBtn.setAttribute('aria-pressed', String(isSelected));
            checkBtn.innerHTML = isSelected
                ? '<i class="fa-solid fa-square-check"></i>'
                : '<i class="fa-regular fa-square"></i>';
            checkBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                if (modelName === 'contacts' && ev.shiftKey && APP_STATE.lastSelectedContactId) {
                    selectContactRange(visibleIds, APP_STATE.lastSelectedContactId, item._id, 'add');
                } else {
                    applySelectionState(modelName, item._id);
                }
                if (modelName === 'contacts') APP_STATE.lastSelectedContactId = item._id;
            });
            topRow.appendChild(checkBtn);
        }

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

        if (modelName === 'contacts') {
            if (item.notes) {
                const noteDiv = document.createElement('div');
                noteDiv.className = 'rich-tile-meta';
                noteDiv.textContent = `Nota: ${item.notes}`;
                bodyWrap.appendChild(noteDiv);
            }
            if (Array.isArray(item.tags) && item.tags.length) {
                const cleanTags = Array.from(
                    new Set(item.tags.map(t => String(t || '').trim().toLowerCase()).filter(Boolean))
                );
                if (cleanTags.length) {
                    const tagsRow = document.createElement('div');
                    tagsRow.className = 'contact-tags-row';
                    cleanTags.slice(0, 3).forEach(t => {
                        const chip = document.createElement('span');
                        chip.className = 'mono-tag';
                        chip.textContent = t;
                        tagsRow.appendChild(chip);
                    });
                    if (cleanTags.length > 3) {
                        const extra = document.createElement('span');
                        extra.className = 'mono-tag';
                        extra.textContent = `+${cleanTags.length - 3}`;
                        tagsRow.appendChild(extra);
                    }
                    bodyWrap.appendChild(tagsRow);
                }
            }
        }

        const footer = document.createElement('div');
        footer.className = 'rich-tile-footer';

        const tag = document.createElement('span');
        tag.className = 'mono-tag';
        tag.textContent = infoData.badge;
        if (infoData.statusColor) {
            tag.style.borderColor = infoData.statusColor;
            tag.style.color = infoData.statusColor;
        }

        const actions = document.createElement('div');
        actions.className = 'rich-tile-actions';

        if (modelName === 'contacts') {
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'btn-danger-sm';
            copyBtn.title = 'Copiar correo';
            copyBtn.setAttribute('aria-label', `Copiar correo de ${infoData.title}`);
            copyBtn.innerHTML = '<i class="fa-solid fa-copy"></i>';
            copyBtn.addEventListener('click', async ev => {
                ev.stopPropagation();
                const emailText = String(item.email || '').trim();
                if (!emailText) return;
                try {
                    if (navigator.clipboard?.writeText) {
                        await navigator.clipboard.writeText(emailText);
                    } else {
                        const tmp = document.createElement('textarea');
                        tmp.value = emailText;
                        tmp.style.position = 'fixed';
                        tmp.style.opacity = '0';
                        document.body.appendChild(tmp);
                        tmp.select();
                        document.execCommand('copy');
                        tmp.remove();
                    }
                    notifyStatus('Correo copiado');
                } catch (_) {
                    notifyStatus('ERROR');
                }
            });
            actions.appendChild(copyBtn);

            const isActive = item.active !== false;
            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'btn-danger-sm';
            toggleBtn.title = isActive ? 'Pausar contacto' : 'Activar contacto';
            toggleBtn.setAttribute('aria-label', isActive ? 'Pausar contacto' : 'Activar contacto');
            toggleBtn.innerHTML = isActive ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
            toggleBtn.addEventListener('click', async ev => {
                ev.stopPropagation();
                const nextActive = !isActive;
                await syncRecord('contacts', 'save', {
                    ...item,
                    _id: item._id,
                    active: nextActive,
                    status: nextActive ? 'active' : 'paused'
                });
            });
            actions.appendChild(toggleBtn);

            if (infoData.isBlocked) {
                const unblockBtn = document.createElement('button');
                unblockBtn.type = 'button';
                unblockBtn.className = 'btn-danger-sm';
                unblockBtn.title = 'Quitar de bloqueados';
                unblockBtn.setAttribute('aria-label', 'Quitar de bloqueados');
                unblockBtn.innerHTML = '<i class="fa-solid fa-unlock"></i>';
                unblockBtn.addEventListener('click', async ev => {
                    ev.stopPropagation();
                    await unblockContactsToUncategorized([item]);
                });
                actions.appendChild(unblockBtn);
            } else {
                const blockBtn = document.createElement('button');
                blockBtn.type = 'button';
                blockBtn.className = 'btn-danger-sm';
                blockBtn.title = 'Bloquear contacto';
                blockBtn.setAttribute('aria-label', 'Bloquear contacto');
                blockBtn.innerHTML = '<i class="fa-solid fa-ban"></i>';
                blockBtn.addEventListener('click', async ev => {
                    ev.stopPropagation();
                    await moveToBlockedButtonClick(item, 'blocked');
                    await syncRecord('contacts', 'list');
                    await syncRecord('categories', 'list');
                    notifyStatus('Contacto bloqueado');
                });
                actions.appendChild(blockBtn);
            }
        }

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

        if (modelName === 'categories') {
            const contactsBtn = document.createElement('button');
            contactsBtn.type = 'button';
            contactsBtn.className = 'btn-danger-sm';
            contactsBtn.title = `Ver contactos de ${infoData.title}`;
            contactsBtn.setAttribute('aria-label', `Ver contactos de ${infoData.title}`);
            contactsBtn.innerHTML = '<i class="fa-solid fa-users"></i>';
            contactsBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                openCategoryInContactsButtonClick(item);
            });
            actions.appendChild(contactsBtn);
        }

        if (!isLockedBlockedCategory) {
            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'btn-danger-sm';
            editBtn.setAttribute('aria-label', `Editar ${infoData.title}`);
            editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            editBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                editRecordClick(modelName, item);
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-danger-sm';
            delBtn.setAttribute('aria-label', `Eliminar ${infoData.title}`);
            delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
            delBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                deleteRecordClick(modelName, item._id);
            });

            actions.appendChild(editBtn);
            actions.appendChild(delBtn);
        }

        footer.appendChild(tag);
        footer.appendChild(actions);

        if (modelName === 'campaigns') {
            bodyWrap.style.position = 'relative';
            bodyWrap.style.zIndex = '1';
            footer.style.position = 'relative';
            footer.style.zIndex = '1';
            card.addEventListener('click', ev => {
                if (ev.target.closest('button')) return;
                editRecordClick('campaigns', item);
            });
        }

        if ((modelName === 'contacts' || modelName === 'categories') && !isLockedBlockedCategory) {
            card.addEventListener('keydown', ev => {
                if (ev.key === ' ' || ev.key === 'Enter') {
                    if (ev.target.closest('button')) return;
                    ev.preventDefault();
                    applySelectionState(modelName, item._id);
                    if (modelName === 'contacts') APP_STATE.lastSelectedContactId = item._id;
                }
            });

            card.addEventListener('mousedown', ev => {
                if (ev.button !== 0 || ev.target.closest('button')) return;
                if (modelName === 'contacts' && ev.shiftKey && APP_STATE.lastSelectedContactId) {
                    selectContactRange(visibleIds, APP_STATE.lastSelectedContactId, item._id, 'add');
                    APP_STATE.lastSelectedContactId = item._id;
                    return;
                }
                const willAdd = !APP_STATE.selectedIds[modelName].has(item._id);
                APP_STATE.dragSelect = {
                    active: true,
                    targetKind: modelName,
                    mode: willAdd ? 'add' : 'remove'
                };
                applySelectionState(modelName, item._id, APP_STATE.dragSelect.mode);
                if (modelName === 'contacts') APP_STATE.lastSelectedContactId = item._id;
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
    const categories = getVisibleCategories();
    const catOptions = `<option value="">-- Sin categoría --</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');

    const contactCatSel = document.getElementById('contactCategorySelect');
    if (contactCatSel) {
        const prevContactCat = contactCatSel.value;
        contactCatSel.innerHTML = catOptions;
        if (prevContactCat) contactCatSel.value = prevContactCat;
        syncCustomDropdownFromSelect(contactCatSel);
    }

    const batchCatSel = document.getElementById('batchCategorySelect');
    if (batchCatSel) {
        const prevBatchCat = batchCatSel.value;
        batchCatSel.innerHTML = categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
        if (prevBatchCat) batchCatSel.value = prevBatchCat;
        syncCustomDropdownFromSelect(batchCatSel);
    }

    const filterCatSel = document.getElementById('filterCategorySelect');
    if (filterCatSel) {
        filterCatSel.innerHTML = `<option value="">Todas las categorías</option><option value="__none__">Sin categoría</option>` + categories.map(c => `<option value="${c._id}">${c.name}</option>`).join('');
        filterCatSel.value = APP_STATE.selectedFilterCategory;
        syncCustomDropdownFromSelect(filterCatSel);
    }

    const logLevelSel = document.getElementById('wixLogLevelFilter');
    if (logLevelSel) {
        logLevelSel.value = APP_STATE.wixLogLevelFilter;
        syncCustomDropdownFromSelect(logLevelSel);
    }

    renderScheduleCampaignPicker();
    renderScheduleSelectors();
}

function syncSectionFromUrl() {
    const state = window.APP_STATE || APP_STATE;
    const validSections = new Set(['schedules', 'campaigns', 'categories', 'contacts', 'stats', 'wixlogs']);
    const rawHash = String(window.location.hash || '').replace(/^#\/?/, '').split(/[?#]/)[0].toLowerCase();
    if (validSections.has(rawHash)) {
        state.activeSection = rawHash;
    }
    return state.activeSection;
}

function initSectionRouting() {
    if (renderUnsubscribeViewIfNeeded()) {
        window.addEventListener('hashchange', () => {
            renderUnsubscribeViewIfNeeded();
        });
        return;
    }
    syncSectionFromUrl();
    window.addEventListener('hashchange', () => {
        if (renderUnsubscribeViewIfNeeded()) return;
        const target = syncSectionFromUrl();
        switchSectionView(target, false);
    });
}

const APP_DIALOG_PRESETS = {
    info: {
        borderColor: '#38bdf8',
        badgeColor: '#38bdf8',
        icon: 'fa-circle-info',
        title: 'Información',
        confirmLabel: 'OK',
        cancelLabel: 'Cancelar'
    },
    success: {
        borderColor: '#34d399',
        badgeColor: '#34d399',
        icon: 'fa-circle-check',
        title: 'Listo',
        confirmLabel: 'OK',
        cancelLabel: 'Cancelar'
    },
    warning: {
        borderColor: '#f59e0b',
        badgeColor: '#fbbf24',
        icon: 'fa-triangle-exclamation',
        title: 'Advertencia',
        confirmLabel: 'Sí',
        cancelLabel: 'Cancelar'
    },
    error: {
        borderColor: '#f43f5e',
        badgeColor: '#fb7185',
        icon: 'fa-circle-xmark',
        title: 'Error',
        confirmLabel: 'OK',
        cancelLabel: 'Cerrar'
    },
    delete: {
        borderColor: '#ef4444',
        badgeColor: '#f87171',
        icon: 'fa-trash',
        title: 'Confirmar eliminación',
        confirmLabel: 'Sí, borrar',
        cancelLabel: 'Cancelar'
    }
};

function showAppDialog(options = {}) {
    const existing = document.getElementById('mgAppDialogOverlay');
    if (existing) existing.remove();

    const variantKey = String(options.variant || 'info').toLowerCase();
    const preset = APP_DIALOG_PRESETS[variantKey] || APP_DIALOG_PRESETS.info;
    const borderColor = options.borderColor || preset.borderColor;
    const badgeColor = options.badgeColor || preset.badgeColor;
    const title = options.title || preset.title;
    const message = options.message || options.text || '';
    const iconClass = options.icon || preset.icon;
    const zIndex = Number(options.zIndex) || 2147483647;
    const hasInput = Boolean(options.input);

    const actions = Array.isArray(options.actions) && options.actions.length
        ? options.actions
        : [
            { id: 'cancel', label: options.cancelLabel || preset.cancelLabel || 'Cancelar', value: 'cancel', variant: 'teal' },
            { id: 'ok', label: options.confirmLabel || preset.confirmLabel || 'OK', value: 'ok', variant: 'gold' }
        ];

    return new Promise(resolve => {
        let settled = false;
        const finish = result => {
            if (settled) return;
            settled = true;
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
            resolve(result);
        };

        const overlay = document.createElement('div');
        overlay.id = 'mgAppDialogOverlay';
        overlay.style.cssText = `position:fixed;inset:0;background:rgba(5,8,12,0.78);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:${zIndex};padding:1rem;`;

        const box = document.createElement('div');
        box.className = 'grid-panel panel-pad';
        box.style.cssText = `width:100%;max-width:${Number(options.maxWidth) || 440}px;border:1.5px solid ${borderColor};box-shadow:0 0 0 1px ${borderColor}33,0 20px 44px rgba(0,0,0,0.65);`;

        const bar = document.createElement('div');
        bar.className = 'panel-bar';
        bar.style.borderBottomColor = `${borderColor}55`;

        const badge = document.createElement('span');
        badge.className = 'badge-gold';
        badge.style.color = badgeColor;
        badge.innerHTML = `<i class="fa-solid ${iconClass}" style="margin-right:0.4rem;"></i>${title}`;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn-danger-sm';
        closeBtn.setAttribute('aria-label', 'Cerrar');
        closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        closeBtn.addEventListener('click', () => finish(hasInput ? { action: 'close', value: '' } : 'close'));

        bar.appendChild(badge);
        bar.appendChild(closeBtn);
        box.appendChild(bar);

        const body = document.createElement('div');
        body.style.cssText = 'display:flex;flex-direction:column;gap:1rem;';

        if (message) {
            const textEl = document.createElement('p');
            textEl.className = 'muted-copy';
            textEl.style.cssText = 'color:var(--text-main);font-size:0.9rem;margin:0;white-space:pre-line;';
            textEl.textContent = message;
            body.appendChild(textEl);
        }

        let inputEl = null;
        if (hasInput) {
            const inputCfg = typeof options.input === 'object' ? options.input : {};
            const group = document.createElement('div');
            group.className = 'field-group';
            if (inputCfg.label) {
                const lbl = document.createElement('label');
                lbl.textContent = inputCfg.label;
                group.appendChild(lbl);
            }
            inputEl = document.createElement('input');
            inputEl.type = inputCfg.type || 'text';
            inputEl.className = 'grid-input';
            inputEl.value = inputCfg.value !== undefined ? String(inputCfg.value) : '';
            inputEl.placeholder = inputCfg.placeholder || '';
            inputEl.addEventListener('keydown', ev => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    finish({ action: 'ok', value: inputEl.value });
                }
            });
            group.appendChild(inputEl);
            body.appendChild(group);
        }

        const footer = document.createElement('div');
        footer.className = 'action-row';
        footer.style.justifyContent = 'flex-end';

        actions.forEach(act => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = act.variant === 'gold' ? 'btn-gold btn-sm' : 'btn-teal btn-sm';
            if (act.borderColor) btn.style.borderColor = act.borderColor;
            btn.textContent = act.label;
            btn.addEventListener('click', () => {
                const val = act.value !== undefined ? act.value : act.id;
                if (hasInput) {
                    finish({ action: val, value: inputEl ? inputEl.value : '' });
                } else {
                    finish(val);
                }
            });
            footer.appendChild(btn);
        });

        body.appendChild(footer);
        box.appendChild(body);
        overlay.appendChild(box);

        overlay.addEventListener('click', ev => {
            if (ev.target === overlay) finish(hasInput ? { action: 'close', value: '' } : 'close');
        });

        const onKeyDown = ev => {
            if (ev.key === 'Escape') finish(hasInput ? { action: 'close', value: '' } : 'close');
        };
        document.addEventListener('keydown', onKeyDown);

        document.body.appendChild(overlay);
        if (inputEl) {
            requestAnimationFrame(() => {
                inputEl.focus();
                inputEl.select();
            });
        }
    });
}

function switchSectionView(sectionName, updateUrl = true) {
    APP_STATE.activeSection = sectionName;
    if (updateUrl) {
        const nextHash = sectionName === 'schedules' ? '' : `#/${sectionName}`;
        if (window.location.hash !== nextHash) {
            window.location.hash = nextHash;
        }
    }
    document.querySelectorAll('.nav-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.section === sectionName);
    });
    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.toggle('active-panel', panel.id === `section-${sectionName}`);
    });

    const dock = document.getElementById('mgPinnedEditorDock');
    if (dock) {
        dock.style.display = sectionName === 'campaigns' ? '' : 'none';
    }
    if (sectionName === 'campaigns' && typeof setupPinnedBuilderLayout === 'function') {
        setupPinnedBuilderLayout();
        requestAnimationFrame(() => {
            setupPinnedBuilderLayout();
            renderBuilderCanvas();
            window.dispatchEvent(new Event('resize'));
        });
    }

    if (sectionName === 'schedules') {
        renderWeeklyTimeline();
    } else if (sectionName === 'contacts') {
        if (!Array.isArray(APP_STATE.records.contacts) || !APP_STATE.records.contacts.length) {
            syncRecord('contacts', 'list');
        } else {
            scheduleContactsRefresh(0);
        }
    } else if (sectionName === 'stats') {
        if (!Array.isArray(APP_STATE.records.webhookEvents)) {
            loadAllRecords({ includeDiagnostics: true });
        } else {
            renderStatsSection();
        }
    } else if (sectionName === 'wixlogs') {
        ensureWixCampaignLogsSection();
        fetchWixLogs(false);
    }
}

function verifyButtonClick() {
    const user = document.getElementById('gateUserInput').value.trim();
    if (user) authorizeUser(user);
}

function signOutButtonClick() {
    localStorage.removeItem(APP_CONFIG.sessionStorageKey);
    localStorage.removeItem('mailgrid_session_user');
    localStorage.removeItem('mailgrid_session_issued_at');
    APP_STATE.sessionToken = null;
    location.reload();
}

function positionSingleContactDupDropdown(wrap, menu) {
    if (!wrap || !menu) return;
    const rect = wrap.getBoundingClientRect();
    menu.style.position = 'fixed';
    menu.style.top = `${Math.round(rect.bottom + 4)}px`;
    menu.style.left = `${Math.round(rect.left)}px`;
    menu.style.width = `${Math.round(rect.width)}px`;
    menu.style.right = 'auto';
    menu.style.bottom = 'auto';
    menu.style.zIndex = '2147483647';
}

function openSingleContactDuplicateModal(values, existingContact) {
    const singleForm = document.getElementById('saveContactButton')?.closest('.grid-panel');
    const subscribersPanel = document.querySelector('.grid-panel.panel-pad.subscribers-panel.contacts-subscribers-full')
        || document.getElementById('contactsListContainer')?.closest('.grid-panel');
    const topSplit = document.getElementById('contactsTopSplitLayout');
    const section = document.getElementById('section-contacts');

    let modal = document.getElementById('singleContactDupModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'singleContactDupModal';
        modal.className = 'csv-summary-card';
        if (singleForm) {
            singleForm.insertAdjacentElement('afterend', modal);
        } else {
            document.body.appendChild(modal);
        }
    }

    const categoriesById = new Map(
        (APP_STATE.records.categories || []).map(cat => [String(cat._id), cat.name || ''])
    );
    const exCatId = String(existingContact?.categoryId || existingContact?.category_id || '').trim();
    const exCatName = exCatId ? (categoriesById.get(exCatId) || exCatId) : 'Sin categoría';
    const newCatId = String(values.categoryId || '').trim();
    const newCatName = newCatId ? (categoriesById.get(newCatId) || newCatId) : 'Sin categoría';

    [section, topSplit, singleForm, modal].forEach(el => {
        if (!el) return;
        el.style.overflow = 'visible';
        el.style.transform = 'none';
    });
    if (subscribersPanel) {
        subscribersPanel.style.position = 'relative';
        subscribersPanel.style.zIndex = '0';
    }

    modal.classList.remove('hidden-view');
    modal.style.position = 'relative';
    modal.style.zIndex = '2147483646';
    modal.innerHTML = `
        <div class="csv-summary-head">
            <span class="badge-gold">CONTACTO DUPLICADO</span>
            <span class="mono-tag">${values.email}</span>
        </div>
        <div class="csv-conflict-item" style="padding:8px 10px;border:1px solid var(--border-subtle,#334155);border-radius:4px;margin:8px 0;">
            <div class="mono-tag">Actual: ${existingContact?.name || '-'}</div>
            <div class="badge-teal">Categoría actual: ${exCatName} -> Nueva: ${newCatName}</div>
        </div>
        <div class="csv-summary-footer">
            <div class="field-group">
                <label for="singleContactDupActionSelect">¿Qué deseas hacer con este contacto existente?</label>
                <select id="singleContactDupActionSelect" class="grid-input compact-select">
                    <option value="skip">Omitir existentes</option>
                    <option value="add_anyway">Agregar de todos modos (múltiples categorías)</option>
                    <option value="replace_old">Borrar viejos e importar nuevos</option>
                    <option value="move">Mover a nueva categoría (sin duplicar)</option>
                    <option value="update">Actualizar datos y categoría</option>
                </select>
            </div>
            <div class="action-row">
                <button type="button" id="confirmSingleDupBtn" class="btn-gold btn-sm">Aplicar</button>
                <button type="button" id="cancelSingleDupBtn" class="btn-teal btn-sm">Cancelar</button>
            </div>
        </div>
    `;

    const sel = document.getElementById('singleContactDupActionSelect');
    let syncPos = null;
    const cleanup = () => {
        modal.classList.add('hidden-view');
        if (subscribersPanel) subscribersPanel.style.zIndex = '';
        if (syncPos) {
            window.removeEventListener('scroll', syncPos);
            window.removeEventListener('resize', syncPos);
            syncPos = null;
        }
    };

    if (sel) {
        syncCustomDropdownFromSelect(sel);
        const wrap = sel.closest('.mg-dropdown, .custom-select-wrap, .dropdown, .select-wrap') || sel.parentElement;
        const menu = wrap?.querySelector('.mg-dropdown-menu, .custom-select-menu, .custom-select-options, .dropdown-menu, [role="listbox"]');
        syncPos = () => positionSingleContactDupDropdown(wrap, menu);
        wrap?.addEventListener('click', () => requestAnimationFrame(syncPos));
        window.addEventListener('scroll', syncPos, { passive: true });
        window.addEventListener('resize', syncPos, { passive: true });
    }

    document.getElementById('cancelSingleDupBtn')?.addEventListener('click', cleanup);
    document.getElementById('confirmSingleDupBtn')?.addEventListener('click', async () => {
        const action = document.getElementById('singleContactDupActionSelect')?.value || 'skip';
        if (action === 'skip') {
            cleanup();
            notifyStatus('Contacto omitido');
            return;
        }
        if (action === 'replace_old') {
            if (existingContact?._id) {
                await syncRecord('contacts', 'remove', { _id: existingContact._id });
            }
            await syncRecord('contacts', 'save', { ...values, _id: '' });
        } else if (action === 'add_anyway') {
            await syncRecord('contacts', 'save', {
                ...values,
                _id: '',
                tags: values.tags?.length ? values.tags : (existingContact?.tags || []),
                notes: values.notes || existingContact?.notes || ''
            });
        } else if (action === 'move') {
            const nextCat = newCatId || exCatId;
            await syncRecord('contacts', 'save', {
                ...existingContact,
                _id: existingContact._id,
                categoryId: nextCat,
                category_id: nextCat,
                categoriaId: nextCat,
                category: nextCat,
                categoryIds: nextCat ? [nextCat] : [],
                active: existingContact?.active !== false
            });
        } else if (action === 'update') {
            const nextCat = newCatId || exCatId;
            await syncRecord('contacts', 'save', {
                ...existingContact,
                _id: existingContact._id,
                email: values.email,
                name: values.name || existingContact?.name || '',
                categoryId: nextCat,
                category_id: nextCat,
                categoriaId: nextCat,
                category: nextCat,
                categoryIds: nextCat ? [nextCat] : [],
                tags: values.tags?.length ? values.tags : (existingContact?.tags || []),
                notes: values.notes || existingContact?.notes || '',
                active: existingContact?.active !== false
            });
        }
        cleanup();
        clearEntityForm('contacts');
    });
}

async function saveRecordClick(modelName) {
    if (modelName === 'schedules') {
        await createSchedulesFromSelection();
        return;
    }
    const values = collectFormValues(modelName);

    if (modelName === 'categories') {
        const catId = String(values._id || '').trim();
        const catName = String(values.name || '').trim().toLowerCase();
        if (catId === BLOCKED_CATEGORY_ID || catName === 'bloqueados' || catName === 'blocked') {
            notifyStatus('La categoría Bloqueados no se puede editar ni renombrar');
            return;
        }
    }

    if (modelName === 'contacts') {
        const emailInput = document.getElementById(RECORD_MODELS.contacts.formIds.email);
        let errEl = document.getElementById('contactFormError');
        if (!errEl && emailInput) {
            errEl = document.createElement('p');
            errEl.id = 'contactFormError';
            errEl.className = 'feedback-line';
            emailInput.insertAdjacentElement('afterend', errEl);
        }
        const normalized = normalizeEmail(values.email);
        if (!isValidEmail(normalized)) {
            const msg = 'Correo electrónico inválido';
            if (errEl) errEl.textContent = msg;
            notifyStatus(msg);
            return;
        }
        const existingMap = new Map(
            (APP_STATE.records.contacts || []).map(c => [normalizeEmail(c.email), c])
        );
        const matched = existingMap.get(normalized);
        const currentId = String(values._id || '').trim();
        values.email = normalized;

        if (matched && (!currentId || String(matched._id) !== currentId)) {
            if (errEl) errEl.textContent = '';
            openSingleContactDuplicateModal(values, matched);
            return;
        }

        if (currentId) {
            const currentContact = (APP_STATE.records.contacts || []).find(c => String(c._id) === currentId);
            if (currentContact) {
                const canProceed = await confirmAndUnblockContactsIfNeeded([currentContact], 'asignarle esta categoría');
                if (!canProceed) return;
                const cleanCat = String(values.categoryId || '').trim();
                values.categoryId = cleanCat;
                values.category_id = cleanCat;
                values.categoriaId = cleanCat;
                values.category = cleanCat;
                values.categoryIds = cleanCat ? [cleanCat] : [];
            }
        }
        if (errEl) errEl.textContent = '';
    }

    if (modelName === 'campaigns') {
        const idInput = document.getElementById('campaignIdInput');
        const cleanTitle = String(values.title || '').trim().toLowerCase();
        const existingByTitle = !values._id && !idInput?.value && !APP_STATE.activeCampaignId && cleanTitle
            ? (APP_STATE.records.campaigns || []).find(c => String(c.title || '').trim().toLowerCase() === cleanTitle)
            : null;
        const activeId = String(
            values._id || values.id || idInput?.value || APP_STATE.activeCampaignId || existingByTitle?._id || ''
        ).trim();
        if (activeId) {
            values._id = activeId;
            values.id = activeId;
        }
        values.htmlContent = buildCampaignHtmlForSave('{{contactId}}');
        const missingVars = checkMissingSampleVariablesWarning();
        if (!String(values.title || '').trim() || !String(values.htmlContent || '').trim()) {
            notifyStatus('Aviso: campaña sin asunto o sin contenido HTML');
        } else if (missingVars.length) {
            notifyStatus(`Aviso: variables sin valor de ejemplo (${missingVars.join(', ')})`);
        }
        const saved = await syncRecord(modelName, 'save', values);
        const matchedAfter = (APP_STATE.records.campaigns || []).find(c =>
            (activeId && String(c._id) === activeId) ||
            (cleanTitle && String(c.title || '').trim().toLowerCase() === cleanTitle)
        );
        const savedId = String(
            saved?._id || saved?.id || saved?.item?._id || saved?.item?.id || saved?.record?._id || saved?.record?.id || matchedAfter?._id || activeId || ''
        ).trim();
        if (savedId) {
            if (idInput) idInput.value = savedId;
            APP_STATE.activeCampaignId = savedId;
        }
        return;
    }

    await syncRecord(modelName, 'save', values);
    clearEntityForm(modelName);
}

function resetRecordClick(modelName) {
    clearEntityForm(modelName);
}

function editRecordClick(modelName, item) {
    if (modelName === 'categories' && (String(item?._id || '').trim() === BLOCKED_CATEGORY_ID || isBlockedCategory(item))) {
        notifyStatus('Solo puedes gestionar contactos en Bloqueados');
        return;
    }
    fillEntityForm(modelName, item);
    if (modelName === 'campaigns') switchSectionView('campaigns');
    if (modelName === 'schedules') switchSectionView('schedules');
}

async function deleteRecordClick(modelName, id) {
    if (!id) return;
    if (modelName === 'categories') {
        const cat = (APP_STATE.records.categories || []).find(c => String(c._id) === String(id));
        if (String(id).trim() === BLOCKED_CATEGORY_ID || isBlockedCategory(cat)) {
            notifyStatus('La categoría Bloqueados no se puede eliminar');
            return;
        }
        const catKeys = [String(id || '').trim(), String(cat?.name || '').trim()].filter(Boolean);
        const catSet = new Set(catKeys.map(k => k.toLowerCase()));
        const affectedContacts = (APP_STATE.records.contacts || []).filter(c => {
            for (const cid of getContactCategoryIds(c)) {
                if (catSet.has(String(cid || '').trim().toLowerCase())) return true;
            }
            return false;
        });

        let categoryContactAction = 'detach';
        if (affectedContacts.length) {
            const choice = await showAppDialog({
                variant: 'warning',
                title: 'Contactos en categoría',
                message: `Esta categoría tiene ${affectedContacts.length} contacto(s). ¿Qué deseas hacer antes de borrarla?`,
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
                message: '¿Eliminar este elemento?',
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
            message: '¿Eliminar este elemento?',
            confirmLabel: 'Sí, borrar',
            cancelLabel: 'Cancelar'
        });
        if (dialogResult !== 'ok') return;
    }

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

function ensureBackdropObserver() {
    if (APP_STATE.backdropObserver || typeof IntersectionObserver === 'undefined') return APP_STATE.backdropObserver;
    APP_STATE.backdropObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const host = entry.target;
            const srcdoc = host.dataset.srcdoc;
            if (!srcdoc || host.dataset.mounted === '1') return;
            const iframe = document.createElement('iframe');
            iframe.setAttribute('sandbox', '');
            iframe.setAttribute('tabindex', '-1');
            iframe.setAttribute('loading', 'lazy');
            iframe.style.cssText = 'position:absolute;top:0;left:0;width:600px;height:900px;border:none;transform:scale(0.55);transform-origin:top left;opacity:0.55;pointer-events:none;background:#000000;';
            iframe.srcdoc = srcdoc;
            host.appendChild(iframe);
            host.dataset.mounted = '1';
            APP_STATE.backdropObserver.unobserve(host);
        });
    }, { rootMargin: '120px' });
    return APP_STATE.backdropObserver;
}

async function renderCampaignHtmlToJpegDataUrl(htmlContent, tintColor = '#34d399') {
    const safeHtml = String(htmlContent || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
        .trim();
    if (!safeHtml) return '';

    const width = 600;
    const height = 420;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden;background:#0a0f16;">${safeHtml}</div></foreignObject></svg>`;
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

    return new Promise(resolve => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = 320;
                canvas.height = 224;
                const ctx = canvas.getContext('2d');
                if (!ctx) return resolve('');
                ctx.fillStyle = '#0a0f16';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.62));
            } catch (_) {
                resolve('');
            }
        };
        img.onerror = () => resolve('');
        img.src = svgUrl;
    });
}

function hydrateCampaignBackdrops(rootEl = document) {
    const hosts = rootEl.querySelectorAll('.mg-card-html-backdrop[data-hash]:not([data-hydrated="1"])');
    if (!hosts.length) return;

    if (!APP_STATE.campaignBackdropJpegCache) {
        APP_STATE.campaignBackdropJpegCache = new Map();
    }
    if (!APP_STATE.campaignBackdropJpegPending) {
        APP_STATE.campaignBackdropJpegPending = new Map();
    }

    const applyJpeg = (host, dataUrl) => {
        if (!dataUrl || host.dataset.hydrated === '1') return;
        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;opacity:0.95;filter:saturate(1.1) contrast(1.06);pointer-events:none;z-index:1;';
        host.prepend(img);
        const textLayer = host.querySelector('[data-backdrop-text]');
        if (textLayer) textLayer.style.display = 'none';
        host.dataset.hydrated = '1';
    };

    const startHost = host => {
        if (host.dataset.hydrated === '1') return;
        const hash = host.dataset.hash || '';
        const color = host.dataset.tint || '#34d399';
        const rawHtml = APP_STATE.campaignBackdropHtmlByHash?.get(hash) || '';
        if (!hash || !rawHtml) {
            host.dataset.hydrated = '1';
            return;
        }
        const cached = APP_STATE.campaignBackdropJpegCache.get(hash);
        if (cached) {
            applyJpeg(host, cached);
            return;
        }
        let pending = APP_STATE.campaignBackdropJpegPending.get(hash);
        if (!pending) {
            pending = renderCampaignHtmlToJpegDataUrl(rawHtml, color).then(url => {
                APP_STATE.campaignBackdropJpegPending.delete(hash);
                if (url) APP_STATE.campaignBackdropJpegCache.set(hash, url);
                return url;
            });
            APP_STATE.campaignBackdropJpegPending.set(hash, pending);
        }
        pending.then(url => {
            if (url && host.isConnected) applyJpeg(host, url);
        });
    };

    if (!APP_STATE.backdropObserver && typeof IntersectionObserver !== 'undefined') {
        APP_STATE.backdropObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const host = entry.target;
                APP_STATE.backdropObserver.unobserve(host);
                startHost(host);
            });
        }, { rootMargin: '140px' });
    }

    hosts.forEach(host => {
        if (APP_STATE.backdropObserver) {
            APP_STATE.backdropObserver.observe(host);
        } else {
            startHost(host);
        }
    });
}

function buildCampaignBackdropHtml(campaignOrHtml, tintColor) {
    const isObj = campaignOrHtml && typeof campaignOrHtml === 'object';
    const rawHtml = isObj ? campaignOrHtml.htmlContent : campaignOrHtml;
    const safeHtml = String(rawHtml || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
        .replace(/\son\w+="[^"]*"/gi, '');
    if (!safeHtml.trim()) return '';

    if (!APP_STATE.campaignBackdropHtmlByHash) {
        APP_STATE.campaignBackdropHtmlByHash = new Map();
    }

    let htmlHash = isObj ? campaignOrHtml.__htmlHash : '';
    if (!htmlHash) {
        htmlHash = computeContentHash(safeHtml);
        if (isObj) campaignOrHtml.__htmlHash = htmlHash;
    }

    APP_STATE.campaignBackdropHtmlByHash.set(htmlHash, safeHtml);

    const safeColor = tintColor || '#34d399';
    const cachedJpeg = APP_STATE.campaignBackdropJpegCache?.get(htmlHash) || '';
    const plainSnippet = safeHtml
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 110)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    requestAnimationFrame(() => hydrateCampaignBackdrops(document));

    const previewScale = 0.34;
    const previewWidthPct = Math.round(100 / previewScale);

    const imgTag = cachedJpeg
        ? `<img src="${cachedJpeg}" alt="" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;opacity:0.96;filter:blur(1.5px) contrast(0.88);pointer-events:none;z-index:2;">`
        : '';

    const fallbackLayer = cachedJpeg
        ? ''
        : `<div data-backdrop-preview="1" style="position:absolute;top:0;left:0;width:${previewWidthPct}%;transform:scale(${previewScale});transform-origin:top left;filter:blur(4px) contrast(0.88);pointer-events:none;z-index:1;padding:12px;box-sizing:border-box;background:#070b11;">${safeHtml || plainSnippet}</div>`;

    return `
        <div class="mg-card-html-backdrop" data-hash="${htmlHash}" data-tint="${safeColor}" data-hydrated="${cachedJpeg ? '1' : '0'}" aria-hidden="true" style="position:absolute;inset:0;z-index:0;overflow:hidden;border-radius:inherit;pointer-events:none;background:#070b11;">
            ${fallbackLayer}
            ${imgTag}
            <div data-backdrop-overlay="1" style="position:absolute;inset:0;z-index:4;pointer-events:none;background:linear-gradient(180deg,rgba(6,10,16,0.22) 0%,color-mix(in srgb,${safeColor} 22%,#070b11 78%) 100%);"></div>
        </div>
    `;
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
    scheduleContactsRefresh(0);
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

document.querySelectorAll('.nav-pill').forEach(btn => {
    btn.addEventListener('click', () => switchSectionView(btn.dataset.section));
});