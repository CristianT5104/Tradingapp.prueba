let appData = JSON.parse(localStorage.getItem('tradingAppData')) || {
    activeProfileId: 'default',
    profiles: { 'default': { name: 'Cuenta Principal', size: 50000, trades: {} } },
    theme: 'dark'
};

let myChart = null;
let mySymbolChart = null;
let myWeeklyChart = null;
let currentEditDate = null;

const SYMBOL_VALUES = {
    'NQ':  { punto: 20, tick: 5 },
    'MNQ': { punto: 2,  tick: 0.50 },
    'ES':  { punto: 50, tick: 12.50 },
    'MES': { punto: 5,  tick: 1.25 },
    'GC':  { punto: 100, tick: 10 },
    'MGC': { punto: 10,  tick: 1 }
};

const getActiveProfile = () => appData.profiles[appData.activeProfileId];
const getTrades = () => getActiveProfile().trades;


function toggleTheme() {
    appData.theme = appData.theme === 'dark' ? 'light' : 'dark';
    save();
    applyTheme();
    updateDashboard();
}

function applyTheme() {
    const isDark = appData.theme === 'dark';
    const body = document.body;
    const themeIcon = document.getElementById('theme-icon');
    if (isDark) { body.classList.remove('light-mode'); themeIcon.innerText = '🌙'; }
    else { body.classList.add('light-mode'); themeIcon.innerText = '☀️'; }
}

function initSelectors() {
    const mSel = document.getElementById('month-select');
    const ySel = document.getElementById('year-select');
    const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    mSel.innerHTML = '';
    months.forEach((m, i) => mSel.innerHTML += `<option value="${i}">${m}</option>`);
    ySel.innerHTML = '';
    for(let i=2024; i<=2026; i++) ySel.innerHTML += `<option value="${i}">${i}</option>`;
    
    mSel.value = 2;
    ySel.value = 2026;
}

function syncMonths(value, type) {
    updateDashboard();
    renderCalendar();
}

function changeMonth(delta) {
    let m = parseInt(document.getElementById('month-select').value);
    let y = parseInt(document.getElementById('year-select').value);
    m += delta;
    if (m > 11) { m = 0; y++; }
    else if (m < 0) { m = 11; y--; }
    document.getElementById('month-select').value = m;
    document.getElementById('year-select').value = y;
    updateDashboard();
    renderCalendar();
}

function loadActiveProfile() {
    const p = getActiveProfile();
    document.getElementById('active-profile-name').innerText = `${p.name} ($${p.size.toLocaleString()})`;
    document.getElementById('profile-select').value = appData.activeProfileId;
    updateDashboard();
    renderCalendar();
    updateConsistency();
}

