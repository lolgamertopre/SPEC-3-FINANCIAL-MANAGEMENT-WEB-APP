import { useState } from "react";
import { registerClient } from "./db.js";

export default function Register({ onBackToLogin, onRegisterSuccess }) {
    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [monthlySavingsGoal, setMonthlySavingsGoal] = useState("");
    const [monthlyBudget, setMonthlyBudget] = useState("");
    const [monthlyBudgetFocused, setMonthlyBudgetFocused] = useState(false);
    const [applyMonthlyBudget, setApplyMonthlyBudget] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setError("");
        setSuccessMessage("");

        const trimmedName = name.trim();
        const trimmedUser = username.trim();
        const trimmedEmail = email.trim();

        if (!trimmedUser) {
            setError("Please enter a username.");
            return;
        }

        if (trimmedUser.length < 3) {
            setError("Username must be at least 3 characters long.");
            return;
        }

        if (!password) {
            setError("Please enter a password.");
            return;
        }

        if (password.length < 4) {
            setError("Password must be at least 4 characters long.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await registerClient({
                name: trimmedName || trimmedUser,
                username: trimmedUser,
                email: trimmedEmail,
                password,
                monthlyTargetSavings: Number(monthlySavingsGoal) || 0,
                monthlyBudget: applyMonthlyBudget ? Number(monthlyBudget) || 0 : 0,
            });

            if (res.success) {
                setSuccessMessage("Account created successfully! Redirecting...");
                setTimeout(() => {
                    if (onRegisterSuccess) {
                        onRegisterSuccess(res.client);
                    } else if (onBackToLogin) {
                        onBackToLogin();
                    }
                }, 1200);
            } else {
                setError(res.message || "Registration failed. Please try again.");
            }
        } catch (err) {
            console.error("Registration error:", err);
            setError("An error occurred during registration. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F6F8FC] flex flex-col items-center justify-center p-4 selection:bg-indigo-500 selection:text-white">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-100">
                {/* Back button */}
                <button
                    type="button"
                    onClick={onBackToLogin}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mb-3 transition"
                >
                    ← Back to Login
                </button>

                {/* Header with App Wallet Icon */}
                <div className="flex flex-col items-center text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-4">
                        <svg className="w-7 h-7 fill-current" viewBox="0 0 24 24">
                            <path d="M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Create account</h2>
                    <p className="text-xs text-slate-400 mt-1">Sign up for your Pocketwise account</p>
                </div>

                {/* Error Banner */}
                {error && (
                    <div className="mt-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-semibold">
                        {error}
                    </div>
                )}

                {/* Success Banner */}
                {successMessage && (
                    <div className="mt-4 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold">
                        {successMessage}
                    </div>
                )}

                {/* Registration Form */}
                <form onSubmit={handleSubmit} autoComplete="off" className="mt-5 space-y-3">
                    {/* Full Name */}
                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
                        <input
                            type="text"
                            placeholder="e.g. John Louie Canillas"
                            autoComplete="off"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>

                    {/* Username */}
                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                            Username <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            placeholder="Choose a username"
                            autoComplete="off"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            required
                        />
                    </div>

                    {/* Email */}
                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                            Email address <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="email"
                            placeholder="Enter your email address"
                            autoComplete="off"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            required
                        />
                    </div>

                    {/* Password */}
                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                            Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="Create a password (min. 4 chars)"
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                                tabIndex={-1}
                            >
                                {showPassword ? "🙈" : "👁️"}
                            </button>
                        </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                            Confirm Password <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Re-enter password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="text-xs font-bold text-slate-700 block mb-1">Savings Goal</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="e.g. 5000"
                                autoComplete="off"
                                value={monthlySavingsGoal}
                                onChange={(e) => setMonthlySavingsGoal(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-700 block mb-1">Monthly Budget</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="e.g. 10000"
                                autoComplete="off"
                                readOnly={!monthlyBudgetFocused}
                                onFocus={() => setMonthlyBudgetFocused(true)}
                                value={monthlyBudget}
                                onChange={(e) => setMonthlyBudget(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <p className="text-[10px] text-slate-400 mt-1">Example only. Limits start at ₱0 unless you opt in below.</p>
                            <label className="mt-2 flex items-start gap-2 text-[10px] leading-4 text-slate-500">
                                <input
                                    type="checkbox"
                                    checked={applyMonthlyBudget}
                                    onChange={(e) => setApplyMonthlyBudget(e.target.checked)}
                                    className="mt-0.5 accent-indigo-600"
                                />
                                Apply this amount across categories at signup
                            </label>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#4F46E5] text-white font-bold text-xs shadow-md shadow-indigo-500/25 active:scale-98 transition mt-2 disabled:opacity-60"
                    >
                        {isSubmitting ? "Creating account..." : "Register"}
                    </button>

                    {/* Link back to Login */}
                    <p className="text-center text-xs text-slate-400 mt-3 pt-1">
                        Already have an account?{" "}
                        <button
                            type="button"
                            onClick={onBackToLogin}
                            className="text-indigo-600 font-semibold hover:underline"
                        >
                            Login here
                        </button>
                    </p>
                </form>
            </div>
        </div>
    );
}
