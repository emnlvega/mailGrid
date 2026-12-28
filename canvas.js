const CANVAS_CONFIG = {
    buttonPresetsStorageKey: 'mailgrid_button_presets'
};

const DEFAULT_BUTTON_PRESETS = [
    { id: 'emerald', name: 'Esmeralda', bgColor: '#059669', gradientCss: 'linear-gradient(135deg, #34d399 0%, #047857 100%)', textColor: '#ffffff', radius: 6, borderWidth: 1, borderColor: '#34d399' },
    { id: 'obsidian', name: 'Obsidiana', bgColor: '#111827', gradientCss: 'linear-gradient(155deg, #1e293b 0%, #064e3b 100%)', textColor: '#a7f3d0', radius: 4, borderWidth: 1, borderColor: '#34d399' },
    { id: 'outline', name: 'Contorno', bgColor: '#ffffff', gradientCss: 'linear-gradient(160deg, #f0fdf4 0%, #ffffff 90%)', textColor: '#059669', radius: 6, borderWidth: 2, borderColor: '#059669' },
    { id: 'ocean', name: 'Océano', bgColor: '#0284c7', gradientCss: 'linear-gradient(135deg, #38bdf8 0%, #0369a1 100%)', textColor: '#ffffff', radius: 999, borderWidth: 1, borderColor: '#7dd3fc' },
    { id: 'solar', name: 'Solar', bgColor: '#ffce03', gradientCss: 'linear-gradient(135deg, #fde047 0%, #ca8a04 100%)', textColor: '#111827', radius: 6, borderWidth: 1, borderColor: '#fef08a' },
    { id: 'lime', name: 'Lima', bgColor: '#9cd900', gradientCss: 'linear-gradient(135deg, #bef264 0%, #4d7c0f 100%)', textColor: '#111827', radius: 8, borderWidth: 1, borderColor: '#d9f99d' },
    { id: 'crimson', name: 'Carmesí', bgColor: '#e11d48', gradientCss: 'linear-gradient(135deg, #fb7185 0%, #9f1239 100%)', textColor: '#ffffff', radius: 6, borderWidth: 1, borderColor: '#fda4af' },
    { id: 'royal', name: 'Índigo', bgColor: '#4f46e5', gradientCss: 'linear-gradient(135deg, #818cf8 0%, #3730a3 100%)', textColor: '#ffffff', radius: 10, borderWidth: 1, borderColor: '#a5b4fc' },
    { id: 'amber', name: 'Ámbar', bgColor: '#f59e0b', gradientCss: 'linear-gradient(135deg, #fcd34d 0%, #b45309 100%)', textColor: '#111827', radius: 999, borderWidth: 1, borderColor: '#fde68a' },
    { id: 'slate', name: 'Pizarra', bgColor: '#334155', gradientCss: 'linear-gradient(155deg, #475569 0%, #0f172a 100%)', textColor: '#f8fafc', radius: 4, borderWidth: 1, borderColor: '#94a3b8' },
    { id: 'ghostDark', name: 'Fantasma', bgColor: '#f8fafc', gradientCss: 'linear-gradient(160deg, #ffffff 0%, #e2e8f0 100%)', textColor: '#0f172a', radius: 4, borderWidth: 2, borderColor: '#0f172a' },
    { id: 'violet', name: 'Violeta', bgColor: '#7c3aed', gradientCss: 'linear-gradient(135deg, #a78bfa 0%, #5b21b6 100%)', textColor: '#ffffff', radius: 14, borderWidth: 1, borderColor: '#c4b5fd' }
];

const CAMPAIGN_COLOR_PRESETS = [
    '#34d399', '#10b981', '#059669', '#14b8a6',
    '#38bdf8', '#0284c7', '#3b82f6', '#6366f1',
    '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e',
    '#ef4444', '#f97316', '#f59e0b', '#ffce03',
    '#9cd900', '#84cc16'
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

const CANVAS_EXT_CONFIG = {
    templatesStorageKey: 'mailgrid_templates',
    sampleVarsStorageKey: 'mailgrid_sample_vars'
};

const PALETTE_ITEMS_EXTRA = [
    { type: 'section', icon: 'fa-table-columns', label: 'Sección' },
    { type: 'product-card', icon: 'fa-box-open', label: 'Producto' },
    { type: 'comparison', icon: 'fa-table', label: 'Tabla Comp.' },
    { type: 'testimonial', icon: 'fa-quote-left', label: 'Testimonio' },
    { type: 'footer-brand', icon: 'fa-building', label: 'Footer Marca' }
];

const BUTTON_GRADIENT_PRESETS = [
    { id: 'none', name: 'Sólido', css: 'none' },
    { id: 'goldSurge', name: 'Oro', css: 'linear-gradient(135deg, #fde047 0%, #ca8a04 100%)' },
    { id: 'emeraldTeal', name: 'Esmeralda', css: 'linear-gradient(135deg, #34d399 0%, #047857 100%)' },
    { id: 'oceanPulse', name: 'Océano', css: 'linear-gradient(135deg, #38bdf8 0%, #0369a1 100%)' },
    { id: 'solarLime', name: 'Solar-Lima', css: 'linear-gradient(135deg, #ffce03 0%, #9cd900 100%)' },
    { id: 'obsidianTeal', name: 'Obsidiana', css: 'linear-gradient(155deg, #1e293b 0%, #064e3b 100%)' },
    { id: 'royalViolet', name: 'Violeta', css: 'linear-gradient(135deg, #818cf8 0%, #6d28d9 100%)' },
    { id: 'crimsonAmber', name: 'Carmesí', css: 'linear-gradient(135deg, #fb7185 0%, #b45309 100%)' }
];

let DEFAULT_TEMPLATES_CACHE = [];

function getButtonBackgroundStyle(block) {
    const bg = block.bgColor || '#059669';
    if (block.gradientCss && block.gradientCss !== 'none') {
        return `background-color:${bg};background-image:${block.gradientCss};`;
    }
    return `background:${bg};`;
}

function showDialog(title, contentBuilder) {
    const existing = document.getElementById('mgModalOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'mgModalOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);display:flex;align-items:center;justify-content:center;z-index:9999;padding:1rem;';

    const box = document.createElement('div');
    box.className = 'grid-panel panel-pad';
    box.style.cssText = 'width:100%;max-width:680px;max-height:85vh;overflow-y:auto;position:relative;';

    const bar = document.createElement('div');
    bar.className = 'panel-bar';
    const badge = document.createElement('span');
    badge.className = 'badge-gold';
    badge.textContent = title;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-danger-sm';
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    const close = () => overlay.remove();
    closeBtn.addEventListener('click', close);

    bar.appendChild(badge);
    bar.appendChild(closeBtn);
    box.appendChild(bar);

    const body = document.createElement('div');
    contentBuilder(body, close);
    box.appendChild(body);

    overlay.addEventListener('click', ev => {
        if (ev.target === overlay) close();
    });

    overlay.appendChild(box);
    document.body.appendChild(overlay);
}

async function fetchDefaultTemplates() {
    if (DEFAULT_TEMPLATES_CACHE.length) return DEFAULT_TEMPLATES_CACHE;
    try {
        const res = await fetch('templates.json');
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                DEFAULT_TEMPLATES_CACHE = data;
                return data;
            }
        }
    } catch (e) {
        return [];
    }
    return [];
}

async function loadStoredTemplates() {
    const defaults = await fetchDefaultTemplates();
    try {
        const raw = localStorage.getItem(CANVAS_EXT_CONFIG.templatesStorageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) return parsed;
        }
    } catch (e) {
        return defaults;
    }
    localStorage.setItem(CANVAS_EXT_CONFIG.templatesStorageKey, JSON.stringify(defaults));
    return defaults;
}

function saveStoredTemplates(list) {
    localStorage.setItem(CANVAS_EXT_CONFIG.templatesStorageKey, JSON.stringify(list));
}

function cloneBlocksWithFreshIds(blocks) {
    return (blocks || []).map(b => {
        const copy = JSON.parse(JSON.stringify(b));
        copy.id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        if (copy.type === 'section' && Array.isArray(copy.children)) {
            copy.children = cloneBlocksWithFreshIds(copy.children);
        }
        return copy;
    });
}

function findBlockNode(blocks, targetId, parentList = null) {
    const list = parentList || blocks;
    for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.id === targetId) {
            return { block: b, list, index: i };
        }
        if (b.type === 'section' && Array.isArray(b.children)) {
            const found = findBlockNode(blocks, targetId, b.children);
            if (found) return found;
        }
    }
    return null;
}

function removeBlockRecursive(blocks, targetId) {
    return blocks.filter(b => {
        if (b.id === targetId) return false;
        if (b.type === 'section' && Array.isArray(b.children)) {
            b.children = removeBlockRecursive(b.children, targetId);
        }
        return true;
    });
}

function containsBlockId(node, targetId) {
    if (!node) return false;
    if (node.id === targetId) return true;
    if (node.type === 'section' && Array.isArray(node.children)) {
        return node.children.some(c => containsBlockId(c, targetId));
    }
    return false;
}

function extractVariablesFromBlocks(blocks, foundSet = new Set()) {
    const regex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
    const scanText = txt => {
        const s = String(txt || '');
        let m;
        while ((m = regex.exec(s)) !== null) {
            foundSet.add(m[1]);
        }
    };

    (blocks || []).forEach(b => {
        if (['heading', 'text', 'callout', 'list'].includes(b.type)) {
            scanText(b.text || b.itemsText);
        } else if (b.type === 'button') {
            scanText(b.label);
        } else if (b.type === 'product-card') {
            scanText(b.title);
            scanText(b.benefit);
            scanText(b.buttonLabel);
        } else if (b.type === 'testimonial') {
            scanText(b.quote);
            scanText(b.author);
        } else if (b.type === 'footer-brand') {
            scanText(b.legalText);
        } else if (b.type === 'section' && Array.isArray(b.children)) {
            extractVariablesFromBlocks(b.children, foundSet);
        }
    });
    return Array.from(foundSet);
}

function getSampleVariables() {
    try {
        return JSON.parse(localStorage.getItem(CANVAS_EXT_CONFIG.sampleVarsStorageKey) || '{}');
    } catch (e) {
        return {};
    }
}

function saveSampleVariables(data) {
    localStorage.setItem(CANVAS_EXT_CONFIG.sampleVarsStorageKey, JSON.stringify(data || {}));
}

function renderPreview(html, sampleData) {
    const data = sampleData || {};
    return String(html || '').replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key) => {
        const val = data[key];
        return val !== undefined && String(val).trim() !== '' ? escapeHtmlBasic(val) : match;
    });
}

function checkMissingSampleVariablesWarning() {
    const vars = extractVariablesFromBlocks(APP_STATE.builder.blocks);
    if (!vars.length) return [];
    const samples = getSampleVariables();
    return vars.filter(v => !samples[v] || !String(samples[v]).trim());
}

function openTemplatesModalButtonClick() {
    showDialog('PLANTILLAS BASE RÁPIDAS', async (body, close) => {
        const renderList = async () => {
            const templates = await loadStoredTemplates();
            body.innerHTML = '';

            const topActions = document.createElement('div');
            topActions.className = 'action-row';
            topActions.style.marginBottom = '0.85rem';

            const saveCurrentBtn = document.createElement('button');
            saveCurrentBtn.type = 'button';
            saveCurrentBtn.className = 'btn-gold btn-sm';
            saveCurrentBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Guardar campaña actual como plantilla</span>';
            saveCurrentBtn.addEventListener('click', () => {
                const name = prompt('Nombre de la nueva plantilla:', document.getElementById('campaignTitleInput').value || 'Mi Plantilla');
                if (!name || !name.trim()) return;
                const serialized = buildHtmlFromBlocks();
                loadBlocksFromHtml(serialized);
                const newTpl = {
                    id: `tpl_${Date.now()}`,
                    name: name.trim(),
                    company: document.getElementById('campaignCompanyInput').value || 'grupo6',
                    blocks: cloneBlocksWithFreshIds(APP_STATE.builder.blocks)
                };
                templates.push(newTpl);
                saveStoredTemplates(templates);
                renderList();
                notifyStatus('Plantilla guardada');
            });

            const restoreBtn = document.createElement('button');
            restoreBtn.type = 'button';
            restoreBtn.className = 'btn-teal btn-sm';
            restoreBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i><span>Restaurar defaults</span>';
            restoreBtn.addEventListener('click', async () => {
                DEFAULT_TEMPLATES_CACHE = [];
                const defaults = await fetchDefaultTemplates();
                saveStoredTemplates(defaults);
                renderList();
                notifyStatus('Plantillas por defecto restauradas');
            });

            topActions.appendChild(saveCurrentBtn);
            topActions.appendChild(restoreBtn);
            body.appendChild(topActions);

            const grid = document.createElement('div');
            grid.className = 'grid-cards';

            templates.forEach((tpl, idx) => {
                const card = document.createElement('div');
                card.className = 'rich-tile';
                card.style.setProperty('--accent-color', tpl.company === 'solark' ? '#ffce03' : '#9cd900');

                const title = document.createElement('div');
                title.className = 'rich-tile-title';
                title.textContent = tpl.name;

                const meta = document.createElement('div');
                meta.className = 'rich-tile-meta';
                meta.textContent = `${(tpl.blocks || []).length} bloques · ${tpl.company === 'solark' ? 'SolarK' : 'Grupo6'}`;

                const footer = document.createElement('div');
                footer.className = 'rich-tile-footer';

                const useBtn = document.createElement('button');
                useBtn.type = 'button';
                useBtn.className = 'btn-gold btn-sm';
                useBtn.textContent = 'Cargar';
                useBtn.addEventListener('click', () => {
                    pushUndoSnapshot();
                    const cloned = cloneBlocksWithFreshIds(tpl.blocks || []);
                    APP_STATE.builder.blocks = cloned;
                    APP_STATE.builder.selectedBlockId = cloned[0] ? cloned[0].id : null;
                    if (tpl.company) setSelectedCompany(tpl.company);
                    const html = buildHtmlFromBlocks();
                    loadBlocksFromHtml(html);
                    close();
                    notifyStatus(`Plantilla "${tpl.name}" cargada`);
                });

                const actions = document.createElement('div');
                actions.className = 'rich-tile-actions';

                const renameBtn = document.createElement('button');
                renameBtn.type = 'button';
                renameBtn.className = 'btn-danger-sm';
                renameBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                renameBtn.addEventListener('click', () => {
                    const nextName = prompt('Nuevo nombre:', tpl.name);
                    if (!nextName || !nextName.trim()) return;
                    templates[idx].name = nextName.trim();
                    saveStoredTemplates(templates);
                    renderList();
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn-danger-sm';
                delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                delBtn.addEventListener('click', () => {
                    templates.splice(idx, 1);
                    saveStoredTemplates(templates);
                    renderList();
                });

                actions.appendChild(renameBtn);
                actions.appendChild(delBtn);
                footer.appendChild(useBtn);
                footer.appendChild(actions);

                card.appendChild(title);
                card.appendChild(meta);
                card.appendChild(footer);
                grid.appendChild(card);
            });

            body.appendChild(grid);
        };
        await renderList();
    });
}

function openVariablesPreviewModalButtonClick() {
    showDialog('VISTA PREVIA CON VARIABLES DINÁMICAS', body => {
        const detected = extractVariablesFromBlocks(APP_STATE.builder.blocks);
        const samples = getSampleVariables();

        const formWrap = document.createElement('div');
        formWrap.style.marginBottom = '0.85rem';

        if (!detected.length) {
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'muted-copy';
            emptyMsg.textContent = 'No se detectaron placeholders como {{nombre}}, {{empresa}} o {{email}} en los bloques actuales.';
            formWrap.appendChild(emptyMsg);
        } else {
            const grid = document.createElement('div');
            grid.className = 'grid-cards';
            detected.forEach(varName => {
                const field = document.createElement('div');
                field.className = 'field-group';
                const lbl = document.createElement('label');
                lbl.textContent = `{{${varName}}}`;
                const inp = document.createElement('input');
                inp.type = 'text';
                inp.className = 'grid-input';
                inp.value = samples[varName] || '';
                inp.placeholder = `Valor de ejemplo para ${varName}`;
                inp.addEventListener('input', () => {
                    samples[varName] = inp.value;
                    saveSampleVariables(samples);
                    previewBox.innerHTML = renderPreview(buildHtmlFromBlocks(), samples);
                });
                field.appendChild(lbl);
                field.appendChild(inp);
                grid.appendChild(field);
            });
            formWrap.appendChild(grid);
        }

        const previewBox = document.createElement('div');
        previewBox.style.cssText = 'background:#ffffff;color:#111827;padding:1rem;border-radius:8px;border:1px solid #d1d5db;';
        previewBox.innerHTML = renderPreview(buildHtmlFromBlocks(), samples);

        body.appendChild(formWrap);
        body.appendChild(previewBox);
    });
}

function ensureGalleryState() {
    if (!APP_STATE.gallery) {
        APP_STATE.gallery = {
            items: [],
            loaded: false,
            searchQuery: ''
        };
    }
    return APP_STATE.gallery;
}

function resolveGalleryTarget(target) {
    if (!target) return null;
    if (typeof target.setSrc === 'function') {
        return {
            getSrc: () => (typeof target.getSrc === 'function' ? target.getSrc() : ''),
            setSrc: val => target.setSrc(val),
            getName: () => (typeof target.getName === 'function' ? target.getName() : '')
        };
    }
    if (target.type === 'product-card') {
        return {
            getSrc: () => target.image || '',
            setSrc: val => { target.image = val; },
            getName: () => target.title || ''
        };
    }
    if (target.type === 'button') {
        return {
            getSrc: () => target.imageSrc || target.src || '',
            setSrc: val => {
                target.imageSrc = val;
                target.src = val;
            },
            getName: () => target.imageAlt || target.label || ''
        };
    }
    return {
        getSrc: () => target.src || '',
        setSrc: val => { target.src = val; },
        getName: () => target.alt || ''
    };
}

async function fetchGalleryImages(forceRefresh = false) {
    const state = ensureGalleryState();
    if (state.loaded && !forceRefresh) return state.items;
    try {
        const res = await callBackend('api', {
            entity: 'images',
            action: 'list',
            payload: {}
        });
        const items = Array.isArray(res?.items) ? res.items : [];
        state.items = items.map(it => ({
            ...it,
            name: String(it.name || it.fileName || 'Imagen').trim(),
            url: String(it.url || it.fileUrl || '').trim()
        })).filter(it => it.url);
        state.loaded = true;
        return state.items;
    } catch (err) {
        return state.items;
    }
}

async function upsertGalleryImageRecord(record) {
    const res = await callBackend('api', {
        entity: 'images',
        action: 'save',
        payload: record
    });
    const saved = res?.item || record;
    const state = ensureGalleryState();
    const idx = state.items.findIndex(x => x._id && saved._id && String(x._id) === String(saved._id));
    if (idx >= 0) state.items[idx] = { ...state.items[idx], ...saved };
    else state.items.unshift(saved);
    state.loaded = true;
    return saved;
}

async function deleteGalleryImageRecord(item) {
    if (!item || !item._id) return;
    await callBackend('api', {
        entity: 'images',
        action: 'remove',
        payload: { _id: item._id }
    });
    const state = ensureGalleryState();
    state.items = state.items.filter(x => String(x._id) !== String(item._id));
}

function applyGalleryImageToTarget(item, target) {
    const resolved = resolveGalleryTarget(target);
    if (!resolved || !item || !item.url) return;
    pushUndoSnapshot();
    resolved.setSrc(item.url);
    renderBuilderCanvas();
    const htmlInput = document.getElementById('campaignHtmlInput');
    if (htmlInput) htmlInput.value = buildHtmlFromBlocks();
    renderInspector();
    pushUndoSnapshot();
    notifyStatus(`Imagen "${item.name || item._id}" aplicada`);
}

function createGalleryPickerButton(labelText, target) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-gold btn-sm btn-full';
    btn.innerHTML = `<i class="fa-solid fa-images"></i><span>${labelText || 'Galería'}</span>`;
    btn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        openImageGalleryModal(target);
    });
    return btn;
}

