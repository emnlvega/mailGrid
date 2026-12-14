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