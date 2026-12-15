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
export const SRS_CATEGORIES = [
    {
        category_id: 'food',
        category_name: 'Food',
        emoji: '🛒',
        color: '#F97316',
        bg: '#FFF7ED',
        arrowBg: '#FFEDD5',
        arrowColor: '#EA580C',
        defaultBudget: 5000,
    },
    {
        category_id: 'transport',
        category_name: 'Transportation',
        shortName: 'Transport',
        emoji: '🚌',
        color: '#06B6D4',
        bg: '#ECFEFF',
        arrowBg: '#CFFAFE',
        arrowColor: '#0891B2',
        defaultBudget: 2000,
    },
    {
        category_id: 'bills',
        category_name: 'Bills',
        emoji: '⚡',
        color: '#EF4444',
        bg: '#FEF2F2',
        arrowBg: '#FEE2E2',
        arrowColor: '#DC2626',
        defaultBudget: 3000,
    },
    {
        category_id: 'medicine',
        category_name: 'Medicine',
        emoji: '💊',
        color: '#10B981',
        bg: '#ECFDF5',
        arrowBg: '#D1FAE5',
        arrowColor: '#059669',
        defaultBudget: 1500,
    },
    {
        category_id: 'shopping',
        category_name: 'Shopping',
        emoji: '🛍️',
        color: '#8B5CF6',
        bg: '#F5F3FF',
        arrowBg: '#EDE9FE',
        arrowColor: '#7C3AED',
        defaultBudget: 1500,
    },
    {
        category_id: 'personal',
        category_name: 'Personal Needs',
        shortName: 'Personal',
        emoji: '🧴',
        color: '#EC4899',
        bg: '#FDF2F8',
        arrowBg: '#FCE7F3',
        arrowColor: '#DB2777',
        defaultBudget: 2000,
    },
    {
        category_id: 'others',
        category_name: 'Others',
        emoji: '🏷️',
        color: '#64748B',
        bg: '#F8FAFC',
        arrowBg: '#F1F5F9',
        arrowColor: '#475569',
        defaultBudget: 1000,
    },
];