function showSection(id) { 
    document.querySelectorAll('.content-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(`section-${id}`).classList.remove('hidden');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById(`nav-${id}`).classList.add('active');
}

function calculateContracts() {
    const symbol = document.getElementById('calc-symbol').value;
    const risk = parseFloat(document.getElementById('calc-risk').value) || 0;
    const slValue = parseFloat(document.getElementById('calc-sl-value').value) || 0;
    const unit = document.getElementById('calc-unit').value;
    const config = SYMBOL_VALUES[symbol];
    const costPerUnit = unit === 'puntos' ? config.punto : config.tick;
    let contracts = 0;
    if (slValue > 0 && costPerUnit > 0) contracts = risk / (slValue * costPerUnit);
    const finalContracts = Math.floor(contracts);
    document.getElementById('calc-result').innerText = finalContracts > 0 ? finalContracts : 0;
    document.getElementById('calc-info').innerText = `Valor por ${unit.slice(0,-1)}: $${costPerUnit.toFixed(2)} | Riesgo Total: $${(finalContracts * slValue * costPerUnit).toFixed(2)}`;
}

function updateDashboard() {
    const p = getActiveProfile();
    const init = parseFloat(p.size) || 50000;
    const trades = getTrades();
    const sorted = Object.keys(trades).sort();
    const filterSym = document.getElementById('symbol-filter').value;
    let ddAmt = (init === 25000) ? 1000 : (init === 50000 ? 2000 : (init === 100000 ? 3000 : (init === 150000 ? 4000 : init * 0.03)));
    let bal = init, peak = init, pnl = 0, wins = 0, filteredTradesCount = 0;
    let curDD = init - ddAmt;
    const symbolData = { 'MNQ': {pnl:0, wins:0, total:0}, 'NQ': {pnl:0, wins:0, total:0}, 'MES': {pnl:0, wins:0, total:0}, 'ES': {pnl:0, wins:0, total:0}, 'MGC': {pnl:0, wins:0, total:0}, 'GC': {pnl:0, wins:0, total:0} };
    
    const weeklyData = [
        { name: 'Lun', pnl: 0, wins: 0, total: 0 },
        { name: 'Mar', pnl: 0, wins: 0, total: 0 },
        { name: 'Mié', pnl: 0, wins: 0, total: 0 },
        { name: 'Jue', pnl: 0, wins: 0, total: 0 },
        { name: 'Vie', pnl: 0, wins: 0, total: 0 }
    ];

    let bData = [init], dData = [curDD], labs = ['Inic'];
    let streak = 0;
    for (let i = sorted.length - 1; i >= 0; i--) { if (trades[sorted[i]] && trades[sorted[i]].estado === 'TP') streak++; else break; }
    
    sorted.forEach(d => {
        const t = trades[d];
        const v = parseFloat(t.pnl) || 0;
        const sym = t.simbolo;
        
        const dateObj = new Date(d + 'T00:00:00');
        const dayIdx = dateObj.getDay();
        
        if (filterSym === 'ALL' || sym === filterSym) {
            bal += v; pnl += v; filteredTradesCount++;
            if(t.estado === 'TP') wins++;
            if(bal > peak) { peak = bal; curDD = Math.min(init, peak - ddAmt); }
            bData.push(bal); dData.push(curDD); labs.push(d.split('-').slice(1).join('/'));
            
            if (dayIdx >= 1 && dayIdx <= 5) {
                const w = weeklyData[dayIdx - 1];
                w.pnl += v;
                w.total += (parseInt(t.numTrades) || 1);
                if(t.estado === 'TP') w.wins += 1;
            }
        }
        if (symbolData[sym]) { symbolData[sym].pnl += v; symbolData[sym].total += 1; if(t.estado === 'TP') symbolData[sym].wins += 1; }
    });

    document.getElementById('kpi-streak-val').innerText = streak;
    const streakFire = document.getElementById('kpi-streak-fire'), streakCard = document.getElementById('kpi-streak-card');
    if (streak >= 3) { streakFire.innerText = '🔥 ON FIRE'; document.getElementById('kpi-streak-val').className = 'text-3xl font-black text-orange-400 animate-pulse'; streakCard.classList.add('streak-glow'); }
    else { streakFire.innerText = streak > 0 ? 'Buen camino' : '¡A por el TP!'; document.getElementById('kpi-streak-val').className = 'text-2xl font-black text-white kpi-text'; streakCard.classList.remove('streak-glow'); }
    const brecha = bal - curDD, alertBox = document.getElementById('danger-alert');
    if (brecha <= 500 && brecha > 0) alertBox.classList.remove('hidden');
    else if (brecha <= 0) { alertBox.classList.remove('hidden'); alertBox.innerHTML = '<span class="bg-red-700 text-white text-[7px] font-black px-2 py-0.5 rounded-full uppercase italic">MLL TOCADO</span>'; }
    else alertBox.classList.add('hidden');
    document.getElementById('kpi-balance').innerText = `$${bal.toLocaleString()}`;
    document.getElementById('kpi-mll').innerText = `$${curDD.toLocaleString()}`;
    document.getElementById('kpi-pnl').innerText = `${pnl>=0?'+':''}$${pnl.toLocaleString()}`;
    document.getElementById('kpi-pnl').className = `text-2xl font-black ${pnl>=0?'text-emerald-400':'text-red-500'}`;
    document.getElementById('kpi-days').innerText = filteredTradesCount;
    let star = "-", bestWR = 0;
    Object.keys(symbolData).forEach(s => { if(symbolData[s].total > 0) { const wrS = (symbolData[s].wins/symbolData[s].total)*100; if(wrS > bestWR) { bestWR = wrS; star = s; } } });
    document.getElementById('kpi-star-symbol').innerText = star;
    document.getElementById('kpi-star-wr').innerText = `${bestWR.toFixed(0)}% WR`;
    const wrG = filteredTradesCount ? (wins/filteredTradesCount*100).toFixed(1) : 0;
    document.getElementById('dial-winrate-text').innerText = `${wrG}%`;
    document.getElementById('dial-winrate-circle').style.strokeDashoffset = 125.6 - (125.6*wrG/100);
    const target = init + (init * 0.06);
    document.getElementById('stat-drawdown').innerText = `$${Math.max(0, bal - curDD).toLocaleString()}`;
    document.getElementById('stat-balance').innerText = `$${bal.toLocaleString()}`;
    document.getElementById('stat-remaining').innerText = `$${Math.max(0, target-bal).toLocaleString()}`;
    document.getElementById('target-progress-bar').style.width = `${Math.min(100, Math.max(0, ((bal - (init-ddAmt)) / (target - (init-ddAmt))) * 100))}%`;
    
    renderChart(labs, bData, dData); 
    renderSymbolChart(symbolData); 
    updateSymbolTable(symbolData);
    renderWeeklyChart(weeklyData);
    updateWeeklyTable(weeklyData);
    renderMiniCalendar();
    updateHistoryTable(); // Llamada para actualizar el historial
}

function updateConsistency() {
    const trades = getTrades();
    const rulePerc = parseFloat(document.getElementById('consist-rule-perc').value);
    document.getElementById('consist-perc-label').innerText = (rulePerc * 100);
    let totalPnl = 0, bestDayPnl = 0;
    Object.values(trades).forEach(t => { const pnl = parseFloat(t.pnl) || 0; totalPnl += pnl; if (pnl > bestDayPnl) bestDayPnl = pnl; });
    const limit = totalPnl > 0 ? totalPnl * rulePerc : 0;
    const isConsistent = bestDayPnl <= limit;
    const neededProfit = totalPnl > 0 ? Math.max(0, (bestDayPnl / rulePerc) - totalPnl) : 0;
    const idealTarget = bestDayPnl / rulePerc;
    document.getElementById('consist-total-val').innerText = `$${totalPnl.toLocaleString()}`;
    document.getElementById('consist-best-day').innerText = `$${bestDayPnl.toLocaleString()}`;
    document.getElementById('consist-limit-val').innerText = `$${limit.toLocaleString()}`;
    document.getElementById('consist-needed-val').innerText = `$${neededProfit.toLocaleString()}`;
    document.getElementById('consist-target-ideal').innerText = `$${idealTarget.toLocaleString()}`;
    const badge = document.getElementById('consist-status-badge');
    if (totalPnl <= 0) { badge.innerText = "Sin Datos"; badge.className = "px-4 py-1 rounded-full text-[10px] font-black uppercase italic bg-slate-800 text-slate-400"; }
    else if (isConsistent) { badge.innerText = "Consistente ✅"; badge.className = "px-4 py-1 rounded-full text-[10px] font-black uppercase italic bg-emerald-500/20 text-emerald-400"; }
    else { badge.innerText = "Fuera de Regla ❌"; badge.className = "px-4 py-1 rounded-full text-[10px] font-black uppercase italic bg-red-500/20 text-red-500 animate-pulse"; }
}

function updateHistoryTable() {
    const tbody = document.getElementById('history-table-body'), isDark = appData.theme === 'dark';
    tbody.innerHTML = '';
    const trades = getTrades();
    const sortedDates = Object.keys(trades).sort().reverse(); // Ordenar del más reciente al más antiguo

    sortedDates.forEach(date => {
        const t = trades[date];
        const row = document.createElement('tr');
        row.className = `border-b ${isDark ? 'border-slate-800/50' : 'border-slate-200'} hover:bg-sky-500/5 transition-colors cursor-pointer`;
        row.onclick = () => { currentEditDate = date; abrirModal(date); };

        row.innerHTML = `
            <td class="py-4 ${isDark ? 'text-white' : 'text-slate-900'}">${date}</td>
            <td class="py-4 text-slate-400 uppercase font-black">${t.simbolo}</td>
            <td class="py-4 ${t.pnl >= 0 ? 'text-emerald-400' : 'text-red-500'} font-black italic">$${t.pnl.toLocaleString()}</td>
            <td class="py-4"><span class="px-2 py-1 rounded text-[10px] font-black ${t.estado === 'TP' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-500'}">${t.estado}</span></td>
            <td class="py-4 text-slate-500">${t.numTrades || 1}</td>
            <td class="py-4 text-slate-500 max-w-xs truncate italic text-[11px]">${t.nota || '-'}</td>
        `;
        tbody.appendChild(row);
    });
}

function renderChart(l, b, d) {
    const ctx = document.getElementById('balanceChart').getContext('2d');
    const isDark = appData.theme === 'dark', gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', textColor = isDark ? '#64748b' : '#94a3b8';
    if (myChart) myChart.destroy();
    myChart = new Chart(ctx, { type: 'line', data: { labels: l, datasets: [ { label: 'Balance', data: b, borderColor: '#22d3ee', fill: true, tension: 0.4, borderWidth: 3, pointRadius: 0 }, { label: 'Drawdown', data: d, borderColor: '#ef4444', borderDash: [5,5], tension: 0, borderWidth: 2, pointRadius: 0 } ] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { display: false }, y: { grid: { color: gridColor }, ticks: { color: textColor, font: { weight: 'bold', size: 10 } } } } } });
}

