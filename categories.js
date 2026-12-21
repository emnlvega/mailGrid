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

initColorPresets('categoryColorPresets', 'categoryColorInput', CATEGORY_COLOR_PRESETS);

document.getElementById('saveCategoryButton').addEventListener('click', () => saveRecordClick('categories'));
document.getElementById('resetCategoryButton').addEventListener('click', () => resetRecordClick('categories'));
document.getElementById('categoriesViewListButton').addEventListener('click', () => viewModeClick('categories', 'list'));
document.getElementById('categoriesViewGridButton').addEventListener('click', () => viewModeClick('categories', 'grid'));
document.getElementById('clearCategoriesSelectionButton').addEventListener('click', () => clearSelectionClick('categories'));
document.getElementById('batchDeleteCategoriesButton').addEventListener('click', () => batchDeleteButtonClick('categories'));