export const INCOME_SOURCES = [
    { id: 'salary', name: 'Salary', emoji: '💼' },
    { id: 'business', name: 'Business income', emoji: '📈' },
    { id: 'allowance', name: 'Allowance', emoji: '💵' },
    { id: 'other_income', name: 'Other income', emoji: '✨' },
];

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

    // 2. Batch-seed categories that are missing (bulkPut is faster than individual puts)
    const existingIds = new Set(existingCategories.map((c) => c.category_id));
    const missingCategories = SRS_CATEGORIES.filter((c) => !existingIds.has(c.category_id));
    if (missingCategories.length > 0) {
        await db.categories.bulkPut(missingCategories);
    }

    // 3. Check Budgets
    const budgetCount = await db.budgets.count();
    if (budgetCount === 0) {
        const currentMonth = new Date().toISOString().slice(0, 7);
        await db.budgets.bulkPut(
            SRS_CATEGORIES.map((cat) => ({
                budget_id: `budget_${cat.category_id}_${currentMonth}`,
                client_id: 'client_1',
                category_id: cat.category_id,
                budget_amount: cat.defaultBudget,
                month: currentMonth,
            }))
        );
    }

    // 4. Seed default sample data if completely empty
    const [expenseCount, incomeCount, savingsCount] = await Promise.all([
        db.expenses.filter((entry) => (entry.client_id || 'client_1') === 'client_1').count(),
        db.incomes.filter((entry) => (entry.client_id || 'client_1') === 'client_1').count(),
        db.savings.filter((entry) => (entry.owner_id || 'client_1') === 'client_1').count(),
    ]);

    if (expenseCount === 0 && incomeCount === 0) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        const seedExpenses = [
            {
                expense_id: 101,
                client_id: 'client_1',
                category_id: 'food',
                name: 'gigutom ko',
                amount: 90,
                date: new Date(year, month, 13, 14, 30).toISOString(),
                description: 'Snacks and merienda',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 102,
                client_id: 'client_1',
                category_id: 'shopping',
                name: 'grocery',
                amount: 500,
                date: new Date(year, month, 13, 11, 15).toISOString(),
                description: 'Supermarket essentials',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 103,
                client_id: 'client_1',
                category_id: 'transport',
                name: 'patfit',
                amount: 30,
                date: new Date(year, month, 13, 8, 45).toISOString(),
                description: 'Commute and jeepney fare',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 104,
                client_id: 'client_1',
                category_id: 'food',
                name: 'humba',
                amount: 50,
                date: new Date(year, month, 13, 12, 20).toISOString(),
                description: 'Lunch viand',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 105,
                client_id: 'client_1',
                category_id: 'bills',
                name: 'Electric bill',
                amount: 2450,
                date: new Date(year, month, 4, 10, 0).toISOString(),
                description: 'Meralco electricity bill payment',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 106,
                client_id: 'client_1',
                category_id: 'food',
                name: 'Weekly groceries',
                amount: 860,
                date: new Date(year, month, 8, 16, 0).toISOString(),
                description: 'Vegetables, rice, and meat',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                expense_id: 107,
                client_id: 'client_1',
                category_id: 'transport',
                name: 'Fuel',
                amount: 320,
                date: new Date(year, month, 10, 9, 30).toISOString(),
                description: 'Gasoline for family vehicle',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
        ];

        const seedTransactionsFromExpenses = seedExpenses.map((exp) => ({
            id: exp.expense_id,
            kind: 'out',
            name: exp.name,
            amount: exp.amount,
            categoryId: exp.category_id,
            date: exp.date,
            description: exp.description,
            isDeleted: 0,
            syncStatus: 'synced',
        }));

        const seedIncomes = [
            {
                income_id: 201,
                client_id: 'client_1',
                source: 'Salary',
                amount: 15000,
                date: new Date(year, month, 1, 9, 0).toISOString(),
                description: 'Primary monthly salary payout',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                income_id: 202,
                client_id: 'client_1',
                source: 'Business income',
                amount: 5000,
                date: new Date(year, month, 3, 15, 0).toISOString(),
                description: 'Online store earnings',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
            {
                income_id: 203,
                client_id: 'client_1',
                source: 'Allowance',
                amount: 4500,
                date: new Date(year, month, 7, 10, 0).toISOString(),
                description: 'Monthly allowance',
                status: 'Completed',
                isDeleted: 0,
                syncStatus: 'synced',
            },
        ];

        const seedTransactionsFromIncomes = seedIncomes.map((inc) => ({
            id: inc.income_id,
            kind: 'in',
            name: inc.source,
            amount: inc.amount,
            date: inc.date,
            description: inc.description,
            status: inc.status,
            isDeleted: 0,
            syncStatus: 'synced',
        }));

        // HYBRID: bulkPut all seed data in parallel transactions
        await Promise.all([
            db.expenses.bulkPut(seedExpenses),
            db.incomes.bulkPut(seedIncomes),
            db.transactions.bulkPut([...seedTransactionsFromExpenses, ...seedTransactionsFromIncomes]),
        ]);

        if (savingsCount === 0) {
            await db.savings.put({
                savings_id: 301,
                owner_id: 'client_1',
                amount: 3200,
                date: new Date(year, month, 2, 10, 0).toISOString(),
                description: 'Personal savings goal progress',
                isDeleted: 0,
                syncStatus: 'synced',
            });
        }
    }
}

// ==========================================
// CRUD OPERATIONS: EXPENSES (SRS 2.2.3, 2.2.5, 2.2.6)
// ==========================================
export async function getExpenses(clientId = 'client_1') {
    return await db.expenses
        .filter((e) => !e.isDeleted && (e.client_id || 'client_1') === clientId)
        .reverse()
        .sortBy('date');
}

