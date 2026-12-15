function formatTijuanaLogTimestamp(rawValue) {
    if (!rawValue) return '';
    const date = rawValue instanceof Date ? rawValue : new Date(rawValue);
    if (Number.isNaN(date.getTime())) return String(rawValue);

    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Tijuana',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).formatToParts(date);

    const map = {};
    parts.forEach(p => {
        if (p.type !== 'literal') map[p.type] = p.value;
    });

    const hour = map.hour || '00';
    const minute = map.minute || '00';
    const period = String(map.dayPeriod || '').toLowerCase();
    const day = map.day || '00';
    const month = map.month || '00';
    const year = map.year || '0000';

    return `${hour}:${minute}${period}, ${day}/${month}/${year}`;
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
        const tsFormatted = formatTijuanaLogTimestamp(entry.timestamp || entry._createdDate || '');
        return `
            <div class="wix-log-item ${isErr ? 'is-error' : ''}">
                <div class="wix-log-head">
                    <span>[${lvl.toUpperCase()}] ${entry.source || 'WIX'}</span>
                    <span>${tsFormatted}</span>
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

document.getElementById('refreshWixLogsButton').addEventListener('click', () => fetchWixLogs(true));
document.getElementById('wixLogLevelFilter').addEventListener('change', ev => {
    APP_STATE.wixLogLevelFilter = ev.target.value;
    renderFilteredWixLogs();
});
document.getElementById('wixLogSearchInput').addEventListener('input', ev => {
    APP_STATE.wixLogSearchQuery = ev.target.value;
    renderFilteredWixLogs();
});