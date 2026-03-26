// Fuel Station POS - Core Logic app.js

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

let currentPumps = [];
let currentStaff = [];
let pumpRowCounter = 0; // for tracking dynamic rows
let editingPumpId = null;

async function initApp() {
    updateDateTime();
    setInterval(updateDateTime, 60000);

    document.getElementById('entry-date').valueAsDate = new Date();

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    const formatYMD = (date) => {
        const offset = date.getTimezoneOffset()
        date = new Date(date.getTime() - (offset * 60 * 1000))
        return date.toISOString().split('T')[0]
    }

    document.getElementById('report-date-start').value = formatYMD(firstDay);
    document.getElementById('report-date-end').value = formatYMD(today);

    await initializeTanks();
    await loadData();

    // Event Listeners
    document.getElementById('add-pump-form').addEventListener('submit', handleAddPump);
    document.getElementById('add-staff-form').addEventListener('submit', handleAddStaff);
    document.getElementById('daily-entry-form').addEventListener('submit', handleDailyEntry);
    document.getElementById('add-stock-form').addEventListener('submit', handleAddStock);
    document.getElementById('add-owner-form').addEventListener('submit', handleAddOwner);
    document.getElementById('profit-config-form').addEventListener('submit', handleSaveProfitMargins);
    document.getElementById('add-expense-form').addEventListener('submit', handleAddExpense);

    // Dynamic row addition
    document.getElementById('btn-add-pump-row').addEventListener('click', addPumpRow);

    const collectionInputs = document.querySelectorAll('.collection-input');
    collectionInputs.forEach(input => {
        input.addEventListener('input', calculateOverallSettings);
    });

    if (document.getElementById('stock-date')) document.getElementById('stock-date').valueAsDate = new Date();
    if (document.getElementById('expense-date')) document.getElementById('expense-date').valueAsDate = new Date();

    // Set default month for expense filter to current month
    if (document.getElementById('expense-filter-month')) {
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const yyyy = today.getFullYear();
        document.getElementById('expense-filter-month').value = `${yyyy}-${mm}`;
    }

    if (document.getElementById('profit-date-start')) document.getElementById('profit-date-start').value = formatYMD(firstDay);
    if (document.getElementById('profit-date-end')) document.getElementById('profit-date-end').value = formatYMD(today);

    addPumpRow(); // Add one row by default unconditionally
    generateReport();
}

function switchTab(tabId) {
    document.querySelectorAll('.section-view').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    document.getElementById(tabId).classList.add('active');

    const tabs = document.querySelectorAll('.nav-item');
    for (let tab of tabs) {
        if (tab.getAttribute('onclick').includes(tabId)) {
            tab.classList.add('active');
            const titleText = tab.querySelector('span').innerText;
            document.getElementById('page-title').innerText = titleText;
            break;
        }
    }

    if (tabId === 'dashboard') updateDashboardStats();
    if (tabId === 'reports') generateReport();
    if (tabId === 'stock') loadTanksAndStock();
    if (tabId === 'profits') loadProfitsData();
    if (tabId === 'expenses') loadExpenses();
}

function updateDateTime() {
    const now = new Date();
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    document.getElementById('current-date-time').innerText = now.toLocaleDateString('en-US', options);
}

async function loadData() {
    await loadPumps();
    await loadStaff();
    await loadTanksAndStock();
    await updateDashboardStats();
}

async function loadPumps() {
    currentPumps = await db.pumps.toArray();

    // Sort pumps: first by fuel type (Petrol -> Diesel), then by machine name, then by nozzle name
    const fuelOrder = {
        'Petrol (Octane 92)': 1,
        'Petrol (Octane 95)': 2,
        'Diesel (Auto)': 3,
        'Diesel (Super)': 4,
        'Kerosene': 5
    };

    currentPumps.sort((a, b) => {
        const orderA = fuelOrder[a.fuelType] || 99;
        const orderB = fuelOrder[b.fuelType] || 99;

        if (orderA !== orderB) return orderA - orderB;

        if (a.machineName < b.machineName) return -1;
        if (a.machineName > b.machineName) return 1;

        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
    });

    const container = document.getElementById('pumps-list-container');
    container.innerHTML = '';

    if (currentPumps.length === 0) {
        container.innerHTML = `<div class="text-center p-8 glass-panel rounded-xl text-slate-500">No pumps/machines added yet.</div>`;
    } else {
        // Group pumps by machineName
        let machines = {};
        currentPumps.forEach(p => {
            if (!machines[p.machineName]) machines[p.machineName] = [];
            machines[p.machineName].push(p);
        });

        for (let mName in machines) {
            const mDiv = document.createElement('div');
            mDiv.className = 'glass-panel p-5 rounded-xl border border-slate-700/50 relative overflow-hidden';

            let pHTML = '';
            machines[mName].forEach(pump => {
                let boxClass = 'bg-dark/40 border-slate-800 text-slate-400';
                let iconColor = 'text-slate-400';
                let nameColor = 'text-white';

                if (pump.fuelType === 'Petrol (Octane 92)') {
                    boxClass = 'bg-yellow-500/10 border-yellow-500/30';
                    iconColor = 'text-yellow-400';
                    nameColor = 'text-yellow-100';
                } else if (pump.fuelType === 'Petrol (Octane 95)') {
                    boxClass = 'bg-red-500/10 border-red-500/30';
                    iconColor = 'text-red-400';
                    nameColor = 'text-red-100';
                } else if (pump.fuelType === 'Diesel (Auto)') {
                    boxClass = 'bg-blue-500/10 border-blue-500/30';
                    iconColor = 'text-blue-400';
                    nameColor = 'text-blue-100';
                } else if (pump.fuelType === 'Diesel (Super)') {
                    boxClass = 'bg-sky-500/10 border-sky-500/30';
                    iconColor = 'text-sky-400';
                    nameColor = 'text-sky-100';
                } else if (pump.fuelType === 'Kerosene') {
                    boxClass = 'bg-slate-500/10 border-slate-500/30';
                    iconColor = 'text-slate-400';
                    nameColor = 'text-slate-200';
                }

                pHTML += `
                <div class="flex justify-between items-center ${boxClass} p-3 rounded-lg border mt-2">
                    <div>
                        <h4 class="${nameColor} font-medium mb-1">${pump.name}</h4>
                        <p class="text-xs ${iconColor} flex items-center">
                            <i class="fa-solid fa-droplet text-xs mr-1"></i>${pump.fuelType} | Rs. ${parseFloat(pump.unitPrice).toFixed(2)} 
                            ${pump.tankName ? `| <i class="fa-solid fa-database ml-2 mr-1"></i>${pump.tankName}` : '<span class="ml-2 text-danger font-bold uppercase text-[9px] bg-red-500/10 px-1 rounded border border-red-500/20"><i class="fa-solid fa-triangle-exclamation mr-1"></i>No Tank Assigned</span>'}
                        </p>
                    </div>
                    <div class="flex">
                        <button onclick="editPump(${pump.id})" class="text-slate-400 hover:text-blue-400 p-2 rounded-lg hover:bg-black/20 transition-colors mr-1" title="Edit Nozzle">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button onclick="deletePump(${pump.id})" class="text-slate-400 hover:text-red-400 p-2 rounded-lg hover:bg-black/20 transition-colors" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>`;
            });

            mDiv.innerHTML = `
                <div class="absolute right-0 top-0 h-full w-2 bg-gradient-to-b from-primary to-blue-900"></div>
                <h3 class="text-lg font-bold text-white mb-3 border-b border-slate-700 pb-2"><i class="fa-solid fa-industry mr-2 text-slate-400"></i>${mName}</h3>
                <div class="space-y-2">
                    ${pHTML}
                </div>
            `;
            container.appendChild(mDiv);
        }
    }

    // Attempt to re-populate existing dropdowns if any
    document.querySelectorAll('.pump-select-dropdown').forEach(selectEl => {
        const val = selectEl.value;
        populatePumpOptions(selectEl);
        if (val) selectEl.value = val;
    });
}