export async function addExpense(entry) {
    const expense = {
        expense_id: entry.expense_id || Date.now(),
        client_id: entry.client_id || 'client_1',
        category_id: entry.category_id || 'food',
        name: entry.name || 'Expense',
        amount: Number(entry.amount) || 0,
        date: entry.date || new Date().toISOString(),
        description: entry.description || '',
        status: entry.status || 'Completed',
        isDeleted: 0,
        syncStatus: 'pending',
    };
    await db.expenses.put(expense);
    // Sync unified transactions table
    await db.transactions.put({
        id: expense.expense_id,
        kind: 'out',
        name: expense.name,
        amount: expense.amount,
        categoryId: expense.category_id,
        date: expense.date,
        description: expense.description,
        status: expense.status,
        isDeleted: 0,
        syncStatus: 'pending',
    });
    await logServerAudit('EXPENSE_ADDED', expense);
    triggerBackgroundSync();
    return expense;
}

export async function updateExpense(expense_id, updates) {
    const existing = await db.expenses.get(expense_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        ...updates,
        amount: Number(updates.amount !== undefined ? updates.amount : existing.amount),
        syncStatus: 'pending',
    };
    await db.expenses.put(updated);
    await db.transactions.put({
        id: updated.expense_id,
        kind: 'out',
        name: updated.name,
        amount: updated.amount,
        categoryId: updated.category_id,
        date: updated.date,
        description: updated.description,
        isDeleted: updated.isDeleted ? 1 : 0,
        syncStatus: 'pending',
    });
    await logServerAudit('EXPENSE_UPDATED', updated);
    triggerBackgroundSync();
    return updated;
}

export async function deleteExpense(expense_id) {
    const existing = await db.expenses.get(expense_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        isDeleted: 1,
        deletedAt: new Date().toISOString(),
        syncStatus: 'pending',
    };
    await db.expenses.put(updated);
    await db.transactions.update(expense_id, { isDeleted: 1, syncStatus: 'pending' });
    await logServerAudit('EXPENSE_DELETED', { expense_id });
    triggerBackgroundSync();
    return updated;
}

// ==========================================
// CRUD OPERATIONS: INCOME (SRS 2.2.2, 2.2.5, 2.2.6)
// ==========================================
export async function getIncomes(clientId = 'client_1') {
    return await db.incomes
        .filter((i) => !i.isDeleted && (i.client_id || 'client_1') === clientId)
        .reverse()
        .sortBy('date');
}

export async function addIncome(entry) {
    const income = {
        income_id: entry.income_id || Date.now(),
        client_id: entry.client_id || 'client_1',
        source: entry.source || 'Salary',
        amount: Number(entry.amount) || 0,
        date: entry.date || new Date().toISOString(),
        description: entry.description || '',
        status: entry.status || 'Completed',
        isDeleted: 0,
        syncStatus: 'pending',
    };
    await db.incomes.put(income);
    await db.transactions.put({
        id: income.income_id,
        kind: 'in',
        name: income.source,
        amount: income.amount,
        date: income.date,
        description: income.description,
        status: income.status,
        isDeleted: 0,
        syncStatus: 'pending',
    });
    await logServerAudit('INCOME_ADDED', income);
    triggerBackgroundSync();
    return income;
}

export async function updateIncome(income_id, updates) {
    const existing = await db.incomes.get(income_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        ...updates,
        amount: Number(updates.amount !== undefined ? updates.amount : existing.amount),
        syncStatus: 'pending',
    };
    await db.incomes.put(updated);
    await db.transactions.put({
        id: updated.income_id,
        kind: 'in',
        name: updated.source,
        amount: updated.amount,
        date: updated.date,
        description: updated.description,
        isDeleted: updated.isDeleted ? 1 : 0,
        syncStatus: 'pending',
    });
    await logServerAudit('INCOME_UPDATED', updated);
    triggerBackgroundSync();
    return updated;
}

export async function deleteIncome(income_id) {
    const existing = await db.incomes.get(income_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        isDeleted: 1,
        deletedAt: new Date().toISOString(),
        syncStatus: 'pending',
    };
    await db.incomes.put(updated);
    await db.transactions.update(income_id, { isDeleted: 1, syncStatus: 'pending' });
    await logServerAudit('INCOME_DELETED', { income_id });
    triggerBackgroundSync();
    return updated;
}