function renderSymbolChart(data) {
    const ctx = document.getElementById('symbolChart').getContext('2d');
    const isDark = appData.theme === 'dark', gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', textColor = isDark ? '#64748b' : '#94a3b8';
    if (mySymbolChart) mySymbolChart.destroy();
    const lbls = Object.keys(data), vals = lbls.map(l => data[l].pnl);
    mySymbolChart = new Chart(ctx, { type: 'bar', data: { labels: lbls, datasets: [{ data: vals, backgroundColor: vals.map(v => v >= 0 ? 'rgba(34, 211, 238, 0.2)' : 'rgba(239, 68, 68, 0.2)'), borderColor: vals.map(v => v >= 0 ? '#22d3ee' : '#ef4444'), borderWidth: 2, borderRadius: 5 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: gridColor }, ticks: { color: textColor, font: { weight: 'bold', size: 10 } } }, x: { grid: { display: false }, ticks: { color: textColor, font: { weight: 'bold', size: 10 } } } } } });
}

function renderWeeklyChart(data) {
    const ctx = document.getElementById('weeklyPerformanceChart').getContext('2d');
    const isDark = appData.theme === 'dark', gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', textColor = isDark ? '#64748b' : '#94a3b8';
    if (myWeeklyChart) myWeeklyChart.destroy();
    const lbls = data.map(d => d.name), vals = data.map(d => d.pnl);
    myWeeklyChart = new Chart(ctx, { 
        type: 'bar', 
        data: { labels: lbls, datasets: [{ data: vals, backgroundColor: vals.map(v => v >= 0 ? 'rgba(34, 211, 238, 0.4)' : 'rgba(239, 68, 68, 0.4)'), borderColor: vals.map(v => v >= 0 ? '#22d3ee' : '#ef4444'), borderWidth: 2, borderRadius: 8 }] }, 
        options: { 
            responsive: true, maintainAspectRatio: false, 
            plugins: { legend: { display: false } }, 
            scales: { 
                y: { grid: { color: gridColor }, ticks: { color: textColor, font: { weight: 'bold', size: 10 } } }, 
                x: { grid: { display: false }, ticks: { color: textColor, font: { weight: 'bold', size: 11 } } } 
            } 
        } 
    });
}

