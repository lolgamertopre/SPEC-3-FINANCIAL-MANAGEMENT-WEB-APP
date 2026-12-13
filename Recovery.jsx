import { useEffect, useMemo, useState } from "react";
import { getAllClients, recoverClientPassword } from "./db.js";

export default function Recovery({ activeClient, onBack, onRecovered }) {
    const ADMIN_PASSWORD = "093027";
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [adminPassword, setAdminPassword] = useState("");
    const [accounts, setAccounts] = useState([]);
    const [selectedClientId, setSelectedClientId] = useState(activeClient?.client_id || "");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const loadAccounts = async () => {
        setIsLoading(true);
        try {
            const clients = await getAllClients();
            setAccounts(clients);
            if (!selectedClientId && clients.length > 0) {
                setSelectedClientId(clients[0].client_id);
            }
        } catch (err) {
            console.error("Failed to load accounts:", err);
            setError("Unable to load registered accounts.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isUnlocked) loadAccounts();
    }, [isUnlocked]);

    const handleUnlock = (event) => {
        event.preventDefault();
        setError("");
        if (adminPassword !== ADMIN_PASSWORD) {
            setError("Incorrect administrator password.");
            return;
        }
        setIsUnlocked(true);
        setAdminPassword("");
    };

    const selectedAccount = useMemo(
        () => accounts.find((account) => account.client_id === selectedClientId),
        [accounts, selectedClientId]
    );

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!selectedClientId) {
            setError("Please select an account.");
            return;
        }
        if (newPassword.length < 4) {
            setError("New password must be at least 4 characters long.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setIsSubmitting(true);
        try {
            const result = await recoverClientPassword(selectedClientId, newPassword);
            if (!result.success) {
                setError(result.message);
                return;
            }

            setSuccess(`Password recovered for ${result.client.username}.`);
            setNewPassword("");
            setConfirmPassword("");
            onRecovered?.(result.client);
        } catch (err) {
            console.error("Password recovery failed:", err);
            setError("An error occurred while recovering the password.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isUnlocked) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <form
                    onSubmit={handleUnlock}
                    className="w-full max-w-sm bg-white rounded-3xl p-6 border border-slate-100 shadow-xs space-y-4"
                >
                    <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl">
                            🔐
                        </div>
                        <h1 className="text-xl font-black text-slate-900 mt-3">Administrator Access</h1>
                        <p className="text-xs text-slate-400 mt-1">Enter the recovery administrator password.</p>
                    </div>

                    {error && (
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-semibold">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Administrator Password</label>
                        <input
                            type="password"
                            value={adminPassword}
                            onChange={(event) => setAdminPassword(event.target.value)}
                            placeholder="Enter admin password"
                            className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            autoComplete="off"
                            required
                            autoFocus
                        />
                    </div>

                    <button
                        type="submit"
                        className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#4F46E5] text-white font-bold text-xs shadow-md shadow-indigo-500/25 active:scale-98 transition"
                    >
                        Unlock Recovery
                    </button>
                    <button
                        type="button"
                        onClick={onBack}
                        className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition"
                    >
                        Back to Settings
                    </button>
                </form>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-start justify-between">
                <div>
                    <div className="text-[11px] font-extrabold text-[#6366F1] tracking-wider uppercase">ACCOUNT RECOVERY</div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">Recovery</h1>
                    <p className="text-xs text-slate-400 mt-0.5">View accounts and reset a selected password.</p>
                </div>
                <button
                    type="button"
                    onClick={onBack}
                    className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 transition"
                >
                    Back
                </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
                    <div className="text-[10px] font-extrabold text-slate-400 uppercase">Created Accounts</div>
                    <div className="text-2xl font-black text-slate-900 mt-1">{accounts.length}</div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
                    <div className="text-[10px] font-extrabold text-slate-400 uppercase">Selected Account</div>
                    <div className="text-sm font-black text-slate-900 mt-2 truncate">
                        {selectedAccount?.username || "None"}
                    </div>
                </div>
            </div>

            {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-2xl text-xs font-semibold">
                    {error}
                </div>
            )}
            {success && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl text-xs font-semibold">
                    {success}
                </div>
            )}

            <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)] gap-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
                <div className="text-xs font-extrabold text-slate-900 mb-3">Registered Accounts</div>

                {isLoading ? (
                    <div className="py-6 text-center text-xs text-slate-400">Loading accounts...</div>
                ) : accounts.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">No registered accounts found.</div>
                ) : (
                    <div className="space-y-2">
                        {accounts.map((account) => {
                            const isSelected = account.client_id === selectedClientId;
                            return (
                                <button
                                    type="button"
                                    key={account.client_id}
                                    onClick={() => {
                                        setSelectedClientId(account.client_id);
                                        setError("");
                                        setSuccess("");
                                    }}
                                    className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition ${
                                        isSelected
                                            ? "bg-indigo-50 border-indigo-200"
                                            : "bg-slate-50 border-slate-100 hover:border-slate-200"
                                    }`}
                                >
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm ${
                                        isSelected ? "bg-indigo-600 text-white" : "bg-white text-slate-500 border border-slate-100"
                                    }`}>
                                        {(account.name || account.username || "U").charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-extrabold text-slate-900 truncate">{account.name || "Unnamed Account"}</div>
                                        <div className="text-[11px] text-slate-400 truncate">
                                            @{account.username || "unknown"}
                                            {account.email ? ` · ${account.email}` : ""}
                                        </div>
                                    </div>
                                    {isSelected && (
                                        <span className="text-indigo-600 font-black text-xs">✓</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-3">
                <div>
                    <div className="text-xs font-extrabold text-slate-900">Reset Selected Password</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">Create a new password for the account selected above.</p>
                </div>

                <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">New Password</label>
                    <input
                        type={showPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="Minimum 4 characters"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        required
                    />
                </div>

                <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Confirm Password</label>
                    <input
                        type={showPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        required
                    />
                </div>

                <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="text-[11px] font-bold text-indigo-600"
                >
                    {showPassword ? "Hide passwords" : "Show passwords"}
                </button>

                <button
                    type="submit"
                    disabled={isSubmitting || !selectedClientId}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#4F46E5] text-white font-bold text-xs shadow-md shadow-indigo-500/25 active:scale-98 transition disabled:opacity-60"
                >
                    {isSubmitting ? "Recovering..." : "Recover Account"}
                </button>
            </form>
            </div>
        </div>
    );
}