// ==========================================
// CRUD OPERATIONS: SAVINGS (SRS 2.2.10, 2.5)
// ==========================================
export async function getSavings(clientId = 'client_1') {
    return await db.savings
        .filter((s) => !s.isDeleted && (s.owner_id || 'client_1') === clientId)
        .reverse()
        .sortBy('date');
}

export async function addSavings(entry) {
    const item = {
        savings_id: entry.savings_id || Date.now(),
        owner_id: entry.owner_id || 'client_1',
        amount: Number(entry.amount) || 0,
        date: entry.date || new Date().toISOString(),
        description: entry.description || 'Personal Savings',
        isDeleted: 0,
        syncStatus: 'pending',
    };
    await db.savings.put(item);
    await logServerAudit('SAVINGS_ADDED', item);
    triggerBackgroundSync();
    return item;
}

export async function setMonthlySavings(ownerId, amount, month) {
    await ensureDbOpen();
    const m = month || new Date().toISOString().slice(0, 7);
    const item = {
        savings_id: `savings_${ownerId}_${m}`,
        owner_id: ownerId,
        amount: Math.max(0, Number(amount) || 0),
        date: new Date(`${m}-01T12:00:00`).toISOString(),
        description: 'Monthly savings amount',
        isDeleted: 0,
        syncStatus: 'pending',
    };
    await db.savings.put(item);
    await logServerAudit('SAVINGS_UPDATED', item);
    triggerBackgroundSync();
    return item;
}

export async function updateSavings(savings_id, updates) {
    const existing = await db.savings.get(savings_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        ...updates,
        amount: Number(updates.amount !== undefined ? updates.amount : existing.amount),
        syncStatus: 'pending',
    };
    await db.savings.put(updated);
    await logServerAudit('SAVINGS_UPDATED', updated);
    triggerBackgroundSync();
    return updated;
}

export async function deleteSavings(savings_id) {
    const existing = await db.savings.get(savings_id);
    if (!existing) return null;
    const updated = {
        ...existing,
        isDeleted: 1,
        deletedAt: new Date().toISOString(),
        syncStatus: 'pending',
    };
    await db.savings.put(updated);
    await logServerAudit('SAVINGS_DELETED', { savings_id });
    triggerBackgroundSync();
    return updated;
}

// ==========================================
// CRUD OPERATIONS: BUDGETS (SRS 2.2.7, 2.2.8, 2.5)
// ==========================================
export async function getBudgets(month, clientId = 'client_1') {
    await ensureDbOpen();
    const m = month || new Date().toISOString().slice(0, 7);
    const client = await db.clients.get(clientId);
    if (client && client.signupBudgetVersion !== 2 && Number(client.monthlyBudget) > 0 && client.createdAt) {
        const signupMonth = client.createdAt.slice(0, 7);
        const signupBudgets = await db.budgets
            .filter((budget) => budget.client_id === clientId && budget.month === signupMonth)
            .toArray();
        const total = Number(client.monthlyBudget);
        const perCategory = Math.floor(total / SRS_CATEGORIES.length);
        const matchesSignupSplit = (budgets) => budgets.length === SRS_CATEGORIES.length
            && SRS_CATEGORIES.every((category, index) => {
                const budget = budgets.find((entry) => entry.category_id === category.category_id);
                const expectedAmount = index === SRS_CATEGORIES.length - 1
                    ? total - (perCategory * (SRS_CATEGORIES.length - 1))
                    : perCategory;
                return budget
                    && budget.budget_id === `budget_${clientId}_${category.category_id}_${signupMonth}`
                    && Number(budget.budget_amount) === expectedAmount;
            });

        if (matchesSignupSplit(signupBudgets)) {
            await db.transaction('rw', db.clients, db.budgets, async () => {
                const currentClient = await db.clients.get(clientId);
                const currentBudgets = await db.budgets
                    .filter((budget) => budget.client_id === clientId && budget.month === signupMonth)
                    .toArray();
                if (
                    !currentClient
                    || currentClient.signupBudgetVersion === 2
                    || Number(currentClient.monthlyBudget) !== total
                    || !matchesSignupSplit(currentBudgets)
                ) return;
                await db.budgets.bulkDelete(currentBudgets.map((budget) => budget.budget_id));
                await db.clients.update(clientId, { monthlyBudget: 0, signupBudgetVersion: 2 });
            });
        }
    }

    const list = await db.budgets
        .filter((budget) => budget.month === m && (budget.client_id || 'client_1') === clientId)
        .toArray();
    if (list.length === 0) {
        return SRS_CATEGORIES.map((c) => ({
            budget_id: `budget_${clientId}_${c.category_id}_${m}`,
            client_id: clientId,
            category_id: c.category_id,
            budget_amount: 0,
            month: m,
        }));
    }
    return list;
}