function updateSymbolTable(data) {
    const tbody = document.getElementById('symbol-stats-body'), isDark = appData.theme === 'dark'; tbody.innerHTML = '';
    Object.keys(data).forEach(sym => { const s = data[sym]; if (s.total > 0) { const wr = ((s.wins/s.total)*100).toFixed(1), avg = (s.pnl/s.total).toFixed(0); tbody.innerHTML += `<tr class="border-b ${isDark ? 'border-slate-800/50' : 'border-slate-200'} hover:bg-sky-500/5"><td class="py-4 ${isDark ? 'text-white' : 'text-slate-900'}">${sym}</td><td class="py-4 text-slate-400">${s.total}</td><td class="py-4 ${wr>=50?'text-emerald-400':'text-red-400'}">${wr}%</td><td class="py-4 ${s.pnl>=0?'text-emerald-400':'text-red-400'}">$${s.pnl.toLocaleString()}</td><td class="py-4 text-slate-500 italic">$${avg}</td></tr>`; } });
}

function updateWeeklyTable(data) {
    const tbody = document.getElementById('weekly-stats-body'), isDark = appData.theme === 'dark'; tbody.innerHTML = '';
    data.forEach(d => {
        tbody.innerHTML += `<tr class="border-b ${isDark ? 'border-slate-800/50' : 'border-slate-200'}">
            <td class="py-4 ${isDark ? 'text-white' : 'text-slate-900'} uppercase">${d.name}</td>
            <td class="py-4 ${d.pnl>=0?'text-emerald-400':'text-red-500'} font-black">$${d.pnl.toLocaleString()}</td>
            <td class="py-4 text-slate-400">${d.total}</td>
            <td class="py-4 text-slate-500 italic">${d.total > 0 ? (d.pnl/d.total > 0 ? 'Rentable' : 'Riesgo') : '-'}</td>
        </tr>`;
    });
}