function populatePumpOptions(selectEl) {
    selectEl.innerHTML = '<option value="" disabled selected>-- Select a Pump --</option>';
    currentPumps.forEach(pump => {
        const opt = document.createElement('option');
        opt.value = pump.id;
        let tankLabel = pump.tankName ? '' : ' [NO TANK!]';
        opt.textContent = `${pump.machineName} - ${pump.name} (${pump.fuelType})${tankLabel}`;
        opt.dataset.price = pump.unitPrice;
        selectEl.appendChild(opt);
    });
}

async function loadStaff() {
    currentStaff = await db.staff.toArray();

    const tbody = document.getElementById('staff-list-tbody');
    tbody.innerHTML = '';

    const entrySelect = document.getElementById('entry-staff');
    entrySelect.innerHTML = '<option value="" disabled selected>-- Choose Staff --</option>';

    const reportStaffSelect = document.getElementById('report-staff');
    reportStaffSelect.innerHTML = '<option value="all">All Staff</option>';

    if (currentStaff.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-500">No staff.</td></tr>`;
    }

    currentStaff.forEach(st => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-800/30 transition-colors';
        tr.innerHTML = `
            <td class="py-3 px-6 text-slate-400">#${st.id}</td>
            <td class="py-3 px-6 text-white font-medium">${st.name}</td>
            <td class="py-3 px-6 text-slate-300 font-mono text-sm">${st.phone}</td>
            <td class="py-3 px-6 text-right">
                 <button onclick="deleteStaff(${st.id})" class="text-slate-500 hover:text-red-400 p-2">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);

        const opt = document.createElement('option');
        opt.value = st.id;
        opt.textContent = st.name;
        entrySelect.appendChild(opt);

        const rOpt = document.createElement('option');
        rOpt.value = st.id;
        rOpt.textContent = st.name;
        reportStaffSelect.appendChild(rOpt);
    });
}

async function handleAddPump(e) {
    e.preventDefault();
    const machineName = document.getElementById('pump-machine').value.trim() || 'Machine 01';

    if (editingPumpId) {
        // UPDATE MODE
        const pumpToUpdate = await db.pumps.get(editingPumpId);
        if (!pumpToUpdate) return;

        const n1Name = document.getElementById('pump-name-1').value.trim() || 'Nozzle 1';
        const n1TankIdStr = document.getElementById('pump-tank-1').value;
        const n1PriceStr = document.getElementById('pump-price-1').value;

        if (!n1TankIdStr || !n1PriceStr) { alert("Please complete tank and price"); return; }

        const n1TankId = parseInt(n1TankIdStr);
        const n1Price = parseFloat(n1PriceStr);
        const t1 = await db.tanks.get(n1TankId);

        pumpToUpdate.machineName = machineName;
        pumpToUpdate.name = n1Name;
        pumpToUpdate.fuelType = t1.fuelType;
        pumpToUpdate.unitPrice = n1Price;
        pumpToUpdate.tankId = n1TankId;
        pumpToUpdate.tankName = t1.name;

        await db.pumps.put(pumpToUpdate);
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Nozzle updated', showConfirmButton: false, timer: 2000, background: '#1e293b', color: '#fff' });
        cancelPumpEdit();
        loadData();
        return;
    }

    // CREATE MODE
    // Check if machine already exists
    const existingPumps = await db.pumps.where('machineName').equals(machineName).toArray();
    if (existingPumps.length > 0) {
        Swal.fire({
            icon: 'error',
            title: 'Machine Already Exists',
            text: `A machine named '${machineName}' already exists. Please choose a different name.`,
            background: '#1e293b',
            color: '#fff'
        });
        return;
    }

    const n1Name = document.getElementById('pump-name-1').value.trim() || 'Nozzle 1';
    const n1TankId = parseInt(document.getElementById('pump-tank-1').value);
    const n1Price = parseFloat(document.getElementById('pump-price-1').value);

    let pumpsToAdd = [];

    if (n1TankId) {
        const t1 = await db.tanks.get(n1TankId);
        pumpsToAdd.push({ machineName, name: n1Name, fuelType: t1.fuelType, unitPrice: n1Price, tankId: n1TankId, tankName: t1.name });
    } else {
        alert("Please select a tank for Nozzle 1"); return;
    }

    const n2Name = document.getElementById('pump-name-2').value.trim();
    const n2TankIdStr = document.getElementById('pump-tank-2').value;
    const n2PriceStr = document.getElementById('pump-price-2').value;

    if (n2Name && n2TankIdStr && n2PriceStr) {
        const n2TankId = parseInt(n2TankIdStr);
        const n2Price = parseFloat(n2PriceStr);
        const t2 = await db.tanks.get(n2TankId);
        pumpsToAdd.push({ machineName, name: n2Name, fuelType: t2.fuelType, unitPrice: n2Price, tankId: n2TankId, tankName: t2.name });
    }

    await db.pumps.bulkAdd(pumpsToAdd);

    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Machine & Nozzles added successfully', showConfirmButton: false, timer: 2000, background: '#1e293b', color: '#fff' });
    document.getElementById('add-pump-form').reset();

    // reset defaults for nozzles
    document.getElementById('pump-name-1').value = "Nozzle 1";
    document.getElementById('pump-name-2').value = "Nozzle 2";

    loadData();
}

async function handleAddStaff(e) {
    e.preventDefault();
    const name = document.getElementById('staff-name').value;
    const phone = document.getElementById('staff-phone').value;
    await db.staff.add({ name, phone });
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Staff registered', showConfirmButton: false, timer: 2000, background: '#1e293b', color: '#fff' });
    document.getElementById('add-staff-form').reset();
    loadData();
}

async function deletePump(id) {
    if (confirm('Delete this pump?')) { await db.pumps.delete(id); loadData(); }
}

async function editPump(id) {
    const pump = await db.pumps.get(id);
    if (!pump) return;

    editingPumpId = id;

    document.getElementById('pump-machine').value = pump.machineName;
    document.getElementById('pump-name-1').value = pump.name;

    await loadTanksAndStock(); // ensure options are properly populated

    document.getElementById('pump-tank-1').value = pump.tankId || '';
    document.getElementById('pump-price-1').value = pump.unitPrice;

    // Hide second nozzle block
    document.getElementById('nozzle-2-container').classList.add('hidden');

    document.getElementById('pump-form-title').innerText = "Edit Nozzle: " + pump.name;
    document.getElementById('btn-pump-text').innerText = "Update Nozzle";
    document.getElementById('btn-cancel-pump-edit').classList.remove('hidden');

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelPumpEdit() {
    editingPumpId = null;
    document.getElementById('add-pump-form').reset();
    document.getElementById('nozzle-2-container').classList.remove('hidden');
    document.getElementById('pump-form-title').innerText = "Add Machine";
    document.getElementById('btn-pump-text').innerText = "Save Machine & Nozzles";
    document.getElementById('btn-cancel-pump-edit').classList.add('hidden');
    document.getElementById('pump-name-1').value = "Nozzle 1";
    document.getElementById('pump-name-2').value = "Nozzle 2";
}

async function deleteStaff(id) {
    if (confirm('Delete this staff?')) { await db.staff.delete(id); loadData(); }
}

// ---- Tanks & Stock Logic ----
async function initializeTanks() {
    let count = await db.tanks.count();
    if (count === 0) {
        const defaultTanks = [
            { name: 'Tank 1', fuelType: 'Petrol (Octane 92)', currentStock: 0 },
            { name: 'Tank 2', fuelType: 'Petrol (Octane 92)', currentStock: 0 },
            { name: 'Tank 1', fuelType: 'Petrol (Octane 95)', currentStock: 0 },
            { name: 'Tank 1', fuelType: 'Diesel (Auto)', currentStock: 0 },
            { name: 'Tank 2', fuelType: 'Diesel (Auto)', currentStock: 0 },
            { name: 'Tank 1', fuelType: 'Diesel (Super)', currentStock: 0 },
            { name: 'Tank 1', fuelType: 'Kerosene', currentStock: 0 }
        ];
        await db.tanks.bulkAdd(defaultTanks);
    }
}

async function loadTanksAndStock() {
    const tanks = await db.tanks.toArray();

    const selectEl = document.getElementById('stock-tank-select');
    if (selectEl) {
        selectEl.innerHTML = '<option value="" disabled selected>-- Select Tank --</option>';
        tanks.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = `${t.fuelType} - ${t.name}`;
            selectEl.appendChild(opt);
        });
    }

    const t1El = document.getElementById('pump-tank-1');
    const t2El = document.getElementById('pump-tank-2');

    if (t1El) {
        t1El.innerHTML = '<option value="" disabled selected>-- Select Tank --</option>';
        tanks.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = `${t.fuelType} - ${t.name}`;
            t1El.appendChild(opt);
        });
    }

    if (t2El) {
        t2El.innerHTML = '<option value="">-- No Tank (Skip) --</option>';
        tanks.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = `${t.fuelType} - ${t.name}`;
            t2El.appendChild(opt);
        });
    }

    const container = document.getElementById('tanks-container');
    if (container) {
        container.innerHTML = '';
        tanks.forEach(t => {
            let colorClass = 'text-blue-400 bg-blue-500/10 border-blue-500/30';
            let iconClass = 'text-blue-400';

            if (t.fuelType.includes('92')) colorClass = 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30', iconClass = 'text-yellow-500';
            else if (t.fuelType.includes('95')) colorClass = 'text-red-400 bg-red-500/10 border-red-500/30', iconClass = 'text-red-500';
            else if (t.fuelType.includes('Super')) colorClass = 'text-sky-400 bg-sky-500/10 border-sky-500/30', iconClass = 'text-sky-500';
            else if (t.fuelType.includes('Kerosene')) colorClass = 'text-slate-300 bg-slate-500/10 border-slate-500/30', iconClass = 'text-slate-400';

            container.innerHTML += `
                <div class="glass-panel p-5 rounded-2xl border ${colorClass}">
                    <div class="flex justify-between items-start mb-2">
                        <div>
                            <h4 class="font-bold text-white text-lg">${t.name}</h4>
                            <p class="text-xs ${iconClass} font-medium">${t.fuelType}</p>
                        </div>
                        <div class="h-10 w-10 shrink-0 bg-dark/50 rounded-full flex items-center justify-center border border-slate-700">
                            <i class="fa-solid fa-database ${iconClass}"></i>
                        </div>
                    </div>
                    <div class="mt-4">
                        <p class="text-slate-400 text-xs uppercase tracking-wider mb-1">Available Stock</p>
                        <h3 class="text-3xl font-black text-white font-mono">${parseFloat(t.currentStock).toFixed(2)} <span class="text-base text-slate-500">L</span></h3>
                    </div>
                </div>
            `;
        });
    }

    const stockLogs = await db.stockLogs.orderBy('id').reverse().limit(30).toArray();
    const tbody = document.getElementById('stock-logs-tbody');
    if (tbody) {
        tbody.innerHTML = '';
        if (stockLogs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-500">No stock receipts recorded yet.</td></tr>`;
        } else {
            for (let log of stockLogs) {
                const tank = tanks.find(t => t.id === log.tankId);
                const tankDesc = tank ? `${tank.name} (${tank.fuelType})` : 'Unknown Tank';
                tbody.innerHTML += `
                    <tr class="hover:bg-slate-800/30 border-b border-slate-700/50">
                        <td class="py-3 px-4 text-slate-300 text-xs">${log.date}</td>
                        <td class="py-3 px-4 text-white font-medium">${tankDesc}</td>
                        <td class="py-3 px-4 font-mono font-bold text-emerald-400">+${parseFloat(log.addedQty).toFixed(2)} L</td>
                        <td class="py-3 px-4 text-slate-400 text-xs font-mono">${log.refNo || '-'}</td>
                    </tr>
                `;
            }
        }
    }
}

