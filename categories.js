const BLOCKED_CATEGORY_ID = '7938425d-b392-46d5-939c-02bdb475671a';

function isBlockedCategory(category) {
    if (!category) return false;
    const name = String(category.name || '').trim().toLowerCase();
    return name === 'bloqueados' || name === 'bloqueado' || name === 'blocked';
}

function getBlockedCategoryRecord() {
    const categories = APP_STATE.records.categories || [];
    return categories.find(
        cat => String(cat._id || '').trim() === BLOCKED_CATEGORY_ID || isBlockedCategory(cat)
    ) || null;
}

function getBlockedCategoryTargetId() {
    const record = getBlockedCategoryRecord();
    return record && record._id ? String(record._id).trim() : BLOCKED_CATEGORY_ID;
}

function getBlockedCategoryIds() {
    const ids = new Set([BLOCKED_CATEGORY_ID]);
    (APP_STATE.records.categories || []).forEach(cat => {
        if (isBlockedCategory(cat)) {
            if (cat._id) ids.add(String(cat._id).trim());
            if (cat.name) ids.add(String(cat.name).trim().toLowerCase());
        }
    });
    return ids;
}

function getVisibleCategories() {
    return (APP_STATE.records.categories || []).filter(cat => !isBlockedCategory(cat));
}

function isContactInBlockedCategory(contact) {
    const blockedIds = getBlockedCategoryIds();
    if (!blockedIds.size) return false;
    const ids = getContactCategoryIds(contact);
    for (const id of ids) {
        if (blockedIds.has(String(id).trim().toLowerCase())) return true;
    }
    return false;
}

function resolveCategoryForContact(contact) {
    const categories = APP_STATE.records.categories || [];
    const rawIds = getContactCategoryIds(contact);
    for (const cat of categories) {
        if (isBlockedCategory(cat)) continue;
        if (rawIds.has(String(cat._id)) || (cat.name && rawIds.has(String(cat.name).trim()))) {
            return cat;
        }
    }
    return null;
}

function countActiveContactsForCategories() {
    const problematicStatuses = new Set(['bounced', 'unsubscribed', 'invalid', 'spam']);
    const counts = new Map();
    (APP_STATE.records.contacts || []).forEach(c => {
        if (c.active === false) return;
        const st = String(c.status || '').trim().toLowerCase();
        if (st && st !== 'active' && problematicStatuses.has(st)) return;
        const ids = getContactCategoryIds(c);
        ids.forEach(id => {
            counts.set(id, (counts.get(id) || 0) + 1);
        });
    });
    return counts;
}

async function moveContactsToBlockedCategory(contactsList, status = 'unsubscribed') {
    const items = Array.isArray(contactsList) ? contactsList : [contactsList];
    const validItems = items.filter(Boolean);
    if (!validItems.length) return;

    const blockedId = getBlockedCategoryTargetId();
    for (const contact of validItems) {
        const currentIds = Array.from(getContactCategoryIds(contact)).filter(
            id => String(id).trim() !== BLOCKED_CATEGORY_ID
        );
        const nextCategoryIds = Array.from(new Set([...currentIds, blockedId]));
        await syncRecord('contacts', 'save', {
            ...contact,
            _id: contact._id,
            categoryId: blockedId,
            category_id: blockedId,
            categoryIds: nextCategoryIds,
            active: false,
            status
        });
    }
}

function moveToBlockedButtonClick(contactOrId, status = 'unsubscribed') {
    const target = typeof contactOrId === 'object' && contactOrId !== null
        ? contactOrId
        : (APP_STATE.records.contacts || []).find(c => String(c._id) === String(contactOrId));
    if (!target) return Promise.resolve();
    return moveContactsToBlockedCategory([target], status);
}

const CATEGORY_FIELD_HELP = {
    categoryForm: {
        title: 'Formulario de categoría',
        summary: 'Las categorías son básicamente grupos para organizar contactos y envíos.',
        effect: 'Crea o edita segmentos desde aquí.',
        demoType: 'category'
    },
    categoryName: {
        title: 'Nombre de categoría',
        summary: 'Etiqueta visible para segmentar contactos y programar envíos.',
        effect: 'La categoría Bloqueados está protegida y no se puede editar ni borrar.',
        demoType: 'category'
    },
    categoryColor: {
        title: 'Color de categoría',
        summary: 'Identifica visualmente la categoría en tarjetas, filtros y selectores.',
        effect: 'Se aplica al guardar y sincroniza los presets activos.',
        demoType: 'color'
    },
    categoriesList: {
        title: 'Lista de categorías',
        summary: 'Muestra segmentos, cantidad de contactos y acciones rápidas.',
        effect: 'Permite ver contactos, editar, eliminar o seleccionar en lote.',
        demoType: 'list'
    },
    categoriesBatch: {
        title: 'Acciones en lote',
        summary: 'Limpia la selección actual o elimina las categorías marcadas.',
        effect: 'No afecta a la categoría Bloqueados.',
        demoType: 'batch'
    }
};

function closeCategoryFieldHelpModal() {
    const existing = document.getElementById('categoryFieldHelpModal');
    if (existing) existing.remove();
    document.removeEventListener('pointerdown', handleCategoryHelpOutsideClick, true);
    document.removeEventListener('keydown', handleCategoryHelpEscKey);
}

function handleCategoryHelpOutsideClick(ev) {
    const modal = document.getElementById('categoryFieldHelpModal');
    if (!modal) return;
    if (ev.target.closest('#categoryFieldHelpModal') || ev.target.closest('.category-help-btn')) return;
    closeCategoryFieldHelpModal();
}