function renderCalendar() {
    const m = parseInt(document.getElementById('month-select').value), y = parseInt(document.getElementById('year-select').value);
    const body = document.getElementById('calendar-body'); body.innerHTML = '';
    const days = new Date(y, m+1, 0).getDate(), first = new Date(y, m, 1).getDay();
    let day = 1, weeklyTotal = 0, monthlyTotal = 0, monthTradesCount = 0;
    for (let i = 0; i < 42; i++) {
        const div = document.createElement('div');
        const dayOfWeek = i % 7;
        if (dayOfWeek === 6) { 
            div.className = 'weekly-summary-card';
            div.innerHTML = `<div class="text-[8px] font-bold text-cyan-500 uppercase">Semana</div><div class="text-sm font-black ${weeklyTotal >= 0 ? 'text-emerald-400' : 'text-red-500'}">$${weeklyTotal.toLocaleString()}</div>`;
            weeklyTotal = 0;
        } else if (i >= first && day <= days) {
            const actualDate = new Date(y, m, day);
            if (actualDate.getDay() === 6) { day++; i--; continue; }
            const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`, t = getTrades()[dateStr];
            if(t) { const val = parseFloat(t.pnl) || 0; weeklyTotal += val; monthlyTotal += val; monthTradesCount += (parseInt(t.numTrades) || 1); }
            div.className = `calendar-day ${t ? (t.estado==='TP'?'day-tp':'day-sl') : ''}`;
            div.innerHTML = `<div class="day-number">${day}</div>${t ? `<div class="day-pnl-main ${t.estado==='TP'?'text-emerald-400':'text-red-500'}">$${t.pnl}</div><div class="day-info-footer">${t.simbolo}</div>` : ''}`;
            div.onclick = () => { currentEditDate = dateStr; abrirModal(dateStr); };
            day++;
        } else div.className = 'opacity-0 pointer-events-none';
        if (day <= days || i < 35) body.appendChild(div);
    }
    document.getElementById('month-total-pnl').innerText = `${monthlyTotal>=0?'+':''}$${monthlyTotal.toLocaleString()}`;
    document.getElementById('month-total-pnl').className = `text-2xl font-black ${monthlyTotal>=0?'text-emerald-400':'text-red-500'}`;
    document.getElementById('month-total-trades').innerText = `${monthTradesCount} Trades ejecutados`;
}

function renderMiniCalendar() {
    const container = document.getElementById('dashboard-mini-calendar');
    container.innerHTML = '';
    const m = parseInt(document.getElementById('month-select').value), y = parseInt(document.getElementById('year-select').value);
    const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    document.getElementById('dashboard-month-name').innerText = months[m] + " " + y;
    const daysInMonth = new Date(y, m + 1, 0).getDate(), firstDay = new Date(y, m, 1).getDay();
    let day = 1;
    for (let i = 0; i < 42; i++) {
        const dayDiv = document.createElement('div');
        if (i < firstDay) { dayDiv.className = 'mini-day mini-day-empty'; }
        else if (day <= daysInMonth) {
            const actualDate = new Date(y, m, day);
            if (actualDate.getDay() === 6) { day++; i--; continue; } 
            dayDiv.className = 'mini-day';
            const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`, t = getTrades()[dateStr];
            if (t) { dayDiv.classList.add(t.estado === 'TP' ? 'mini-day-tp' : 'mini-day-sl'); dayDiv.innerText = t.estado === 'TP' ? 'W' : 'L'; }
            else { dayDiv.innerText = day; }
            day++;
        } else { dayDiv.className = 'mini-day mini-day-empty'; }
        container.appendChild(dayDiv);
        if (day > daysInMonth && i >= 35) break;
    }
}