async function handleAddStock(e) {
    e.preventDefault();
    const tankId = parseInt(document.getElementById('stock-tank-select').value);
    const date = document.getElementById('stock-date').value;
    const addedQty = parseFloat(document.getElementById('stock-qty').value);
    const refNo = document.getElementById('stock-ref').value;

    if (!tankId || addedQty <= 0) return;

    const tank = await db.tanks.get(tankId);
    if (tank) {
        tank.currentStock = (parseFloat(tank.currentStock) || 0) + addedQty;
        await db.tanks.put(tank);

        await db.stockLogs.add({ date, tankId, addedQty, refNo });

        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Stock added successfully', showConfirmButton: false, timer: 2000, background: '#1e293b', color: '#fff' });

        document.getElementById('add-stock-form').reset();
        document.getElementById('stock-date').valueAsDate = new Date();
        loadTanksAndStock();
    }
}

// ---- Dynamic Daily Entry Logic ----

function addPumpRow() {
    pumpRowCounter++;
    const rowId = pumpRowCounter;

    const container = document.getElementById('pump-rows-container');
    const row = document.createElement('div');
    row.id = `pump-row-${rowId}`;
    row.className = 'pump-entry-row bg-slate-800/40 p-4 rounded-lg border border-slate-700/50 relative group';

    row.innerHTML = `
        <div class="absolute right-3 top-3">
            <button type="button" onclick="removePumpRow(${rowId})" class="text-slate-500 hover:text-red-400 transition-colors p-1" title="Remove Pump">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mt-2">
            <div class="md:col-span-4">
                <label class="block text-slate-400 text-xs uppercase mb-1">Select Pump</label>
                <select id="select-pump-${rowId}" required class="pump-select-dropdown w-full px-3 py-2 rounded border-none bg-slate-900 text-white shadow-inner focus:ring-1 focus:ring-primary">
                </select>
            </div>
            
            <div class="md:col-span-1 border-t border-slate-700 md:border-t-0 pt-3 md:pt-0">
                <label class="block text-slate-400 text-xs uppercase mb-1">Opening Meter</label>
                <input type="number" id="open-meter-${rowId}" step="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded bg-slate-900 border-none font-mono text-sm tracking-widest text-slate-300">
            </div>
            
            <div class="md:col-span-1">
                <label class="block text-primary text-xs uppercase mb-1">Closing Meter <span class="text-red-500">*</span></label>
                <input type="number" id="close-meter-${rowId}" step="0.01" required placeholder="0.00" class="w-full px-3 py-2 rounded bg-slate-900 border border-primary/30 font-mono text-sm tracking-widest text-primary focus:ring-1 focus:ring-primary shadow-inner">
            </div>
            
            <div class="md:col-span-2 flex items-end gap-4 bg-slate-900 p-2 rounded border border-slate-700/50 text-right justify-between pl-4 shadow-inner">
                <div class="text-left">
                    <span class="block text-[10px] uppercase text-slate-500">Litres</span>
                    <span id="litres-disp-${rowId}" class="font-mono text-white text-sm">0.00</span>
                </div>
                <div class="text-right">
                    <span class="block text-[10px] uppercase text-emerald-500/70">Amount (Rs)</span>
                    <span id="amount-disp-${rowId}" class="font-mono font-bold text-emerald-400">0.00</span>
                </div>
            </div>
        </div>
    `;

    container.appendChild(row);

    // Populate dropdown
    const selectEl = document.getElementById(`select-pump-${rowId}`);
    populatePumpOptions(selectEl);

    // Event Listeners for this row
    selectEl.addEventListener('change', () => handlePumpSelection(rowId));
    document.getElementById(`open-meter-${rowId}`).addEventListener('input', () => calculateRowAndOverall(rowId));
    document.getElementById(`close-meter-${rowId}`).addEventListener('input', () => calculateRowAndOverall(rowId));
}