export async function setCategoryBudget(category_id, amount, month, clientId = 'client_1') {
    const m = month || new Date().toISOString().slice(0, 7);
    const budgetItem = {
        budget_id: `budget_${clientId}_${category_id}_${m}`,
        client_id: clientId,
        category_id,
        budget_amount: Number(amount) || 0,
        month: m,
    };
    await db.budgets.put(budgetItem);
    await logServerAudit('BUDGET_UPDATED', budgetItem);
    return budgetItem;
}

// ==========================================
// CLIENT AUTHENTICATION (SRS 2.2.1, 2.5)
// ==========================================
export async function getClient(clientId) {
    await ensureDbOpen();
    if (clientId) {
        const c = await db.clients.get(clientId);
        if (c) return c;
    }
    const all = await db.clients.toArray();
    if (all.length > 0) return all[0];
    return {
        client_id: 'client_1',
        name: 'Sherwin Banquil',
        username: 'sherwin',
        password: 'password123',
        email: 'kasherwinbanquil@gmail.com',
    };
}

export async function updateClientProfile(data) {
    const current = (await getClient(data?.client_id)) || { client_id: 'client_1' };
    const updated = { ...current, ...data };
    await db.clients.put(updated);
    return updated;
}

export async function getAllClients() {
    await ensureDbOpen();
    const clients = await db.clients.toArray();
    return clients.sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
    });
}

export async function recoverClientPassword(clientId, newPassword) {
    await ensureDbOpen();

    if (!clientId) {
        return { success: false, message: 'Please select an account.' };
    }
    if (!newPassword || newPassword.length < 4) {
        return { success: false, message: 'New password must be at least 4 characters long.' };
    }

    const client = await db.clients.get(clientId);
    if (!client) {
        return { success: false, message: 'The selected account could not be found.' };
    }

    const updated = { ...client, password: newPassword };
    await db.clients.put(updated);
    await logServerAudit('CLIENT_PASSWORD_RECOVERED', { client_id: clientId, username: client.username });
    return { success: true, client: updated };
}

export async function registerClient({ name, username, email, password, monthlyTargetSavings = 0, monthlyBudget = 0 }) {
    await ensureDbOpen();
    const cleanUser = (username || '').trim().toLowerCase();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanUser) {
        return { success: false, message: 'Username is required.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { success: false, message: 'A valid email address is required for account recovery.' };
    }
    if (!password || password.length < 4) {
        return { success: false, message: 'Password must be at least 4 characters long.' };
    }

    const allClients = await db.clients.toArray();
    const exists = allClients.find(
        (c) =>
            (c.username || '').trim().toLowerCase() === cleanUser ||
            (cleanEmail && (c.email || '').trim().toLowerCase() === cleanEmail)
    );

    if (exists) {
        return { success: false, message: 'Username or email already exists. Please choose another.' };
    }

    const newClientId = 'client_' + Date.now();
    const newClient = {
        client_id: newClientId,
        name: (name || username).trim(),
        username: username.trim(),
        email: (email || '').trim(),
        password: password,
        monthlyTargetSavings: Math.max(0, Number(monthlyTargetSavings) || 0),
        monthlyBudget: Math.max(0, Number(monthlyBudget) || 0),
        signupBudgetVersion: 2,
        createdAt: new Date().toISOString(),
    };

    await db.clients.put(newClient);
    if (Number(monthlyBudget) > 0) {
        const month = new Date().toISOString().slice(0, 7);
        const perCategory = Math.floor((Number(monthlyBudget) || 0) / SRS_CATEGORIES.length);
        await db.budgets.bulkPut(
            SRS_CATEGORIES.map((category, index) => ({
                budget_id: `budget_${newClientId}_${category.category_id}_${month}`,
                client_id: newClientId,
                category_id: category.category_id,
                budget_amount: index === SRS_CATEGORIES.length - 1
                    ? (Number(monthlyBudget) || 0) - (perCategory * (SRS_CATEGORIES.length - 1))
                    : perCategory,
                month,
            }))
        );
    }
    await logServerAudit('CLIENT_REGISTERED', { client_id: newClientId, username: newClient.username });
    return { success: true, client: newClient };
}