function clearCurrentMonth() {
    const m = parseInt(document.getElementById('month-select').value), y = parseInt(document.getElementById('year-select').value);
    if (confirm(`¿Borrar trades de este mes?`)) { const trades = getTrades(), prefix = `${y}-${String(m + 1).padStart(2, '0')}`; Object.keys(trades).forEach(date => { if (date.startsWith(prefix)) delete trades[date]; }); save(); renderCalendar(); updateDashboard(); updateConsistency(); }
}

function abrirModal(d) {
    const t = getTrades()[d] || { pnl: '', estado: 'TP', simbolo: 'MNQ', numTrades: 1, nota: '' };
    document.getElementById('trade-pnl').value = t.pnl; document.getElementById('trade-estado').value = t.estado; document.getElementById('trade-simbolo').value = t.simbolo; document.getElementById('trade-num-trades').value = t.numTrades; document.getElementById('trade-nota').value = t.nota || ''; document.getElementById('modal-editor').classList.remove('hidden');
}

function guardarCambios() {
    const pnl = parseFloat(document.getElementById('trade-pnl').value);
    if(!isNaN(pnl)) { getTrades()[currentEditDate] = { pnl, estado: document.getElementById('trade-estado').value, simbolo: document.getElementById('trade-simbolo').value, numTrades: document.getElementById('trade-num-trades').value, nota: document.getElementById('trade-nota').value }; save(); cerrarModal(); loadActiveProfile(); }
}

function compartirTrade() {
    const pnl = document.getElementById('trade-pnl').value;
    const estado = document.getElementById('trade-estado').value;
    const simbolo = document.getElementById('trade-simbolo').value;
    document.getElementById('cert-date').innerText = currentEditDate;
    document.getElementById('cert-symbol').innerText = simbolo;
    document.getElementById('cert-pnl').innerText = `${pnl >= 0 ? '+' : ''}$${pnl}`;
    document.getElementById('cert-pnl').className = `text-7xl font-black italic tracking-tighter ${estado === 'TP' ? 'text-emerald-400' : 'text-red-500'}`;
    const badge = document.getElementById('cert-status-badge');
    badge.innerText = estado === 'TP' ? 'TP ✅' : 'SL ❌';
    badge.className = `px-6 py-2 rounded-full text-xs font-black uppercase italic ${estado === 'TP' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-500'}`;
    const template = document.getElementById('certificate-template');
    html2canvas(template, { backgroundColor: '#06080c', scale: 2 }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Trade_${currentEditDate}_CristianM.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
    });
}

function compartirMes() {
    const m = parseInt(document.getElementById('month-select').value), y = parseInt(document.getElementById('year-select').value);
    const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const p = getActiveProfile();
    const trades = getTrades(), prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    let totalPnl = 0, count = 0, bestDay = 0;
    Object.keys(trades).forEach(d => { if(d.startsWith(prefix)) { const v = parseFloat(trades[d].pnl); totalPnl += v; count += (parseInt(trades[d].numTrades) || 1); if(v > bestDay) bestDay = v; } });
    const rulePerc = parseFloat(document.getElementById('consist-rule-perc').value);
    const isConsistent = bestDay <= (totalPnl * rulePerc);
    document.getElementById('m-cert-month').innerText = `${months[m]} ${y}`;
    document.getElementById('m-cert-profile').innerText = p.name;
    document.getElementById('m-cert-pnl').innerText = `${totalPnl >= 0 ? '+' : ''}$${totalPnl.toLocaleString()}`;
    document.getElementById('m-cert-pnl').className = `text-7xl font-black italic tracking-tighter ${totalPnl >= 0 ? 'text-emerald-400' : 'text-red-500'}`;
    document.getElementById('m-cert-trades').innerText = count;
    const statusLabel = document.getElementById('m-cert-status');
    statusLabel.innerText = isConsistent ? 'CONSISTENTE ✅' : 'SIN REGLA ❌';
    statusLabel.className = `text-xl font-black italic ${isConsistent ? 'text-emerald-400' : 'text-orange-500 animate-pulse'}`;
    const template = document.getElementById('month-certificate-template');
    html2canvas(template, { backgroundColor: '#06080c', scale: 2 }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Reporte_${months[m]}_${y}_CristianM.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
    });
}