function removePumpRow(rowId) {
    const row = document.getElementById(`pump-row-${rowId}`);
    if (row) {
        row.remove();
        calculateOverallSettings();
    }
}

async function handlePumpSelection(rowId) {
    const pIdStr = document.getElementById(`select-pump-${rowId}`).value;
    if (!pIdStr) return;
    const pumpId = parseInt(pIdStr);

    // Auto-fill opening meter finding the last log array
    const lastLog = await db.dailyLogs.reverse().first(); // This just gets latest entry. We must search inside latest entries for the same pumpId.
    let foundClosing = 0;

    // Better way: query all logs sorted descending. Since we don't index reading arrays efficiently, we iterate.
    const allLogs = await db.dailyLogs.orderBy('id').reverse().toArray();
    for (let log of allLogs) {
        if (log.readings) {
            let pr = log.readings.find(r => r.pumpId === pumpId);
            if (pr && pr.closingMeter > 0) {
                foundClosing = pr.closingMeter;
                break;
            }
        }
    }

    const oInput = document.getElementById(`open-meter-${rowId}`);
    if (foundClosing > 0) {
        oInput.value = foundClosing;
        oInput.readOnly = true;
        oInput.classList.add('opacity-60', 'cursor-not-allowed');
        Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: `Opening meter auto-filled (${foundClosing}) and locked.`, showConfirmButton: false, timer: 2500, background: '#1e293b', color: '#fff' });
    } else {
        oInput.value = '';
        oInput.readOnly = false;
        oInput.classList.remove('opacity-60', 'cursor-not-allowed');
    }

    calculateRowAndOverall(rowId);
}

function calculateRowAndOverall(rowId) {
    const oInput = document.getElementById(`open-meter-${rowId}`);
    const cInput = document.getElementById(`close-meter-${rowId}`);
    const sInput = document.getElementById(`select-pump-${rowId}`);

    if (!oInput || !cInput || !sInput) return;

    let openM = parseFloat(oInput.value) || 0;
    let closeM = parseFloat(cInput.value) || 0;
    let uprice = 0;

    if (sInput.options.selectedIndex > 0) {
        uprice = parseFloat(sInput.options[sInput.options.selectedIndex].dataset.price || 0);
    }

    let litres = 0;
    let amt = 0;
    if (closeM > 0 && closeM >= openM) {
        litres = closeM - openM;
        amt = litres * uprice;
    }

    document.getElementById(`litres-disp-${rowId}`).innerText = litres.toFixed(2);
    document.getElementById(`amount-disp-${rowId}`).innerText = amt.toFixed(2);

    // Set datasets for easy overall calculation
    const rowEl = document.getElementById(`pump-row-${rowId}`);
    rowEl.dataset.litres = litres;
    rowEl.dataset.amount = amt;
    rowEl.dataset.uprice = uprice;
    rowEl.dataset.pumpIdStr = sInput.value;
    rowEl.dataset.openVal = openM;
    rowEl.dataset.closeVal = closeM;
    if (sInput.options.selectedIndex > 0) rowEl.dataset.pumpText = sInput.options[sInput.options.selectedIndex].text;

    calculateOverallSettings();
}

function calculateOverallSettings() {
    let grandExpected = 0;
    let grandLitres = 0;

    document.querySelectorAll('.pump-entry-row').forEach(row => {
        grandExpected += parseFloat(row.dataset.amount || 0);
        grandLitres += parseFloat(row.dataset.litres || 0);
    });

    document.getElementById('calc-total-expected').innerText = grandExpected.toFixed(2);
    document.getElementById('calc-total-litres').innerText = grandLitres.toFixed(2) + " L";

    const midDayCash = parseFloat(document.getElementById('entry-cash-midday').value) || 0;
    const finalCash = parseFloat(document.getElementById('entry-cash-final').value) || 0;
    const cardPayments = parseFloat(document.getElementById('entry-card-payments').value) || 0;
    const creditSales = parseFloat(document.getElementById('entry-credit-sales').value) || 0;

    const totalCollected = midDayCash + finalCash + cardPayments + creditSales;
    document.getElementById('calc-total-collected').innerText = totalCollected.toFixed(2);

    let variance = 0;

    if (totalCollected > 0 || grandExpected > 0) {
        variance = totalCollected - grandExpected;
    }

    const varianceEl = document.getElementById('calc-variance');
    const labelEl = document.getElementById('calc-variance-label');
    varianceEl.innerText = 'Rs. ' + Math.abs(variance).toFixed(2);

    if (variance < -0.01) {
        varianceEl.className = 'text-4xl font-black text-red-500';
        labelEl.innerText = "Shortage (හිඟ මුදල)";
        labelEl.className = "text-sm font-semibold uppercase mt-1 tracking-wider text-red-400";
    } else if (variance > 0.01) {
        varianceEl.className = 'text-4xl font-black text-amber-500';
        labelEl.innerText = "Excess Balance (වැඩි මුදල)";
        labelEl.className = "text-sm font-semibold uppercase mt-1 tracking-wider text-amber-400";
    } else {
        varianceEl.className = 'text-4xl font-black text-emerald-500';
        labelEl.innerText = "Match (හරියටම හරි)";
        labelEl.className = "text-sm font-semibold uppercase mt-1 tracking-wider text-emerald-400";
    }
}