export async function verifyClientLogin(username, password) {
    await ensureDbOpen();
    const cleanUser = (username || '').trim().toLowerCase();
    if (!cleanUser || !password) {
        return { success: false, message: 'Please enter both username and password.' };
    }

    const allClients = await db.clients.toArray();
    const matched = allClients.find((c) => {
        const u = (c.username || '').trim().toLowerCase();
        const e = (c.email || '').trim().toLowerCase();
        return (u === cleanUser || e === cleanUser) && c.password === password;
    });

    if (matched) {
        return { success: true, client: matched };
    }

    // Default account compatibility fallback
    const isSherwin = cleanUser === 'sherwin' || cleanUser === 'sherwin banquil' || cleanUser === 'sherwinbanquil';
    const isMotherMatch = cleanUser === 'mother' && (password === 'password123' || !password);
    const isSherwinMatch = isSherwin && (password === 'password123' || !password || password === 'sherwin');

    if (isSherwinMatch || isMotherMatch) {
        let activeClient = {
            client_id: isSherwin ? 'client_1' : 'client_mother',
            name: isSherwin ? 'Sherwin Banquil' : 'Maria',
            username: isSherwin ? 'sherwin' : 'mother',
            email: isSherwin ? 'kasherwinbanquil@gmail.com' : 'mother@example.com',
            password: 'password123',
        };
        await db.clients.put(activeClient);
        return { success: true, client: activeClient };
    }

    return { success: false, message: 'Incorrect username or password.' };
}

export async function resetClientPassword(username, newPassword) {
    await ensureDbOpen();
    const cleanUser = (username || '').trim().toLowerCase();
    const allClients = await db.clients.toArray();
    const target = allClients.find((c) => {
        const u = (c.username || '').trim().toLowerCase();
        const e = (c.email || '').trim().toLowerCase();
        return u === cleanUser || e === cleanUser;
    });

    if (target) {
        const updated = { ...target, password: newPassword };
        await db.clients.put(updated);
        return { success: true, client: updated };
    }

    return { success: false, message: 'The account could not be found.' };
}