function openImageGalleryModal(target = null) {
    const state = ensureGalleryState();
    showDialog('GALERÍA DE IMÁGENES (CMS)', async (body, close) => {
        const overlay = document.getElementById('mgModalOverlay');
        if (overlay) overlay.style.zIndex = '9999';

        const toolbar = document.createElement('div');
        toolbar.className = 'action-row';
        toolbar.style.cssText = 'display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.85rem;';

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'grid-input';
        searchInput.style.cssText = 'flex:1;min-width:180px;';
        searchInput.placeholder = 'Buscar por nombre o ID...';
        searchInput.value = state.searchQuery || '';

        const uploadBtn = document.createElement('button');
        uploadBtn.type = 'button';
        uploadBtn.className = 'btn-gold btn-sm';
        uploadBtn.innerHTML = '<i class="fa-solid fa-upload"></i><span>Subir a Wix</span>';

        const refreshBtn = document.createElement('button');
        refreshBtn.type = 'button';
        refreshBtn.className = 'btn-teal btn-sm';
        refreshBtn.innerHTML = '<i class="fa-solid fa-rotate"></i><span>Actualizar</span>';

        toolbar.appendChild(searchInput);
        toolbar.appendChild(uploadBtn);
        toolbar.appendChild(refreshBtn);
        body.appendChild(toolbar);

        const gridWrap = document.createElement('div');
        gridWrap.className = 'grid-cards';
        body.appendChild(gridWrap);

        const renderGrid = () => {
            const q = String(state.searchQuery || '').trim().toLowerCase();
            const filtered = (state.items || []).filter(it => {
                if (!q) return true;
                return (
                    String(it.name || '').toLowerCase().includes(q) ||
                    String(it._id || '').toLowerCase().includes(q) ||
                    String(it.fileName || '').toLowerCase().includes(q)
                );
            });

            gridWrap.innerHTML = '';
            if (!filtered.length) {
                const empty = document.createElement('p');
                empty.className = 'muted-copy';
                empty.textContent = 'No hay imágenes que coincidan con la búsqueda.';
                gridWrap.appendChild(empty);
                return;
            }

            filtered.forEach(item => {
                const safeSrc = sanitizeImageSrc(item.url) || item.url;
                const card = document.createElement('div');
                card.className = 'rich-tile';
                card.draggable = true;
                card.style.setProperty('--accent-color', '#34d399');

                card.addEventListener('dragstart', ev => {
                    APP_STATE.builder.draggedGalleryImage = {
                        _id: item._id,
                        name: item.name,
                        url: item.url
                    };
                    APP_STATE.builder.draggedBlockType = null;
                    APP_STATE.builder.reorderingId = null;
                    if (ev.dataTransfer) {
                        ev.dataTransfer.setData('text/plain', item.url);
                        ev.dataTransfer.setData('application/x-mailgrid-image-id', String(item._id || ''));
                    }
                });

                const thumb = document.createElement('img');
                thumb.src = safeSrc;
                thumb.alt = item.name || 'Imagen';
                thumb.draggable = false;
                thumb.style.cssText = 'width:100%;height:120px;object-fit:cover;border-radius:6px;margin-bottom:0.5rem;display:block;background:#090d12;';

                const title = document.createElement('div');
                title.className = 'rich-tile-title';
                title.textContent = item.name || 'Sin nombre';

                const meta = document.createElement('div');
                meta.className = 'rich-tile-meta';
                meta.textContent = `ID: ${item._id || 'local'}`;

                const footer = document.createElement('div');
                footer.className = 'rich-tile-footer';

                const selectBtn = document.createElement('button');
                selectBtn.type = 'button';
                selectBtn.className = 'btn-gold btn-sm';
                selectBtn.textContent = target ? 'Usar' : 'Copiar URL';
                selectBtn.addEventListener('click', () => {
                    if (target) {
                        applyGalleryImageToTarget(item, target);
                        close();
                    } else {
                        navigator.clipboard?.writeText(item.url);
                        notifyStatus('URL copiada');
                    }
                });

                const actions = document.createElement('div');
                actions.className = 'rich-tile-actions';

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'btn-danger-sm';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
                editBtn.addEventListener('click', async () => {
                    const res = await showAppDialog({
                        variant: 'info',
                        title: 'Renombrar imagen',
                        message: 'Escribe el nuevo nombre para la imagen:',
                        zIndex: 2147483647,
                        input: {
                            label: 'Nombre',
                            value: item.name || '',
                            placeholder: 'Nombre de la imagen'
                        },
                        confirmLabel: 'Guardar',
                        cancelLabel: 'Cancelar'
                    });
                    const nextName = String(res?.value || '').trim();
                    if (res?.action !== 'ok' || !nextName) return;
                    await upsertGalleryImageRecord({
                        ...item,
                        name: nextName
                    });
                    await fetchGalleryImages(true);
                    renderGrid();
                    notifyStatus('Imagen actualizada');
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn-danger-sm';
                delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                delBtn.addEventListener('click', async () => {
                    const confirmDel = typeof showAppDialog === 'function'
                        ? await showAppDialog({
                            variant: 'delete',
                            title: 'Eliminar imagen',
                            message: `¿Eliminar "${item.name || item._id}" de la galería CMS?`,
                            zIndex: 2147483647,
                            confirmLabel: 'Sí, borrar',
                            cancelLabel: 'Cancelar'
                        })
                        : 'ok';
                    if (confirmDel !== 'ok') return;
                    await deleteGalleryImageRecord(item);
                    await fetchGalleryImages(true);
                    renderGrid();
                    notifyStatus('Imagen eliminada');
                });

                actions.appendChild(editBtn);
                actions.appendChild(delBtn);
                footer.appendChild(selectBtn);
                footer.appendChild(actions);

                card.appendChild(thumb);
                card.appendChild(title);
                card.appendChild(meta);
                card.appendChild(footer);
                gridWrap.appendChild(card);
            });
        };

        searchInput.addEventListener('input', () => {
            state.searchQuery = searchInput.value;
            renderGrid();
        });

        refreshBtn.addEventListener('click', async () => {
            gridWrap.innerHTML = '<span class="mono-tag">Actualizando galería...</span>';
            await fetchGalleryImages(true);
            renderGrid();
        });

        uploadBtn.addEventListener('click', () => {
            const picker = document.createElement('input');
            picker.type = 'file';
            picker.accept = 'image/*,.gif';
            picker.addEventListener('change', async () => {
                const file = picker.files && picker.files[0];
                picker.remove();
                if (!file) return;
                const proxy = {
                    set src(val) {
                        if (target) applyGalleryImageToTarget({ ...file, name: file.name, url: val }, target);
                    }
                };
                await uploadImageToWix(file, target || proxy);
                await fetchGalleryImages(true);
                renderGrid();
                setTimeout(async () => {
                    await fetchGalleryImages(true);
                    renderGrid();
                }, 800);
            });
            document.body.appendChild(picker);
            picker.click();
        });

        gridWrap.innerHTML = '<span class="mono-tag">Cargando galería...</span>';
        await fetchGalleryImages(false);
        renderGrid();
    });
}

function openDeletedCampaignsModalButtonClick() {
    showDialog('SAVED CAMPAIGNS · ELIMINADOS (CMS)', async (body, close) => {
        const renderDeletedList = async () => {
            body.innerHTML = '<span class="mono-tag">Cargando campañas eliminadas...</span>';
            const list = typeof fetchDeletedCampaignsFromBackend === 'function'
                ? await fetchDeletedCampaignsFromBackend()
                : (typeof getDeletedCampaignsList === 'function' ? getDeletedCampaignsList() : []);

            body.innerHTML = '';
            if (!list.length) {
                const empty = document.createElement('p');
                empty.className = 'muted-copy';
                empty.textContent = 'No hay campañas eliminadas en deletedCampaigns.';
                body.appendChild(empty);
                return;
            }

            const grid = document.createElement('div');
            grid.className = 'grid-cards';

            list.forEach(item => {
                const card = document.createElement('div');
                card.className = 'rich-tile';
                card.style.setProperty('--accent-color', item.color || '#94a3b8');

                const title = document.createElement('div');
                title.className = 'rich-tile-title';
                title.textContent = item.title || 'Campaña eliminada';

                const meta = document.createElement('div');
                meta.className = 'rich-tile-meta';
                const dtTxt = item.deletedAt ? new Date(item.deletedAt).toLocaleString() : 'Sin fecha';
                const compLabel = getCompanyMeta(item.company).label;
                meta.textContent = `${compLabel} · Eliminada: ${dtTxt}`;

                const footer = document.createElement('div');
                footer.className = 'rich-tile-footer';

                const previewBtn = document.createElement('button');
                previewBtn.type = 'button';
                previewBtn.className = 'btn-teal btn-sm';
                previewBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Cargar en canvas</span>';
                previewBtn.addEventListener('click', () => {
                    pushUndoSnapshot();
                    const idEl = document.getElementById('campaignIdInput');
                    const titleEl = document.getElementById('campaignTitleInput');
                    const colorEl = document.getElementById('campaignColorInput');
                    if (idEl) idEl.value = '';
                    if (titleEl) titleEl.value = item.title || '';
                    if (colorEl) colorEl.value = item.color || '#34d399';
                    setSelectedCompany(item.company || 'grupo6');
                    refreshAllColorPresets();
                    loadBlocksFromHtml(item.htmlContent || '');
                    close();
                    notifyStatus('Snapshot cargado en el canvas');
                });

                const restoreBtn = document.createElement('button');
                restoreBtn.type = 'button';
                restoreBtn.className = 'btn-gold btn-sm';
                restoreBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i><span>Restaurar</span>';
                restoreBtn.addEventListener('click', async () => {
                    await restoreDeletedCampaignItem(item);
                    await renderDeletedList();
                });

                footer.appendChild(previewBtn);
                footer.appendChild(restoreBtn);

                card.appendChild(title);
                card.appendChild(meta);
                card.appendChild(footer);
                grid.appendChild(card);
            });

            body.appendChild(grid);
        };

        await renderDeletedList();
    });
}

let CANVAS_UNDO_STACK = [];
let CANVAS_REDO_STACK = [];
let CANVAS_UNDO_INDEX = -1;

function captureCanvasSnapshot() {
    return {
        blocks: JSON.parse(JSON.stringify(APP_STATE.builder.blocks || [])),
        selectedBlockId: APP_STATE.builder.selectedBlockId || null,
        title: document.getElementById('campaignTitleInput')?.value || '',
        color: document.getElementById('campaignColorInput')?.value || '#34d399',
        company: document.getElementById('campaignCompanyInput')?.value || 'grupo6',
        html: buildHtmlFromBlocks()
    };
}

function snapshotsEqual(a, b) {
    if (!a || !b) return false;
    return (
        a.title === b.title &&
        a.color === b.color &&
        a.company === b.company &&
        (a.html || JSON.stringify(a.blocks)) === (b.html || JSON.stringify(b.blocks))
    );
}

let PASTE_DRAFT_SNAPSHOT = null;

function ensurePasteHtmlDraftBox(actionsBody, clipboardRow) {
    let box = document.getElementById('mgPasteHtmlDraftBox');
    if (!box) {
        box = document.createElement('div');
        box.id = 'mgPasteHtmlDraftBox';
        box.style.cssText = 'display:none;margin-top:0.5rem;width:100%;';

        const ta = document.getElementById('campaignHtmlInput') || document.createElement('textarea');
        ta.id = 'campaignHtmlInput';
        ta.className = 'grid-input code-area';
        ta.rows = 6;
        ta.placeholder = 'HTML de la campaña...';
        ta.addEventListener('input', () => {
            const raw = String(ta.value || '').trim();
            if (!PASTE_DRAFT_SNAPSHOT) PASTE_DRAFT_SNAPSHOT = captureCanvasSnapshot();
            if (!raw) {
                applyCanvasSnapshot(PASTE_DRAFT_SNAPSHOT);
                return;
            }
            const savedDraft = PASTE_DRAFT_SNAPSHOT;
            loadBlocksFromHtml(raw);
            PASTE_DRAFT_SNAPSHOT = savedDraft;
            renderBuilderCanvas();
            renderInspector();
        });

        const btnRow = document.createElement('div');
        btnRow.className = 'action-row';
        btnRow.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin-top:0.4rem;';

        const applyBtn = document.getElementById('applyRawHtmlButton') || document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.id = 'applyRawHtmlButton';
        applyBtn.className = 'btn-gold btn-sm';
        applyBtn.textContent = 'Aplicar';
        applyBtn.addEventListener('click', () => {
            const raw = String(ta.value || '').trim();
            if (!raw) {
                notifyStatus('ERROR');
                return;
            }
            const baseSnap = PASTE_DRAFT_SNAPSHOT || captureCanvasSnapshot();
            PASTE_DRAFT_SNAPSHOT = null;
            loadBlocksFromHtml(raw);
            const appliedSnap = captureCanvasSnapshot();
            CANVAS_UNDO_BASE = baseSnap;
            CANVAS_UNDO_CURRENT = appliedSnap;
            CANVAS_UNDO_TOGGLED = false;
            CANVAS_UNDO_STACK.push(appliedSnap);
            if (CANVAS_UNDO_STACK.length > 50) CANVAS_UNDO_STACK.shift();
            CANVAS_REDO_STACK = [];
            syncUndoButtonState();
            box.style.display = 'none';
            notifyStatus('HTML aplicado');
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.id = 'mgCancelPasteHtmlDraftBtn';
        cancelBtn.className = 'btn-teal btn-sm';
        cancelBtn.textContent = 'Cancelar';
        cancelBtn.addEventListener('click', () => {
            const snapToRestore = PASTE_DRAFT_SNAPSHOT;
            PASTE_DRAFT_SNAPSHOT = null;
            if (snapToRestore) {
                applyCanvasSnapshot(snapToRestore);
            }
            box.style.display = 'none';
        });

        btnRow.appendChild(applyBtn);
        btnRow.appendChild(cancelBtn);
        box.appendChild(ta);
        box.appendChild(btnRow);
    }

    const rawDrawer = document.getElementById('rawHtmlDrawer');
    if (rawDrawer) rawDrawer.classList.add('hidden-view');

    if (clipboardRow && clipboardRow.parentElement === actionsBody) {
        clipboardRow.insertAdjacentElement('afterend', box);
    } else if (box.parentElement !== actionsBody) {
        actionsBody.appendChild(box);
    }
    return box;
}

async function pasteCanvasHtmlButtonClick() {
    const actionsBody = document.getElementById('mgActionsBody');
    const row = actionsBody?.querySelector('.mg-actions-row');
    if (!actionsBody) return;

    const box = ensurePasteHtmlDraftBox(actionsBody, row);
    const ta = document.getElementById('campaignHtmlInput');
    const isOpen = box.style.display !== 'none';

    if (isOpen) {
        const snapToRestore = PASTE_DRAFT_SNAPSHOT;
        PASTE_DRAFT_SNAPSHOT = null;
        if (snapToRestore) {
            applyCanvasSnapshot(snapToRestore);
        }
        box.style.display = 'none';
        return;
    }

    PASTE_DRAFT_SNAPSHOT = captureCanvasSnapshot();
    box.style.display = 'block';
    if (ta) {
        ta.value = buildHtmlFromBlocks();
        ta.scrollTop = 0;
        ta.setSelectionRange(0, 0);
        ta.focus({ preventScroll: true });
    }
}

let CANVAS_TYPING_UNDO_TIMER = null;
let CANVAS_TYPING_BASE_SNAPSHOT = null;

function pushUndoSnapshot() {
    const draftBox = document.getElementById('mgPasteHtmlDraftBox');
    if (PASTE_DRAFT_SNAPSHOT && draftBox && draftBox.style.display !== 'none') {
        const snapToRestore = PASTE_DRAFT_SNAPSHOT;
        PASTE_DRAFT_SNAPSHOT = null;
        draftBox.style.display = 'none';
        applyCanvasSnapshot(snapToRestore);
        return;
    }

    const activeEl = document.activeElement;
    const isTextInput = Boolean(
        activeEl && (
            activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable
        )
    );

    const commitSnapshot = baseSnap => {
        const snap = captureCanvasSnapshot();
        const prev = baseSnap || CANVAS_UNDO_BASE || CANVAS_UNDO_STACK[CANVAS_UNDO_STACK.length - 1] || snap;
        if (snapshotsEqual(prev, snap)) {
            CANVAS_UNDO_BASE = prev;
            CANVAS_UNDO_CURRENT = snap;
            CANVAS_UNDO_TOGGLED = false;
            syncUndoButtonState();
            return;
        }
        CANVAS_UNDO_BASE = prev;
        CANVAS_UNDO_CURRENT = snap;
        CANVAS_UNDO_TOGGLED = false;
        CANVAS_UNDO_STACK = [prev, snap];
        CANVAS_REDO_STACK = [];
        syncUndoButtonState();
    };

    if (isTextInput) {
        if (!CANVAS_TYPING_BASE_SNAPSHOT) {
            CANVAS_TYPING_BASE_SNAPSHOT = CANVAS_UNDO_CURRENT || CANVAS_UNDO_BASE || captureCanvasSnapshot();
        }
        clearTimeout(CANVAS_TYPING_UNDO_TIMER);
        CANVAS_TYPING_UNDO_TIMER = setTimeout(() => {
            const base = CANVAS_TYPING_BASE_SNAPSHOT;
            CANVAS_TYPING_BASE_SNAPSHOT = null;
            CANVAS_TYPING_UNDO_TIMER = null;
            commitSnapshot(base);
        }, 650);
        return;
    }

    if (CANVAS_TYPING_UNDO_TIMER) {
        clearTimeout(CANVAS_TYPING_UNDO_TIMER);
        CANVAS_TYPING_UNDO_TIMER = null;
        const base = CANVAS_TYPING_BASE_SNAPSHOT;
        CANVAS_TYPING_BASE_SNAPSHOT = null;
        commitSnapshot(base);
        return;
    }

    commitSnapshot(null);
}

function syncUndoButtonState() {
    const canToggle = Boolean(CANVAS_UNDO_BASE && CANVAS_UNDO_CURRENT && !snapshotsEqual(CANVAS_UNDO_BASE, CANVAS_UNDO_CURRENT));
    ['undoCanvasButton', 'paletteUndoCanvasButton'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = !canToggle;
    });
}

function ensurePaletteUndoButton() {
    const resetBtn = document.getElementById('resetCampaignButton');
    const saveBtn = document.getElementById('saveCampaignButton');
    const saveRow = resetBtn?.closest('.action-row.builder-save-row')
        || saveBtn?.closest('.action-row.builder-save-row')
        || document.querySelector('.action-row.builder-save-row');
    if (!saveRow) return;

    saveRow.classList.add('builder-save-split-row');

    let leftZone = saveRow.querySelector('.builder-save-left-zone');
    if (!leftZone) {
        leftZone = document.createElement('div');
        leftZone.className = 'builder-save-left-zone';
        saveRow.appendChild(leftZone);
    }

    let rightZone = saveRow.querySelector('.builder-save-right-zone');
    if (!rightZone) {
        rightZone = document.createElement('div');
        rightZone.className = 'builder-save-right-zone';
        saveRow.appendChild(rightZone);
    }

    if (saveBtn && saveBtn.parentElement !== leftZone) {
        leftZone.appendChild(saveBtn);
    }

    let undoBtn = document.getElementById('paletteUndoCanvasButton');
    if (!undoBtn) {
        undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.id = 'paletteUndoCanvasButton';
        undoBtn.className = 'btn-teal btn-sm';
        undoBtn.disabled = true;
        undoBtn.title = 'Deshacer (Ctrl+Z)';
        undoBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i><span>Undo</span>';
        undoBtn.addEventListener('click', undoCanvasButtonClick);
    }

    if (resetBtn) {
        resetBtn.classList.remove('btn-gold');
        resetBtn.classList.add('btn-teal', 'btn-sm');
        resetBtn.innerHTML = '<i class="fa-solid fa-file-circle-plus"></i><span>Nueva</span>';
    }

    if (undoBtn.parentElement !== rightZone) rightZone.appendChild(undoBtn);
    if (resetBtn && resetBtn.parentElement !== rightZone) rightZone.appendChild(resetBtn);
}

function applyCanvasSnapshot(snap) {
    if (!snap) return;
    const titleEl = document.getElementById('campaignTitleInput');
    const colorEl = document.getElementById('campaignColorInput');
    if (titleEl) titleEl.value = snap.title;
    if (colorEl) colorEl.value = snap.color;
    setSelectedCompany(snap.company);
    if (typeof refreshAllColorPresets === 'function') {
        refreshAllColorPresets();
    }

    const prevBase = CANVAS_UNDO_BASE;
    const prevCurrent = CANVAS_UNDO_CURRENT;
    const prevToggled = CANVAS_UNDO_TOGGLED;

    if (snap.html) {
        loadBlocksFromHtml(snap.html);
        APP_STATE.builder.selectedBlockId = snap.selectedBlockId || (APP_STATE.builder.blocks[0]?.id || null);
        renderBuilderCanvas();
        renderInspector();
    } else {
        APP_STATE.builder.blocks = JSON.parse(JSON.stringify(snap.blocks || []));
        APP_STATE.builder.selectedBlockId = snap.selectedBlockId || null;
        renderBuilderCanvas();
        renderInspector();
    }

    CANVAS_UNDO_BASE = prevBase;
    CANVAS_UNDO_CURRENT = prevCurrent;
    CANVAS_UNDO_TOGGLED = prevToggled;

    syncUndoButtonState();
}

let CANVAS_UNDO_BASE = null;
let CANVAS_UNDO_CURRENT = null;
let CANVAS_UNDO_TOGGLED = false;

function undoCanvasAction() {
    if (!CANVAS_UNDO_BASE || !CANVAS_UNDO_CURRENT || snapshotsEqual(CANVAS_UNDO_BASE, CANVAS_UNDO_CURRENT)) {
        notifyStatus('Nada que deshacer');
        syncUndoButtonState();
        return;
    }

    if (!CANVAS_UNDO_TOGGLED) {
        CANVAS_UNDO_TOGGLED = true;
        applyCanvasSnapshot(CANVAS_UNDO_BASE);
        notifyStatus('Alternado a versión anterior');
    } else {
        CANVAS_UNDO_TOGGLED = false;
        applyCanvasSnapshot(CANVAS_UNDO_CURRENT);
        notifyStatus('Alternado a versión nueva');
    }
}

function redoCanvasAction() {
    undoCanvasAction();
}

function undoCanvasButtonClick() {
    undoCanvasAction();
}

function registerUndoShortcut() {
    if (window.__mgUndoShortcutBound) return;
    window.__mgUndoShortcutBound = true;
    document.addEventListener('keydown', ev => {
        if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'z') return;
        const active = document.activeElement;
        const isEditable = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
        if (isEditable) return;
        ev.preventDefault();
        if (ev.shiftKey) {
            redoCanvasAction();
        } else {
            undoCanvasAction();
        }
    });
}

function ensureCanvasTitleRow() {
    const bar = document.querySelector('.panel-bar.canvas-top-bar') || document.querySelector('.canvas-top-bar');
    if (!bar) return;

    const panel = bar.closest('.grid-panel');
    if (!panel) return;

    let titleRow = panel.querySelector('.canvas-title-row');
    if (!titleRow) {
        titleRow = document.createElement('div');
        titleRow.className = 'canvas-title-row';
        titleRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;margin-bottom:0.5rem;';
        panel.insertBefore(titleRow, bar);
    }

    const badge = bar.querySelector('.badge-gold, .panel-title, h2, h3');
    if (badge && badge.parentElement !== titleRow) {
        titleRow.appendChild(badge);
    }
}

function findSavedCampaignsHeaderBar() {
    const candidates = [
        document.getElementById('campaignsListContainer')?.closest('.grid-panel'),
        document.getElementById('campaignsCountBadge')?.closest('.grid-panel'),
        ...Array.from(document.querySelectorAll('.grid-panel'))
    ].filter(Boolean);

    for (const panel of candidates) {
        const txt = (panel.textContent || '').toLowerCase();
        if (txt.includes('saved campaigns') || txt.includes('campañas guardadas') || panel.querySelector('#campaignsListContainer')) {
            const bar = panel.querySelector('.panel-bar') || panel.firstElementChild;
            if (bar) return bar;
        }
    }
    return null;
}

function findSavedCampaignsDividerBar() {
    const dividerBlock = document.querySelector('.divider-block .panel-bar')
        || document.querySelector('[class*="divider-block"] .panel-bar');
    if (dividerBlock) return dividerBlock;

    const listContainer = document.getElementById('campaignsListContainer') || document.getElementById('campaignsCountBadge');
    const panel = listContainer ? listContainer.closest('.grid-panel, .divider-block, section, div') : null;
    if (panel) {
        const bar = panel.querySelector('.panel-bar');
        if (bar) return bar;
    }

    for (const bar of document.querySelectorAll('.panel-bar')) {
        const txt = (bar.textContent || '').toLowerCase();
        if (txt.includes('saved campaigns') || txt.includes('campañas guardadas')) {
            return bar;
        }
    }
    return null;
}

function layoutCanvasTopBarSplit() {
    ensureCanvasTitleRow();
    ensureSavedCampaignsTrashButton();

    const saveBtn = document.getElementById('saveCampaignTopButton') || document.querySelector('[id*="saveCampaign"]');
    const editBtn = document.getElementById('previewViewportEditBtn');
    if (!saveBtn || !editBtn) return;

    const panel = saveBtn.closest('.grid-panel') || saveBtn.parentElement;
    if (!panel) return;

    const strayCanvasDelBtn = document.getElementById('openCanvasDeletedCampaignsBtn');
    if (strayCanvasDelBtn) strayCanvasDelBtn.remove();

    const desktopBtn = document.getElementById('previewViewportDesktopBtn');
    const mobileBtn = document.getElementById('previewViewportMobileBtn');
    const undoBtn = document.getElementById('undoCanvasButton');
    const prevBtn = document.getElementById('openVarsPreviewModalBtn');
    const tplBtn = document.getElementById('openTemplatesModalBtn');

    const actionButtons = [editBtn, desktopBtn, mobileBtn, undoBtn, prevBtn, tplBtn].filter(Boolean);
    const oldContainers = new Set(actionButtons.map(b => b.parentElement).filter(Boolean));

    let splitWrap = panel.querySelector('.canvas-split-header');
    if (!splitWrap) {
        splitWrap = document.createElement('div');
        splitWrap.className = 'canvas-split-header';
        const titleRow = panel.querySelector('.canvas-title-row');
        if (titleRow) {
            titleRow.insertAdjacentElement('afterend', splitWrap);
        } else {
            panel.prepend(splitWrap);
        }
    }

    let leftZone = splitWrap.querySelector('.canvas-top-save-zone');
    if (!leftZone) {
        leftZone = document.createElement('div');
        leftZone.className = 'canvas-top-save-zone';
        splitWrap.appendChild(leftZone);
    }

    let rightZone = splitWrap.querySelector('.canvas-top-actions-zone');
    if (!rightZone) {
        rightZone = document.createElement('div');
        rightZone.className = 'canvas-top-actions-zone';
        splitWrap.appendChild(rightZone);
    }

    let row1 = rightZone.querySelector('.canvas-top-row-1');
    let row2 = rightZone.querySelector('.canvas-top-row-2');
    if (!row1) {
        row1 = document.createElement('div');
        row1.className = 'canvas-top-row-1';
        rightZone.appendChild(row1);
    }
    if (!row2) {
        row2 = document.createElement('div');
        row2.className = 'canvas-top-row-2';
        rightZone.appendChild(row2);
    }

    if (saveBtn.parentElement !== leftZone) leftZone.appendChild(saveBtn);

    [editBtn, desktopBtn, mobileBtn].forEach(el => {
        if (el && el.parentElement !== row1) row1.appendChild(el);
    });
    [undoBtn, prevBtn, tplBtn].forEach(el => {
        if (el && el.parentElement !== row2) row2.appendChild(el);
    });

    oldContainers.forEach(c => {
        if (c && c !== row1 && c !== row2 && c !== leftZone && c !== rightZone && c !== splitWrap && c !== panel) {
            if (c.children.length === 0 || (c.classList && c.classList.contains('panel-bar'))) {
                c.style.display = 'none';
            }
        }
    });
}

function ensureSavedCampaignsTrashButton() {
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4, .panel-bar, .section-heading, label, span, div'))
        .find(el => el.children.length === 0 && /^saved campaigns$/i.test((el.textContent || '').trim()));

    const headerRow = heading?.closest('.panel-bar, .panel-head, .toolbar-strip, .section-header') || heading?.parentElement;
    if (!headerRow) return;

    headerRow.classList.add('saved-campaigns-header-row');

    let btn = document.getElementById('openDeletedCampaignsTrashBtn');
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'openDeletedCampaignsTrashBtn';
        btn.className = 'btn-teal btn-sm saved-campaigns-trash-icon-btn';
        btn.setAttribute('aria-label', 'Campañas eliminadas');
        btn.title = 'Campañas eliminadas';
        btn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        btn.addEventListener('click', openDeletedCampaignsModalButtonClick);
    } else {
        btn.classList.add('saved-campaigns-trash-icon-btn');
        btn.setAttribute('aria-label', 'Campañas eliminadas');
        btn.title = 'Campañas eliminadas';
        btn.innerHTML = '<i class="fa-solid fa-trash"></i>';
    }

    if (btn.parentElement !== headerRow) {
        headerRow.appendChild(btn);
    }
}

function injectToolbarAndPaletteExtensions() {
    const strayCanvasDelBtn = document.getElementById('openCanvasDeletedCampaignsBtn');
    if (strayCanvasDelBtn) strayCanvasDelBtn.remove();

    const topBar = document.querySelector('.canvas-top-bar .action-row');
    if (topBar) {
        if (!document.getElementById('undoCanvasButton')) {
            const undoBtn = document.createElement('button');
            undoBtn.type = 'button';
            undoBtn.id = 'undoCanvasButton';
            undoBtn.className = 'btn-teal btn-sm';
            undoBtn.disabled = true;
            undoBtn.title = 'Deshacer (Ctrl+Z)';
            undoBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i><span>Undo</span>';
            undoBtn.addEventListener('click', undoCanvasButtonClick);
            topBar.appendChild(undoBtn);
        }

        if (!document.getElementById('openVarsPreviewModalBtn')) {
            const prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.id = 'openVarsPreviewModalBtn';
            prevBtn.className = 'btn-teal btn-sm';
            prevBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Vista previa</span>';
            prevBtn.addEventListener('click', openVariablesPreviewModalButtonClick);
            topBar.appendChild(prevBtn);
        }

        if (!document.getElementById('openTemplatesModalBtn')) {
            const tplBtn = document.createElement('button');
            tplBtn.type = 'button';
            tplBtn.id = 'openTemplatesModalBtn';
            tplBtn.className = 'btn-teal btn-sm';
            tplBtn.innerHTML = '<i class="fa-solid fa-layer-group"></i><span>Plantillas</span>';
            tplBtn.addEventListener('click', openTemplatesModalButtonClick);
            topBar.appendChild(tplBtn);
        }

        ensureSavedCampaignsTrashButton();
        layoutCanvasTopBarSplit();
    } else {
        ensureSavedCampaignsTrashButton();
    }

    ensurePaletteUndoButton();

    const palette = document.querySelector('.palette-list');
    if (palette) {
        PALETTE_ITEMS_EXTRA.forEach(item => {
            if (palette.querySelector(`[data-block-type="${item.type}"]`)) return;
            const div = document.createElement('div');
            div.className = 'palette-item';
            div.draggable = true;
            div.dataset.blockType = item.type;
            div.innerHTML = `<i class="fa-solid ${item.icon}"></i><span>${item.label}</span>`;
            palette.appendChild(div);
        });
    }

    syncUndoButtonState();
}



function getSectionHeightPx(block) {
    const h = Number(block?.heightPx);
    return Number.isFinite(h) && h > 0 ? Math.round(h) : 0;
}

function cloneSingleBlockExact(block) {
    const copy = JSON.parse(JSON.stringify(block));
    copy.id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (copy.type === 'section' && Array.isArray(copy.children)) {
        copy.children = cloneBlocksWithFreshIds(copy.children);
        normalizeSectionRatios(copy);
    }
    return copy;
}

function duplicateBlockById(blockId) {
    const nodeInfo = findBlockNode(APP_STATE.builder.blocks, blockId);
    if (!nodeInfo) return;
    pushUndoSnapshot();
    const replica = cloneSingleBlockExact(nodeInfo.block);
    nodeInfo.list.splice(nodeInfo.index + 1, 0, replica);
    APP_STATE.builder.selectedBlockId = replica.id;
    renderBuilderCanvas();
    renderInspector();
    pushUndoSnapshot();
    notifyStatus('Elemento duplicado');
}

function saveCurrentButtonAsPreset(block) {
    if (!block || block.type !== 'button') return;
    const rawName = prompt('Nombre del preset de botón:', block.label || 'Preset');
    if (!rawName || !rawName.trim()) return;
    const presets = loadButtonPresets();
    const newPreset = {
        id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: rawName.trim(),
        bgColor: block.bgColor || '#059669',
        gradientCss: block.gradientCss || 'none',
        textColor: block.textColor || '#ffffff',
        radius: block.radius !== undefined ? Number(block.radius) : 6,
        borderWidth: block.borderWidth !== undefined ? Number(block.borderWidth) : 0,
        borderColor: block.borderColor || block.bgColor || '#059669',
        widthPx: Number(block.widthPx) || 0,
        heightPx: Number(block.heightPx) || 0,
        fontSize: Number(block.fontSize) || 15,
        custom: true
    };
    presets.push(newPreset);
    saveButtonPresets(presets);
    notifyStatus(`Preset "${newPreset.name}" guardado`);
}

function removeButtonPresetById(presetId) {
    const defaultIds = new Set(DEFAULT_BUTTON_PRESETS.map(p => p.id));
    if (defaultIds.has(presetId)) return;
    const filtered = loadButtonPresets().filter(p => p.id !== presetId);
    saveButtonPresets(filtered);
    notifyStatus('Preset eliminado');
}

function loadButtonPresets() {
    let merged = DEFAULT_BUTTON_PRESETS.slice();
    try {
        const raw = localStorage.getItem(CANVAS_CONFIG.buttonPresetsStorageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) {
                const defaultMap = new Map(DEFAULT_BUTTON_PRESETS.map(p => [p.id, p]));
                merged = parsed.map(p => {
                    const def = defaultMap.get(p.id);
                    return def ? { ...def, ...p } : p;
                });
                DEFAULT_BUTTON_PRESETS.forEach(def => {
                    if (!merged.some(p => p.id === def.id)) merged.unshift(def);
                });
            }
        }
    } catch (e) {
        merged = DEFAULT_BUTTON_PRESETS.slice();
    }
    if (!window.APP_STATE || typeof window.APP_STATE !== 'object') {
        window.APP_STATE = {};
    }
    window.APP_STATE.buttonPresets = merged;
    return merged;
}