async function handleDailyEntry(e) {
    e.preventDefault();

    const staffIdStr = document.getElementById('entry-staff').value;
    if (!staffIdStr) { alert("Please select a staff member"); return; }

    const staffId = parseInt(staffIdStr);
    const date = document.getElementById('entry-date').value;

    const midDayCash = parseFloat(document.getElementById('entry-cash-midday').value) || 0;
    const finalCash = parseFloat(document.getElementById('entry-cash-final').value) || 0;
    const cardPayments = parseFloat(document.getElementById('entry-card-payments').value) || 0;
    const creditSales = parseFloat(document.getElementById('entry-credit-sales').value) || 0;

    const cashCollected = midDayCash + finalCash + cardPayments + creditSales;

    let readings = [];
    let hasError = false;
    let totalExpectedAmount = 0;
    let totalOverallLitres = 0;

    document.querySelectorAll('.pump-entry-row').forEach(row => {
        const pIdStr = row.dataset.pumpIdStr;
        if (!pIdStr) { hasError = true; return; }

        const openM = parseFloat(row.dataset.openVal || 0);
        const closeM = parseFloat(row.dataset.closeVal || 0);
        const lts = parseFloat(row.dataset.litres || 0);
        const amt = parseFloat(row.dataset.amount || 0);
        const uprice = parseFloat(row.dataset.uprice || 0);

        if (closeM < openM) { hasError = true; }

        readings.push({
            pumpId: parseInt(pIdStr),
            pumpDesc: row.dataset.pumpText || "Unknown Pump",
            openingMeter: openM,
            closingMeter: closeM,
            totalLitres: lts,
            totalAmount: amt,
            unitPrice: uprice
        });

        totalExpectedAmount += amt;
        totalOverallLitres += lts;
    });

    if (readings.length === 0) {
        Swal.fire({ icon: 'error', title: 'No Pumps Added', background: '#1e293b', color: '#fff' }); return;
    }
    if (hasError) {
        Swal.fire({ icon: 'error', title: 'Invalid Readings', text: 'Closing meters must be higher than opening meters, and pumps must be selected.', background: '#1e293b', color: '#fff' }); return;
    }

    const variance = cashCollected - totalExpectedAmount;

    const entry = {
        staffId, date,
        totalExpectedAmount, cashCollected, variance,
        midDayCash, finalCash, cardPayments, creditSales, // Added to DB
        totalLitres: totalOverallLitres,
        readings: readings
    };

    await db.dailyLogs.add(entry);

    // DEDUCT STOCK
    let tankSales = {};
    for (let r of readings) {
        const pump = await db.pumps.get(r.pumpId);
        // Only deduct if tankId is set. Old pump records might not have it.
        if (pump && r.totalLitres > 0 && pump.tankId) {
            const tId = pump.tankId;
            if (!tankSales[tId]) tankSales[tId] = 0;
            tankSales[tId] += r.totalLitres;
        }
    }

    // Apply the deductions to the tanks
    for (let tIdStr in tankSales) {
        const tId = parseInt(tIdStr);
        const fQty = tankSales[tIdStr];
        let t = await db.tanks.get(tId);
        if (t) {
            // Ensure we treat currentStock as a number to avoid string concatenation bugs
            const currentVal = parseFloat(t.currentStock) || 0;
            t.currentStock = currentVal - fQty;
            await db.tanks.put(t);
            console.log(`Deducted ${fQty}L from ${t.name} (${t.fuelType}). New Balance: ${t.currentStock}`);
        }
    }

    Swal.fire({
        icon: 'success',
        title: 'Success',
        text: 'All pump entries saved and stock levels updated.',
        background: '#1e293b',
        color: '#fff',
        timer: 3000,
        showConfirmButton: false
    });

    // Reset Form
    document.getElementById('daily-entry-form').reset();
    document.getElementById('entry-date').valueAsDate = new Date();
    document.getElementById('pump-rows-container').innerHTML = '';
    addPumpRow(); // one blank row back
    calculateOverallSettings();
    updateDashboardStats();
    loadTanksAndStock(); // Crucial: refresh the tank UI levels
    generateReport();
}

// ---- Dashboard & Reports ----

async function updateDashboardStats() {
    const todayStr = new Date().toISOString().split('T')[0];
    const todaysLogs = await db.dailyLogs.where('date').equals(todayStr).toArray();

    let totalSales = 0;
    let totalLitres = 0;
    let totalVariance = 0;
    let activeStaffIds = new Set();

    todaysLogs.forEach(log => {
        totalSales += log.totalExpectedAmount;
        totalLitres += log.totalLitres || 0;
        totalVariance += log.variance;
        activeStaffIds.add(log.staffId);
    });

    document.getElementById('dash-total-sales').innerText = totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.getElementById('dash-total-litres').innerText = totalLitres.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const varEl = document.getElementById('dash-variance');
    varEl.innerText = (totalVariance > 0 ? '+' : '') + totalVariance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (totalVariance < -0.01) varEl.className = 'text-3xl font-bold text-red-400';
    else if (totalVariance > 0.01) varEl.className = 'text-3xl font-bold text-amber-400';
    else varEl.className = 'text-3xl font-bold text-white';

    document.getElementById('dash-active-staff').innerText = activeStaffIds.size;

    const tbody = document.getElementById('recent-entries-tbody');
    tbody.innerHTML = '';

    const recent = await db.dailyLogs.reverse().limit(5).toArray();
    if (recent.length === 0) tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-500">No recent sales data.</td></tr>`;

    for (let log of recent) {
        const staff = currentStaff.find(s => s.id === log.staffId)?.name || 'Unknown Staff';
        const tr = document.createElement('tr');
        tr.className = 'border-b border-slate-700/50 hover:bg-slate-800/30';

        let varColor = 'text-emerald-400';
        if (log.variance < -0.01) varColor = 'text-red-400';
        else if (log.variance > 0.01) varColor = 'text-amber-400';

        let rCount = (log.readings) ? log.readings.length : 0;
        let tLiters = (log.totalLitres) ? log.totalLitres.toFixed(1) : 0;

        tr.innerHTML = `
            <td class="py-3 px-4 text-slate-300 text-xs">${log.date}</td>
            <td class="py-3 px-4 text-white font-medium cursor-pointer hover:text-primary transition-colors" onclick="showPumpsForEntry(${log.id}, '${staff.replace(/'/g, "\\'")}')" title="Click to view worked pumps">
                ${staff} <span class="bg-slate-700 text-[10px] px-1.5 py-0.5 rounded ml-2">${rCount} Pumps</span>
            </td>
            <td class="py-3 px-4 text-slate-300 font-mono">${tLiters} L</td>
            <td class="py-3 px-4 text-slate-300 font-mono">Rs. ${log.totalExpectedAmount.toFixed(2)}</td>
            <td class="py-3 px-4 font-mono font-medium ${varColor}">${log.variance > 0 ? '+' : ''}${log.variance.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    }
}

async function showPumpsForEntry(logId, staffName) {
    const log = await db.dailyLogs.get(logId);
    if (!log || !log.readings) return;

    let pumpsHtml = '<div class="text-left space-y-2 mt-4">';
    log.readings.forEach(r => {
        pumpsHtml += `
            <div class="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                <div class="text-white font-medium mb-1"><i class="fa-solid fa-gas-pump text-primary mr-2 text-sm"></i>${r.pumpDesc}</div>
                <div class="grid grid-cols-2 gap-2 text-xs text-slate-400">
                    <div>Opening: <span class="text-slate-200 font-mono">${r.openingMeter}</span></div>
                    <div>Closing: <span class="text-slate-200 font-mono">${r.closingMeter}</span></div>
                    <div>Litres: <span class="text-emerald-400 font-mono font-bold">${r.totalLitres.toFixed(1)} L</span></div>
                    <div>Sales: <span class="text-emerald-400 font-mono font-bold">Rs. ${r.totalAmount.toFixed(2)}</span></div>
                </div>
            </div>
        `;
    });
    pumpsHtml += '</div>';

    Swal.fire({
        title: `${staffName}'s Pumps`,
        html: pumpsHtml,
        background: '#1e293b',
        color: '#fff',
        confirmButtonColor: '#3b82f6',
        confirmButtonText: 'Close',
        customClass: {
            htmlContainer: 'max-h-96 overflow-y-auto custom-scrollbar'
        }
    });
}