// --- FUNCIÓN DE GUARDADO (LOCAL + NUBE) ---
async function save() {
    // 1. Sigue guardando en la PC para que funcione sin internet
    localStorage.setItem('tradingAppData', JSON.stringify(appData));

    // 2. Si el usuario inició sesión, lo sube a Firebase
    if (window.userId && window.db) {
        try {
            const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
            await setDoc(doc(window.db, "usuarios", window.userId), appData);
            console.log("%c✔️ Sincronizado con la nube", "color: #00d4ff; font-weight: bold;");
        } catch (error) {
            console.error("Error al sincronizar:", error);
        }
    }
}
function openProfileManager() { document.getElementById('modal-profiles').classList.remove('hidden'); }
function cerrarModal() { document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden')); }
function createNewProfile() { const name = document.getElementById('new-profile-name').value, size = parseInt(document.getElementById('new-profile-size').value); if(name && size) { const id = 'p' + Date.now(); appData.profiles[id] = { name, size, trades: {} }; appData.activeProfileId = id; save(); refreshProfileList(); loadActiveProfile(); cerrarModal(); } }
function saveProfileEdits() { const n = document.getElementById('edit-profile-name').value, s = parseInt(document.getElementById('edit-profile-size').value); if(n && s) { appData.profiles[appData.activeProfileId].name = n; appData.profiles[appData.activeProfileId].size = s; save(); refreshProfileList(); loadActiveProfile(); cerrarModal(); } }
function openEditProfile() { const p = getActiveProfile(); document.getElementById('edit-profile-name').value = p.name; document.getElementById('edit-profile-size').value = p.size; document.getElementById('modal-edit-profile').classList.remove('hidden'); }
function deleteCurrentProfile() { if(Object.keys(appData.profiles).length > 1) { if(confirm(`¿Eliminar cuenta?`)) { delete appData.profiles[appData.activeProfileId]; appData.activeProfileId = Object.keys(appData.profiles)[0]; save(); location.reload(); } } }
function eliminarDia() { delete getTrades()[currentEditDate]; save(); cerrarModal(); loadActiveProfile(); }
function exportarExcel() { const t = getTrades(), data = Object.keys(t).sort().map(f => ({ Fecha: f, P_L: t[f].pnl, Estado: t[f].estado, Simbolo: t[f].simbolo, Nota: t[f].nota })); const ws = XLSX.utils.json_to_sheet(data), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Trades"); XLSX.writeFile(wb, "Reporte_Trading.xlsx"); }

// --- PASO 5: DESCARGAR DATOS DE LA NUBE AL INICIAR (CORREGIDO) ---
window.addEventListener('userAuthenticated', async () => {
    if (window.userId && window.db) {
        try {
            const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
            const docSnap = await getDoc(doc(window.db, "usuarios", window.userId));

            if (docSnap.exists()) {
                console.log("%c📥 Datos recuperados de la nube", "color: #00ff00; font-weight: bold;");
                appData = docSnap.data();
                refreshProfileList();
                loadActiveProfile();
                applyTheme();
            }
        } catch (error) {
            console.error("Error al descargar de la nube:", error);
        }
    }
});

// ESTA FUNCIÓN TE FALTABA Y POR ESO NO SE VEÍAN LAS CUENTAS
function refreshProfileList() {
    const selector = document.getElementById('profile-select');
    if (!selector) return;
    selector.innerHTML = '';
    Object.keys(appData.profiles).forEach(id => {
        const p = appData.profiles[id];
        const option = document.createElement('option');
        option.value = id;
        option.innerText = p.name;
        selector.appendChild(option);
    });
    selector.value = appData.activeProfileId;
}

// --- ARRANQUE DE LA INTERFAZ ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Vincular funciones globales
    window.toggleTheme = toggleTheme;
    window.exportarExcel = exportarExcel;
    window.eliminarDia = eliminarDia;
    window.guardarCambios = guardarCambios;
    
    window.switchProfile = (id) => {
        appData.activeProfileId = id;
        save();
        refreshProfileList();
        loadActiveProfile();
    };

    // 2. Inicialización
    initSelectors();
    refreshProfileList();
    applyTheme();
    loadActiveProfile();
    
    // 3. Activar el selector de cuentas
    const selector = document.getElementById('profile-select');
    if (selector) {
        selector.onchange = (e) => window.switchProfile(e.target.value);
    }
});