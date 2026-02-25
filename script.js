document.addEventListener("DOMContentLoaded", async () => {
    try {
        const response = await fetch("data.json");
        const data = await response.json();
        initDashboard(data);
    } catch (e) {
        console.error("Failed to load data:", e);
        document.getElementById("profile-container").innerHTML = `
            <div class="profile-placeholder">
                <h2 style="color:var(--accent-danger)">Failed to load application data.</h2>
                <p>Please ensure data.json is present in the root directory.</p>
            </div>
        `;
    }
});

let state = {
    ventures: [],
    selectedVentureId: null
};

function initDashboard(data) {
    state.ventures = data.ventures;

    // 1. Populate High-level KPIs
    document.getElementById("kpi-total").textContent = data.metadata.total_applicants;
    document.getElementById("kpi-screened").textContent = data.metadata.total_screened_valid;
    document.getElementById("kpi-selected").textContent = data.metadata.total_selected;

    // Avg score of selected
    const selectedList = state.ventures.filter(v => v.is_selected);
    const avgScore = selectedList.reduce((acc, v) => acc + v.overall_score, 0) / selectedList.length;
    document.getElementById("kpi-avg-score").textContent = avgScore.toFixed(1);

    // Sort ventures: Selected Top 60 first, then by score descending
    state.ventures.sort((a, b) => {
        if (a.is_selected && !b.is_selected) return -1;
        if (!a.is_selected && b.is_selected) return 1;
        return b.overall_score - a.overall_score;
    });

    // 2. Render Sidebar List
    renderSidebarList();

    // 3. Render Right Sidebar Charts
    renderCharts(data.metadata);

    // Select first selected venture by default
    if (state.ventures.length > 0) {
        selectVenture(state.ventures[0].id);
    }
}

function renderSidebarList() {
    const listEl = document.getElementById("venture-list");
    listEl.innerHTML = "";

    state.ventures.forEach((v, index) => {
        // Skip purely blank/0 score items to avoid cluttering the visual list
        if (v.overall_score === 0 && !v.is_selected) return;

        const row = document.createElement("div");
        row.className = `venture-row ${v.id === state.selectedVentureId ? 'active' : ''}`;
        row.dataset.id = v.id;
        row.onclick = () => selectVenture(v.id);

        const rank = (index + 1).toString().padStart(2, '0');

        row.innerHTML = `
            <div class="v-id">${rank}</div>
            <div class="v-name">${v.name}</div>
            <div class="v-score">${v.overall_score.toFixed(1)}</div>
            <div class="v-cat">${v.category}</div>
        `;
        listEl.appendChild(row);
    });
}

function renderCharts(meta) {
    // Categories
    const catContainer = document.getElementById("category-chart");
    catContainer.innerHTML = "";

    const maxVal = Math.max(...Object.values(meta.categories));

    for (const [cat, count] of Object.entries(meta.categories)) {
        if (count === 0 || cat === "Not specified") continue;
        const pct = (count / maxVal) * 100;

        // Truncate long category names
        let shortCat = cat;
        if (cat.length > 15) shortCat = cat.substring(0, 15) + '...';

        catContainer.innerHTML += `
            <div class="progress-row">
                <div class="p-label" title="${cat}">${shortCat}</div>
                <div class="p-bar-bg">
                    <div class="p-bar-fill" style="width: ${pct}%"></div>
                </div>
                <div class="p-num">${count}</div>
            </div>
        `;
    }

    // Tier Distribution
    const tierContainer = document.getElementById("tier-chart");

    const countSelected = state.ventures.filter(v => v.tier === "SELECTED").length;
    const countRejected = state.ventures.filter(v => v.tier === "REJECTED").length;
    const countOOS = state.ventures.filter(v => v.tier === "OUT OF SCOPE").length;
    const maxT = Math.max(countSelected, countRejected, countOOS);

    tierContainer.innerHTML = `
        <div class="progress-row">
            <div class="p-label">Selected</div>
            <div class="p-bar-bg"><div class="p-bar-fill" style="width: ${(countSelected / maxT) * 100}%; background: var(--accent-success)"></div></div>
            <div class="p-num">${countSelected}</div>
        </div>
         <div class="progress-row">
            <div class="p-label">Pass (Not Top60)</div>
            <div class="p-bar-bg"><div class="p-bar-fill" style="width: ${(countRejected / maxT) * 100}%; background: var(--accent-warning)"></div></div>
            <div class="p-num">${countRejected}</div>
        </div>
         <div class="progress-row">
            <div class="p-label">Out of Scope</div>
            <div class="p-bar-bg"><div class="p-bar-fill" style="width: ${(countOOS / maxT) * 100}%; background: var(--accent-danger)"></div></div>
            <div class="p-num">${countOOS}</div>
        </div>
    `;
}