async function generateReport() {
    const startDate = document.getElementById('report-date-start').value || "2000-01-01";
    const endDate = document.getElementById('report-date-end').value || "2100-01-01";
    const staffIdFilter = document.getElementById('report-staff').value;

    let logs = await db.dailyLogs
        .where('date').between(startDate, endDate, true, true)
        .reverse()
        .toArray();

    if (staffIdFilter !== 'all') {
        const sid = parseInt(staffIdFilter);
        logs = logs.filter(l => l.staffId === sid);
    }

    const tbody = document.getElementById('reports-list-tbody');
    tbody.innerHTML = '';

    let grandExpected = 0;
    let grandCollected = 0;
    let grandVariance = 0;

    if (logs.length === 0) tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-500">No records found.</td></tr>`;

    for (let log of logs) {
        const staffName = currentStaff.find(s => s.id === log.staffId)?.name || 'Deleted Staff';

        grandExpected += log.totalExpectedAmount;
        grandCollected += log.cashCollected;
        grandVariance += log.variance;

        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-800/50 transition-colors border-b border-slate-700/50';

        let varColor = 'text-emerald-400';
        if (log.variance < -0.01) varColor = 'text-red-400';
        else if (log.variance > 0.01) varColor = 'text-amber-400';

        let pDetails = '';
        if (log.readings) {
            log.readings.forEach(r => {
                pDetails += `<span class="block text-[10px] text-slate-400"><i class="fa-solid fa-angle-right text-[8px] mr-1"></i>${r.pumpDesc}: <b>${parseFloat(r.totalLitres).toFixed(1)}L</b></span>`;
            });
        }

        const breakdownHTML = `
            <div class="text-[10px] text-slate-400 space-y-0.5">
                ${log.midDayCash ? `<div>Mid-day: <span class="text-white">Rs.${log.midDayCash.toFixed(2)}</span></div>` : ''}
                ${log.finalCash ? `<div>Final Cash: <span class="text-emerald-400">Rs.${log.finalCash.toFixed(2)}</span></div>` : ''}
                ${log.cardPayments ? `<div>Card/QR: <span class="text-blue-400">Rs.${log.cardPayments.toFixed(2)}</span></div>` : ''}
                ${log.creditSales ? `<div>Credit: <span class="text-amber-500">Rs.${log.creditSales.toFixed(2)}</span></div>` : ''}
            </div>
        `;

        tr.innerHTML = `
            <td class="py-4 px-4 text-slate-300 text-xs whitespace-nowrap align-top">${log.date}</td>
            <td class="py-4 px-4 align-top">
                <div class="text-white font-medium text-sm mb-1"><i class="fa-solid fa-user-tag text-xs text-slate-500 mr-1"></i>${staffName}</div>
                ${pDetails}
            </td>
            <td class="py-4 px-4 text-slate-300 font-mono align-top">${log.totalLitres ? log.totalLitres.toFixed(1) : 0} L</td>
            <td class="py-4 px-4 text-slate-300 font-mono align-top">Rs. ${parseFloat(log.totalExpectedAmount).toFixed(2)}</td>
            <td class="py-4 px-4 align-top">${breakdownHTML || '-'}</td>
            <td class="py-4 px-4 text-emerald-400 font-mono font-medium align-top">Rs. ${parseFloat(log.cashCollected).toFixed(2)}</td>
            <td class="py-4 px-4 font-mono font-bold text-right align-top ${varColor}">${log.variance > 0 ? '+' : ''}${parseFloat(log.variance).toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    }

    document.getElementById('report-total-expected').innerText = `Rs. ${grandExpected.toFixed(2)}`;
    document.getElementById('report-total-collected').innerText = `Rs. ${grandCollected.toFixed(2)}`;

    const varTotEl = document.getElementById('report-total-variance');
    varTotEl.innerText = `${grandVariance > 0 ? '+' : ''}Rs. ${grandVariance.toFixed(2)}`;
    varTotEl.className = `font-bold ${grandVariance < -0.01 ? 'text-red-400' : grandVariance > 0.01 ? 'text-amber-400' : 'text-emerald-400'}`;
}

// ==== OWNERS & PROFITS LOGIC ====

let currentOwners = [];
let isOwnerSectionUnlocked = false;

async function loadProfitsData() {
    // Check if password is set
    const pwdConfig = await db.appSettings.get('ownerPassword');

    if (isOwnerSectionUnlocked) {
        // Already unlocked
        document.getElementById('profits-auth-overlay').classList.add('hidden');
        document.getElementById('profits-content-area').classList.remove('blur-sm', 'pointer-events-none', 'opacity-50');
        document.getElementById('nav-lock-icon').className = 'fa-solid fa-lock-open w-5 text-center text-emerald-400';
    } else {
        // Lock it down
        document.getElementById('profits-auth-overlay').classList.remove('hidden');
        document.getElementById('profits-content-area').classList.add('blur-sm', 'pointer-events-none', 'opacity-50');
        document.getElementById('nav-lock-icon').className = 'fa-solid fa-lock w-5 text-center text-amber-500';

        if (!pwdConfig) {
            // First time setup
            document.getElementById('auth-login').classList.add('hidden');
            document.getElementById('auth-setup').classList.remove('hidden');
        } else {
            // Require login
            document.getElementById('auth-setup').classList.add('hidden');
            document.getElementById('auth-login').classList.remove('hidden');
        }
    }
    // Load Owners
    currentOwners = await db.owners.toArray();
    const ownersList = document.getElementById('owners-list-container');
    const totalPercentEl = document.getElementById('total-percent-display');

    ownersList.innerHTML = '';
    let totalP = 0;

    if (currentOwners.length === 0) {
        ownersList.innerHTML = `<div class="p-3 bg-slate-800/50 rounded-lg text-slate-500 text-center text-sm border border-slate-700/50">No owners added.</div>`;
    } else {
        currentOwners.forEach(o => {
            totalP += parseFloat(o.percentage);
            ownersList.innerHTML += `
                <div class="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                    <div class="font-medium text-white"><i class="fa-solid fa-user-tie text-slate-400 mr-2 text-xs"></i>${o.name}</div>
                    <div class="flex items-center gap-3">
                        <span class="text-purple-400 font-bold font-mono">${parseFloat(o.percentage).toFixed(2)}%</span>
                        <button onclick="deleteOwner(${o.id})" class="text-slate-500 hover:text-red-400"><i class="fa-solid fa-trash text-sm"></i></button>
                    </div>
                </div>
            `;
        });
    }

    totalPercentEl.innerText = `Total: ${totalP.toFixed(2)}%`;
    if (totalP > 100) totalPercentEl.className = 'bg-red-500/20 text-red-500 text-xs px-2 py-1 rounded font-bold';
    else if (totalP < 100) totalPercentEl.className = 'bg-amber-500/20 text-amber-500 text-xs px-2 py-1 rounded font-bold';
    else totalPercentEl.className = 'bg-emerald-500/20 text-emerald-400 text-xs px-2 py-1 rounded font-bold';

    // Load Profit Configs
    const fuelTypes = [
        'Petrol (Octane 92)', 'Petrol (Octane 95)',
        'Diesel (Auto)', 'Diesel (Super)', 'Kerosene'
    ];

    const profitInputs = document.getElementById('fuel-profits-container');
    profitInputs.innerHTML = '';

    for (let ft of fuelTypes) {
        let conf = await db.fuelProfits.get(ft);
        let val = conf ? conf.profitPerLitre : 0;
        let color = ft.includes('92') ? 'yellow' : ft.includes('95') ? 'red' : ft.includes('Super') ? 'sky' : ft.includes('Diesel') ? 'blue' : 'slate';

        profitInputs.innerHTML += `
            <div class="flex items-center justify-between">
                <label class="text-sm text-${color}-200">${ft}</label>
                <div class="relative w-32">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">Rs.</span>
                    <input type="number" step="0.01" id="profit-val-${ft.replace(/[^a-zA-Z0-9]/g, '')}" value="${val}" class="w-full pl-8 pr-2 py-1.5 rounded bg-slate-900 border-slate-700 text-sm focus:border-primary text-right" placeholder="0.00">
                </div>
            </div>
        `;
    }
}

async function handleAddOwner(e) {
    e.preventDefault();
    const name = document.getElementById('owner-name').value.trim();
    const ptInput = parseFloat(document.getElementById('owner-percent').value);

    if (!name || ptInput <= 0) return;

    let currentTotal = currentOwners.reduce((sum, o) => sum + parseFloat(o.percentage), 0);
    if (currentTotal + ptInput > 100) {
        Swal.fire({ icon: 'warning', title: 'Exceeds 100%', text: `You can only add a maximum of ${(100 - currentTotal).toFixed(2)}% more.`, background: '#1e293b', color: '#fff' });
        return;
    }

    await db.owners.add({ name, percentage: ptInput });
    document.getElementById('add-owner-form').reset();
    loadProfitsData();
}

async function deleteOwner(id) {
    if (confirm('Remove this owner?')) {
        await db.owners.delete(id);
        loadProfitsData();
    }
}

async function handleSaveProfitMargins(e) {
    e.preventDefault();
    const fuelTypes = ['Petrol (Octane 92)', 'Petrol (Octane 95)', 'Diesel (Auto)', 'Diesel (Super)', 'Kerosene'];

    let updates = [];
    fuelTypes.forEach(ft => {
        let inputId = 'profit-val-' + ft.replace(/[^a-zA-Z0-9]/g, '');
        let val = parseFloat(document.getElementById(inputId).value) || 0;
        updates.push({ fuelType: ft, profitPerLitre: val });
    });

    await db.fuelProfits.bulkPut(updates);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Margins saved', showConfirmButton: false, timer: 2000, background: '#1e293b', color: '#fff' });
    loadProfitsData();
}

async function calculateProfitSplit() {
    const sDate = document.getElementById('profit-date-start').value;
    const eDate = document.getElementById('profit-date-end').value;

    if (!sDate || !eDate) return;

    // Get logs in date range
    let logs = await db.dailyLogs.where('date').between(sDate, eDate, true, true).toArray();

    let totalRevenue = 0;
    let litersByFuel = {
        'Petrol (Octane 92)': 0, 'Petrol (Octane 95)': 0,
        'Diesel (Auto)': 0, 'Diesel (Super)': 0, 'Kerosene': 0
    };

    // calculate total liters per fuel from readings
    for (const log of logs) {
        totalRevenue += log.totalExpectedAmount;
        if (log.readings) {
            for (const r of log.readings) {
                // To get fuel type, we must check pump.
                // We could query it, but safer to assume based on db
                const pump = await db.pumps.get(r.pumpId);
                if (pump && r.totalLitres > 0) {
                    litersByFuel[pump.fuelType] += r.totalLitres;
                }
            }
        }
    }

    let netProfit = 0;
    let grossProfit = 0;
    const profitDetailsTbody = document.getElementById('profit-fuel-details');
    profitDetailsTbody.innerHTML = '';

    for (let ft in litersByFuel) {
        let itmLtrs = litersByFuel[ft];
        if (itmLtrs > 0) {
            let conf = await db.fuelProfits.get(ft);
            let margin = conf ? conf.profitPerLitre : 0;
            let fuelProfit = itmLtrs * margin;
            grossProfit += fuelProfit;

            let color = 'text-slate-300';
            if (ft.includes('92')) color = 'text-yellow-400';
            else if (ft.includes('95')) color = 'text-red-400';
            else if (ft.includes('Super')) color = 'text-sky-400';
            else if (ft.includes('Diesel')) color = 'text-blue-400';

            profitDetailsTbody.innerHTML += `
                <tr>
                    <td class="py-2 px-3 ${color} font-medium">${ft}</td>
                    <td class="py-2 px-3 text-right font-mono text-slate-300">${itmLtrs.toFixed(1)} L</td>
                    <td class="py-2 px-3 text-right font-mono text-slate-400">Rs. ${margin.toFixed(2)}</td>
                    <td class="py-2 px-3 text-right font-mono font-bold text-emerald-400">Rs. ${fuelProfit.toFixed(2)}</td>
                </tr>
            `;
        }
    }

    if (profitDetailsTbody.innerHTML === '') {
        profitDetailsTbody.innerHTML = `<tr><td colspan="4" class="py-4 text-center text-slate-500">No sales recorded for this period.</td></tr>`;
    }

    // --- EXPENSES LOGIC ---
    // Fetch expenses within the date range
    let allExpenses = await db.dailyExpenses.where('date').between(sDate, eDate, true, true).toArray();
    let totalExpenses = 0;
    allExpenses.forEach(exp => totalExpenses += parseFloat(exp.amount));

    netProfit = grossProfit - totalExpenses;

    document.getElementById('profit-total-revenue').innerText = totalRevenue.toFixed(2);
    document.getElementById('profit-gross-profit').innerText = grossProfit.toFixed(2);
    document.getElementById('profit-total-expenses').innerText = totalExpenses.toFixed(2);
    document.getElementById('profit-net-profit').innerText = netProfit.toFixed(2);

    const ownersGrid = document.getElementById('owner-splits-grid');
    ownersGrid.innerHTML = '';

    if (currentOwners.length === 0) {
        ownersGrid.innerHTML = `<div class="col-span-1 md:col-span-2 text-slate-500 text-sm p-4 bg-slate-800/30 rounded-lg text-center">No owners configured. Add owners to see split.</div>`;
    } else {
        currentOwners.forEach((o, index) => {
            let share = netProfit * (o.percentage / 100);
            let colors = ['from-purple-900 to-indigo-900', 'from-blue-900 to-cyan-900', 'from-emerald-900 to-teal-900', 'from-amber-900 to-orange-900'];
            let bg = colors[index % colors.length];

            ownersGrid.innerHTML += `
                <div class="p-5 rounded-xl bg-gradient-to-br ${bg} border border-slate-700/50 relative overflow-hidden group">
                    <div class="absolute right-0 top-0 opacity-10 transform translate-x-1/4 -translate-y-1/4 group-hover:scale-110 transition-transform">
                        <i class="fa-solid fa-sack-dollar text-8xl"></i>
                    </div>
                    <div class="relative z-10">
                        <div class="flex justify-between items-end mb-2">
                            <h4 class="text-white font-bold text-lg">${o.name}</h4>
                            <span class="bg-black/30 px-2 py-0.5 rounded text-xs text-white/70 font-bold">${o.percentage}% Share</span>
                        </div>
                        <h2 class="text-3xl font-black text-white mt-4 tracking-wide font-mono">Rs. ${share.toFixed(2)}</h2>
                    </div>
                </div>
            `;
        });
    }

    document.getElementById('profit-results-container').classList.remove('hidden');
}

async function checkOwnerPassword() {
    const pwdInput = document.getElementById('owner-password-input').value;
    if (!pwdInput) return;

    const pwdConfig = await db.appSettings.get('ownerPassword');

    if (pwdConfig && pwdConfig.value === pwdInput) {
        // Success
        isOwnerSectionUnlocked = true;
        document.getElementById('owner-password-input').value = '';

        document.getElementById('auth-login').classList.add('hidden');
        document.getElementById('auth-unlocked').classList.remove('hidden');

        setTimeout(() => {
            document.getElementById('auth-unlocked').classList.add('hidden');
            loadProfitsData(); // Re-trigger to hide overlay and show content
        }, 800);
    } else {
        Swal.fire({ toast: true, position: 'top', icon: 'error', title: 'Incorrect Password', showConfirmButton: false, timer: 1500, background: '#ef4444', color: '#fff' });
    }
}

// ==== EXPENSES LOGIC ====
async function handleAddExpense(e) {
    e.preventDefault();
    const date = document.getElementById('expense-date').value;
    const description = document.getElementById('expense-desc').value.trim();
    const amount = parseFloat(document.getElementById('expense-amount').value);

    if (!date || !description || isNaN(amount) || amount <= 0) return;

    await db.dailyExpenses.add({ date, description, amount });

    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Expense Added', showConfirmButton: false, timer: 1500, background: '#1e293b', color: '#fff' });

    document.getElementById('add-expense-form').reset();
    document.getElementById('expense-date').valueAsDate = new Date();

    loadExpenses();
}

async function loadExpenses() {
    const filterMonthStr = document.getElementById('expense-filter-month').value; // YYYY-MM Format
    if (!filterMonthStr) return;

    // We can filter by string prefix in DB since format is YYYY-MM-DD
    const allExpenses = await db.dailyExpenses.toArray();
    const filteredExpenses = allExpenses.filter(e => e.date.startsWith(filterMonthStr));

    // Sort descending by date, then id
    filteredExpenses.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

    const tbody = document.getElementById('expense-logs-tbody');
    let totalAmt = 0;
    tbody.innerHTML = '';

    if (filteredExpenses.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="py-4 text-center text-slate-500">No expenses recorded for this month.</td></tr>`;
    } else {
        filteredExpenses.forEach(exp => {
            totalAmt += parseFloat(exp.amount);
            tbody.innerHTML += `
            <tr class="hover:bg-slate-800/30 transition-colors">
                <td class="py-3 px-4 text-slate-300 text-sm whitespace-nowrap">${exp.date}</td>
                <td class="py-3 px-4 text-white font-medium">${exp.description}</td>
                <td class="py-3 px-4 text-right font-mono text-red-400">Rs. ${parseFloat(exp.amount).toFixed(2)}</td>
                <td class="py-3 px-4 text-center">
                    <button onclick="deleteExpense(${exp.id})" class="text-slate-500 hover:text-red-400 p-1" title="Delete">
                        <i class="fa-solid fa-trash text-xs"></i>
                    </button>
                </td>
            </tr>
        `;
        });
    }

    document.getElementById('expense-total-display').innerText = totalAmt.toFixed(2);
}