function saveButtonPresets(presets) {
    const list = Array.isArray(presets) ? presets : DEFAULT_BUTTON_PRESETS.slice();
    localStorage.setItem(CANVAS_CONFIG.buttonPresetsStorageKey, JSON.stringify(list));
    if (typeof APP_STATE !== 'undefined' && APP_STATE) {
        APP_STATE.buttonPresets = list;
    }
}

function setSelectedCompany(companyKey) {
    const normalized = getCompanyMeta(companyKey) === COMPANY_META.solark ? 'solark' : 'grupo6';
    const input = document.getElementById('campaignCompanyInput');
    if (input) input.value = normalized;
    document.querySelectorAll('.company-choice-btn').forEach(btn => {
        btn.classList.toggle('is-selected', btn.dataset.company === normalized);
    });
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
    picker.accept = 'image/*,.gif,.svg';
    picker.style.display = 'none';
    picker.addEventListener('change', () => {
        const file = picker.files && picker.files[0];
        if (file) uploadImageToWix(file, block);
        picker.remove();
    });
    document.body.appendChild(picker);
    picker.click();
}

function getFullBorderStyle(block, fallbackColor) {
    const bw = block.borderWidth !== undefined ? Number(block.borderWidth) : 1;
    if (!bw || bw <= 0) return 'border:none;';
    const bc = block.borderColor || block.accentColor || fallbackColor || 'rgba(148,163,184,0.25)';
    return `border:${bw}px solid ${bc};`;
}

function getCardSurfaceStyle(block) {
    const surface = block.surfaceColor || '#0a0f16';
    const grad = block.gradientCss;
    if (grad && grad !== 'none') {
        return `background-color:${surface};background-image:${grad};`;
    }
    return `background-color:${surface};background-image:none;`;
}

function normalizeSectionChildren(sectionBlock) {
    if (!Array.isArray(sectionBlock.children)) sectionBlock.children = [];
    const count = sectionBlock.children.length;
    if (count === 0) {
        sectionBlock.childRatios = [];
        return;
    }
    if (!Array.isArray(sectionBlock.childRatios) || sectionBlock.childRatios.length !== count) {
        sectionBlock.childRatios = Array.from({ length: count }, () => 1 / count);
        return;
    }
    const clean = sectionBlock.childRatios.map(v => Math.max(0.05, Number(v) || (1 / count)));
    const total = clean.reduce((a, b) => a + b, 0);
    sectionBlock.childRatios = clean.map(v => v / total);
}

function getGrid3x3Placement(posKey) {
    const map = {
        'top-left': { justifySelf: 'start', alignSelf: 'start', flexX: 'flex-start', flexY: 'flex-start' },
        'top-center': { justifySelf: 'center', alignSelf: 'start', flexX: 'center', flexY: 'flex-start' },
        'top-right': { justifySelf: 'end', alignSelf: 'start', flexX: 'flex-end', flexY: 'flex-start' },
        'center-left': { justifySelf: 'start', alignSelf: 'center', flexX: 'flex-start', flexY: 'center' },
        'center-center': { justifySelf: 'center', alignSelf: 'center', flexX: 'center', flexY: 'center' },
        'center-right': { justifySelf: 'end', alignSelf: 'center', flexX: 'flex-end', flexY: 'center' },
        'bottom-left': { justifySelf: 'start', alignSelf: 'end', flexX: 'flex-start', flexY: 'flex-end' },
        'bottom-center': { justifySelf: 'center', alignSelf: 'end', flexX: 'center', flexY: 'flex-end' },
        'bottom-right': { justifySelf: 'end', alignSelf: 'end', flexX: 'flex-end', flexY: 'flex-end' }
    };
    return map[posKey] || map['center-center'];
}

function rebalanceSectionPair(sectionBlock, splitIndex, leftPercent) {
    normalizeSectionChildren(sectionBlock);
    const ratios = sectionBlock.childRatios;
    if (splitIndex < 0 || splitIndex >= ratios.length - 1) return;
    const pairSum = ratios[splitIndex] + ratios[splitIndex + 1];
    const clampedLeft = Math.max(0.1, Math.min(pairSum - 0.1, (Number(leftPercent) / 100) * pairSum));
    ratios[splitIndex] = clampedLeft;
    ratios[splitIndex + 1] = pairSum - clampedLeft;
}

function attachSectionRowSplitters(containerEl, sectionBlock, onSplitChange) {
    const layout = sectionBlock.layout || 'row';
    if (layout !== 'row') return;
    normalizeSectionChildren(sectionBlock);
    const children = sectionBlock.children;
    if (children.length < 2) return;

    const childEls = Array.from(containerEl.children).filter(el => el.dataset && el.dataset.sectionChild === '1');
    if (childEls.length !== children.length) return;

    const applyRatiosToDom = () => {
        const totalGap = (children.length - 1) * (Number(sectionBlock.gap) || 0);
        childEls.forEach((el, idx) => {
            const ratio = sectionBlock.childRatios[idx] || (1 / children.length);
            el.style.flex = `0 0 calc((100% - ${totalGap}px) * ${ratio})`;
            el.style.width = `calc((100% - ${totalGap}px) * ${ratio})`;
            el.style.maxWidth = `calc((100% - ${totalGap}px) * ${ratio})`;
        });
    };

    applyRatiosToDom();

    for (let i = 0; i < children.length - 1; i++) {
        const splitter = document.createElement('div');
        splitter.className = 'section-row-splitter';
        splitter.draggable = false;
        splitter.addEventListener('dragstart', ev => ev.preventDefault());

        splitter.addEventListener('pointerdown', ev => {
            ev.preventDefault();
            ev.stopPropagation();
            splitter.setPointerCapture(ev.pointerId);
            const rect = containerEl.getBoundingClientRect();
            const startX = ev.clientX;
            const pairSum = (sectionBlock.childRatios[i] || 0.5) + (sectionBlock.childRatios[i + 1] || 0.5);
            const minRatio = 0.12;

            const onMove = moveEv => {
                if (!rect.width) return;
                const deltaRatio = (moveEv.clientX - startX) / rect.width;
                let nextA = (sectionBlock.childRatios[i] || 0.5) + deltaRatio;
                nextA = Math.max(minRatio, Math.min(pairSum - minRatio, nextA));
                const nextB = pairSum - nextA;
                sectionBlock.childRatios[i] = nextA;
                sectionBlock.childRatios[i + 1] = nextB;
                applyRatiosToDom();
            };

            const onUp = () => {
                splitter.removeEventListener('pointermove', onMove);
                splitter.removeEventListener('pointerup', onUp);
                splitter.removeEventListener('pointercancel', onUp);
                if (typeof onSplitChange === 'function') onSplitChange();
            };

            splitter.addEventListener('pointermove', onMove);
            splitter.addEventListener('pointerup', onUp);
            splitter.addEventListener('pointercancel', onUp);
        });

        childEls[i].insertAdjacentElement('afterend', splitter);
    }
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
        const firstPreset = loadButtonPresets()[0] || DEFAULT_BUTTON_PRESETS[0];
        return {
            id,
            type,
            mode: 'text',
            imageSrc: '',
            imageAlt: 'Botón',
            imageWidthPercent: 60,
            imageCropTop: 0,
            imageCropRight: 0,
            imageCropBottom: 0,
            imageCropLeft: 0,
            label: 'Ver más',
            url: 'https://solark.mx',
            bgColor: firstPreset.bgColor,
            gradientCss: firstPreset.gradientCss || 'none',
            textColor: firstPreset.textColor,
            radius: firstPreset.radius,
            borderWidth: firstPreset.borderWidth,
            borderColor: firstPreset.borderColor,
            widthPx: firstPreset.widthPx || 0,
            heightPx: firstPreset.heightPx || 0,
            fontSize: firstPreset.fontSize || 15,
            align: 'center'
        };
    }
    if (type === 'spacer') {
        return { id, type: 'spacer', height: 24 };
    }
    if (type === 'badge') {
        return {
            id,
            type,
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
            type,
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
            type,
            itemsText: 'Elementos: caja, circulo\nBeneficio: ahorro energético\nPaso: agenda tu visita',
            color: '#1f2937',
            size: 14,
            bulletStyle: 'disc',
            boldBeforeColon: true
        };
    }
    if (type === 'product-card') {
        return {
            id,
            type,
            image: '',
            title: 'Producto o Solución Destacada',
            price: '$12,900 MXN',
            benefit: 'Instalación incluida y monitoreo inteligente 24/7.',
            buttonLabel: 'Solicitar cotización',
            buttonUrl: 'https://solark.mx',
            accentColor: '#34d399',
            surfaceColor: '#0a0f16',
            gradientCss: 'none',
            textColor: '#e8eef5',
            mutedColor: '#8a99ab',
            borderWidth: 1,
            borderColor: '#10b981',
            radius: 10,
            paddingPx: 18,
            titleSizePx: 17,
            bodySizePx: 14
        };
    }
    if (type === 'comparison') {
        return {
            id,
            type,
            title: 'Comparativa de Planes',
            columns: ['Plan Básico', 'Plan Pro'],
            rows: [
                { label: 'Capacidad', a: 'Estándar', b: 'Ilimitada' },
                { label: 'Soporte', a: 'Horario hábil', b: 'Prioritario 24/7' }
            ]
        };
    }
    if (type === 'testimonial') {
        return {
            id,
            type,
            quote: 'Excelente servicio y resultados medibles desde el primer mes.',
            author: 'Carlos Mendoza',
            role: 'Director de Operaciones',
            avatarUrl: '',
            accentColor: '#38bdf8',
            surfaceColor: '#0a0f16',
            gradientCss: 'none',
            textColor: '#e8eef5',
            mutedColor: '#8a99ab',
            borderWidth: 1,
            borderColor: '#38bdf8',
            radius: 10,
            paddingPx: 18,
            quoteSizePx: 14,
            avatarSizePx: 42
        };
    }
    if (type === 'footer-brand') {
        const company = document.getElementById('campaignCompanyInput')?.value || 'solark';
        return {
            id,
            type,
            company,
            legalText: 'Recibes este mensaje porque estás suscrito a nuestras comunicaciones.',
            links: [
                { label: 'Sitio Web', url: company === 'solark' ? 'https://solark.mx' : 'https://constructorag6.com' },
                { label: 'Contacto', url: company === 'solark' ? 'https://solark.mx' : 'https://constructorag6.com' }
            ],
            address: 'Baja California, México',
            accentColor: '#34d399',
            surfaceColor: '#05080c',
            gradientCss: 'none',
            textColor: '#e8eef5',
            mutedColor: '#8a99ab',
            borderWidth: 1,
            borderColor: '#10b981',
            radius: 10,
            paddingPx: 18,
            bodySizePx: 11
        };
    }
    if (type === 'section') {
        return {
            id,
            type: 'section',
            widthPercent: 100,
            heightPx: 0,
            layout: 'column',
            gap: 12,
            children: [],
            childRatios: []
        };
    }
    return { id, type: 'divider', color: '#d1d5db' };
}

