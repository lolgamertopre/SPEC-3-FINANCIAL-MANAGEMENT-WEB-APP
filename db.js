import Dexie from 'dexie';

export const db = new Dexie('FinancialManagementDB');

// Version 1 schema (legacy backwards compatibility)
db.version(1).stores({
    transactions: 'id, date, kind, name, syncStatus, isDeleted',
    auditLogs: 'logId, timestamp, action, syncStatus',
    meta: 'key',
});

// Define database schema matching SRS Section 2.5 and ERD
db.version(2).stores({
    clients: 'client_id, username',
    categories: 'category_id, category_name',
    incomes: 'income_id, client_id, source, date, isDeleted, syncStatus',
    expenses: 'expense_id, client_id, category_id, date, isDeleted, syncStatus',
    budgets: 'budget_id, client_id, category_id, month',
    savings: 'savings_id, owner_id, date, isDeleted, syncStatus',
    transactions: 'id, date, kind, name, syncStatus, isDeleted',
    auditLogs: 'logId, timestamp, action, syncStatus',
    meta: 'key',
});
let dbOpenPromise = null;
export async function ensureDbOpen() {
    if (db.isOpen()) return;
    if (!dbOpenPromise) {
        dbOpenPromise = (async () => {
            try {
                await db.open();
            } catch (err) {
                console.warn('Dexie open error, auto-recovering database:', err);
                try {
                    db.close();
                    await Dexie.delete('FinancialManagementDB');
                    await db.open();
                } catch (recovErr) {
                    console.error('Dexie critical recovery error:', recovErr);
                }
            }
        })();
    }
    return dbOpenPromise;
}
// Default SRS categories

// Initialize default seed data matching SRS requirements and Screenshot demo
export async function initDatabaseDefaults() {
    await ensureDbOpen();
    // HYBRID: run client check + category check in parallel
    const [clientCount, existingCategories] = await Promise.all([
        db.clients.count(),
        db.categories.toArray(),
    ]);

    // 1. Seed or update client profile
    const existingClient = await db.clients.get('client_1');
    if (!existingClient) {
        await db.clients.put({
            client_id: 'client_1',
            name: 'Sherwin Banquil',
            username: 'sherwin',
            password: 'password123',
            email: 'kasherwinbanquil@gmail.com',
        });
    } else if (existingClient.name && existingClient.name.includes('Maria')) {
        // Upgrade legacy client to owner Sherwin Banquil
        await db.clients.put({
            ...existingClient,
            name: 'Sherwin Banquil',
            username: 'sherwin',
            email: 'kasherwinbanquil@gmail.com',
        });
    }