function handleCategoryHelpEscKey(ev) {
    if (ev.key === 'Escape') closeCategoryFieldHelpModal();
}

function buildCategoryHelpDemo(type) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;padding:0.45rem;border-radius:6px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);';

    if (type === 'color') {
        wrap.innerHTML = '<div style="display:flex;gap:0.3rem;"><span class="mono-tag" style="border-color:#5aa9d6;color:#5aa9d6;">#5aa9d6</span><span class="mono-tag" style="border-color:#34d399;color:#34d399;">#34d399</span></div>';
    } else if (type === 'list') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">Clientes · 24 contactos</span>';
    } else if (type === 'batch') {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">Limpiar · Eliminar sel</span>';
    } else {
        wrap.innerHTML = '<span class="mono-tag" style="opacity:0.85;">VIP Tijuana</span>';
    }
    return wrap;
}

function openCategoryFieldHelpModal(key, anchorEl) {
    const info = CATEGORY_FIELD_HELP[key];
    if (!info || !anchorEl) return;

    const prevKey = document.getElementById('categoryFieldHelpModal')?.dataset.helpKey;
    closeCategoryFieldHelpModal();
    if (prevKey === key) return;

    const modal = document.createElement('div');
    modal.id = 'categoryFieldHelpModal';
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
    closeBtn.addEventListener('click', closeCategoryFieldHelpModal);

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
    modal.appendChild(buildCategoryHelpDemo(info.demoType));
    modal.appendChild(p2);

    document.body.appendChild(modal);

    const rect = anchorEl.getBoundingClientRect();
    const mRect = modal.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - mRect.width - 8));
    const top = Math.max(8, Math.min(rect.top, window.innerHeight - mRect.height - 8));
    modal.style.left = `${Math.round(left)}px`;
    modal.style.top = `${Math.round(top)}px`;

    requestAnimationFrame(() => {
        document.addEventListener('pointerdown', handleCategoryHelpOutsideClick, true);
        document.addEventListener('keydown', handleCategoryHelpEscKey);
    });
}

function createCategoryHelpButton(key, labelText) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'category-help-btn';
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
        openCategoryFieldHelpModal(key, icon);
    });
    return btn;
}

function appendCategoryHelpToTarget(target, key) {
    if (!target || target.querySelector('.category-help-btn')) return;
    const text = String(target.textContent || '').trim();
    target.style.display = 'inline-flex';
    target.style.alignItems = 'center';
    target.style.justifyContent = 'flex-start';
    target.style.gap = '0.3rem';
    target.style.width = 'auto';
    target.appendChild(createCategoryHelpButton(key, text));
}



function attachCategoryFieldHelpIcons() {
    const nameInput = document.getElementById(RECORD_MODELS?.categories?.formIds?.name || 'categoryNameInput');
    const colorInput = document.getElementById(RECORD_MODELS?.categories?.formIds?.color || 'categoryColorInput');
    const formPanel = document.getElementById('saveCategoryButton')?.closest('.grid-panel') || nameInput?.closest('.grid-panel');
    const listContainer = document.getElementById(RECORD_MODELS?.categories?.listContainerId || 'categoriesListContainer');
    const listPanel = listContainer?.closest('.grid-panel');
    const batchBtn = document.getElementById('batchDeleteCategoriesButton');

    const findLabel = input => {
        if (!input) return null;
        if (input.id) {
            const byFor = document.querySelector(`label[for="${input.id}"]`);
            if (byFor) return byFor;
        }
        const wrap = input.closest('.field-group, .compact-field, .form-group, div');
        return wrap?.querySelector(':scope > label') || null;
    };

    const targets = [
        { key: 'categoryForm', el: formPanel?.querySelector('h2, h3, .panel-title, .badge-gold, .badge-teal') },
        { key: 'categoryName', el: findLabel(nameInput) },
        { key: 'categoryColor', el: findLabel(colorInput) || document.getElementById('categoryColorPresets')?.closest('.field-group, div')?.querySelector(':scope > label') },
        { key: 'categoriesList', el: listPanel?.querySelector('h2, h3, .panel-title, .badge-gold, .badge-teal') },
        { key: 'categoriesBatch', el: batchBtn?.closest('.batch-actions-bar, .action-row')?.querySelector('.badge-gold, .badge-teal') }
    ];

    targets.forEach(({ key, el }) => appendCategoryHelpToTarget(el, key));
}

function initCategoryFieldHelpObserver() {
    if (window.__categoryHelpInitDone) return;
    window.__categoryHelpInitDone = true;

    const run = () => attachCategoryFieldHelpIcons();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run, { once: true });
    } else {
        run();
    }

    const section = document.getElementById('section-categories') || document.body;
    const observer = new MutationObserver(() => {
        if (observer._raf) return;
        observer._raf = requestAnimationFrame(() => {
            observer._raf = null;
            run();
        });
    });
    observer.observe(section, { childList: true, subtree: true });
}

initColorPresets('categoryColorPresets', 'categoryColorInput', CATEGORY_COLOR_PRESETS);

document.getElementById('saveCategoryButton').addEventListener('click', () => saveRecordClick('categories'));
document.getElementById('resetCategoryButton').addEventListener('click', () => resetRecordClick('categories'));
document.getElementById('categoriesViewListButton').addEventListener('click', () => viewModeClick('categories', 'list'));
document.getElementById('categoriesViewGridButton').addEventListener('click', () => viewModeClick('categories', 'grid'));
document.getElementById('clearCategoriesSelectionButton').addEventListener('click', () => clearSelectionClick('categories'));
document.getElementById('batchDeleteCategoriesButton').addEventListener('click', () => batchDeleteButtonClick('categories'));
initCategoryFieldHelpObserver();