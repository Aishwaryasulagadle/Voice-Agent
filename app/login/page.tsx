"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, User, Phone, ShieldCheck, ArrowLeft, Loader2, Briefcase } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [selectedRole, setSelectedRole] = useState<"admin" | "executive">("admin");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("role") === "executive") {
        setSelectedRole("executive");
      }
    }
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          router.replace(data.user.role === "admin" ? "/admin" : "/executive");
          return;
        }
        setNeedsAdminSetup(Boolean(data.needsAdminSetup));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = needsAdminSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsAdminSetup
        ? { name, phone, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        setSubmitting(false);
        return;
      }

      if (data.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/executive");
      }
    } catch (err: any) {
      setError(err?.message || "Network error");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-blue-200 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Loading portal...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black bg-grid-pattern flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-20 w-[600px] h-[300px] bg-blue-600/15 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md rounded-3xl border border-blue-900/60 bg-black/90 p-7 shadow-2xl shadow-blue-950/50 backdrop-blur-2xl relative z-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-blue-300/70 hover:text-white mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to IVR Voice Studio</span>
        </Link>

        {!needsAdminSetup && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-blue-950/40 border border-blue-900/60 mb-5">
            <button
              type="button"
              onClick={() => setSelectedRole("admin")}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                selectedRole === "admin"
                  ? "bg-blue-600 text-white shadow"
                  : "text-blue-200/70 hover:text-white"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Login</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole("executive")}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                selectedRole === "executive"
                  ? "bg-emerald-600 text-white shadow"
                  : "text-blue-200/70 hover:text-white"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Sales Executive</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-3 mb-6">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg ${
            selectedRole === "executive" && !needsAdminSetup
              ? "bg-gradient-to-tr from-emerald-500 to-teal-400 shadow-emerald-600/30"
              : "bg-gradient-to-tr from-blue-600 to-sky-400 shadow-blue-600/30"
          }`}>
            {selectedRole === "executive" && !needsAdminSetup ? (
              <Briefcase className="w-5 h-5 text-white" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-white" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">
              {needsAdminSetup
                ? "First-Time Admin Setup"
                : selectedRole === "executive"
                ? "Sales Executive Sign In"
                : "Admin Portal Sign In"}
            </h1>
            <p className="text-xs text-blue-300/70">
              {needsAdminSetup
                ? "Create your Admin account to manage AI Outbound & Sales."
                : selectedRole === "executive"
                ? "Sign in to view your assigned leads and call customers."
                : "Sign in to manage contacts, AI campaigns, and leads."}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {needsAdminSetup && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-blue-300 mb-1">
                  Admin Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aishwarya"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-blue-300 mb-1">
                  Admin / Company Phone
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+9198XXXXXXXX"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-blue-300 mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-blue-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-white text-sm font-bold shadow-lg shadow-blue-950/60 disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {needsAdminSetup
                ? "Create Admin & Enter Dashboard"
                : selectedRole === "executive"
                ? "Sign In to Sales Executive Dashboard"
                : "Sign In to Admin Dashboard"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