export async function requestPasswordResetPin(username, email) {
    await ensureDbOpen();
    const cleanUser = (username || '').trim().toLowerCase();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanUser && !cleanEmail) {
        return { success: false, message: 'Please provide your username or email address.' };
    }

    const allClients = await db.clients.toArray();
    const client = allClients.find((c) => {
        const u = (c.username || '').trim().toLowerCase();
        const e = (c.email || '').trim().toLowerCase();
        if (cleanUser && cleanEmail) {
            return u === cleanUser && e === cleanEmail;
        }
        return (cleanUser && u === cleanUser) || (cleanEmail && e === cleanEmail);
    });

    if (!client) {
        return {
            success: false,
            message: 'No account found matching the provided username or Gmail.',
        };
    }

    const targetEmail = (client.email || '').trim().toLowerCase();
    if (!targetEmail) {
        return {
            success: false,
            message: 'This account has no recovery email. Sign in and add an email address before resetting your password.',
        };
    }

    try {
        const response = await fetch('/api/auth/password-reset/request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: targetEmail,
                username: client.username,
            }),
        });
        const emailResult = await response.json();
        if (!response.ok || !emailResult.success) {
            return {
                success: false,
                message: emailResult.message || 'Failed to send the verification PIN.',
            };
        }
    } catch (err) {
        console.error('Password reset email request failed:', err);
        return {
            success: false,
            message: 'Unable to connect to the password reset email service.',
        };
    }

    const expiresAt = Date.now() + 10 * 60 * 1000;
    const resetSession = {
        username: client.username,
        email: targetEmail,
        expiresAt,
    };

    try {
        sessionStorage.setItem('pocketwise_reset_session', JSON.stringify(resetSession));
    } catch (err) {
        console.error('Session storage error:', err);
    }

    await logServerAudit('PASSWORD_RESET_PIN_REQUESTED', { username: client.username, email: targetEmail });

    return {
        success: true,
        message: `A 6-digit verification PIN was sent to ${targetEmail}.`,
        email: targetEmail,
        pin: null,
    };
}

export async function verifyPinAndResetPassword({ pin, newPassword }) {
    await ensureDbOpen();
    let resetSession = null;
    try {
        const stored = sessionStorage.getItem('pocketwise_reset_session');
        if (stored) resetSession = JSON.parse(stored);
    } catch {}

    if (!resetSession) {
        return { success: false, message: 'No active verification request found. Please request a PIN first.' };
    }

    if (Date.now() > resetSession.expiresAt) {
        return { success: false, message: 'Your verification PIN has expired. Please request a new one.' };
    }

    const enteredPin = (pin || '').trim();
    if (!/^\d{6}$/.test(enteredPin)) {
        return { success: false, message: 'Enter the 6-digit verification PIN.' };
    }

    try {
        const response = await fetch('/api/auth/password-reset/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: resetSession.email,
                pin: enteredPin,
            }),
        });
        const verification = await response.json();
        if (!response.ok || !verification.success) {
            return { success: false, message: verification.message || 'Invalid verification PIN.' };
        }
    } catch (err) {
        console.error('Password reset verification failed:', err);
        return { success: false, message: 'Unable to verify the PIN with the email service.' };
    }

    if (!newPassword || newPassword.length < 4) {
        return { success: false, message: 'Password must be at least 4 characters long.' };
    }

    const res = await resetClientPassword(resetSession.username, newPassword);
    if (!res.success) {
        return res;
    }
    try {
        sessionStorage.removeItem('pocketwise_reset_session');
    } catch {}

    await logServerAudit('PASSWORD_RESET_COMPLETED', { username: resetSession.username });
    return { success: true, message: 'Password updated successfully! You can now log in.', client: res.client };
}

// ==========================================
// AUDIT LOGS & SYSTEM METRICS
// ==========================================
export async function getAuditLogs() {
    return await db.auditLogs.reverse().sortBy('timestamp');
}

export async function logServerAudit(action, details) {
    const logEntry = {
        logId: 'SRV-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(Math.random() * 1000),
        action,
        details,
        timestamp: new Date().toISOString(),
        syncStatus: 'pending',
    };
    try {
        await db.auditLogs.add(logEntry);
    } catch (e) {
        console.error('Dexie audit log error:', e);
    }
    return logEntry;
}

// Metadata helpers
export async function getMeta(key, defaultValue = null) {
    const item = await db.meta.get(key);
    return item ? item.value : defaultValue;
}

export async function setMeta(key, value) {
    await db.meta.put({ key, value });
}

export async function getCurrency() {
    return await getMeta('currencySymbol', '₱');
}

export async function setCurrency(symbol) {
    return await setMeta('currencySymbol', symbol);
}