function selectVenture(id) {
    state.selectedVentureId = id;
    renderSidebarList(); // Updates active class

    const v = state.ventures.find(x => x.id === id);
    if (!v) return;

    const container = document.getElementById("profile-container");

    // Status Badge Logic
    let statusClass = "tag";
    let statusText = v.tier;
    if (v.tier === "SELECTED") {
        statusClass += " success";
    } else if (v.tier === "OUT OF SCOPE") {
        statusClass += " danger";
    }

    container.innerHTML = `
        <div class="p-header">
            <div class="p-title">${v.category}</div>
            <div class="p-name">${v.name}</div>
            <div class="p-desc">${v.project_title}</div>
            ${v.liner && v.liner !== 'No project description provided.' ? `<div style="margin-top: 12px; font-style: italic; color: var(--text-muted); padding-left: 12px; border-left: 2px solid var(--accent)">${v.liner}</div>` : ''}
        </div>
        
        <div class="tags-row">
            <div class="${statusClass}">${statusText}</div>
            <div class="tag">TRL: ${v.trl}</div>
            <div class="tag ${v.gate_blue.toLowerCase().includes('pass') ? 'success' : 'danger'}">Gate: ${v.gate_blue}</div>
        </div>
        
        <div class="score-blocks">
            <div class="score-block total">
                <div class="s-lbl">TOTAL SCORE</div>
                <div class="s-val">${v.overall_score.toFixed(1)}</div>
            </div>
            <div class="score-block">
                <div class="s-lbl">TECHNICAL (30)</div>
                <div class="s-val">${v.score_technical.toFixed(1)}</div>
            </div>
            <div class="score-block">
                <div class="s-lbl">MARKET (30)</div>
                <div class="s-val">${v.score_market.toFixed(1)}</div>
            </div>
            <div class="score-block">
                <div class="s-lbl">FINANCIAL (20)</div>
                <div class="s-val">${v.score_financial.toFixed(1)}</div>
            </div>
            <div class="score-block">
                <div class="s-lbl">TEAM (20)</div>
                <div class="s-val">${v.score_team.toFixed(1)}</div>
            </div>
        </div>
        
        <div class="details-grid">
            <div class="detail-box">
                <div class="d-title">Value Proposition / Strengths</div>
                <div class="d-content">${v.strengths || 'Not explicitly detailed during extraction phase.'}</div>
            </div>
            <div class="detail-box warning">
                <div class="d-title">Key Weaknesses & Risks</div>
                <div class="d-content">${v.weaknesses || 'Not explicitly detailed during extraction phase.'}</div>
            </div>
            ${v.rationale_calibration ? `
                <div class="detail-box" style="grid-column: 1 / -1; border-color: var(--accent)">
                    <div class="d-title" style="color: var(--accent)">Calibration Rationale (Top 120 Rank Phase)</div>
                    <div class="d-content">${v.rationale_calibration}</div>
                </div>
            ` : ''}
            <div class="detail-box">
                <div class="d-title">Investment Sought</div>
                <div class="d-content" style="font-family: var(--font-mono); font-size: 16px; color: var(--accent)">${v.investment || 'Not Disclosed'}</div>
            </div>
            <div class="detail-box">
                <div class="d-title">Funding Raised</div>
                <div class="d-content" style="font-family: var(--font-mono); font-size: 16px;">${v.funding || 'Not Disclosed'}</div>
            </div>
        </div>
    `;
}