function sanitizeImageSrc(src) {
    const clean = String(src || '').trim();
    if (!clean) return '';
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:image/svg+xml')) {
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

function normalizeSectionRatios(sectionBlock) {
    if (!Array.isArray(sectionBlock.children)) sectionBlock.children = [];
    const count = sectionBlock.children.length;
    if (count === 0) {
        sectionBlock.childRatios = [];
        return;
    }
    if (!Array.isArray(sectionBlock.childRatios) || sectionBlock.childRatios.length !== count) {
        sectionBlock.childRatios = Array.from({ length: count }, () => 1 / count);
        return;
    }
    const clean = sectionBlock.childRatios.map(v => Math.max(0.05, Number(v) || (1 / count)));
    const sum = clean.reduce((a, b) => a + b, 0);
    sectionBlock.childRatios = clean.map(v => v / sum);
}

function setLeadingChildPercent(sectionBlock, targetIndex, targetPercent) {
    normalizeSectionRatios(sectionBlock);
    const ratios = sectionBlock.childRatios;
    const count = ratios.length;
    if (count < 2 || targetIndex < 0 || targetIndex >= count - 1) return;

    const minEach = 0.08;
    const maxLead = 1 - minEach * (count - 1);
    const leadRatio = Math.max(minEach, Math.min(maxLead, (Number(targetPercent) || 50) / 100));
    ratios[targetIndex] = leadRatio;

    const otherIndices = [];
    let otherSum = 0;
    for (let i = 0; i < count; i++) {
        if (i !== targetIndex) {
            otherIndices.push(i);
            otherSum += ratios[i];
        }
    }

    const remaining = 1 - leadRatio;
    if (otherSum > 0) {
        otherIndices.forEach(i => {
            ratios[i] = (ratios[i] / otherSum) * remaining;
        });
    } else {
        const equalShare = remaining / otherIndices.length;
        otherIndices.forEach(i => {
            ratios[i] = equalShare;
        });
    }
}

function attachSectionDividers(containerEl, sectionBlock, onCommit) {
    const layout = sectionBlock.layout || 'column';
    if (layout !== 'row' && layout !== 'column') return;
    normalizeSectionRatios(sectionBlock);
    const children = sectionBlock.children;
    if (children.length < 2) return;

    const childWrappers = Array.from(containerEl.children).filter(
        el => el.dataset && el.dataset.sectionSlot === '1'
    );
    if (childWrappers.length !== children.length) return;

    const isRow = layout === 'row';
    const gap = Math.max(0, Number(sectionBlock.gap) || 12);
    const dividerSize = 8;
    const totalDividersSize = (children.length - 1) * dividerSize;
    const totalGap = (children.length - 1) * gap;

    const applySizes = () => {
        childWrappers.forEach((slotEl, idx) => {
            const ratio = sectionBlock.childRatios[idx] || (1 / children.length);
            if (isRow) {
                const expr = `calc((100% - ${totalGap + totalDividersSize}px) * ${ratio})`;
                slotEl.style.flex = `0 0 ${expr}`;
                slotEl.style.width = expr;
                slotEl.style.maxWidth = expr;
                slotEl.style.height = '';
            } else {
                const expr = `calc((100% - ${totalGap + totalDividersSize}px) * ${ratio})`;
                slotEl.style.flex = `0 0 ${expr}`;
                slotEl.style.height = expr;
                slotEl.style.width = '100%';
            }
        });
    };

    applySizes();

    for (let i = 0; i < children.length - 1; i++) {
        const line = document.createElement('div');
        line.className = isRow ? 'section-divider-v' : 'section-divider-h';
        line.draggable = false;
        line.addEventListener('dragstart', ev => ev.preventDefault());

        line.addEventListener('pointerdown', ev => {
            ev.preventDefault();
            ev.stopPropagation();
            line.setPointerCapture(ev.pointerId);

            const rect = containerEl.getBoundingClientRect();
            const totalAxis = isRow ? rect.width : rect.height;
            if (!totalAxis) return;

            const startCoord = isRow ? ev.clientX : ev.clientY;
            const startRatio = sectionBlock.childRatios[i] || (1 / children.length);

            const onMove = moveEv => {
                const curCoord = isRow ? moveEv.clientX : moveEv.clientY;
                const deltaRatio = (curCoord - startCoord) / totalAxis;
                const nextPct = (startRatio + deltaRatio) * 100;
                setLeadingChildPercent(sectionBlock, i, nextPct);
                applySizes();
            };

            const onUp = () => {
                line.removeEventListener('pointermove', onMove);
                line.removeEventListener('pointerup', onUp);
                line.removeEventListener('pointercancel', onUp);
                if (typeof onCommit === 'function') onCommit();
            };

            line.addEventListener('pointermove', onMove);
            line.addEventListener('pointerup', onUp);
            line.addEventListener('pointercancel', onUp);
        });

        childWrappers[i].insertAdjacentElement('afterend', line);
    }
}

function findParentSectionBlock(blocks, targetId, parent = null) {
    for (let i = 0; i < (blocks || []).length; i++) {
        const b = blocks[i];
        if (b.id === targetId) return parent;
        if (b.type === 'section' && Array.isArray(b.children)) {
            const found = findParentSectionBlock(b.children, targetId, b);
            if (found) return found;
        }
    }
    return null;
}

function renderBlockHtml(block) {
    if (block.type === 'heading') {
        return `<h2 style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;${buildTextStyle(block, '700')}">${block.text}</h2>`;
    }
    if (block.type === 'text') {
        return `<p style="margin:0;color:${block.color};text-align:${block.align};font-size:${block.size}px;line-height:1.6;${buildTextStyle(block, '400')}">${block.text}</p>`;
    }
    if (block.type === 'image') {
        const src = sanitizeImageSrc(block.src);
        const align = block.align || 'center';
        const widthPct = Math.max(10, Math.min(100, Number(block.widthPercent) || 80));
        const top = Number(block.cropTop) || 0;
        const right = Number(block.cropRight) || 0;
        const bottom = Number(block.cropBottom) || 0;
        const left = Number(block.cropLeft) || 0;
        const clip = `inset(${top}% ${right}% ${bottom}% ${left}%)`;

        if (!src) {
            return `<div style="text-align:${align};"><div class="image-empty-slot" style="display:inline-block;width:${widthPct}%;padding:24px;border:1px dashed #6b7280;border-radius:6px;color:#6b7280;font-family:Arial,Helvetica,sans-serif;">Sin imagen cargada</div></div>`;
        }

        const imgHtml = `<img src="${src}" alt="${escapeHtmlBasic(block.alt || 'Imagen')}" draggable="false" style="width:${widthPct}%;max-width:100%;height:auto;display:inline-block;clip-path:${clip};">`;
        const wrapped = block.linkUrl
            ? `<a href="${block.linkUrl}" target="_blank" rel="noopener noreferrer">${imgHtml}</a>`
            : imgHtml;

        return `<div style="text-align:${align};">${wrapped}</div>`;
    }
    if (block.type === 'button') {
        const align = block.align || 'center';
        const href = block.url || '#';
        const r = block.radius !== undefined ? block.radius : 4;
        const bw = block.borderWidth !== undefined ? block.borderWidth : 0;
        const bc = block.borderColor || block.bgColor;
        const fs = block.fontSize || 15;
        const bgStyle = getButtonBackgroundStyle(block);
        const wStyle = Number(block.widthPx) > 0
            ? `width:${Number(block.widthPx)}px;box-sizing:border-box;text-align:center;`
            : '';
        const hStyle = Number(block.heightPx) > 0
            ? `height:${Number(block.heightPx)}px;line-height:${Number(block.heightPx)}px;padding-top:0;padding-bottom:0;`
            : 'padding:10px 22px;';

        let innerContent = block.label;
        if (block.mode === 'image') {
            const widthPct = Math.max(10, Math.min(100, Number(block.imageWidthPercent ?? block.widthPercent) || 100));
            const top = Number(block.imageCropTop ?? block.cropTop) || 0;
            const right = Number(block.imageCropRight ?? block.cropRight) || 0;
            const bottom = Number(block.imageCropBottom ?? block.cropBottom) || 0;
            const left = Number(block.imageCropLeft ?? block.cropLeft) || 0;
            const clip = `inset(${top}% ${right}% ${bottom}% ${left}%)`;
            const src = sanitizeImageSrc(block.imageSrc || block.src);
            if (!src) {
                innerContent = `<span class="image-empty-slot button-image-empty-slot" style="display:inline-block;padding:4px 8px;color:${block.textColor};">Subir imagen</span>`;
            } else {
                const maxH = Number(block.heightPx) > 0 ? `max-height:${Math.max(16, Number(block.heightPx) - bw * 2 - 8)}px;` : 'max-height:48px;';
                innerContent = `<img class="gbtn-img" src="${src}" alt="${escapeHtmlBasic(block.imageAlt || block.label || 'Botón')}" draggable="false" style="width:${widthPct}%;max-width:100%;${maxH}height:auto;object-fit:contain;clip-path:${clip};display:inline-block;vertical-align:middle;">`;
            }
        }

        return `<div style="text-align:${align};"><a href="${href}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;overflow:hidden;${hStyle}${wStyle}${bgStyle}color:${block.textColor};border:${bw}px solid ${bc};border-radius:${r}px;text-decoration:none;font-weight:700;font-size:${fs}px;font-family:Arial,Helvetica,sans-serif;">${innerContent}</a></div>`;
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
    if (block.type === 'product-card') {
        const accent = block.accentColor || '#34d399';
        const textCol = block.textColor || '#e8eef5';
        const mutedCol = block.mutedColor || '#8a99ab';
        const radius = block.radius !== undefined ? block.radius : 10;
        const pad = block.paddingPx !== undefined ? block.paddingPx : 18;
        const titleSize = block.titleSizePx || 17;
        const bodySize = block.bodySizePx || 14;
        const borderCss = getFullBorderStyle(block, accent);
        const surfaceCss = getCardSurfaceStyle(block);
        const imgSrc = sanitizeImageSrc(block.image);
        const imgHtml = imgSrc ? `<img class="gpc-img" src="${imgSrc}" alt="${escapeHtmlBasic(block.title)}" draggable="false" style="width:100%;max-height:220px;object-fit:cover;display:block;border-radius:6px;margin-bottom:14px;">` : '';
        return `<div class="gmail-product-card" style="${surfaceCss}${borderCss}border-radius:${radius}px;padding:${pad}px;color:${textCol};font-family:Arial,Helvetica,sans-serif;">${imgHtml}<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px;"><div class="gpc-title" style="font-size:${titleSize}px;font-weight:700;color:${textCol};">${block.title || ''}</div><div class="gpc-price" style="font-size:${titleSize - 1}px;font-weight:700;color:${accent};white-space:nowrap;">${block.price || ''}</div></div><div class="gpc-benefit" style="font-size:${bodySize}px;color:${mutedCol};line-height:1.55;margin-bottom:16px;">${block.benefit || ''}</div><a class="gpc-btn" href="${block.buttonUrl || '#'}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;background:${accent};color:#04120e;font-weight:700;font-size:${Math.max(12, bodySize - 1)}px;text-decoration:none;border-radius:6px;">${block.buttonLabel || 'Ver más'}</a></div>`;
    }
    if (block.type === 'comparison') {
        const cols = Array.isArray(block.columns) ? block.columns : ['Opción A', 'Opción B'];
        const rows = Array.isArray(block.rows) ? block.rows : [];
        const rowsHtml = rows.map(r => `<tr><td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#111827;">${r.label || ''}</td><td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">${r.a || ''}</td><td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">${r.b || ''}</td></tr>`).join('');
        return `<div class="gmail-comparison" style="font-family:Arial,Helvetica,sans-serif;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;background:#ffffff;"><div class="gc-title" style="padding:10px 12px;background:#111827;color:#ffffff;font-weight:700;font-size:15px;">${block.title || ''}</div><table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr style="background:#f3f4f6;"><th style="padding:8px 10px;text-align:left;color:#374151;">Característica</th><th class="gc-col-a" style="padding:8px 10px;text-align:left;color:#111827;">${cols[0] || ''}</th><th class="gc-col-b" style="padding:8px 10px;text-align:left;color:#111827;">${cols[1] || ''}</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
    }
    if (block.type === 'testimonial') {
        const accent = block.accentColor || '#38bdf8';
        const textCol = block.textColor || '#e8eef5';
        const mutedCol = block.mutedColor || '#8a99ab';
        const radius = block.radius !== undefined ? block.radius : 10;
        const pad = block.paddingPx !== undefined ? block.paddingPx : 18;
        const quoteSize = block.quoteSizePx || 14;
        const avatarSize = block.avatarSizePx || 42;
        const borderCss = getFullBorderStyle(block, accent);
        const surfaceCss = getCardSurfaceStyle(block);
        const avSrc = sanitizeImageSrc(block.avatarUrl);
        const avHtml = avSrc ? `<img class="gt-avatar" src="${avSrc}" alt="${escapeHtmlBasic(block.author)}" draggable="false" style="width:${avatarSize}px;height:${avatarSize}px;border-radius:50%;object-fit:cover;border:1px solid ${accent};flex-shrink:0;">` : '';
        return `<div class="gmail-testimonial" style="${surfaceCss}${borderCss}border-radius:${radius}px;padding:${pad}px;color:${textCol};font-family:Arial,Helvetica,sans-serif;"><div class="gt-quote" style="font-style:italic;color:${textCol};font-size:${quoteSize}px;line-height:1.6;margin-bottom:14px;">"${block.quote || ''}"</div><div style="display:flex;align-items:center;gap:12px;">${avHtml}<div><div class="gt-author" style="font-weight:700;font-size:${Math.max(12, quoteSize - 1)}px;color:${accent};">${block.author || ''}</div><div class="gt-role" style="font-size:${Math.max(11, quoteSize - 2)}px;color:${mutedCol};">${block.role || ''}</div></div></div></div>`;
    }
    if (block.type === 'footer-brand') {
        const meta = getCompanyMeta(block.company);
        const accent = block.accentColor || meta.color || '#34d399';
        const textCol = block.textColor || '#e8eef5';
        const mutedCol = block.mutedColor || '#8a99ab';
        const radius = block.radius !== undefined ? block.radius : 10;
        const pad = block.paddingPx !== undefined ? block.paddingPx : 18;
        const bodySize = block.bodySizePx || 11;
        const borderCss = getFullBorderStyle(block, accent);
        const surfaceCss = getCardSurfaceStyle(block);
        const linksHtml = (block.links || []).map(l => `<a href="${l.url || '#'}" target="_blank" rel="noopener noreferrer" style="color:${accent};text-decoration:none;font-weight:600;margin:0 10px;font-size:${bodySize + 1}px;">${l.label || ''}</a>`).join('');
        return `<div class="gmail-footer-brand" data-company="${block.company || 'solark'}" style="${surfaceCss}${borderCss}border-radius:${radius}px;padding:${pad}px;color:${textCol};text-align:center;font-family:Arial,Helvetica,sans-serif;"><div style="font-weight:700;color:${accent};font-size:${bodySize + 3}px;margin-bottom:8px;">${meta.label}</div><div class="gfb-links" style="margin-bottom:10px;">${linksHtml}</div><div class="gfb-legal" style="font-size:${bodySize}px;color:${mutedCol};line-height:1.5;margin-bottom:4px;">${block.legalText || ''}</div><div class="gfb-address" style="font-size:${bodySize}px;color:${mutedCol};">${block.address || ''}</div></div>`;
    }
    if (block.type === 'section') {
        normalizeSectionRatios(block);
        const w = Math.max(10, Math.min(100, Number(block.widthPercent) || 100));
        const h = getSectionHeightPx(block);
        const gap = Math.max(0, Number(block.gap) || 12);
        const layout = block.layout || 'column';
        const align = block.align || 'left';
        const children = block.children || [];
        const count = children.length;
        const totalGap = Math.max(0, count - 1) * gap;
        const dividerSize = count >= 2 ? (count - 1) * 8 : 0;
        const ratiosAttr = block.childRatios.map(r => Number(r).toFixed(4)).join(',');
        const heightStyle = h > 0 ? `height:${h}px;min-height:${h}px;` : '';
        const marginStyle = align === 'center'
            ? 'margin-left:auto;margin-right:auto;'
            : (align === 'right' ? 'margin-left:auto;margin-right:0;' : 'margin-left:0;margin-right:auto;');

        const childrenHtml = children.map((child, idx) => {
            const pos = getGrid3x3Placement(child.selfAlign);
            const innerHtml = renderBlockHtml(child);
            const ratio = block.childRatios[idx] || (1 / Math.max(1, count));

            if (layout === 'row') {
                const expr = count > 1
                    ? `calc((100% - ${totalGap + dividerSize}px) * ${ratio})`
                    : '100%';
                return `<div data-section-slot="1" data-ratio="${ratio.toFixed(4)}" style="flex:0 0 ${expr};width:${expr};max-width:${expr};min-width:0;box-sizing:border-box;display:flex;justify-content:${pos.flexX};align-items:${pos.flexY};">${innerHtml}</div>`;
            }
            if (layout === 'column') {
                const expr = count > 1
                    ? `calc((100% - ${totalGap + dividerSize}px) * ${ratio})`
                    : 'auto';
                const hStyle = count > 1 ? `flex:0 0 ${expr};height:${expr};` : 'width:100%;';
                return `<div data-section-slot="1" data-ratio="${ratio.toFixed(4)}" style="width:100%;min-height:0;box-sizing:border-box;display:flex;justify-content:${pos.flexX};align-items:${pos.flexY};${hStyle}">${innerHtml}</div>`;
            }
            return `<div data-section-slot="1" data-ratio="${ratio.toFixed(4)}" style="min-width:0;box-sizing:border-box;display:grid;justify-items:${pos.justifySelf};align-items:${pos.alignSelf};">${innerHtml}</div>`;
        }).join('\n');

        let displayStyle = `display:flex;flex-direction:column;gap:${gap}px;`;
        if (layout === 'row') {
            displayStyle = `display:flex;flex-direction:row;flex-wrap:nowrap;align-items:stretch;gap:${gap}px;`;
        } else if (layout === 'grid') {
            displayStyle = `display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:${gap}px;`;
        }
        return `<div class="gmail-section" data-layout="${layout}" data-align="${align}" data-gap="${gap}" data-width="${w}" data-height="${h}" data-ratios="${ratiosAttr}" style="width:${w}%;${marginStyle}${heightStyle}box-sizing:border-box;${displayStyle}">${childrenHtml}</div>`;
    }
    return `<hr style="border:none;border-top:1px solid ${block.color};margin:8px 0;">`;
}
 

const UNSUBSCRIBE_FOOTER_CONFIG = {
    baseUrl: 'https://mailgrid.solark.mx/#/unsub#',
    textBefore: 'Este es un correo automatizado, por favor no respondas a este mensaje. Si no deseas recibir más correos, desuscríbete haciendo clic aquí: ',
    linkLabel: 'Desuscribir'
};

function stripUnsubscribeFooterHtml(html) {
    return String(html || '')
        .replace(/<p[^>]*>[\s\S]*?(?:desuscr[ií]bete haciendo clic aqu[ií]|haz clic aqu[ií] para darte de baja):[\s\S]*?<\/p>/gi, '')
        .trim();
}

function ensureUnsubscribeFooterInHtml(htmlContent, contactIdToken = '{{contactId}}') {
    const raw = String(htmlContent || '').trim();
    const footerHtml = buildUnsubscribeFooterHtml(contactIdToken);
    if (!raw) return footerHtml;
    const withoutFooter = stripUnsubscribeFooterHtml(raw);
    return withoutFooter ? `${withoutFooter}\n${footerHtml}` : footerHtml;
}

function buildUnsubscribeFooterHtml(contactIdToken = '{{contactId}}') {
    const cleanToken = String(contactIdToken || '{{contactId}}').trim() || '{{contactId}}';
    const href = `${UNSUBSCRIBE_FOOTER_CONFIG.baseUrl}${encodeURIComponent(cleanToken)}`;
    return `<p style="margin:0;color:#969696;text-align:center;font-size:13px;line-height:1.6;font-family:Arial, Helvetica, sans-serif;font-weight:400;font-style:italic;text-decoration:none;"><font face="Courier New, Courier, monospace">Este es un correo automatizado, por favor no respondas a este mensaje. Si no deseas recibir más correos, haz clic aquí para darte de baja: <a href="${href}" target="_blank" rel="noopener noreferrer" style="color:#969696;font-style:italic;font-weight:700;text-decoration:underline;">Dar de baja</a></font></p>`;
}

function buildCampaignHtmlForSave(contactIdToken = '{{contactId}}') {
    const blocksHtml = buildHtmlFromBlocks();
    return ensureUnsubscribeFooterInHtml(blocksHtml, contactIdToken);
}

function renderUnsubscribeViewIfNeeded() {
    const hash = String(window.location.hash || '');
    const match = hash.match(/^#\/unsub(?:[#/](.+))?$/i);
    if (!match) return false;

    const contactId = decodeURIComponent(String(match[1] || '')).trim();
    const gateView = document.getElementById('gateView');
    const workspaceView = document.getElementById('workspaceView');
    if (gateView) gateView.classList.add('hidden-view');
    if (workspaceView) workspaceView.classList.add('hidden-view');

    let view = document.getElementById('unsubscribeStandaloneView');
    if (!view) {
        view = document.createElement('div');
        view.id = 'unsubscribeStandaloneView';
        view.style.cssText = 'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;background:#05080c;color:#e8eef5;font-family:Arial,Helvetica,sans-serif;';
        view.innerHTML = `
            <div style="width:100%;max-width:520px;text-align:center;">
                <img src="logo.svg" alt="MailGrid" style="width:min(320px,80vw);height:auto;margin:0 auto 1.5rem;display:block;">
                <p id="unsubscribeStatusMessage" style="margin:0;font-size:18px;line-height:1.6;color:#e8eef5;">Procesando solicitud...</p>
            </div>
        `;
        document.body.appendChild(view);
    }
    view.classList.remove('hidden-view');

    const msgEl = document.getElementById('unsubscribeStatusMessage');
    if (!contactId) {
        if (msgEl) msgEl.textContent = 'Te has dado de baja correctamente de nuestro boletin de correos';
        return true;
    }

    const endpointBase = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.endpointBase)
        ? APP_CONFIG.endpointBase
        : 'https://solark.mx/_functions';

    fetch(`${endpointBase}/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId })
    })
        .then(() => {
            if (msgEl) msgEl.textContent = 'Te has dado de baja correctamente de nuestro boletin de correos';
        })
        .catch(() => {
            if (msgEl) msgEl.textContent = 'Te has dado de baja correctamente de nuestro boletin de correos';
        });

    return true;
}