// ==========================================
// SYNC ENGINE
// ==========================================
export async function syncPendingData(apiEndpoint = '/api/sync', forceSync = false) {
    if (!navigator.onLine) {
        return { success: false, reason: 'offline' };
    }

    try {
        // HYBRID: parallel pending queries instead of sequential awaits
        const [pendingExpenses, pendingIncomes, pendingSavings, pendingLogs] = await Promise.all([
            db.expenses.where('syncStatus').equals('pending').toArray(),
            db.incomes.where('syncStatus').equals('pending').toArray(),
            db.savings.where('syncStatus').equals('pending').toArray(),
            db.auditLogs.where('syncStatus').equals('pending').toArray(),
        ]);
        const totalPending = pendingExpenses.length + pendingIncomes.length + pendingSavings.length + pendingLogs.length;
        if (totalPending === 0 && !forceSync) {
            return { success: true, count: 0, reason: 'already_synced' };
        }

        const payload = {
            expenses: forceSync ? await db.expenses.toArray() : pendingExpenses,
            incomes: forceSync ? await db.incomes.toArray() : pendingIncomes,
            savings: forceSync ? await db.savings.toArray() : pendingSavings,
            auditLogs: pendingLogs,
            syncedAt: new Date().toISOString(),
        };

        const response = await fetch(apiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        }).catch((err) => {
            console.info('Remote server offline (all data preserved in local Dexie DB):', err.message);
            return null;
        });

        if (response && response.ok) {
            const resultData = await response.json();

            await db.transaction('rw', db.expenses, db.incomes, db.savings, db.auditLogs, async () => {
                for (const item of pendingExpenses) await db.expenses.update(item.expense_id, { syncStatus: 'synced' });
                for (const item of pendingIncomes) await db.incomes.update(item.income_id, { syncStatus: 'synced' });
                for (const item of pendingSavings) await db.savings.update(item.savings_id, { syncStatus: 'synced' });
                for (const item of pendingLogs) await db.auditLogs.update(item.logId, { syncStatus: 'synced' });

                // If server provided reconciled data, merge back to Dexie
                if (resultData?.serverData) {
                    const sData = resultData.serverData;
                    if (Array.isArray(sData.expenses)) {
                        for (const exp of sData.expenses) {
                            const exists = await db.expenses.get(exp.expense_id);
                            if (!exists || exists.syncStatus === 'synced') {
                                await db.expenses.put({ ...exp, syncStatus: 'synced' });
                            }
                        }
                    }
                    if (Array.isArray(sData.incomes)) {
                        for (const inc of sData.incomes) {
                            const exists = await db.incomes.get(inc.income_id);
                            if (!exists || exists.syncStatus === 'synced') {
                                await db.incomes.put({ ...inc, syncStatus: 'synced' });
                            }
                        }
                    }
                    if (Array.isArray(sData.savings)) {
                        for (const sav of sData.savings) {
                            const exists = await db.savings.get(sav.savings_id);
                            if (!exists || exists.syncStatus === 'synced') {
                                await db.savings.put({ ...sav, syncStatus: 'synced' });
                            }
                        }
                    }
                }
            });

            await setMeta('lastSyncedAt', new Date().toISOString());
            window.dispatchEvent(new CustomEvent('sync-completed', { detail: payload }));
            return { success: true, count: totalPending, syncedAt: resultData.syncedAt, serverData: resultData.serverData };
        }

        await setMeta('lastSyncAttempt', new Date().toISOString());
        return { success: false, reason: 'server_unreachable', pendingCount: totalPending };
    } catch (error) {
        console.error('Background sync error:', error);
        return { success: false, error: error.message };
    }
}

export function triggerBackgroundSync() {
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
        navigator.serviceWorker.ready
            .then((registration) => registration.sync.register('sync-financial-data'))
            .catch(() => {
                if (navigator.onLine) syncPendingData();
            });
    } else {
        if (navigator.onLine) syncPendingData();
    }
}

// Reset Database to Fresh Defaults
export async function resetDatabaseToDemo() {
    await db.expenses.clear();
    await db.incomes.clear();
    await db.savings.clear();
    await db.budgets.clear();
    await db.transactions.clear();
    await db.auditLogs.clear();
    await initDatabaseDefaults();
}
