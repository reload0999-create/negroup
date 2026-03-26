const db = new Dexie('FuelStationDB');

// Version 1 (Original)
db.version(1).stores({
    pumps: '++id, name, fuelType, unitPrice',
    staff: '++id, name, phone',
    dailyLogs: '++id, pumpId, staffId, date, openingMeter, closingMeter, totalLitres, totalAmount, cashCollected, variance'
});

// Version 2 (Upgraded to support multi-pump entries & Machines)
db.version(2).stores({
    pumps: '++id, machineName, name, fuelType, unitPrice',
    staff: '++id, name, phone',
    dailyLogs: '++id, staffId, date' // actual contents: { id, staffId, date, readings: [...], totalExpectedAmount, cashCollected, variance }
}).upgrade(tx => {
    // Upgrade existing pumps to have a default machineName
    return tx.pumps.toCollection().modify(pump => {
        pump.machineName = pump.machineName || "Machine 01";
    });
});

// Version 3 (Stock / Tanks Management)
db.version(3).stores({
    tanks: '++id, name, fuelType, currentStock',
    stockLogs: '++id, date, tankId, addedQty, refNo'
});

// Version 4 (Owners & Profits)
db.version(4).stores({
    owners: '++id, name, percentage',
    fuelProfits: 'fuelType, profitPerLitre'
});

// Version 5 (App settings)
db.version(5).stores({
    appSettings: 'key, value'
});

// Version 6 (Expenses)
db.version(6).stores({
    dailyExpenses: '++id, date, amount, description'
});

// Version 7 (Consolidated - Fixes missing tables)
db.version(7).stores({
    pumps: '++id, machineName, name, fuelType, unitPrice',
    staff: '++id, name, phone',
    dailyLogs: '++id, staffId, date',
    tanks: '++id, name, fuelType, currentStock',
    stockLogs: '++id, date, tankId, addedQty, refNo',
    owners: '++id, name, percentage',
    fuelProfits: 'fuelType, profitPerLitre',
    appSettings: 'key, value',
    dailyExpenses: '++id, date, amount, description'
});
