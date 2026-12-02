import { useState, useEffect, useMemo } from "react";
import {
  SRS_CATEGORIES,
  INCOME_SOURCES,
  initDatabaseDefaults,
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
  getIncomes,
  addIncome,
  updateIncome,
  deleteIncome,
  getSavings,
  addSavings,
  getBudgets,
  setCategoryBudget,
  getClient,
  updateClientProfile,
  verifyClientLogin,
  resetClientPassword,
  resetDatabaseToDemo,
} from "./db.js";

// Format currency in Philippine Peso (₱) as required by SRS 2.3.10
function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return `₱${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Format date nicely (e.g. "Nov 13")
function formatDateDisplay(isoString) {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export default function PocketwiseApp() {
  // -------------------------------------------------------------
  // Core State
  // -------------------------------------------------------------
  const [client, setClient] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authView, setAuthView] = useState("login"); // 'login' | 'reset'
  const [activeTab, setActiveTab] = useState("home"); // 'home' | 'income' | 'expenses' | 'reports' | 'settings'

  // PWA Install Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    ) {
      setIsAppInstalled(true);
    }

    return () =>
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  const triggerInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
        setIsAppInstalled(true);
      }
    } else {
      alert(
        "To install Pocketwise as an App on your phone:\n\n" +
        "• iPhone / iPad (Safari):\nTap the Share button (⎋) at the bottom, then scroll down and tap 'Add to Home Screen' (+).\n\n" +
        "• Android (Chrome / Edge):\nTap the three dots (⋮) in the top-right corner, then tap 'Install app' or 'Add to Home screen'.",
      );
    }
  };
  // Data lists
  const [expensesList, setExpensesList] = useState([]);
  const [incomesList, setIncomesList] = useState([]);
  const [savingsList, setSavingsList] = useState([]);
  const [budgetsList, setBudgetsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("all");
  const [incomeSourceFilter, setIncomeSourceFilter] = useState("all");

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalType, setAddModalType] = useState("expense"); // 'expense' | 'income'
  const [editingItem, setEditingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [editingBudgetCat, setEditingBudgetCat] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);

  // Form inputs for Add/Edit
  const [formAmount, setFormAmount] = useState("");
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("food");
  const [formSource, setFormSource] = useState("Salary");
  const [formDescription, setFormDescription] = useState("");
  const [formDate, setFormDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [formStatus, setFormStatus] = useState("Completed");
  const [formError, setFormError] = useState("");

  // Auth Form State
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Reset Password Form State
  const [resetUser, setResetUser] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  // Budget Edit Form
  const [formBudgetAmount, setFormBudgetAmount] = useState("");

  // -------------------------------------------------------------
  // Data Loading & Refresh
  // -------------------------------------------------------------
  const refreshAllData = async () => {
    try {
      await initDatabaseDefaults();
      const [c, exp, inc, sav, bud] = await Promise.all([
        getClient(),
        getExpenses(),
        getIncomes(),
        getSavings(),
        getBudgets(selectedMonth),
      ]);
      setClient(c);
      setExpensesList(exp || []);
      setIncomesList(inc || []);
      setSavingsList(sav || []);
      setBudgetsList(bud || []);
    } catch (err) {
      console.error("Dexie loading error:", err);
    }
  };
}

useEffect(() => {
  (async () => {
    await refreshAllData();
    setLoading(false);
  })();
}, [selectedMonth]);

// -------------------------------------------------------------
// Financial Metrics Calculations (SRS 2.2.8, 2.2.9, 2.2.11)
// -------------------------------------------------------------
const metrics = useMemo(() => {
  // Filter by selected month
  const currentExpenses = expensesList.filter((e) => !e.isDeleted && (e.date || "").startsWith(selectedMonth));
  const currentIncomes = incomesList.filter((i) => !i.isDeleted && (i.date || "").startsWith(selectedMonth));
  const currentSavings = savingsList.filter((s) => !s.isDeleted);

  // Sum completed items (completed items count toward financial totals as per UI notes)
  const totalCompletedExpenses = currentExpenses
    .filter((e) => e.status !== "Pending")
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const totalCompletedIncome = currentIncomes
    .filter((i) => i.status !== "Pending")
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const totalSavings = currentSavings.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  // SRS 2.2.9: Remaining Balance = Total Income - Total Expenses
  const netBalance = totalCompletedIncome - totalCompletedExpenses;

  // Total Planned Budget
  const totalPlannedBudget = budgetsList.reduce((sum, b) => sum + (Number(b.budget_amount) || 0), 0);
  const remainingBudget = Math.max(0, totalPlannedBudget - totalCompletedExpenses);
  const budgetPercentRemaining = totalPlannedBudget > 0 ? Math.round((remainingBudget / totalPlannedBudget) * 100) : 100;

  // Days Remaining in Month
  const now = new Date();
  const year = parseInt(selectedMonth.slice(0, 4), 10) || now.getFullYear();
  const month = parseInt(selectedMonth.slice(5, 7), 10) || now.getMonth() + 1;
  const totalDaysInMonth = new Date(year, month, 0).getDate();
  const currentDay = year === now.getFullYear() && month === now.getMonth() + 1 ? now.getDate() : totalDaysInMonth;
  const daysRemaining = Math.max(0, totalDaysInMonth - currentDay);


  // Average Daily Spending
  const dailySpend = currentDay > 0 ? totalCompletedExpenses / currentDay : 0;

  // Savings Target & Goal Progress (Default Target: ₱5,000)
  const savingsTarget = client?.monthlyTargetSavings || 5000;
  const savingsPercent = Math.min(100, Math.round((totalSavings / savingsTarget) * 100));
  const savingsToGo = Math.max(0, savingsTarget - totalSavings);

  // Category Breakdown
  const categorySpending = {};
  SRS_CATEGORIES.forEach((cat) => {
    categorySpending[cat.category_id] = 0;
  });
  currentExpenses.forEach((exp) => {
    const cat = exp.category_id || "others";
    categorySpending[cat] = (categorySpending[cat] || 0) + (Number(exp.amount) || 0);
  });

  // Notifications / Budget Warnings (SRS 2.2.8)
  const alerts = [];
  budgetsList.forEach((b) => {
    const spent = categorySpending[b.category_id] || 0;
    const limit = Number(b.budget_amount) || 0;
    const cat = SRS_CATEGORIES.find((c) => c.category_id === b.category_id) || { category_name: b.category_id };
    if (limit > 0 && spent >= limit) {
      alerts.push({
        type: "exceeded",
        title: `${cat.category_name} budget exceeded!`,
        message: `You spent ${formatCurrency(spent)} which is over your ${formatCurrency(limit)} limit.`,
      });
    } else if (limit > 0 && spent >= limit * 0.8) {
      alerts.push({
        type: "warning",
        title: `${cat.category_name} near limit`,
        message: `You have used ${Math.round((spent / limit) * 100)}% of your ${formatCurrency(limit)} budget.`,
      });
    }
  });

  return {
    totalIncome: totalCompletedIncome,
    totalExpenses: totalCompletedExpenses,
    netBalance,
    totalPlannedBudget,
    remainingBudget,
    budgetPercentRemaining,
    totalSavings,
    daysRemaining,
    dailySpend,
    currentDay,
    savingsTarget,
    savingsPercent,
    savingsToGo,
    categorySpending,
    alerts,
    currentExpenses,
    currentIncomes,
  };
}, [expensesList, incomesList, savingsList, budgetsList, selectedMonth, client]);


// -------------------------------------------------------------
// Handlers: Authentication (SRS 2.2.1 & Screenshots 6 & 7)
// -------------------------------------------------------------
const handleLogin = async (e) => {
  e?.preventDefault();
  setLoginError("");
  const res = await verifyClientLogin(loginUsername, loginPassword);
  if (res.success) {
    setClient(res.client);
    setIsLoggedIn(true);
    try {
      localStorage.setItem("pocketwise_active_user", JSON.stringify(res.client));
      localStorage.setItem("pocketwise_is_logged_in", "true");
    } catch (err) {
      console.error("Storage error:", err);
    }
  } else {
    setLoginError("Incorrect username or password.");
  }
};

const handleLogout = () => {
  try {
    localStorage.removeItem("pocketwise_active_user");
    localStorage.removeItem("pocketwise_is_logged_in");
  } catch (err) {
    console.error("Storage error:", err);
  }
  setClient(null);
  setIsLoggedIn(false);
  setAuthView("login");
};

// -------------------------------------------------------------
// Handlers: Add / Edit / Delete Transactions
// -------------------------------------------------------------
const openAddModal = (type) => {
  setAddModalType(type);
  setEditingItem(null);
  setFormAmount("");
  setFormName("");
  setFormCategory("food");
  setFormSource("Salary");
  setFormDescription("");
  setFormDate(new Date().toISOString().slice(0, 10));
  setFormStatus("Completed");
  setFormError("");
  setShowAddModal(true);
};

const openEditModal = (item, type) => {
  setAddModalType(type);
  setEditingItem(item);
  setFormAmount(String(item.amount || ""));
  setFormName(item.name || item.source || "");
  setFormCategory(item.category_id || "food");
  setFormSource(item.source || "Salary");
  setFormDescription(item.description || "");
  setFormDate(item.date ? item.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
  setFormStatus(item.status || "Completed");
  setFormError("");
  setShowAddModal(true);
};
const handleSaveTransaction = async (e) => {
  e?.preventDefault();
  setFormError("");

  const amountNum = parseFloat(formAmount);
  if (isNaN(amountNum) || amountNum <= 0) {
    setFormError("Please enter a valid amount greater than 0.");
    return;
  }


  const dateIso = new Date(formDate).toISOString();

  if (addModalType === "expense") {
    const catObj = SRS_CATEGORIES.find((c) => c.category_id === formCategory);
    const expenseName = formName.trim() || catObj?.category_name || "Expense";

    if (editingItem) {
      await updateExpense(editingItem.expense_id, {
        name: expenseName,
        amount: amountNum,
        category_id: formCategory,
        date: dateIso,
        description: formDescription.trim(),
        status: formStatus,
      });
    } else {
      await addExpense({
        name: expenseName,
        amount: amountNum,
        category_id: formCategory,
        date: dateIso,
        description: formDescription.trim(),
        status: formStatus,
      });
    }
  } else {
    const incomeName = formName.trim() || formSource;

    if (editingItem) {
      await updateIncome(editingItem.income_id, {
        source: incomeName,
        amount: amountNum,
        date: dateIso,
        description: formDescription.trim(),
        status: formStatus,
      });
    } else {
      await addIncome({
        source: incomeName,
        amount: amountNum,
        date: dateIso,
        description: formDescription.trim(),
        status: formStatus,
      });
    }
  }

  await refreshAllData();
  setShowAddModal(false);
};

<<<<<<< HEAD
const handleDeleteConfirm = async () => {
  if (!deletingItem) return;
  if (deletingItem.expense_id) {
    await deleteExpense(deletingItem.expense_id);
  } else if (deletingItem.income_id) {
    await deleteIncome(deletingItem.income_id);
  }
  setDeletingItem(null);
  await refreshAllData();
};
=======
    const handleLogout = () => {
        try {
            localStorage.removeItem("pocketwise_active_user");
            localStorage.removeItem("pocketwise_is_logged_in");
        } catch (err) {
            console.error("Storage error:", err);
        }
        setClient(null);
        setIsLoggedIn(false);
        setAuthView("login");
    };

    // -------------------------------------------------------------
    // Handlers: Add / Edit / Delete Transactions
    // -------------------------------------------------------------
    const openAddModal = (type) => {
        setAddModalType(type);
        setEditingItem(null);
        setFormAmount("");
        setFormName("");
        setFormCategory("food");
        setFormSource("Salary");
        setFormDescription("");
        setFormDate(new Date().toISOString().slice(0, 10));
        setFormStatus("Completed");
        setFormError("");
        setShowAddModal(true);
    };

    const openEditModal = (item, type) => {
        setAddModalType(type);
        setEditingItem(item);
        setFormAmount(String(item.amount || ""));
        setFormName(item.name || item.source || "");
        setFormCategory(item.category_id || "food");
        setFormSource(item.source || "Salary");
        setFormDescription(item.description || "");
        setFormDate(item.date ? item.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
        setFormStatus(item.status || "Completed");
        setFormError("");
        setShowAddModal(true);
    };

    const handleSaveTransaction = async (e) => {
        e?.preventDefault();
        setFormError("");

        const amountNum = parseFloat(formAmount);
        if (isNaN(amountNum) || amountNum <= 0) {
            setFormError("Please enter a valid amount greater than 0.");
            return;
        }

        const dateIso = new Date(formDate).toISOString();

        if (addModalType === "expense") {
            const catObj = SRS_CATEGORIES.find((c) => c.category_id === formCategory);
            const expenseName = formName.trim() || catObj?.category_name || "Expense";

            if (editingItem) {
                await updateExpense(editingItem.expense_id, {
                    name: expenseName,
                    amount: amountNum,
                    category_id: formCategory,
                    date: dateIso,
                    description: formDescription.trim(),
                    status: formStatus,
                });
            } else {
                await addExpense({
                    name: expenseName,
                    amount: amountNum,
                    category_id: formCategory,
                    date: dateIso,
                    description: formDescription.trim(),
                    status: formStatus,
                });
            }
        } else {
            const incomeName = formName.trim() || formSource;

            if (editingItem) {
                await updateIncome(editingItem.income_id, {
                    source: incomeName,
                    amount: amountNum,
                    date: dateIso,
                    description: formDescription.trim(),
                    status: formStatus,
                });
            } else {
                await addIncome({
                    source: incomeName,
                    amount: amountNum,
                    date: dateIso,
                    description: formDescription.trim(),
                    status: formStatus,
                });
            }
        }

        await refreshAllData();
        setShowAddModal(false);
    };

    const handleDeleteConfirm = async () => {
        if (!deletingItem) return;
        if (deletingItem.expense_id) {
            await deleteExpense(deletingItem.expense_id);
        } else if (deletingItem.income_id) {
            await deleteIncome(deletingItem.income_id);
        }
        setDeletingItem(null);
        await refreshAllData();
};

 // -------------------------------------------------------------
    // Handlers: Export CSV (SRS 4.1 & Image 8)
    // -------------------------------------------------------------
    const exportCSV = (type = "expense") => {
        const items = type === "income" ? metrics.currentIncomes : metrics.currentExpenses;
        let csv = type === "income" ? "Date,Source,Amount,Status,Description\n" : "Date,Expense Name,Category,Amount,Status,Description\n";

        items.forEach((item) => {
            const d = (item.date || "").slice(0, 10);
            const amt = item.amount || 0;
            const desc = `"${(item.description || "").replace(/"/g, '""')}"`;
            const stat = item.status || "Completed";
            if (type === "income") {
                csv += `${d},"${item.source || ""}",${amt},${stat},${desc}\n`;
            } else {
                const cat = SRS_CATEGORIES.find((c) => c.category_id === item.category_id)?.category_name || item.category_id;
                csv += `${d},"${item.name || ""}",${cat},${amt},${stat},${desc}\n`;
            }
        });

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `Pocketwise_${type}_${selectedMonth}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
<<<<<<< HEAD
>>>>>>> 7e016397723d732d06f1b7f0fde7f5a617d262c7
=======


     // -------------------------------------------------------------
    // Navigation Label helper
    // -------------------------------------------------------------
    const activeTabLabel = useMemo(() => {
        switch (activeTab) {
            case "home":
                return "Dashboard";
            case "income":
                return "Income";
            case "expenses":
                return "Expenses";
            case "reports":
                return "Reports";
            case "settings":
                return "Settings";
            default:
                return "Dashboard";
        }
    }, [activeTab]);
>>>>>>> 9bb6713 (feat(nav): add tab label helper)