async function deleteExpense(id) {
    if (confirm('Delete this expense?')) {
        await db.dailyExpenses.delete(id);
        loadExpenses();
    }
}

async function setupOwnerPassword() {
    const pwd1 = document.getElementById('owner-password-new').value;
    const pwd2 = document.getElementById('owner-password-confirm').value;

    if (!pwd1 || !pwd2) {
        Swal.fire({ icon: 'error', title: 'Missing Password', background: '#1e293b', color: '#fff' });
        return;
    }
    if (pwd1 !== pwd2) {
        Swal.fire({ icon: 'error', title: 'Passwords do not match', background: '#1e293b', color: '#fff' });
        return;
    }

    await db.appSettings.put({ key: 'ownerPassword', value: pwd1 });
    Swal.fire({ icon: 'success', title: 'Password Set Successfully', background: '#1e293b', color: '#fff' });
    loadProfitsData();
}

// ==== WHATSAPP REPORT LOGIC ====
async function sendEndDayReport() {
    const todayStr = new Date().toISOString().split('T')[0];
    const todaysLogs = await db.dailyLogs.where('date').equals(todayStr).toArray();
    const todaysExpenses = await db.dailyExpenses.where('date').equals(todayStr).toArray();
    const marginConfig = await db.fuelProfits.toArray();

    if (todaysLogs.length === 0) {
        Swal.fire({ icon: 'info', title: 'No Sales Today', text: 'There are no sales records for today to report.', background: '#1e293b', color: '#fff' });
        return;
    }

    let totalRevenue = 0;
    let totalLitres = 0;
    let totalVariance = 0;
    let litersByFuel = {};
    let totalExpenses = 0;

    // Calculate Sales & Litres
    for (let log of todaysLogs) {
        totalRevenue += log.totalExpectedAmount;
        totalLitres += log.totalLitres || 0;
        totalVariance += log.variance;

        if (log.readings) {
            for (let r of log.readings) {
                const pump = await db.pumps.get(r.pumpId);
                const fType = pump ? pump.fuelType : 'Unknown';
                if (!litersByFuel[fType]) litersByFuel[fType] = 0;
                litersByFuel[fType] += r.totalLitres;
            }
        }
    }

    // Calculate Expenses
    todaysExpenses.forEach(e => totalExpenses += parseFloat(e.amount));

    // Calculate Gross Profit
    let grossProfit = 0;
    for (let ft in litersByFuel) {
        const conf = marginConfig.find(m => m.fuelType === ft);
        const margin = conf ? conf.profitPerLitre : 0;
        grossProfit += (litersByFuel[ft] * margin);
    }

    const netProfit = grossProfit - totalExpenses;

    // Build Message
    let msg = `*🚀 NE GROUP - DAILY SUMMARY REPORT*\n`;
    msg += `📅 Date: ${todayStr}\n`;
    msg += `----------------------------------\n\n`;

    msg += `*⛽ FUEL SALES:*\n`;
    for (let ft in litersByFuel) {
        msg += `• ${ft}: ${litersByFuel[ft].toFixed(1)} L\n`;
    }
    msg += `*TOTAL LITERS:* ${totalLitres.toFixed(1)} L\n\n`;

    msg += `*💰 FINANCIALS:*\n`;
    msg += `• Total Revenue: Rs. ${totalRevenue.toFixed(2)}\n`;
    msg += `• Gross Profit: Rs. ${grossProfit.toFixed(2)}\n`;
    msg += `• Total Expenses: - Rs. ${totalExpenses.toFixed(2)}\n`;
    msg += `----------------------------------\n`;
    msg += `*⭐️ NET PROFIT: Rs. ${netProfit.toFixed(2)}*\n`;
    msg += `----------------------------------\n`;

    msg += `\n*⚠️ VARIANCE (Cash Diff):*\n`;
    msg += `• Amount: ${totalVariance >= 0 ? '+' : ''}Rs. ${totalVariance.toFixed(2)}\n`;
    msg += `• Status: ${totalVariance < -1 ? 'SHORTAGE 🔴' : (totalVariance > 1 ? 'EXCESS 🟠' : 'MATCHED ✅')}\n\n`;

    if (todaysExpenses.length > 0) {
        msg += `*📝 EXPENSE LIST:*\n`;
        todaysExpenses.forEach(e => {
            msg += `- ${e.description}: Rs. ${e.amount.toFixed(2)}\n`;
        });
    }

    msg += `\n_Report generated at ${new Date().toLocaleTimeString()}_`;

    const encodedMsg = encodeURIComponent(msg);
    const whatsappUrl = `https://wa.me/?text=${encodedMsg}`;

    // Open WhatsApp
    window.open(whatsappUrl, '_blank');
}