function buildHtmlFromBlocks() {
    const baseHtml = APP_STATE.builder.blocks.map(renderBlockHtml).join('\n');
    return ensureUnsubscribeFooterInHtml(baseHtml, '{{contactId}}');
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
    const cleanHtml = stripUnsubscribeFooterHtml(html);
    if (!cleanHtml) {
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        document.getElementById('campaignHtmlInput').value = '';
        CANVAS_UNDO_STACK = [];
        CANVAS_REDO_STACK = [];
        renderBuilderCanvas();
        renderInspector();
        return;
    }
    const parseElementNodes = nodes => {
        const result = [];
        nodes.forEach((node, i) => {
            const id = `blk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
            const tag = node.tagName.toLowerCase();
            if (node.classList && node.classList.contains('gmail-section')) {
                const layout = node.dataset.layout || 'column';
                const align = node.dataset.align || 'left';
                const gap = parsePxNumber(node.dataset.gap || node.style.gap, 12);
                const widthPercent = parsePxNumber(node.dataset.width || node.style.width, 100);
                const heightPx = Math.max(0, parsePxNumber(node.dataset.height || node.style.height, 0));
                const children = parseElementNodes(Array.from(node.children));
                const ratiosAttr = String(node.dataset.ratios || '').trim();
                const childRatios = ratiosAttr
                    ? ratiosAttr.split(',').map(v => Number(v)).filter(n => Number.isFinite(n) && n > 0)
                    : [];
                result.push({
                    id,
                    type: 'section',
                    widthPercent: Math.max(10, Math.min(100, widthPercent)),
                    heightPx,
                    align,
                    layout,
                    gap,
                    children,
                    childRatios
                });
                return;
            }
            if (node.classList && node.classList.contains('gmail-product-card')) {
                const imgEl = node.querySelector('.gpc-img');
                const btnEl = node.querySelector('.gpc-btn');
                result.push({
                    id,
                    type: 'product-card',
                    image: imgEl ? (imgEl.getAttribute('src') || '') : '',
                    title: node.querySelector('.gpc-title')?.textContent || '',
                    price: node.querySelector('.gpc-price')?.textContent || '',
                    benefit: node.querySelector('.gpc-benefit')?.textContent || '',
                    buttonLabel: btnEl?.textContent || 'Ver más',
                    buttonUrl: btnEl?.getAttribute('href') || 'https://solark.mx',
                    accentColor: parseColorToHex(node.style.borderTopColor, '#059669')
                });
                return;
            }
            if (node.classList && node.classList.contains('gmail-comparison')) {
                const colA = node.querySelector('.gc-col-a')?.textContent || 'Opción A';
                const colB = node.querySelector('.gc-col-b')?.textContent || 'Opción B';
                const rows = Array.from(node.querySelectorAll('tbody tr')).map(tr => {
                    const tds = tr.querySelectorAll('td');
                    return {
                        label: tds[0]?.textContent || '',
                        a: tds[1]?.textContent || '',
                        b: tds[2]?.textContent || ''
                    };
                });
                result.push({
                    id,
                    type: 'comparison',
                    title: node.querySelector('.gc-title')?.textContent || '',
                    columns: [colA, colB],
                    rows: rows.length ? rows : [{ label: 'Detalle', a: '-', b: '-' }]
                });
                return;
            }
            if (node.classList && node.classList.contains('gmail-testimonial')) {
                const rawQuote = node.querySelector('.gt-quote')?.textContent || '';
                const avEl = node.querySelector('.gt-avatar');
                result.push({
                    id,
                    type: 'testimonial',
                    quote: rawQuote.replace(/^"|"$/g, ''),
                    author: node.querySelector('.gt-author')?.textContent || '',
                    role: node.querySelector('.gt-role')?.textContent || '',
                    avatarUrl: avEl ? (avEl.getAttribute('src') || '') : '',
                    accentColor: parseColorToHex(node.style.borderLeftColor, '#059669')
                });
                return;
            }
            if (node.classList && node.classList.contains('gmail-footer-brand')) {
                const links = Array.from(node.querySelectorAll('.gfb-links a')).map(a => ({
                    label: a.textContent || '',
                    url: a.getAttribute('href') || '#'
                }));
                result.push({
                    id,
                    type: 'footer-brand',
                    company: node.dataset.company || 'solark',
                    legalText: node.querySelector('.gfb-legal')?.textContent || '',
                    links,
                    address: node.querySelector('.gfb-address')?.textContent || ''
                });
                return;
            }
            if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
                result.push({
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
                result.push({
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
                result.push({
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
                result.push({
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
                result.push({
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
                result.push({
                    id,
                    type: 'spacer',
                    height: parsePxNumber(node.style.height, 24)
                });
                return;
            }
            const anchor = tag === 'a' ? node : node.querySelector('a');
            const img = node.querySelector('img');
            const firstPreset = loadButtonPresets()[0] || DEFAULT_BUTTON_PRESETS[0];
            if (anchor && img && img.classList && img.classList.contains('gbtn-img')) {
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
                const bgImg = String(anchor.style.backgroundImage || '').trim();
                const bgRaw = String(anchor.style.background || '').trim();
                const gradientCss = bgImg && bgImg !== 'none'
                    ? bgImg
                    : (/gradient\(/i.test(bgRaw) ? bgRaw : 'none');
                result.push({
                    id,
                    type: 'button',
                    mode: 'image',
                    imageSrc: img.getAttribute('src') || '',
                    imageAlt: img.getAttribute('alt') || 'Botón',
                    imageWidthPercent: parsePxNumber(img.style.width, 60),
                    imageCropTop: cropTop,
                    imageCropRight: cropRight,
                    imageCropBottom: cropBottom,
                    imageCropLeft: cropLeft,
                    label: img.getAttribute('alt') || 'Ver más',
                    url: anchor.getAttribute('href') || 'https://solark.mx',
                    bgColor: parseColorToHex(anchor.style.backgroundColor || anchor.style.background, firstPreset.bgColor),
                    gradientCss,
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
                result.push({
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
                const bgImg = String(anchor.style.backgroundImage || '').trim();
                const bgRaw = String(anchor.style.background || '').trim();
                const gradientCss = bgImg && bgImg !== 'none'
                    ? bgImg
                    : (/gradient\(/i.test(bgRaw) ? bgRaw : 'none');
                result.push({
                    id,
                    type: 'button',
                    mode: 'text',
                    imageSrc: '',
                    imageAlt: 'Botón',
                    imageWidthPercent: 60,
                    imageCropTop: 0,
                    imageCropRight: 0,
                    imageCropBottom: 0,
                    imageCropLeft: 0,
                    label: anchor.textContent || 'Ver más',
                    url: anchor.getAttribute('href') || 'https://solark.mx',
                    bgColor: parseColorToHex(anchor.style.backgroundColor || anchor.style.background, firstPreset.bgColor),
                    gradientCss,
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
            result.push({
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
        return result;
    };
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = cleanHtml;
    const parsedBlocks = parseElementNodes(Array.from(tempDiv.children));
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
    CANVAS_UNDO_STACK = [];
    CANVAS_REDO_STACK = [];
    renderBuilderCanvas();
    renderInspector();
    pushUndoSnapshot();
}

function removeBlockById(blockId) {
    pushUndoSnapshot();
    APP_STATE.builder.blocks = removeBlockRecursive(APP_STATE.builder.blocks, blockId);
    if (APP_STATE.builder.selectedBlockId === blockId) {
        APP_STATE.builder.selectedBlockId = null;
    }
    renderBuilderCanvas();
    renderInspector();
    pushUndoSnapshot();
}

function insertBlockAtIndex(type, index, targetList = null) {
    pushUndoSnapshot();
    const list = targetList || APP_STATE.builder.blocks;
    const blk = createDefaultBlock(type);
    const safeIdx = Math.max(0, Math.min(list.length, index));
    list.splice(safeIdx, 0, blk);
    APP_STATE.builder.selectedBlockId = blk.id;
    renderBuilderCanvas();
    renderInspector();
    pushUndoSnapshot();
}

function appendBlockToCanvas(type) {
    if (!type) return;
    insertBlockAtIndex(type, APP_STATE.builder.blocks.length);
}

function compressImageFile(file, maxDimension = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        const mime = String(file.type || '').toLowerCase();
        if (mime === 'image/gif' || mime === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
            reject(new Error('SKIP_COMPRESS'));
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            let { width, height } = img;
            if (!width || !height) {
                reject(new Error('INVALID_DIMENSIONS'));
                return;
            }

            if (width > maxDimension || height > maxDimension) {
                const ratio = Math.min(maxDimension / width, maxDimension / height);
                width = Math.max(1, Math.round(width * ratio));
                height = Math.max(1, Math.round(height * ratio));
            }

            const outCanvas = document.createElement('canvas');
            outCanvas.width = width;
            outCanvas.height = height;
            const ctx = outCanvas.getContext('2d');
            if (!ctx) {
                reject(new Error('NO_2D_CONTEXT'));
                return;
            }

            const outMime = mime === 'image/png' ? 'image/jpeg' : (mime || 'image/jpeg');
            if (outMime === 'image/jpeg') {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
            }
            ctx.drawImage(img, 0, 0, width, height);

            outCanvas.toBlob(blob => {
                if (!blob) {
                    reject(new Error('BLOB_FAILED'));
                    return;
                }
                const cleanBase = String(file.name || 'image').replace(/\.[^.]+$/, '');
                const ext = outMime === 'image/webp' ? 'webp' : 'jpg';
                const compressedFile = new File([blob], `${cleanBase}.${ext}`, { type: outMime });
                resolve(compressedFile);
            }, outMime, quality);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('LOAD_FAILED'));
        };
        img.src = objectUrl;
    });
}

async function rasterizeSvgFileToPng(file, maxDimension = 1600, maxBytes = 1.5 * 1024 * 1024) {
    const svgText = await file.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.nodeName.toLowerCase() !== 'svg') {
        throw new Error('INVALID_SVG');
    }

    const baseName = String(file.name || 'image').replace(/\.svg$/i, '') || 'image';
    let width = parseFloat(svgEl.getAttribute('width') || '');
    let height = parseFloat(svgEl.getAttribute('height') || '');

    if (!width || !height) {
        const vb = String(svgEl.getAttribute('viewBox') || '').trim().split(/[\s,]+/);
        if (vb.length === 4) {
            width = parseFloat(vb[2]) || 1024;
            height = parseFloat(vb[3]) || 1024;
        } else {
            width = 1024;
            height = 1024;
        }
    }

    const scales = [1, 0.75, 0.5, 0.35];
    const maxInitScale = Math.min(1, maxDimension / Math.max(width, height));
    const blobUrl = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));

    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('SVG_LOAD_FAILED'));
            el.src = blobUrl;
        });

        for (const factor of scales) {
            const s = maxInitScale * factor;
            const outW = Math.max(1, Math.round(width * s));
            const outH = Math.max(1, Math.round(height * s));
            const canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('NO_2D_CONTEXT');
            ctx.clearRect(0, 0, outW, outH);
            ctx.drawImage(img, 0, 0, outW, outH);

            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            if (blob && blob.size <= maxBytes) {
                return new File([blob], `${baseName}.png`, { type: 'image/png' });
            }
        }
        throw new Error('SVG_PNG_TOO_LARGE');
    } finally {
        URL.revokeObjectURL(blobUrl);
    }
}

function ensureGalleryProgressBar(block) {
    const target = resolveGalleryTarget(block);
    const host =
        target?.closest?.('.mg-gallery-panel, .gallery-panel, .media-gallery, [data-gallery-root]') ||
        document.getElementById('galleryPanel') ||
        document.getElementById('mediaGalleryGrid')?.parentElement ||
        document.body;

    let barWrap = host.querySelector('#galleryUploadProgress');
    if (!barWrap) {
        barWrap = document.createElement('div');
        barWrap.id = 'galleryUploadProgress';
        barWrap.className = 'hidden-view';
        barWrap.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;margin-top:0.65rem;width:100%;';
        barWrap.innerHTML = `
            <div class="csv-summary-head" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                <span id="galleryUploadLabel" class="badge-gold">SUBIENDO</span>
                <span id="galleryUploadPct" class="mono-tag">0%</span>
            </div>
            <div class="cat-progress-track" style="height:8px;margin-top:0;">
                <div id="galleryUploadFill" class="cat-progress-fill" style="width:0%;"></div>
            </div>
        `;
        host.appendChild(barWrap);
    }
    return barWrap;
}

function setGalleryUploadProgress(block, pct, label, visible = true) {
    const barWrap = ensureGalleryProgressBar(block);
    const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    barWrap.classList.toggle('hidden-view', !visible);
    const fill = barWrap.querySelector('#galleryUploadFill');
    const pctEl = barWrap.querySelector('#galleryUploadPct');
    const lblEl = barWrap.querySelector('#galleryUploadLabel');
    if (fill) fill.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (lblEl && label) lblEl.textContent = label;
}

async function refreshGalleryGridAfterUpload(uploadedItem, target) {
    const state = ensureGalleryState();
    if (uploadedItem && uploadedItem._id) {
        state.items = [
            uploadedItem,
            ...state.items.filter(x => String(x._id) !== String(uploadedItem._id))
        ];
    }
    state.loaded = true;

    try {
        const listRes = await callBackend('api', {
            entity: 'images',
            action: 'list',
            payload: {}
        });
        if (Array.isArray(listRes?.items)) {
            state.items = listRes.items.map(it => ({
                ...it,
                name: String(it.name || it.fileName || 'Imagen').trim(),
                url: String(it.url || it.fileUrl || '').trim()
            })).filter(it => it.url);
        } else if (Array.isArray(listRes)) {
            state.items = listRes;
        }
    } catch (e) {}

    if (target && uploadedItem?.url) {
        target.setSrc(uploadedItem.url);
    }
    if (typeof renderMediaGalleryGrid === 'function') {
        renderMediaGalleryGrid(state.items);
    }
    renderBuilderCanvas();
    renderInspector();
}

function yieldToPaint() {
    return new Promise(resolve => {
        requestAnimationFrame(() => setTimeout(resolve, 0));
    });
}

async function uploadImageToWix(file, block) {
    const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
    let workingFile = file;
    const target = resolveGalleryTarget(block);

    setGalleryUploadProgress(block, 5, isSvg ? 'CONVIRTIENDO SVG' : 'PREPARANDO', true);
    await yieldToPaint();

    if (isSvg) {
        try {
            setGalleryUploadProgress(block, 20, 'CONVIRTIENDO SVG', true);
            await yieldToPaint();
            workingFile = await rasterizeSvgFileToPng(file);
            setGalleryUploadProgress(block, 50, 'PNG LISTO', true);
        } catch (err) {
            setGalleryUploadProgress(block, 0, 'ERROR', false);
            notifyStatus('ERROR');
            return;
        }
    } else if (file.type !== 'image/gif' && file.size > 250 * 1024) {
        try {
            setGalleryUploadProgress(block, 20, 'COMPRIMIENDO', true);
            await yieldToPaint();
            const compressed = await compressImageFile(file);
            if (compressed.size < file.size) {
                workingFile = compressed;
            }
            setGalleryUploadProgress(block, 50, 'COMPRIMIDO', true);
        } catch (e) {
            workingFile = file;
        }
    } else {
        setGalleryUploadProgress(block, 50, 'VALIDANDO', true);
    }

    if (workingFile.size > 1.5 * 1024 * 1024) {
        setGalleryUploadProgress(block, 0, 'ERROR', false);
        notifyStatus('ERROR');
        return;
    }

    setGalleryUploadProgress(block, 60, 'LEYENDO ARCHIVO', true);
    await yieldToPaint();

    const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const resultStr = String(reader.result || '');
            const raw = resultStr.includes(',') ? resultStr.split(',')[1] : '';
            if (!raw) reject(new Error('EMPTY_BASE64'));
            else resolve(raw);
        };
        reader.onerror = () => reject(new Error('READ_FAILED'));
        reader.readAsDataURL(workingFile);
    });

    setGalleryUploadProgress(block, 75, 'SUBIENDO A WIX', true);
    await yieldToPaint();

    try {
        const res = await callBackend('api', {
            entity: 'campaigns',
            action: 'uploadImage',
            payload: {
                fileName: workingFile.name,
                name: workingFile.name,
                mimeType: workingFile.type || 'image/png',
                base64Data
            }
        });
        if (res && res.url) {
            setGalleryUploadProgress(block, 92, 'ACTUALIZANDO GRID', true);
            await refreshGalleryGridAfterUpload(res.item || { url: res.url }, target);
            setGalleryUploadProgress(block, 100, 'COMPLETADO', true);
            notifyStatus('Archivo guardado en Wix y galería');
        }
    } catch (err) {
        notifyStatus('ERROR');
    } finally {
        setTimeout(() => setGalleryUploadProgress(block, 0, 'SUBIENDO', false), 900);
    }
}

function createDropSlot(insertIndex, targetList = null, parentSectionId = null) {
    const slot = document.createElement('div');
    slot.className = 'drop-slot-zone';

    slot.addEventListener('dragover', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        slot.classList.add('is-slot-active');
    });

    slot.addEventListener('dragleave', () => {
        slot.classList.remove('is-slot-active');
    });

    slot.addEventListener('drop', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        slot.classList.remove('is-slot-active');

        const destList = targetList || APP_STATE.builder.blocks;

        if (APP_STATE.builder.draggedBlockType) {
            insertBlockAtIndex(APP_STATE.builder.draggedBlockType, insertIndex, destList);
            APP_STATE.builder.draggedBlockType = null;
            return;
        }

        if (APP_STATE.builder.reorderingId) {
            const sourceInfo = findBlockNode(APP_STATE.builder.blocks, APP_STATE.builder.reorderingId);
            if (sourceInfo) {
                if (parentSectionId && containsBlockId(sourceInfo.block, parentSectionId)) {
                    APP_STATE.builder.reorderingId = null;
                    return;
                }
                pushUndoSnapshot();
                const sameList = sourceInfo.list === destList;
                const [moved] = sourceInfo.list.splice(sourceInfo.index, 1);
                const adjIdx = sameList && sourceInfo.index < insertIndex ? insertIndex - 1 : insertIndex;
                destList.splice(Math.max(0, Math.min(destList.length, adjIdx)), 0, moved);
            }
            APP_STATE.builder.reorderingId = null;
            renderBuilderCanvas();
            renderInspector();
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

function getSectionPairSplitPercent(sectionBlock, splitIndex) {
    normalizeSectionChildren(sectionBlock);
    const ratios = sectionBlock.childRatios;
    if (splitIndex < 0 || splitIndex >= ratios.length - 1) return 50;
    const pairSum = ratios[splitIndex] + ratios[splitIndex + 1];
    if (pairSum <= 0) return 50;
    return Math.round((ratios[splitIndex] / pairSum) * 100);
}

function setSectionPairSplitPercent(sectionBlock, splitIndex, splitPercent) {
    normalizeSectionChildren(sectionBlock);
    const ratios = sectionBlock.childRatios;
    if (splitIndex < 0 || splitIndex >= ratios.length - 1) return;
    const pairSum = ratios[splitIndex] + ratios[splitIndex + 1];
    const clampedPct = Math.max(10, Math.min(90, Number(splitPercent) || 50));
    ratios[splitIndex] = (clampedPct / 100) * pairSum;
    ratios[splitIndex + 1] = pairSum - ratios[splitIndex];
}

function startScreenColorDropper(onPickHex) {
    if (typeof window.EyeDropper === 'function') {
        const dropper = new window.EyeDropper();
        dropper.open().then(result => {
            if (result && result.sRGBHex && typeof onPickHex === 'function') {
                onPickHex(result.sRGBHex.toLowerCase());
            }
        }).catch(() => {});
        return;
    }

    const existing = document.getElementById('mgScreenDropperOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'mgScreenDropperOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:transparent;';

    const loupe = document.createElement('div');
    loupe.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483648;display:none;align-items:center;gap:6px;padding:4px 8px;background:#090d12;color:#e8eef5;border:1px solid #d4a843;border-radius:6px;font-family:monospace;font-size:11px;transform:translate(14px,14px);';

    const dot = document.createElement('span');
    dot.style.cssText = 'width:12px;height:12px;border-radius:2px;border:1px solid rgba(255,255,255,0.35);flex-shrink:0;';

    const hexText = document.createElement('span');
    loupe.appendChild(dot);
    loupe.appendChild(hexText);
    document.body.appendChild(overlay);
    document.body.appendChild(loupe);

    const cleanup = () => {
        overlay.remove();
        loupe.remove();
        document.removeEventListener('keydown', onKeyDown);
    };

    const onKeyDown = ev => {
        if (ev.key === 'Escape') cleanup();
    };

    const sampleColorAtPoint = (clientX, clientY) => {
        overlay.style.pointerEvents = 'none';
        const target = document.elementFromPoint(clientX, clientY);
        overlay.style.pointerEvents = 'auto';

        if (!target) return null;

        if (target.tagName && target.tagName.toLowerCase() === 'img') {
            try {
                const rect = target.getBoundingClientRect();
                const natW = target.naturalWidth || 0;
                const natH = target.naturalHeight || 0;
                if (rect.width > 0 && rect.height > 0 && natW > 0 && natH > 0) {
                    const px = Math.max(0, Math.min(natW - 1, Math.floor(((clientX - rect.left) / rect.width) * natW)));
                    const py = Math.max(0, Math.min(natH - 1, Math.floor(((clientY - rect.top) / rect.height) * natH)));
                    const c = document.createElement('canvas');
                    c.width = 1;
                    c.height = 1;
                    const ctx = c.getContext('2d');
                    if (ctx) {
                        ctx.drawImage(target, px, py, 1, 1, 0, 0, 1, 1);
                        const data = ctx.getImageData(0, 0, 1, 1).data;
                        const toHex = n => Number(n).toString(16).padStart(2, '0');
                        return `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`;
                    }
                }
            } catch (e) {}
        }

        if (target.tagName && target.tagName.toLowerCase() === 'canvas') {
            try {
                const rect = target.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0 && target.width > 0 && target.height > 0) {
                    const px = Math.max(0, Math.min(target.width - 1, Math.floor(((clientX - rect.left) / rect.width) * target.width)));
                    const py = Math.max(0, Math.min(target.height - 1, Math.floor(((clientY - rect.top) / rect.height) * target.height)));
                    const ctx = target.getContext('2d');
                    if (ctx) {
                        const data = ctx.getImageData(px, py, 1, 1).data;
                        const toHex = n => Number(n).toString(16).padStart(2, '0');
                        return `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`;
                    }
                }
            } catch (e) {}
        }

        let cur = target;
        while (cur && cur !== document.documentElement) {
            const bg = window.getComputedStyle(cur).backgroundColor;
            if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
                return parseColorToHex(bg, '#34d399');
            }
            cur = cur.parentElement;
        }
        return parseColorToHex(window.getComputedStyle(document.body).backgroundColor, '#05080c');
    };

    overlay.addEventListener('mousemove', ev => {
        const picked = sampleColorAtPoint(ev.clientX, ev.clientY) || '#34d399';
        loupe.style.display = 'flex';
        loupe.style.left = `${ev.clientX}px`;
        loupe.style.top = `${ev.clientY}px`;
        dot.style.backgroundColor = picked;
        hexText.textContent = picked.toUpperCase();
    });

    overlay.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const picked = sampleColorAtPoint(ev.clientX, ev.clientY);
        cleanup();
        if (picked && typeof onPickHex === 'function') {
            onPickHex(picked.toLowerCase());
        }
    });

    document.addEventListener('keydown', onKeyDown);
}

function attachDropperToColorInputs() {
    document.querySelectorAll('input[type="color"]').forEach(inp => {
        const host = inp.closest('.color-picker-row') || inp.parentElement;
        if (!host || host.querySelector('.mg-color-dropper-btn')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-teal btn-sm mg-color-dropper-btn';
        btn.title = 'Gotero de color';
        btn.setAttribute('aria-label', 'Gotero de color');
        btn.innerHTML = '<i class="fa-solid fa-eye-dropper"></i>';

        btn.addEventListener('click', ev => {
            ev.preventDefault();
            ev.stopPropagation();
            startScreenColorDropper(hex => {
                inp.value = hex;
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            });
        });

        inp.insertAdjacentElement('afterend', btn);
    });
}

function createGradientEditorControl(block, onChange) {
    const parseGrad = raw => {
        const str = String(raw || '');
        const angleMatch = str.match(/linear-gradient\(\s*(-?\d+(?:\.\d+)?)deg/i);
        const colors = str.match(/#[0-9a-fA-F]{6}|rgba?\([^)]+\)/g) || [];
        const stopMatch = str.match(/(\d{1,3})%/);
        const c1 = colors[0] ? parseColorToHex(colors[0], '#34d399') : parseColorToHex(block.bgColor, '#34d399');
        const c2 = colors[1] ? parseColorToHex(colors[1], '#047857') : '#047857';
        const angle = angleMatch ? ((Number(angleMatch[1]) % 360) + 360) % 360 : 135;
        const stop = stopMatch ? Math.max(5, Math.min(95, Number(stopMatch[1]))) : 100;
        return { c1, c2, angle, stop };
    };

    const initial = parseGrad(block.gradientCss);
    let c1 = initial.c1;
    let c2 = initial.c2;
    let angle = initial.angle;
    let stop = initial.stop;

    const root = document.createElement('div');
    root.className = 'inspector-crop-cell';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn-teal btn-sm btn-full';
    toggleBtn.style.cssText = 'display:flex;align-items:center;justify-content:space-between;';
    toggleBtn.innerHTML = '<span>Editor de gradiente</span><i class="fa-solid fa-chevron-down"></i>';

    const bodyBox = document.createElement('div');
    bodyBox.style.cssText = 'display:none;margin-top:0.55rem;';

    let expanded = false;
    toggleBtn.addEventListener('click', () => {
        expanded = !expanded;
        bodyBox.style.display = expanded ? 'block' : 'none';
        const icon = toggleBtn.querySelector('i');
        if (icon) icon.className = expanded ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down';
    });

    const applyGradient = () => {
        block.gradientCss = `linear-gradient(${Math.round(angle)}deg, ${c1} 0%, ${c2} ${Math.round(stop)}%)`;
        if (!block.bgColor) block.bgColor = c1;
        onChange(block.gradientCss);
    };

    const colorsRow = document.createElement('div');
    colorsRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:0.55rem;';

    const makeColorBox = (title, initialHex, setter) => {
        const box = document.createElement('div');
        box.style.cssText = 'display:flex;align-items:center;gap:4px;flex:1;';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = initialHex;
        inp.title = title;
        inp.style.cssText = 'width:34px;height:30px;padding:0;border:none;cursor:pointer;background:transparent;';
        inp.addEventListener('input', () => {
            setter(parseColorToHex(inp.value, initialHex));
            applyGradient();
        });
        const txt = document.createElement('span');
        txt.className = 'inspector-mini-label';
        txt.textContent = title;
        box.appendChild(inp);
        box.appendChild(txt);
        return { box, inp };
    };

    const c1Control = makeColorBox('Color 1', c1, v => { c1 = v; });
    const c2Control = makeColorBox('Color 2', c2, v => { c2 = v; });

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 'btn-teal btn-sm';
    swapBtn.title = 'Invertir colores';
    swapBtn.innerHTML = '<i class="fa-solid fa-right-left"></i>';
    swapBtn.addEventListener('click', () => {
        const tmp = c1;
        c1 = c2;
        c2 = tmp;
        c1Control.inp.value = c1;
        c2Control.inp.value = c2;
        applyGradient();
    });

    colorsRow.appendChild(c1Control.box);
    colorsRow.appendChild(swapBtn);
    colorsRow.appendChild(c2Control.box);
    bodyBox.appendChild(colorsRow);

    const dialWrap = document.createElement('div');
    dialWrap.style.cssText = 'display:flex;align-items:center;gap:12px;margin-bottom:0.55rem;';

    const dial = document.createElement('div');
    dial.style.cssText = 'position:relative;width:64px;height:64px;border-radius:50%;border:2px solid rgba(148,163,184,0.45);background:rgba(15,23,42,0.85);cursor:pointer;touch-action:none;flex-shrink:0;';

    const hand = document.createElement('div');
    hand.style.cssText = 'position:absolute;left:50%;top:50%;width:2px;height:26px;background:#34d399;transform-origin:50% 100%;margin-left:-1px;margin-top:-26px;pointer-events:none;';

    const dot = document.createElement('div');
    dot.style.cssText = 'position:absolute;left:50%;top:50%;width:8px;height:8px;border-radius:50%;background:#f8fafc;transform:translate(-50%,-50%);pointer-events:none;';

    dial.appendChild(hand);
    dial.appendChild(dot);

    const angleLabel = document.createElement('div');
    angleLabel.className = 'inspector-crop-val';

    const syncDial = () => {
        hand.style.transform = `rotate(${angle}deg)`;
        angleLabel.textContent = `Dirección: ${Math.round(angle)}°`;
    };

    const updateAngleFromPointer = ev => {
        const rect = dial.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const rad = Math.atan2(ev.clientY - cy, ev.clientX - cx);
        angle = ((rad * 180) / Math.PI + 90 + 360) % 360;
        syncDial();
        applyGradient();
    };

    dial.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        dial.setPointerCapture(ev.pointerId);
        updateAngleFromPointer(ev);
    });
    dial.addEventListener('pointermove', ev => {
        if (dial.hasPointerCapture(ev.pointerId)) updateAngleFromPointer(ev);
    });

    syncDial();
    dialWrap.appendChild(dial);
    dialWrap.appendChild(angleLabel);
    bodyBox.appendChild(dialWrap);

    const distHead = document.createElement('div');
    distHead.className = 'inspector-crop-head';
    const distLbl = document.createElement('span');
    distLbl.textContent = 'Distribución';
    const distVal = document.createElement('span');
    distVal.className = 'inspector-crop-val';
    distVal.textContent = `${Math.round(stop)}% / ${100 - Math.round(stop)}%`;
    distHead.appendChild(distLbl);
    distHead.appendChild(distVal);

    const distRange = document.createElement('input');
    distRange.type = 'range';
    distRange.min = '10';
    distRange.max = '95';
    distRange.value = String(Math.round(stop));
    distRange.className = 'styled-range';
    distRange.addEventListener('input', () => {
        stop = Number(distRange.value);
        distVal.textContent = `${Math.round(stop)}% / ${100 - Math.round(stop)}%`;
        applyGradient();
    });

    bodyBox.appendChild(distHead);
    bodyBox.appendChild(distRange);

    root.appendChild(toggleBtn);
    root.appendChild(bodyBox);
    return root;
}

function findSelectedCanvasBlock(blocks, selectedId) {
    if (!Array.isArray(blocks) || !selectedId) return null;
    for (const block of blocks) {
        if (!block) continue;
        if (block.id === selectedId) return block;
        const children = block.children || block.blocks || block.items;
        const found = findSelectedCanvasBlock(children, selectedId);
        if (found) return found;
    }
    return null;
}

function getBuilderSelectedBlock() {
    const builder = APP_STATE?.builder;
    const selectedId = builder?.selectedBlockId;
    if (!selectedId) return null;
    const blocks = builder?.blocks || builder?.canvasBlocks || builder?.document?.blocks || [];
    return findSelectedCanvasBlock(blocks, selectedId) || { id: selectedId };
}

function ensureRawHtmlDrawerVisible(drawer, input, applyBtn, parent) {
    const target = drawer || input?.parentElement;
    if (!target) return;
    target.classList.remove('hidden-view');
    target.hidden = false;
    target.style.display = 'block';
    target.style.visibility = 'visible';
    target.style.marginTop = '0.65rem';
    if (drawer && parent && drawer.parentElement !== parent) {
        parent.appendChild(drawer);
    }
    if (input) {
        input.hidden = false;
        input.style.display = 'block';
        input.style.width = '100%';
    }
    if (applyBtn) {
        applyBtn.hidden = false;
        applyBtn.style.display = 'inline-flex';
    }
}

function renderInspector() {
    const inspector = document.getElementById('mgInspectorPinned');
    const panel = document.getElementById('blockInspectorPanel');
    const body = panel ? (panel.querySelector('.grid-panel.panel-pad') || panel) : null;
    const found = findBlockNode(APP_STATE.builder.blocks, APP_STATE.builder.selectedBlockId);
    const block = found ? found.block : null;

    if (!panel || !body) return;

    if (!block) {
        panel.classList.add('hidden-view');
        if (inspector) inspector.style.display = 'none';
        body.innerHTML = '';
        window.dispatchEvent(new Event('resize'));
        return;
    }

    panel.classList.remove('hidden-view');
    if (inspector) inspector.style.display = '';
    body.innerHTML = '';
    window.dispatchEvent(new Event('resize'));

    const parentSection = findParentSectionBlock(APP_STATE.builder.blocks, block.id);
    if (parentSection) {
        const parentBtn = document.createElement('button');
        parentBtn.type = 'button';
        parentBtn.className = 'btn-teal btn-sm btn-full';
        parentBtn.style.marginBottom = '0.6rem';
        parentBtn.innerHTML = '<i class="fa-solid fa-up-right-from-square"></i><span>Seleccionar sección padre</span>';
        parentBtn.addEventListener('click', () => {
            APP_STATE.builder.selectedBlockId = parentSection.id;
            renderBuilderCanvas();
            renderInspector();
        });
        body.appendChild(parentBtn);
    }

    const stage = document.createElement('div');
    stage.className = 'inspector-live-stage';

    const syncCanvasOnly = () => {
        renderBuilderCanvas();
        const draftBox = document.getElementById('mgPasteHtmlDraftBox');
        const isDraftOpen = Boolean(PASTE_DRAFT_SNAPSHOT && draftBox && draftBox.style.display !== 'none');
        if (!isDraftOpen) {
            document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
        }
        const localRawArea = document.getElementById('mgBlockHtmlArea');
        const localRawState = document.getElementById('mgBlockHtmlState');
        if (localRawArea && localRawState && localRawState.textContent !== 'Borrador') {
            localRawArea.value = renderBlockHtml(block);
        }
        pushUndoSnapshot();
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

        const dropperBtn = document.createElement('button');
        dropperBtn.type = 'button';
        dropperBtn.className = 'btn-teal btn-sm mg-color-dropper-btn';
        dropperBtn.title = 'Gotero de color';
        dropperBtn.setAttribute('aria-label', 'Gotero de color');
        dropperBtn.innerHTML = '<i class="fa-solid fa-eye-dropper"></i>';
        dropperBtn.addEventListener('click', ev => {
            ev.preventDefault();
            ev.stopPropagation();
            startScreenColorDropper(hex => {
                inp.value = hex;
                onChange(hex);
                syncSwatches();
            });
        });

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
        row.appendChild(dropperBtn);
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
        slider.draggable = false;
        slider.addEventListener('dragstart', ev => ev.preventDefault());
        slider.addEventListener('input', () => {
            const num = Number(slider.value);
            valSpan.textContent = `${num}${unit}`;
            onChange(num);
        });

        cell.appendChild(head);
        cell.appendChild(slider);
        return cell;
    };

    const mountCategoryTabs = (tabs, renderTabBody) => {
        let activeKey = tabs[0].key;
        const bar = document.createElement('div');
        bar.className = 'inspector-mini-grid-3';
        bar.style.marginBottom = '0.65rem';

        const content = document.createElement('div');

        const redraw = () => {
            content.innerHTML = '';
            renderTabBody(activeKey, content);
        };

        tabs.forEach(t => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inspector-mini-choice';
            if (t.key === activeKey) btn.classList.add('is-active');
            btn.textContent = t.label;
            btn.addEventListener('click', () => {
                activeKey = t.key;
                bar.querySelectorAll('.inspector-mini-choice').forEach(b => b.classList.remove('is-active'));
                btn.classList.add('is-active');
                redraw();
            });
            bar.appendChild(btn);
        });

        body.appendChild(bar);
        body.appendChild(content);
        redraw();
    };

    const surfacePaletteColors = ['#05080c', '#0a0f16', '#111820', '#0c1a24', '#1e293b', '#ffffff', '#f8fafc'];

    const appendCardColorControls = (targetEl, defaults) => {
        targetEl.appendChild(makeSinglePalette('Fondo base', block.surfaceColor || defaults.surface, surfacePaletteColors, hex => {
            block.surfaceColor = hex;
            block.gradientCss = 'none';
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
        targetEl.appendChild(makeSinglePalette('Acento', block.accentColor || defaults.accent, BUTTON_BG_COLOR_PRESETS, hex => {
            block.accentColor = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
        targetEl.appendChild(makeSinglePalette('Texto principal', block.textColor || defaults.text, BUTTON_TEXT_COLOR_PRESETS, hex => {
            block.textColor = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
        targetEl.appendChild(makeSinglePalette('Texto secundario', block.mutedColor || '#8a99ab', BUTTON_TEXT_COLOR_PRESETS, hex => {
            block.mutedColor = hex;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
        targetEl.appendChild(makeSinglePalette('Borde completo', block.borderColor || defaults.border, BUTTON_BG_COLOR_PRESETS, hex => {
            block.borderColor = hex;
            if (!block.borderWidth) block.borderWidth = 1;
            stage.innerHTML = renderBlockHtml(block);
            syncCanvasOnly();
        }));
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

        const galleryRow = document.createElement('div');
        galleryRow.style.marginBottom = '0.55rem';
        galleryRow.appendChild(createGalleryPickerButton('Galería de imágenes', block));
        body.appendChild(galleryRow);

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
        const isImageMode = block.mode === 'image';
        stage.innerHTML = renderBlockHtml(block);
        stage.querySelectorAll('a').forEach(a => a.addEventListener('click', ev => ev.preventDefault()));
        body.appendChild(stage);

        const modeGrid = document.createElement('div');
        modeGrid.className = 'inspector-mini-grid-2';
        [
            { key: 'text', label: 'Contenido texto' },
            { key: 'image', label: 'Contenido imagen' }
        ].forEach(m => {
            const mBtn = document.createElement('button');
            mBtn.type = 'button';
            mBtn.className = 'inspector-mini-choice';
            if ((block.mode || 'text') === m.key) mBtn.classList.add('is-active');
            mBtn.textContent = m.label;
            mBtn.addEventListener('click', () => {
                block.mode = m.key;
                syncCanvasOnly();
                renderInspector();
            });
            modeGrid.appendChild(mBtn);
        });
        body.appendChild(makeLabeledField('Interior del botón', modeGrid));

        let activeTab = isImageMode ? 'image' : 'style';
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

            if (activeTab === 'image') {
                const uploadBtn = document.createElement('button');
                uploadBtn.type = 'button';
                uploadBtn.className = 'btn-teal btn-sm btn-full';
                uploadBtn.style.marginBottom = '0.45rem';
                uploadBtn.textContent = block.imageSrc ? 'Reemplazar imagen del botón' : 'Subir imagen o GIF a Wix';
                uploadBtn.addEventListener('click', () => {
                    const proxy = {
                        getSrc: () => block.imageSrc || '',
                        setSrc: val => {
                            block.imageSrc = val;
                            block.src = val;
                            refreshStage();
                            renderInspector();
                        },
                        getName: () => block.imageAlt || block.label || ''
                    };
                    triggerImagePickerForBlock(proxy);
                });
                tabContent.appendChild(uploadBtn);

                const btnGalleryWrap = document.createElement('div');
                btnGalleryWrap.style.marginBottom = '0.55rem';
                btnGalleryWrap.appendChild(createGalleryPickerButton('Galería para botón', block));
                tabContent.appendChild(btnGalleryWrap);

                const urlInp = document.createElement('input');
                urlInp.type = 'text';
                urlInp.value = block.url || '';
                urlInp.className = 'grid-input';
                urlInp.placeholder = 'https://...';
                urlInp.addEventListener('input', () => {
                    block.url = urlInp.value;
                    refreshStage();
                });
                tabContent.appendChild(makeLabeledField('URL', urlInp));

                const altInp = document.createElement('input');
                altInp.type = 'text';
                altInp.value = block.imageAlt || block.label || '';
                altInp.className = 'grid-input';
                altInp.placeholder = 'Texto alternativo';
                altInp.addEventListener('input', () => {
                    block.imageAlt = altInp.value;
                    refreshStage();
                });
                tabContent.appendChild(makeLabeledField('Alt', altInp));
                tabContent.appendChild(makeAlignBar());

                tabContent.appendChild(makeSliderCard('Escala', 15, 100, block.imageWidthPercent ?? block.widthPercent ?? 100, '%', v => {
                    block.imageWidthPercent = v;
                    block.widthPercent = v;
                    refreshStage();
                }));

                const cropGrid = document.createElement('div');
                cropGrid.className = 'inspector-crop-pad';
                cropGrid.appendChild(makeSliderCard('Recorte arriba', 0, 40, block.imageCropTop ?? block.cropTop ?? 0, '%', v => {
                    block.imageCropTop = v;
                    block.cropTop = v;
                    refreshStage();
                }));
                cropGrid.appendChild(makeSliderCard('Recorte abajo', 0, 40, block.imageCropBottom ?? block.cropBottom ?? 0, '%', v => {
                    block.imageCropBottom = v;
                    block.cropBottom = v;
                    refreshStage();
                }));
                cropGrid.appendChild(makeSliderCard('Recorte izquierda', 0, 40, block.imageCropLeft ?? block.cropLeft ?? 0, '%', v => {
                    block.imageCropLeft = v;
                    block.cropLeft = v;
                    refreshStage();
                }));
                cropGrid.appendChild(makeSliderCard('Recorte derecha', 0, 40, block.imageCropRight ?? block.cropRight ?? 0, '%', v => {
                    block.imageCropRight = v;
                    block.cropRight = v;
                    refreshStage();
                }));
                tabContent.appendChild(cropGrid);
            } else if (activeTab === 'style') {
                const presets = loadButtonPresets();
                const presetsGrid = document.createElement('div');
                presetsGrid.className = 'preset-square-grid';
                presets.forEach(pr => {
                    const pBtn = document.createElement('button');
                    pBtn.type = 'button';
                    pBtn.className = 'preset-square-btn';
                    pBtn.title = pr.name || 'Preset';
                    pBtn.style.backgroundColor = pr.bgColor;
                    if (pr.gradientCss && pr.gradientCss !== 'none') {
                        pBtn.style.backgroundImage = pr.gradientCss;
                    }
                    pBtn.style.borderRadius = `${Math.min(14, pr.radius || 0)}px`;
                    pBtn.style.border = `${Math.max(1, pr.borderWidth || 1)}px solid ${pr.borderColor || pr.bgColor}`;
                    if (pr.bgColor === block.bgColor && pr.textColor === block.textColor && pr.radius === block.radius && (pr.gradientCss || 'none') === (block.gradientCss || 'none')) {
                        pBtn.classList.add('is-active');
                    }
                    pBtn.addEventListener('click', () => {
                        pushUndoSnapshot();
                        block.bgColor = pr.bgColor;
                        block.gradientCss = pr.gradientCss || 'none';
                        block.textColor = pr.textColor;
                        block.radius = pr.radius;
                        block.borderWidth = pr.borderWidth;
                        block.borderColor = pr.borderColor || pr.bgColor;
                        if (Number(pr.widthPx) > 0) block.widthPx = Number(pr.widthPx);
                        if (Number(pr.heightPx) > 0) block.heightPx = Number(pr.heightPx);
                        if (Number(pr.fontSize) > 0) block.fontSize = Number(pr.fontSize);
                        refreshStage();
                        renderButtonTab();
                    });
                    presetsGrid.appendChild(pBtn);
                });
                tabContent.appendChild(makeLabeledField('Presets', presetsGrid));

                const presetActions = document.createElement('div');
                presetActions.className = 'action-row';
                presetActions.style.cssText = 'display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.55rem;';

                const savePresetBtn = document.createElement('button');
                savePresetBtn.type = 'button';
                savePresetBtn.className = 'btn-gold btn-sm';
                savePresetBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i><span>Guardar preset</span>';
                savePresetBtn.addEventListener('click', () => {
                    saveCurrentButtonAsPreset(block);
                    renderButtonTab();
                });
                presetActions.appendChild(savePresetBtn);

                const activeCustomPreset = presets.find(pr =>
                    pr.custom &&
                    pr.bgColor === block.bgColor &&
                    pr.textColor === block.textColor &&
                    pr.radius === block.radius &&
                    (pr.gradientCss || 'none') === (block.gradientCss || 'none')
                );
                if (activeCustomPreset) {
                    const delPresetBtn = document.createElement('button');
                    delPresetBtn.type = 'button';
                    delPresetBtn.className = 'btn-danger-sm';
                    delPresetBtn.innerHTML = '<i class="fa-solid fa-trash"></i><span>Borrar preset</span>';
                    delPresetBtn.addEventListener('click', () => {
                        removeButtonPresetById(activeCustomPreset.id);
                        renderButtonTab();
                    });
                    presetActions.appendChild(delPresetBtn);
                }

                tabContent.appendChild(presetActions);

                if (!isImageMode) {
                    const lblInp = document.createElement('input');
                    lblInp.type = 'text';
                    lblInp.value = block.label;
                    lblInp.className = 'grid-input';
                    lblInp.addEventListener('input', () => {
                        block.label = lblInp.value;
                        refreshStage();
                    });
                    tabContent.appendChild(makeLabeledField('Texto', lblInp));
                }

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
                            } else {
                                block.bgColor = hex;
                                block.gradientCss = 'none';
                            }
                            refreshStage();
                        })
                    );

                    const gradGrid = document.createElement('div');
                    gradGrid.className = 'preset-square-grid';
                    BUTTON_GRADIENT_PRESETS.forEach(gp => {
                        const gBtn = document.createElement('button');
                        gBtn.type = 'button';
                        gBtn.className = 'preset-square-btn';
                        gBtn.title = gp.name;
                        gBtn.style.backgroundColor = block.bgColor || '#059669';
                        gBtn.style.backgroundImage = gp.css;
                        if ((block.gradientCss || 'none') === gp.css) {
                            gBtn.classList.add('is-active');
                        }
                        gBtn.addEventListener('click', () => {
                            block.gradientCss = gp.css;
                            refreshStage();
                            renderColorPicker();
                        });
                        gradGrid.appendChild(gBtn);
                    });
                    paletteSlot.appendChild(makeLabeledField('Gradiente', gradGrid));

                    paletteSlot.appendChild(
                        createGradientEditorControl(block, () => {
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
                if (!isImageMode) {
                    tabContent.appendChild(makeSliderCard('Letra', 11, 28, block.fontSize || 15, 'px', v => {
                        block.fontSize = v;
                        refreshStage();
                    }));
                }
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

        const tabs = isImageMode
            ? [
                { key: 'image', label: 'Imagen' },
                { key: 'color', label: 'Color' },
                { key: 'size', label: 'Medidas' }
            ]
            : [
                { key: 'style', label: 'Estilo' },
                { key: 'color', label: 'Color' },
                { key: 'size', label: 'Medidas' }
            ];

        tabs.forEach(t => {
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
    } else if (block.type === 'product-card') {
        stage.innerHTML = renderBlockHtml(block);
        stage.querySelectorAll('a').forEach(a => a.addEventListener('click', ev => ev.preventDefault()));
        body.appendChild(stage);

        mountCategoryTabs(
            [
                { key: 'text', label: 'Textos' },
                { key: 'color', label: 'Color' },
                { key: 'size', label: 'Dimensiones' }
            ],
            (tab, tabEl) => {
                if (tab === 'text') {
                    const imgBtn = document.createElement('button');
                    imgBtn.type = 'button';
                    imgBtn.className = 'btn-teal btn-sm btn-full';
                    imgBtn.style.marginBottom = '0.45rem';
                    imgBtn.textContent = block.image ? 'Cambiar imagen de producto' : 'Subir imagen de producto';
                    imgBtn.addEventListener('click', () => {
                        const proxy = {
                            getSrc: () => block.image || '',
                            setSrc: val => {
                                block.image = val;
                                stage.innerHTML = renderBlockHtml(block);
                                syncCanvasOnly();
                                renderInspector();
                            },
                            getName: () => block.title || ''
                        };
                        triggerImagePickerForBlock(proxy);
                    });
                    tabEl.appendChild(imgBtn);

                    const prodGalleryWrap = document.createElement('div');
                    prodGalleryWrap.style.marginBottom = '0.55rem';
                    prodGalleryWrap.appendChild(createGalleryPickerButton('Galería de producto', block));
                    tabEl.appendChild(prodGalleryWrap);

                    [
                        { key: 'title', label: 'Título del producto' },
                        { key: 'price', label: 'Precio / Etiqueta' },
                        { key: 'benefit', label: 'Beneficio principal' },
                        { key: 'buttonLabel', label: 'Texto del botón' },
                        { key: 'buttonUrl', label: 'URL del botón' }
                    ].forEach(f => {
                        const inp = document.createElement('input');
                        inp.type = 'text';
                        inp.className = 'grid-input';
                        inp.value = block[f.key] || '';
                        inp.addEventListener('input', () => {
                            block[f.key] = inp.value;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                        });
                        tabEl.appendChild(makeLabeledField(f.label, inp));
                    });
                } else if (tab === 'color') {
                    appendCardColorControls(tabEl, {
                        surface: '#0a0f16',
                        accent: '#34d399',
                        text: '#e8eef5',
                        border: '#10b981'
                    });
                } else if (tab === 'size') {
                    tabEl.appendChild(makeSliderCard('Grosor borde (0 = sin borde)', 0, 4, block.borderWidth !== undefined ? block.borderWidth : 1, 'px', v => {
                        block.borderWidth = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Radio esquinas', 0, 20, block.radius !== undefined ? block.radius : 10, 'px', v => {
                        block.radius = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Relleno interno', 8, 36, block.paddingPx !== undefined ? block.paddingPx : 18, 'px', v => {
                        block.paddingPx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Tamaño título', 13, 28, block.titleSizePx || 17, 'px', v => {
                        block.titleSizePx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Tamaño texto', 12, 20, block.bodySizePx || 14, 'px', v => {
                        block.bodySizePx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                }
            }
        );
    } else if (block.type === 'comparison') {
        const titleInp = document.createElement('input');
        titleInp.type = 'text';
        titleInp.className = 'grid-input';
        titleInp.value = block.title || '';
        titleInp.addEventListener('input', () => {
            block.title = titleInp.value;
            syncCanvasOnly();
        });
        body.appendChild(makeLabeledField('Título de tabla', titleInp));

        [0, 1].forEach(cIdx => {
            const colInp = document.createElement('input');
            colInp.type = 'text';
            colInp.className = 'grid-input';
            colInp.value = (block.columns && block.columns[cIdx]) || '';
            colInp.addEventListener('input', () => {
                if (!Array.isArray(block.columns)) block.columns = ['Col A', 'Col B'];
                block.columns[cIdx] = colInp.value;
                syncCanvasOnly();
            });
            body.appendChild(makeLabeledField(`Columna ${cIdx + 1}`, colInp));
        });

        (block.rows || []).forEach((row, rIdx) => {
            const rowBox = document.createElement('div');
            rowBox.className = 'inspector-crop-cell';
            rowBox.style.marginBottom = '0.45rem';
            ['label', 'a', 'b'].forEach(k => {
                const rInp = document.createElement('input');
                rInp.type = 'text';
                rInp.className = 'grid-input';
                rInp.style.marginBottom = '0.25rem';
                rInp.placeholder = k === 'label' ? 'Concepto' : k === 'a' ? 'Valor A' : 'Valor B';
                rInp.value = row[k] || '';
                rInp.addEventListener('input', () => {
                    row[k] = rInp.value;
                    syncCanvasOnly();
                });
                rowBox.appendChild(rInp);
            });
            const delRowBtn = document.createElement('button');
            delRowBtn.type = 'button';
            delRowBtn.className = 'btn-danger-sm';
            delRowBtn.textContent = 'Quitar fila';
            delRowBtn.addEventListener('click', () => {
                block.rows.splice(rIdx, 1);
                syncCanvasOnly();
                renderInspector();
            });
            rowBox.appendChild(delRowBtn);
            body.appendChild(rowBox);
        });

        const addRowBtn = document.createElement('button');
        addRowBtn.type = 'button';
        addRowBtn.className = 'btn-teal btn-sm btn-full';
        addRowBtn.textContent = '+ Agregar fila';
        addRowBtn.addEventListener('click', () => {
            block.rows.push({ label: 'Nuevo concepto', a: 'Valor A', b: 'Valor B' });
            syncCanvasOnly();
            renderInspector();
        });
        body.appendChild(addRowBtn);
    } else if (block.type === 'testimonial') {
        stage.innerHTML = renderBlockHtml(block);
        body.appendChild(stage);

        mountCategoryTabs(
            [
                { key: 'text', label: 'Textos' },
                { key: 'color', label: 'Color' },
                { key: 'size', label: 'Dimensiones' }
            ],
            (tab, tabEl) => {
                if (tab === 'text') {
                    [
                        { key: 'quote', label: 'Cita / Testimonio' },
                        { key: 'author', label: 'Autor' },
                        { key: 'role', label: 'Cargo / Empresa' },
                        { key: 'avatarUrl', label: 'URL Avatar (opcional)' }
                    ].forEach(f => {
                        const inp = document.createElement('input');
                        inp.type = 'text';
                        inp.className = 'grid-input';
                        inp.value = block[f.key] || '';
                        inp.addEventListener('input', () => {
                            block[f.key] = inp.value;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                        });
                        tabEl.appendChild(makeLabeledField(f.label, inp));
                    });
                } else if (tab === 'color') {
                    appendCardColorControls(tabEl, {
                        surface: '#0a0f16',
                        accent: '#38bdf8',
                        text: '#e8eef5',
                        border: '#38bdf8'
                    });
                } else if (tab === 'size') {
                    tabEl.appendChild(makeSliderCard('Grosor borde (0 = sin borde)', 0, 4, block.borderWidth !== undefined ? block.borderWidth : 1, 'px', v => {
                        block.borderWidth = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Radio esquinas', 0, 20, block.radius !== undefined ? block.radius : 10, 'px', v => {
                        block.radius = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Relleno interno', 8, 36, block.paddingPx !== undefined ? block.paddingPx : 18, 'px', v => {
                        block.paddingPx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Tamaño cita', 12, 24, block.quoteSizePx || 14, 'px', v => {
                        block.quoteSizePx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Tamaño avatar', 28, 72, block.avatarSizePx || 42, 'px', v => {
                        block.avatarSizePx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                }
            }
        );
    } else if (block.type === 'footer-brand') {
        stage.innerHTML = renderBlockHtml(block);
        stage.querySelectorAll('a').forEach(a => a.addEventListener('click', ev => ev.preventDefault()));
        body.appendChild(stage);

        mountCategoryTabs(
            [
                { key: 'text', label: 'Textos' },
                { key: 'color', label: 'Color' },
                { key: 'size', label: 'Dimensiones' }
            ],
            (tab, tabEl) => {
                if (tab === 'text') {
                    const compGrid = document.createElement('div');
                    compGrid.className = 'inspector-mini-grid-2';
                    ['solark', 'grupo6'].forEach(cKey => {
                        const cBtn = document.createElement('button');
                        cBtn.type = 'button';
                        cBtn.className = 'inspector-mini-choice';
                        if ((block.company || 'solark') === cKey) cBtn.classList.add('is-active');
                        cBtn.textContent = COMPANY_META[cKey].label;
                        cBtn.addEventListener('click', () => {
                            block.company = cKey;
                            block.accentColor = COMPANY_META[cKey].color;
                            block.borderColor = COMPANY_META[cKey].color;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                            renderInspector();
                        });
                        compGrid.appendChild(cBtn);
                    });
                    tabEl.appendChild(makeLabeledField('Marca', compGrid));

                    [
                        { key: 'legalText', label: 'Texto legal' },
                        { key: 'address', label: 'Dirección' }
                    ].forEach(f => {
                        const inp = document.createElement('input');
                        inp.type = 'text';
                        inp.className = 'grid-input';
                        inp.value = block[f.key] || '';
                        inp.addEventListener('input', () => {
                            block[f.key] = inp.value;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                        });
                        tabEl.appendChild(makeLabeledField(f.label, inp));
                    });

                    (block.links || []).forEach(lnk => {
                        const lBox = document.createElement('div');
                        lBox.className = 'inspector-crop-cell';
                        lBox.style.marginBottom = '0.4rem';
                        const lblInp = document.createElement('input');
                        lblInp.type = 'text';
                        lblInp.className = 'grid-input';
                        lblInp.value = lnk.label || '';
                        lblInp.placeholder = 'Etiqueta enlace';
                        lblInp.addEventListener('input', () => {
                            lnk.label = lblInp.value;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                        });
                        const urlInp = document.createElement('input');
                        urlInp.type = 'text';
                        urlInp.className = 'grid-input';
                        urlInp.style.marginTop = '0.25rem';
                        urlInp.value = lnk.url || '';
                        urlInp.placeholder = 'https://...';
                        urlInp.addEventListener('input', () => {
                            lnk.url = urlInp.value;
                            stage.innerHTML = renderBlockHtml(block);
                            syncCanvasOnly();
                        });
                        lBox.appendChild(lblInp);
                        lBox.appendChild(urlInp);
                        tabEl.appendChild(lBox);
                    });
                } else if (tab === 'color') {
                    appendCardColorControls(tabEl, {
                        surface: '#05080c',
                        accent: '#34d399',
                        text: '#e8eef5',
                        border: '#10b981'
                    });
                } else if (tab === 'size') {
                    tabEl.appendChild(makeSliderCard('Grosor borde (0 = sin borde)', 0, 4, block.borderWidth !== undefined ? block.borderWidth : 1, 'px', v => {
                        block.borderWidth = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Radio esquinas', 0, 20, block.radius !== undefined ? block.radius : 10, 'px', v => {
                        block.radius = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Relleno interno', 8, 36, block.paddingPx !== undefined ? block.paddingPx : 18, 'px', v => {
                        block.paddingPx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                    tabEl.appendChild(makeSliderCard('Tamaño texto', 10, 18, block.bodySizePx || 11, 'px', v => {
                        block.bodySizePx = v;
                        stage.innerHTML = renderBlockHtml(block);
                        syncCanvasOnly();
                    }));
                }
            }
        );
    } else if (block.type === 'section') {
        normalizeSectionRatios(block);

        const sizeRow = document.createElement('div');
        sizeRow.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:0.45rem;align-items:end;margin-bottom:0.5rem;';
        const wCard = makeSliderCard('Ancho', 10, 100, block.widthPercent || 100, '%', v => {
            block.widthPercent = v;
            syncCanvasOnly();
        });
        const autoBtn = document.createElement('button');
        autoBtn.type = 'button';
        autoBtn.className = 'btn-teal btn-sm';
        autoBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i><span>Auto</span>';
        autoBtn.addEventListener('click', () => {
            block.widthPercent = 100;
            block.heightPx = 0;
            block.align = 'left';
            syncCanvasOnly();
            renderInspector();
        });
        sizeRow.appendChild(wCard);
        sizeRow.appendChild(autoBtn);
        body.appendChild(sizeRow);

        body.appendChild(makeSliderCard('Alto (0 = auto)', 0, 900, getSectionHeightPx(block), 'px', v => {
            block.heightPx = v;
            syncCanvasOnly();
        }));

        const secAlignBar = document.createElement('div');
        secAlignBar.className = 'inspector-align-group';
        [
            { val: 'left', icon: 'fa-align-left' },
            { val: 'center', icon: 'fa-align-center' },
            { val: 'right', icon: 'fa-align-right' }
        ].forEach(a => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inspector-align-btn';
            if ((block.align || 'left') === a.val) btn.classList.add('is-active');
            btn.innerHTML = `<i class="fa-solid ${a.icon}"></i>`;
            btn.addEventListener('click', () => {
                block.align = a.val;
                syncCanvasOnly();
                renderInspector();
            });
            secAlignBar.appendChild(btn);
        });
        body.appendChild(makeLabeledField('Alineación de sección', secAlignBar));

        const layoutGrid = document.createElement('div');
        layoutGrid.className = 'inspector-mini-grid-3';
        [
            { key: 'column', label: 'Columna' },
            { key: 'row', label: 'Fila' },
            { key: 'grid', label: 'Grid' }
        ].forEach(l => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'inspector-mini-choice';
            if ((block.layout || 'column') === l.key) b.classList.add('is-active');
            b.textContent = l.label;
            b.addEventListener('click', () => {
                block.layout = l.key;
                block.childRatios = [];
                normalizeSectionRatios(block);
                syncCanvasOnly();
                renderInspector();
            });
            layoutGrid.appendChild(b);
        });
        body.appendChild(makeLabeledField('Distribución', layoutGrid));

        body.appendChild(makeSliderCard('Espaciado (gap)', 0, 48, block.gap !== undefined ? block.gap : 12, 'px', v => {
            block.gap = v;
            syncCanvasOnly();
        }));

        if (block.children.length > 0) {
            let activeChildIdx = 0;
            let draggedChildIdx = null;

            const childListWrap = document.createElement('div');
            childListWrap.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;';

            const grid3x3Wrap = document.createElement('div');
            grid3x3Wrap.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:0.35rem;padding:0.45rem;background:rgba(9,13,18,0.85);border-radius:8px;border:1px solid rgba(148,163,184,0.2);';

            const positions = [
                { key: 'top-left', label: 'Arriba Izq', icon: 'fa-arrow-up-left' },
                { key: 'top-center', label: 'Arriba Cen', icon: 'fa-arrow-up' },
                { key: 'top-right', label: 'Arriba Der', icon: 'fa-arrow-up-right' },
                { key: 'center-left', label: 'Centro Izq', icon: 'fa-arrow-left' },
                { key: 'center-center', label: 'Centro', icon: 'fa-crosshairs' },
                { key: 'center-right', label: 'Centro Der', icon: 'fa-arrow-right' },
                { key: 'bottom-left', label: 'Abajo Izq', icon: 'fa-arrow-down-left' },
                { key: 'bottom-center', label: 'Abajo Cen', icon: 'fa-arrow-down' },
                { key: 'bottom-right', label: 'Abajo Der', icon: 'fa-arrow-down-right' }
            ];

            const renderGrid3x3 = () => {
                grid3x3Wrap.innerHTML = '';
                const targetChild = block.children[activeChildIdx];
                if (!targetChild) return;
                const currentPos = targetChild.selfAlign || 'center-center';

                positions.forEach(p => {
                    const cellBtn = document.createElement('button');
                    cellBtn.type = 'button';
                    cellBtn.className = 'inspector-mini-choice';
                    cellBtn.title = p.label;
                    cellBtn.style.cssText = 'display:flex;align-items:center;justify-content:center;padding:0.45rem;';
                    if (currentPos === p.key) cellBtn.classList.add('is-active');
                    cellBtn.innerHTML = `<i class="fa-solid ${p.icon}"></i>`;
                    cellBtn.addEventListener('click', () => {
                        targetChild.selfAlign = p.key;
                        syncCanvasOnly();
                        renderGrid3x3();
                    });
                    grid3x3Wrap.appendChild(cellBtn);
                });
            };

            const renderChildList = () => {
                childListWrap.innerHTML = '';
                block.children.forEach((ch, idx) => {
                    const row = document.createElement('div');
                    row.draggable = true;
                    row.style.cssText = `display:flex;align-items:center;gap:0.4rem;padding:0.4rem 0.5rem;border-radius:6px;border:1px solid ${idx === activeChildIdx ? '#34d399' : 'rgba(148,163,184,0.25)'};background:${idx === activeChildIdx ? 'rgba(16,185,129,0.12)' : 'rgba(15,23,42,0.75)'};cursor:grab;`;

                    const grip = document.createElement('i');
                    grip.className = 'fa-solid fa-grip-vertical';
                    grip.style.color = '#8a99ab';

                    const nameSpan = document.createElement('span');
                    nameSpan.style.cssText = 'flex:1;font-size:12px;color:#e8eef5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    nameSpan.textContent = `${idx + 1}. ${ch.type}`;

                    const selectBtn = document.createElement('button');
                    selectBtn.type = 'button';
                    selectBtn.className = 'btn-teal btn-sm';
                    selectBtn.title = 'Editar en canvas';
                    selectBtn.innerHTML = '<i class="fa-solid fa-crosshairs"></i>';
                    selectBtn.addEventListener('click', ev => {
                        ev.stopPropagation();
                        APP_STATE.builder.selectedBlockId = ch.id;
                        renderBuilderCanvas();
                        renderInspector();
                    });

                    const delChildBtn = document.createElement('button');
                    delChildBtn.type = 'button';
                    delChildBtn.className = 'btn-danger-sm';
                    delChildBtn.title = 'Quitar de sección';
                    delChildBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                    delChildBtn.addEventListener('click', ev => {
                        ev.stopPropagation();
                        pushUndoSnapshot();
                        block.children.splice(idx, 1);
                        block.childRatios = [];
                        normalizeSectionRatios(block);
                        syncCanvasOnly();
                        renderInspector();
                    });

                    row.addEventListener('click', () => {
                        activeChildIdx = idx;
                        renderChildList();
                        renderGrid3x3();
                    });

                    row.addEventListener('dragstart', () => {
                        draggedChildIdx = idx;
                        row.style.opacity = '0.5';
                    });
                    row.addEventListener('dragend', () => {
                        draggedChildIdx = null;
                        row.style.opacity = '1';
                    });
                    row.addEventListener('dragover', ev => {
                        ev.preventDefault();
                    });
                    row.addEventListener('drop', ev => {
                        ev.preventDefault();
                        if (draggedChildIdx === null || draggedChildIdx === idx) return;
                        pushUndoSnapshot();
                        const [moved] = block.children.splice(draggedChildIdx, 1);
                        block.children.splice(idx, 0, moved);
                        block.childRatios = [];
                        normalizeSectionRatios(block);
                        activeChildIdx = idx;
                        syncCanvasOnly();
                        renderInspector();
                    });

                    row.appendChild(grip);
                    row.appendChild(nameSpan);
                    row.appendChild(selectBtn);
                    row.appendChild(delChildBtn);
                    childListWrap.appendChild(row);
                });
            };

            body.appendChild(makeLabeledField('Elementos (arrastra para reordenar)', childListWrap));
            body.appendChild(makeLabeledField('Posición 3x3 en vivo', grid3x3Wrap));
            renderChildList();
            renderGrid3x3();
        }

        const quickTypes = [
            { type: 'section', label: '+ Sección' },
            { type: 'heading', label: '+ Título' },
            { type: 'text', label: '+ Texto' },
            { type: 'image', label: '+ Imagen' },
            { type: 'button', label: '+ Botón' },
            { type: 'product-card', label: '+ Producto' }
        ];
        const addGrid = document.createElement('div');
        addGrid.className = 'inspector-mini-grid-2';
        quickTypes.forEach(qt => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-teal btn-sm';
            btn.textContent = qt.label;
            btn.addEventListener('click', () => {
                if (!Array.isArray(block.children)) block.children = [];
                insertBlockAtIndex(qt.type, block.children.length, block.children);
                block.childRatios = [];
                normalizeSectionRatios(block);
            });
            addGrid.appendChild(btn);
        });
        body.appendChild(makeLabeledField('Agregar bloque dentro', addGrid));
    } else if (block.type === 'divider') {
        body.appendChild(makeSinglePalette('Paleta de color', block.color || '#d1d5db', BUTTON_BG_COLOR_PRESETS, hex => {
            block.color = hex;
            syncCanvasOnly();
        }));
    }

    const rawBox = document.createElement('div');
    rawBox.className = 'inspector-crop-cell';
    rawBox.style.marginTop = '0.7rem';

    const rawHead = document.createElement('div');
    rawHead.className = 'inspector-crop-head';
    rawHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.4rem;';

    const rawLeft = document.createElement('div');
    rawLeft.style.cssText = 'display:flex;align-items:center;gap:0.4rem;';

    const rawLbl = document.createElement('span');
    rawLbl.textContent = 'HTML del bloque';

    const rawState = document.createElement('span');
    rawState.id = 'mgBlockHtmlState';
    rawState.className = 'inspector-crop-val';
    rawState.textContent = 'Bloqueado';

    rawLeft.appendChild(rawLbl);
    rawLeft.appendChild(rawState);

    const rawToggleBtn = document.createElement('button');
    rawToggleBtn.type = 'button';
    rawToggleBtn.className = 'btn-teal btn-sm';
    rawToggleBtn.setAttribute('aria-expanded', 'false');
    rawToggleBtn.innerHTML = '<i class="fa-solid fa-chevron-down"></i>';

    rawHead.appendChild(rawLeft);
    rawHead.appendChild(rawToggleBtn);

    const rawBody = document.createElement('div');
    rawBody.hidden = true;
    rawBody.style.display = 'none';
    rawBody.style.marginTop = '0.4rem';

    const rawArea = document.createElement('textarea');
    rawArea.id = 'mgBlockHtmlArea';
    rawArea.className = 'grid-input code-area';
    rawArea.rows = 5;
    rawArea.value = renderBlockHtml(block);
    rawArea.scrollTop = 0;

    let blockDraftSnap = null;
    let blockDraftCommitted = false;

    const cancelBlockDraft = () => {
        if (!blockDraftSnap || blockDraftCommitted) return;
        const snap = blockDraftSnap;
        const keepSelectedId = APP_STATE.builder.selectedBlockId;
        blockDraftSnap = null;
        blockDraftCommitted = false;
        rawState.textContent = 'Bloqueado';
        applyCanvasSnapshot(snap);
        if (keepSelectedId) {
            APP_STATE.builder.selectedBlockId = keepSelectedId;
            renderBuilderCanvas();
            renderInspector();
        }
    };

    rawToggleBtn.addEventListener('click', () => {
        const willOpen = rawBody.hidden;
        if (!willOpen) cancelBlockDraft();
        rawBody.hidden = !willOpen;
        rawBody.style.display = willOpen ? 'block' : 'none';
        rawToggleBtn.setAttribute('aria-expanded', String(willOpen));
        const icon = rawToggleBtn.querySelector('i');
        if (icon) icon.className = `fa-solid ${willOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`;
        if (willOpen) {
            rawArea.value = renderBlockHtml(block);
            rawArea.scrollTop = 0;
        }
    });

    rawArea.addEventListener('focus', () => {
        if (!blockDraftSnap) {
            blockDraftSnap = captureCanvasSnapshot();
            blockDraftCommitted = false;
            rawState.textContent = 'Borrador';
        }
    });

    rawArea.addEventListener('input', () => {
        if (!blockDraftSnap) {
            blockDraftSnap = captureCanvasSnapshot();
            blockDraftCommitted = false;
            rawState.textContent = 'Borrador';
        }
        const raw = String(rawArea.value || '').trim();
        if (!raw) return;
        const temp = document.createElement('div');
        temp.innerHTML = raw;
        const parsedList = [];
        const parseNodes = nodes => {
            nodes.forEach(node => {
                const id = block.id;
                const tag = node.tagName.toLowerCase();
                if (node.classList && node.classList.contains('gmail-section')) {
                    parsedList.push({
                        id,
                        type: 'section',
                        widthPercent: parsePxNumber(node.dataset.width || node.style.width, 100),
                        heightPx: Math.max(0, parsePxNumber(node.dataset.height || node.style.height, 0)),
                        align: node.dataset.align || 'left',
                        layout: node.dataset.layout || 'column',
                        gap: parsePxNumber(node.dataset.gap || node.style.gap, 12),
                        children: [],
                        childRatios: []
                    });
                    return;
                }
                if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
                    parsedList.push({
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
                    parsedList.push({
                        id,
                        type: 'divider',
                        color: parseColorToHex(node.style.borderTopColor || node.style.color, '#d1d5db')
                    });
                    return;
                }
                const anchor = tag === 'a' ? node : node.querySelector('a');
                const img = node.querySelector('img');
                if (img) {
                    parsedList.push({
                        id,
                        type: 'image',
                        src: img.getAttribute('src') || '',
                        linkUrl: anchor ? (anchor.getAttribute('href') || '') : '',
                        alt: img.getAttribute('alt') || 'Imagen',
                        widthPercent: parsePxNumber(img.style.width, 80),
                        cropTop: 0,
                        cropRight: 0,
                        cropBottom: 0,
                        cropLeft: 0,
                        align: node.style.textAlign || 'center'
                    });
                    return;
                }
                if (anchor && !img) {
                    const firstPreset = loadButtonPresets()[0] || DEFAULT_BUTTON_PRESETS[0];
                    parsedList.push({
                        id,
                        type: 'button',
                        mode: 'text',
                        imageSrc: '',
                        imageAlt: anchor.textContent || 'Botón',
                        label: anchor.textContent || 'Ver más',
                        url: anchor.getAttribute('href') || 'https://solark.mx',
                        bgColor: parseColorToHex(anchor.style.backgroundColor || anchor.style.background, firstPreset.bgColor),
                        gradientCss: 'none',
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
                parsedList.push({
                    id,
                    type: 'text',
                    text: node.innerHTML !== undefined ? node.innerHTML : raw,
                    color: parseColorToHex(node.style.color, '#374151'),
                    align: node.style.textAlign || 'left',
                    size: parsePxNumber(node.style.fontSize, 15),
                    fontFamily: node.style.fontFamily || 'Arial, Helvetica, sans-serif',
                    bold: node.style.fontWeight === '700' || node.style.fontWeight === 'bold',
                    italic: node.style.fontStyle === 'italic',
                    underline: String(node.style.textDecoration || '').includes('underline')
                });
            });
        };
        parseNodes(Array.from(temp.children));
        if (parsedList[0] && found) {
            found.list[found.index] = { ...found.block, ...parsedList[0], id: block.id };
            renderBuilderCanvas();
        }
    });

    const rawBtns = document.createElement('div');
    rawBtns.className = 'action-row';
    rawBtns.style.cssText = 'display:flex;gap:0.4rem;margin-top:0.4rem;';

    const applyRawBtn = document.createElement('button');
    applyRawBtn.type = 'button';
    applyRawBtn.className = 'btn-gold btn-sm';
    applyRawBtn.textContent = 'Aplicar';
    applyRawBtn.addEventListener('click', () => {
        const baseSnap = blockDraftSnap || captureCanvasSnapshot();
        blockDraftCommitted = true;
        blockDraftSnap = null;
        const appliedSnap = captureCanvasSnapshot();
        CANVAS_UNDO_BASE = baseSnap;
        CANVAS_UNDO_CURRENT = appliedSnap;
        CANVAS_UNDO_TOGGLED = false;
        CANVAS_UNDO_STACK.push(appliedSnap);
        if (CANVAS_UNDO_STACK.length > 50) CANVAS_UNDO_STACK.shift();
        CANVAS_REDO_STACK = [];
        syncUndoButtonState();
        document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
        rawState.textContent = 'Aplicado';
        renderInspector();
        notifyStatus('HTML del bloque aplicado');
    });

    const cancelRawBtn = document.createElement('button');
    cancelRawBtn.type = 'button';
    cancelRawBtn.className = 'btn-teal btn-sm';
    cancelRawBtn.textContent = 'Cancelar';
    cancelRawBtn.addEventListener('click', () => {
        cancelBlockDraft();
    });

    const onOutsideDown = ev => {
        if (!blockDraftSnap || blockDraftCommitted) return;
        if (rawBox.contains(ev.target)) return;
        document.removeEventListener('pointerdown', onOutsideDown, true);
        cancelBlockDraft();
    };
    document.addEventListener('pointerdown', onOutsideDown, true);

    rawBtns.appendChild(applyRawBtn);
    rawBtns.appendChild(cancelRawBtn);
    rawBody.appendChild(rawArea);
    rawBody.appendChild(rawBtns);
    rawBox.appendChild(rawHead);
    rawBox.appendChild(rawBody);
    body.appendChild(rawBox);
}

function renderBuilderCanvas() {
    syncCanvasPreviewFrame();
    const canvas = document.getElementById('emailBuilderCanvas');
    canvas.innerHTML = '';

    const isEditMode = (APP_STATE.previewViewport || 'edit') === 'edit';
    const isDraftBoxOpen = Boolean(PASTE_DRAFT_SNAPSHOT && document.getElementById('mgPasteHtmlDraftBox')?.style.display !== 'none');

    const renderBlockTree = (blocksList, containerEl, parentSection = null) => {
        const parentLayout = parentSection ? (parentSection.layout || 'column') : 'column';
        const isParentRow = Boolean(parentSection && parentLayout === 'row');
        const isParentGrid = Boolean(parentSection && parentLayout === 'grid');

        if (isEditMode && !isParentRow) {
            containerEl.appendChild(createDropSlot(0, blocksList, parentSection ? parentSection.id : null));
        }

        blocksList.forEach((block, idx) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'canvas-block';
            wrapper.draggable = true;
            wrapper.style.position = 'relative';
            wrapper.style.zIndex = '1';
            wrapper.style.minWidth = '0';
            const isSelected = block.id === APP_STATE.builder.selectedBlockId;
            if (isSelected) {
                wrapper.classList.add('is-selected');
            }

            if (parentSection) {
                const pos = getGrid3x3Placement(block.selfAlign);
                if (isParentRow) {
                    normalizeSectionRatios(parentSection);
                    const ratio = parentSection.childRatios[idx] || (1 / Math.max(1, blocksList.length));
                    const gap = Math.max(0, Number(parentSection.gap) || 12);
                    const totalGap = Math.max(0, blocksList.length - 1) * gap;
                    const expr = blocksList.length > 1
                        ? `calc((100% - ${totalGap}px) * ${ratio})`
                        : '100%';
                    wrapper.style.flex = `0 0 ${expr}`;
                    wrapper.style.width = expr;
                    wrapper.style.maxWidth = expr;
                    wrapper.style.display = 'flex';
                    wrapper.style.justifyContent = pos.flexX;
                    wrapper.style.alignItems = pos.flexY;
                } else if (isParentGrid) {
                    wrapper.style.display = 'grid';
                    wrapper.style.justifyItems = pos.justifySelf;
                    wrapper.style.alignItems = pos.alignSelf;
                } else {
                    wrapper.style.display = 'flex';
                    wrapper.style.justifyContent = pos.flexX;
                    wrapper.style.alignItems = pos.flexY;
                }
            }

            if (block.type === 'section') {
                const wPct = Math.max(10, Math.min(100, Number(block.widthPercent) || 100));
                const hPx = getSectionHeightPx(block);
                const secAlign = block.align || 'left';
                wrapper.style.width = isParentRow ? '100%' : `${wPct}%`;
                if (!parentSection) {
                    wrapper.style.marginLeft = secAlign === 'center' || secAlign === 'right' ? 'auto' : '0';
                    wrapper.style.marginRight = secAlign === 'center' ? 'auto' : (secAlign === 'right' ? '0' : 'auto');
                }
                wrapper.style.minHeight = '28px';
                wrapper.style.boxSizing = 'border-box';
                wrapper.style.border = isEditMode ? '2px dashed rgba(52, 211, 153, 1)' : 'none';
                wrapper.style.borderRadius = '6px';
                wrapper.style.padding = isEditMode ? '6px' : '0';

                const innerZone = document.createElement('div');
                const gap = Number(block.gap) >= 0 ? Number(block.gap) : 12;
                const layout = block.layout || 'column';
                innerZone.style.gap = `${gap}px`;
                innerZone.style.minHeight = hPx > 0 ? `${hPx}px` : '24px';
                if (hPx > 0) {
                    innerZone.style.height = `${hPx}px`;
                }
                if (layout === 'row') {
                    innerZone.style.display = 'flex';
                    innerZone.style.flexDirection = 'row';
                    innerZone.style.flexWrap = 'nowrap';
                    innerZone.style.alignItems = 'stretch';
                } else if (layout === 'grid') {
                    innerZone.style.display = 'grid';
                    innerZone.style.gridTemplateColumns = 'repeat(auto-fit, minmax(160px, 1fr))';
                } else {
                    innerZone.style.display = 'flex';
                    innerZone.style.flexDirection = 'column';
                }

                if (!Array.isArray(block.children)) block.children = [];
                if (!block.children.length && isEditMode) {
                    const emptySecSlot = createDropSlot(0, block.children, block.id);
                    emptySecSlot.style.minHeight = hPx > 0 ? '100%' : '64px';
                    emptySecSlot.style.display = 'flex';
                    emptySecSlot.style.alignItems = 'center';
                    emptySecSlot.style.justifyContent = 'center';
                    emptySecSlot.style.fontSize = '12px';
                    emptySecSlot.style.color = '#6b7280';
                    emptySecSlot.textContent = `Sección (${wPct}%${hPx > 0 ? ` · ${hPx}px` : ''}) · Arrastra bloques aquí`;
                    innerZone.appendChild(emptySecSlot);
                } else {
                    renderBlockTree(block.children, innerZone, block);
                }

                wrapper.appendChild(innerZone);
            } else {
                const content = document.createElement('div');
                content.style.width = '100%';
                content.innerHTML = renderBlockHtml(block);

                content.querySelectorAll('a').forEach(linkEl => {
                    linkEl.addEventListener('click', ev => {
                        ev.preventDefault();
                    });
                });

                if (block.type === 'button' && block.mode === 'image') {
                    const emptyBtnSlot = content.querySelector('.button-image-empty-slot');
                    if (emptyBtnSlot) {
                        emptyBtnSlot.style.cursor = 'pointer';
                        emptyBtnSlot.addEventListener('click', ev => {
                            ev.stopPropagation();
                            APP_STATE.builder.selectedBlockId = block.id;
                            renderInspector();
                            const proxy = {
                                get src() { return block.imageSrc || ''; },
                                set src(val) {
                                    pushUndoSnapshot();
                                    block.imageSrc = val;
                                    block.src = val;
                                    renderBuilderCanvas();
                                    if (!isDraftBoxOpen) document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
                                    renderInspector();
                                    pushUndoSnapshot();
                                }
                            };
                            triggerImagePickerForBlock(proxy);
                        });
                    }
                }

                if (block.type === 'image') {
                    const hasImage = Boolean(sanitizeImageSrc(block.src));
                    const emptySlot = content.querySelector('.image-empty-slot');
                    if (emptySlot) {
                        emptySlot.style.cursor = 'pointer';
                        emptySlot.addEventListener('click', ev => {
                            ev.stopPropagation();
                            APP_STATE.builder.selectedBlockId = block.id;
                            renderInspector();
                            openImageGalleryModal(block);
                        });
                    }

                    const imgEl = content.querySelector('img');
                    if (imgEl) {
                        imgEl.style.cursor = 'pointer';
                        let downX = 0;
                        let downY = 0;
                        let moved = false;

                        imgEl.addEventListener('pointerdown', ev => {
                            downX = ev.clientX;
                            downY = ev.clientY;
                            moved = false;
                        });

                        imgEl.addEventListener('pointermove', ev => {
                            if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 5) {
                                moved = true;
                            }
                        });

                        imgEl.addEventListener('click', ev => {
                            ev.stopPropagation();
                            APP_STATE.builder.selectedBlockId = block.id;
                            renderInspector();
                            if (moved || APP_STATE.cornerDrag || APP_STATE.builder.reorderingId) {
                                moved = false;
                                return;
                            }
                            openImageGalleryModal(block);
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
                                    pushUndoSnapshot();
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
                            renderInspector();
                            openImageGalleryModal(block);
                        });
                    }
                }

                wrapper.appendChild(content);
            }

            if (isSelected && isEditMode) {
                const controls = document.createElement('div');
                controls.className = 'canvas-block-controls';

                if (block.type === 'image') {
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
                        pushUndoSnapshot();
                        [blocksList[idx - 1], blocksList[idx]] = [blocksList[idx], blocksList[idx - 1]];
                        renderBuilderCanvas();
                        pushUndoSnapshot();
                    }
                });

                const downBtn = document.createElement('button');
                downBtn.type = 'button';
                downBtn.className = 'canvas-mini-btn';
                downBtn.innerHTML = '<i class="fa-solid fa-arrow-down"></i>';
                downBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    if (idx < blocksList.length - 1) {
                        pushUndoSnapshot();
                        [blocksList[idx + 1], blocksList[idx]] = [blocksList[idx], blocksList[idx + 1]];
                        renderBuilderCanvas();
                        pushUndoSnapshot();
                    }
                });

                const dupBtn = document.createElement('button');
                dupBtn.type = 'button';
                dupBtn.className = 'canvas-mini-btn';
                dupBtn.title = 'Duplicar';
                dupBtn.setAttribute('aria-label', 'Duplicar');
                dupBtn.innerHTML = '<i class="fa-solid fa-copy"></i>';
                dupBtn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    duplicateBlockById(block.id);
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
                controls.appendChild(dupBtn);
                controls.appendChild(delBtn);
                wrapper.appendChild(controls);
            }

            wrapper.addEventListener('click', ev => {
                ev.stopPropagation();
                APP_STATE.builder.selectedBlockId = block.id;
                renderBuilderCanvas();
                renderInspector();
            });

            wrapper.addEventListener('dragstart', ev => {
                ev.stopPropagation();
                APP_STATE.builder.reorderingId = block.id;
            });
            wrapper.addEventListener('dragover', ev => {
                if (!APP_STATE.builder.draggedGalleryImage) return;
                ev.preventDefault();
                ev.stopPropagation();
            });

            wrapper.addEventListener('drop', ev => {
                const draggedImg = APP_STATE.builder.draggedGalleryImage;
                if (!draggedImg || !draggedImg.url) return;
                ev.preventDefault();
                ev.stopPropagation();
                APP_STATE.builder.draggedGalleryImage = null;

                if (block.type === 'image') {
                    applyGalleryImageToTarget(draggedImg, block);
                } else if (block.type === 'button') {
                    block.mode = 'image';
                    applyGalleryImageToTarget(draggedImg, block);
                } else if (block.type === 'product-card') {
                    applyGalleryImageToTarget(draggedImg, block);
                }
            });

            containerEl.appendChild(wrapper);
            if (isEditMode && !isParentRow) {
                containerEl.appendChild(createDropSlot(idx + 1, blocksList, parentSection ? parentSection.id : null));
            }
        });
    };

    if (!APP_STATE.builder.blocks.length) {
        const emptySlot = createDropSlot(0, APP_STATE.builder.blocks, null);
        emptySlot.style.height = '180px';
        emptySlot.style.display = 'flex';
        emptySlot.style.alignItems = 'center';
        emptySlot.style.justifyContent = 'center';
        emptySlot.style.color = '#6b7280';
        emptySlot.textContent = 'Haz clic o arrastra bloques aquí para armar tu correo';
        canvas.appendChild(emptySlot);
        ensureLockedCanvasFooterElement(canvas);
        if (!isDraftBoxOpen) document.getElementById('campaignHtmlInput').value = '';
        syncUndoButtonState();
        return;
    }

    renderBlockTree(APP_STATE.builder.blocks, canvas, null);
    ensureLockedCanvasFooterElement(canvas);
    if (!isDraftBoxOpen) document.getElementById('campaignHtmlInput').value = buildHtmlFromBlocks();
    syncUndoButtonState();
}

function toggleCampaignMetaCollapse() {
    const body = document.getElementById('mgCampaignMetaBody');
    const icon = document.getElementById('mgCampaignMetaToggleIcon');
    const box = document.getElementById('mgCampaignMetaPinned');
    if (!body) return;
    const isCollapsed = body.classList.toggle('is-collapsed');
    body.style.display = isCollapsed ? 'none' : '';
    if (box) box.classList.toggle('is-collapsed', isCollapsed);
    if (icon) {
        icon.className = isCollapsed ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up';
    }
}

function setupPinnedBuilderLayout() {
    const existingDock = document.getElementById('mgPinnedEditorDock');
    if (APP_STATE.activeSection !== 'campaigns') {
        if (existingDock) existingDock.style.display = 'none';
        return;
    }

    const sourcePaletteList = document.querySelector('.palette-list');
    let inspectorPanel = document.getElementById('blockInspectorPanel');
    const inspectorControls = document.getElementById('inspectorControls');
    const removeBlockBtn = document.getElementById('removeBlockButton');
    const palettePanel = sourcePaletteList?.closest('.grid-panel') || inspectorPanel?.parentElement;
    if (!palettePanel) return;

    const mainPanel = document.querySelector('main .grid-panel.panel-pad') || palettePanel.parentElement?.querySelector('.grid-panel.panel-pad');
    if (mainPanel && mainPanel !== palettePanel) {
        mainPanel.style.alignSelf = 'flex-start';
        mainPanel.style.height = 'auto';
    }

    let dock = existingDock;
    if (!dock) {
        dock = document.createElement('div');
        dock.id = 'mgPinnedEditorDock';
        document.body.appendChild(dock);
    } else if (dock.parentElement !== document.body) {
        document.body.appendChild(dock);
    }
    dock.style.cssText = 'position:fixed;top:12px;left:12px;bottom:12px;width:320px;max-width:calc(100vw - 24px);display:flex;flex-direction:column;pointer-events:none;z-index:1200;';

    let stack = dock.querySelector('.mg-left-stack');
    if (!stack) {
        stack = document.createElement('div');
        stack.className = 'mg-left-stack';
        stack.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%;max-height:calc(100vh - 24px);overflow-y:auto;overflow-x:hidden;pointer-events:auto;';
        dock.appendChild(stack);
    }

    const syncDockGeometry = () => {
        const sectionEl = document.getElementById('section-campaigns');
        const rect = palettePanel.getBoundingClientRect();
        const sectionRect = sectionEl ? sectionEl.getBoundingClientRect() : null;
        const mainRect = mainPanel?.getBoundingClientRect();
        const width = rect.width > 40 ? rect.width : 320;
        const left = rect.width > 40
            ? rect.left
            : (sectionRect && sectionRect.left > 40
                ? sectionRect.left
                : (mainRect ? Math.max(12, mainRect.left - width - 16) : 12));
        dock.style.left = `${Math.round(left)}px`;
        dock.style.width = `${Math.round(width)}px`;
    };

    const buildCollapsiblePanel = (id, badgeText, bodyId, storageKey, defaultCollapsed = false, forceExpandedOnInit = false, expandedDisplay = 'block') => {
        let panel = document.getElementById(id);
        if (!panel) {
            panel = document.createElement('div');
            panel.id = id;
            panel.className = 'grid-panel panel-pad';

            const header = document.createElement('div');
            header.className = 'mg-floating-header';
            header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.5rem;';

            const badge = document.createElement('span');
            badge.className = 'badge-gold';
            badge.textContent = badgeText;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-teal btn-sm';
            btn.setAttribute('aria-expanded', String(!defaultCollapsed));
            btn.innerHTML = `<i class="fa-solid ${defaultCollapsed ? 'fa-chevron-down' : 'fa-chevron-up'}"></i>`;

            const body = document.createElement('div');
            body.id = bodyId;
            body.style.marginTop = '0.5rem';

            const applyState = collapsed => {
                body.hidden = collapsed;
                body.style.display = collapsed ? 'none' : expandedDisplay;
                panel.classList.toggle('is-collapsed', collapsed);
                btn.setAttribute('aria-expanded', String(!collapsed));
                const icon = btn.querySelector('i');
                if (icon) icon.className = `fa-solid ${collapsed ? 'fa-chevron-down' : 'fa-chevron-up'}`;
                if (storageKey) localStorage.setItem(storageKey, collapsed ? '1' : '0');
            };

            btn.addEventListener('click', () => {
                applyState(!body.hidden && body.style.display !== 'none');
            });

            header.appendChild(badge);
            header.appendChild(btn);
            panel.appendChild(header);
            panel.appendChild(body);
        }

        const body = document.getElementById(bodyId);
        const btn = panel.querySelector('button[aria-expanded]');
        if (forceExpandedOnInit && body && btn) {
            if (storageKey) localStorage.setItem(storageKey, '0');
            body.hidden = false;
            body.style.display = expandedDisplay;
            panel.classList.remove('is-collapsed', 'hidden-view');
            btn.setAttribute('aria-expanded', 'true');
            const icon = btn.querySelector('i');
            if (icon) icon.className = 'fa-solid fa-chevron-up';
        }

        panel.style.cssText = 'position:static;width:100%;max-width:100%;margin:0;flex-shrink:0;';
        return {
            panel,
            header: panel.querySelector('.mg-floating-header'),
            body
        };
    };

    const meta = buildCollapsiblePanel('mgCampaignMetaPinned', 'Datos de campaña', 'mgCampaignMetaBody', 'mg_meta_collapsed', false, true);
    const titleInput = document.getElementById('campaignTitleInput');
    const colorInput = document.getElementById('campaignColorInput');
    const companyInput = document.getElementById('campaignCompanyInput');
    const companyBtns = Array.from(document.querySelectorAll('.company-choice-btn'));

    [titleInput, colorInput, companyInput].forEach(el => {
        const grp = el?.closest('.field-group, .inspector-field-group, .form-group');
        if (grp && meta.body && !meta.body.contains(grp)) meta.body.appendChild(grp);
    });
    companyBtns.forEach(btn => {
        const grp = btn.closest('.field-group, .action-row, .company-choices') || btn.parentElement;
        if (grp && meta.body && !meta.body.contains(grp)) meta.body.appendChild(grp);
    });
    if (meta.panel.parentElement !== stack) stack.appendChild(meta.panel);

    const basePaletteItems = [
        { type: 'heading', icon: 'fa-heading', label: 'Título' },
        { type: 'text', icon: 'fa-align-left', label: 'Texto' },
        { type: 'image', icon: 'fa-image', label: 'Imagen' },
        { type: 'button', icon: 'fa-square-up-right', label: 'Botón' },
        { type: 'divider', icon: 'fa-minus', label: 'Divisor' },
        { type: 'spacer', icon: 'fa-arrows-up-down', label: 'Espacio' },
        { type: 'badge', icon: 'fa-tag', label: 'Etiqueta' },
        { type: 'callout', icon: 'fa-circle-info', label: 'Caja' },
        { type: 'list', icon: 'fa-list-ul', label: 'Lista' }
    ];

    const seenTypes = new Set();
    const paletteCatalog = [];
    if (sourcePaletteList) {
        sourcePaletteList.querySelectorAll('.palette-item[data-block-type]').forEach(el => {
            const type = el.dataset.blockType;
            if (!type || seenTypes.has(type)) return;
            seenTypes.add(type);
            const iconClass = el.querySelector('i')?.className || 'fa-solid fa-cube';
            const label = (el.querySelector('span')?.textContent || el.textContent || type).trim();
            paletteCatalog.push({ type, iconClass, label });
        });
    }
    [...basePaletteItems, ...PALETTE_ITEMS_EXTRA].forEach(item => {
        if (seenTypes.has(item.type)) return;
        seenTypes.add(item.type);
        paletteCatalog.push({
            type: item.type,
            iconClass: `fa-solid ${item.icon}`,
            label: item.label
        });
    });

    const palette = buildCollapsiblePanel('mgPalettePinned', 'Bloques', 'mgPaletteBody', 'mg_palette_collapsed', false, true, 'grid');
    if (palette.body) {
        palette.body.hidden = false;
        palette.body.style.gridTemplateColumns = 'repeat(3,minmax(0,1fr))';
        palette.body.style.gridTemplateRows = 'repeat(5,auto)';
        palette.body.style.gap = '0.45rem';
        palette.body.style.marginTop = '0.5rem';
        palette.body.style.display = 'grid';
        palette.body.innerHTML = '';
        paletteCatalog.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'palette-item';
            btn.draggable = true;
            btn.dataset.blockType = item.type;
            btn.style.cssText = 'display:flex;align-items:center;gap:0.45rem;width:100%;margin:0;';
            btn.innerHTML = `<i class="${item.iconClass}"></i><span>${item.label}</span>`;
            btn.addEventListener('dragstart', () => {
                APP_STATE.builder.draggedBlockType = item.type;
                APP_STATE.builder.reorderingId = null;
            });
            btn.addEventListener('click', () => {
                appendBlockToCanvas(item.type);
            });
            palette.body.appendChild(btn);
        });
    }
    if (palette.panel.parentElement !== stack) stack.appendChild(palette.panel);

    const inspector = buildCollapsiblePanel('mgInspectorPinned', 'Block Inspector', 'mgInspectorBody', 'mg_inspector_collapsed', false);
    if (inspector.body) {
        if (!inspectorPanel) {
            inspectorPanel = document.createElement('div');
            inspectorPanel.id = 'blockInspectorPanel';
            inspector.body.appendChild(inspectorPanel);
        }
        if (inspectorPanel.parentElement !== inspector.body) {
            inspector.body.appendChild(inspectorPanel);
        }
        if (inspectorControls && inspectorControls.parentElement !== inspectorPanel) {
            inspectorControls.style.maxHeight = '38vh';
            inspectorControls.style.overflowY = 'auto';
            inspectorControls.style.padding = '0.25rem';
            inspectorPanel.appendChild(inspectorControls);
        }
        if (removeBlockBtn && removeBlockBtn.parentElement !== inspectorPanel) {
            removeBlockBtn.style.marginTop = '0.75rem';
            inspectorPanel.appendChild(removeBlockBtn);
        }
    }

    document.querySelectorAll('#blockInspectorPanel').forEach(el => {
        if (el !== inspectorPanel) el.remove();
    });
    if (inspector.panel.parentElement !== stack) stack.appendChild(inspector.panel);

    const actions = buildCollapsiblePanel('mgActionsPinned', 'Acciones de campaña', 'mgActionsBody', 'mg_actions_collapsed', false);
    const rawDrawer = document.getElementById('rawHtmlDrawer');
    const htmlInput = document.getElementById('campaignHtmlInput');
    const applyBtn = document.getElementById('applyRawHtmlButton');

    if (actions.body) {
        let row = actions.body.querySelector('.mg-actions-row');
        if (!row) {
            row = document.createElement('div');
            row.className = 'action-row mg-actions-row';
            actions.body.prepend(row);
        }
        row.style.cssText = 'display:grid;grid-template-columns:minmax(0,38%) minmax(0,62%);gap:0.4rem;align-items:stretch;width:100%;';

        let leftStack = row.querySelector('.mg-actions-left-stack');
        if (!leftStack) {
            leftStack = document.createElement('div');
            leftStack.className = 'mg-actions-left-stack';
            row.prepend(leftStack);
        }
        leftStack.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;min-width:0;';

        let rightStack = row.querySelector('.mg-actions-right-stack');
        if (!rightStack) {
            rightStack = document.createElement('div');
            rightStack.className = 'mg-actions-right-stack';
            row.appendChild(rightStack);
        }
        rightStack.style.cssText = 'display:grid;grid-template-columns:44px minmax(0,1fr);gap:0.35rem;min-width:0;align-items:stretch;';

        const saveBtn = document.getElementById('saveCampaignButton');
        const undoBtn = document.getElementById('paletteUndoCanvasButton') || document.getElementById('undoCanvasButton');
        const resetBtn = document.getElementById('resetCampaignButton');
        const codeBtn = document.getElementById('toggleRawHtmlButton');
        const copyCanvasBtn = document.getElementById('copyCanvasHtmlButton');

        if (copyCanvasBtn) copyCanvasBtn.remove();
        document.querySelectorAll('#mgActionsBody .btn-gold.btn-sm').forEach(btn => {
            if (btn !== applyBtn && btn !== saveBtn) btn.remove();
        });

        let copyHtmlBtn = document.getElementById('mgCopyHtmlActionBtn');
        if (!copyHtmlBtn) {
            copyHtmlBtn = document.createElement('button');
            copyHtmlBtn.type = 'button';
            copyHtmlBtn.id = 'mgCopyHtmlActionBtn';
            copyHtmlBtn.className = 'btn-teal btn-sm';
            copyHtmlBtn.innerHTML = '<i class="fa-solid fa-copy"></i><span>Copiar HTML</span>';
            copyHtmlBtn.addEventListener('click', copyCanvasHtmlButtonClick);
        }

        if (codeBtn) {
            codeBtn.classList.remove('hidden-view', 'btn-gold');
            codeBtn.classList.add('btn-teal', 'btn-sm');
            codeBtn.hidden = false;
            codeBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:0.3rem;width:100%;font-size:12px;padding:0.35rem 0.45rem;';
            codeBtn.innerHTML = '<i class="fa-solid fa-code"></i><span>Código</span>';
            codeBtn.onclick = pasteCanvasHtmlButtonClick;
            if (codeBtn.parentElement !== leftStack) leftStack.appendChild(codeBtn);
        }

        if (copyHtmlBtn.parentElement !== leftStack) {
            leftStack.appendChild(copyHtmlBtn);
        }
        copyHtmlBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:0.3rem;width:100%;font-size:12px;padding:0.35rem 0.45rem;';

        if (resetBtn) {
            resetBtn.classList.remove('hidden-view', 'btn-gold');
            resetBtn.classList.add('btn-teal', 'btn-sm');
            resetBtn.hidden = false;
            resetBtn.setAttribute('aria-label', 'Nueva campaña');
            resetBtn.title = 'Nueva campaña';
            resetBtn.innerHTML = '<i class="fa-solid fa-file-circle-plus"></i><span>Nueva</span>';
            resetBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:0.3rem;width:100%;font-size:12px;padding:0.35rem 0.45rem;';
            if (resetBtn.parentElement !== leftStack) leftStack.appendChild(resetBtn);
        }

        if (undoBtn) {
            undoBtn.classList.remove('hidden-view');
            undoBtn.hidden = false;
            undoBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;writing-mode:vertical-rl;text-orientation:mixed;width:100%;height:100%;padding:0.4rem 0.2rem;';
            if (undoBtn.parentElement !== rightStack) rightStack.appendChild(undoBtn);
        }

        if (saveBtn) {
            saveBtn.classList.remove('hidden-view');
            saveBtn.hidden = false;
            saveBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;width:100%;height:100%;';
            if (saveBtn.parentElement !== rightStack) rightStack.appendChild(saveBtn);
        }

        actions.body.querySelectorAll('.mg-html-actions-row, .mg-clipboard-actions-row, #mgPasteHtmlActionBtn').forEach(el => el.remove());

        const draftBox = ensurePasteHtmlDraftBox(actions.body, row);
        if (rawDrawer && rawDrawer !== draftBox) rawDrawer.style.display = 'none';
        if (htmlInput && applyBtn && draftBox && !draftBox.contains(htmlInput)) {
            draftBox.prepend(htmlInput);
        }
    }
    if (actions.panel.parentElement !== stack) stack.appendChild(actions.panel);

    palettePanel.style.visibility = 'hidden';
    palettePanel.style.pointerEvents = 'none';
    palettePanel.style.minHeight = '0';
    palettePanel.style.height = '0';
    palettePanel.style.padding = '0';
    palettePanel.style.margin = '0';
    palettePanel.style.overflow = 'hidden';

    syncDockGeometry();

    if (!dock.dataset.mgRailBound) {
        dock.dataset.mgRailBound = '1';
        window.addEventListener('resize', syncDockGeometry, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(syncDockGeometry);
            ro.observe(palettePanel);
        }
    }
}

function initCampaignCanvasEvents() {
    injectToolbarAndPaletteExtensions();
    registerUndoShortcut();
    pushUndoSnapshot();
    syncUndoButtonState();

    const syncBars = () => {
        ensureCanvasTitleRow();
        layoutCanvasTopBarSplit();
        ensureSavedCampaignsTrashButton();
        setupPinnedBuilderLayout();
    };
    setTimeout(syncBars, 0);
    setTimeout(syncBars, 300);

    document.getElementById('saveCampaignButton').addEventListener('click', () => saveRecordClick('campaigns'));
    document.getElementById('saveCampaignTopButton').addEventListener('click', () => saveRecordClick('campaigns'));
    document.getElementById('resetCampaignButton').addEventListener('click', async () => {
        const result = typeof showAppDialog === 'function'
            ? await showAppDialog({
                variant: 'warning',
                title: 'Nueva campaña',
                message: '¿Deseas borrar todo el contenido actual y empezar una campaña nueva?',
                confirmLabel: 'Sí',
                cancelLabel: 'Cancelar'
            })
            : 'ok';

        if (result !== 'ok') return;

        resetRecordClick('campaigns');
        APP_STATE.activeCampaignId = '';
        APP_STATE.builder.blocks = [];
        APP_STATE.builder.selectedBlockId = null;
        CANVAS_UNDO_STACK = [];
        CANVAS_REDO_STACK = [];
        const idEl = document.getElementById('campaignIdInput');
        const titleEl = document.getElementById('campaignTitleInput');
        const htmlEl = document.getElementById('campaignHtmlInput');
        if (idEl) idEl.value = '';
        if (titleEl) titleEl.value = '';
        if (htmlEl) htmlEl.value = '';
        renderBuilderCanvas();
        renderInspector();
        pushUndoSnapshot();
    });
    document.getElementById('copyCanvasHtmlButton').addEventListener('click', copyCanvasHtmlButtonClick);
    document.getElementById('toggleRawHtmlButton').addEventListener('click', toggleRawHtmlButtonClick);
    document.getElementById('applyRawHtmlButton').addEventListener('click', () => {
        pushUndoSnapshot();
        applyRawHtmlButtonClick();
        pushUndoSnapshot();
    });
    document.getElementById('removeBlockButton').addEventListener('click', removeBlockButtonClick);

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

    initColorPresets('campaignColorPresets', 'campaignColorInput', CAMPAIGN_COLOR_PRESETS);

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

    attachDropperToColorInputs();
    syncCanvasPreviewFrame();
    renderBuilderCanvas();
}

function ensureLockedCanvasFooterElement(canvasEl) {
    if (!canvasEl) return null;
    let footerEl = document.getElementById('lockedCanvasUnsubscribeFooter');
    if (!footerEl) {
        footerEl = document.createElement('div');
        footerEl.id = 'lockedCanvasUnsubscribeFooter';
        footerEl.contentEditable = 'false';
        footerEl.draggable = false;
        footerEl.setAttribute('aria-hidden', 'true');
        footerEl.style.cssText = 'order:999999;width:100%;margin-top:16px;pointer-events:none;user-select:none;-webkit-user-select:none;position:relative;z-index:0;';
        ['dragstart', 'mousedown', 'pointerdown', 'click', 'contextmenu', 'selectstart'].forEach(evName => {
            footerEl.addEventListener(evName, ev => {
                ev.preventDefault();
                ev.stopPropagation();
            });
        });
    }
    footerEl.innerHTML = buildUnsubscribeFooterHtml('{{contactId}}');
    if (footerEl.parentElement !== canvasEl || canvasEl.lastElementChild !== footerEl) {
        canvasEl.appendChild(footerEl);
    }
    return footerEl;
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
