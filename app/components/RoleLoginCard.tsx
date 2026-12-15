"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Briefcase,
  Mail,
  Lock,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from "lucide-react";

export default function RoleLoginCard({ mode }: { mode: "admin" | "executive" }) {
  const router = useRouter();
  const isExecutive = mode === "executive";
  const [email, setEmail] = useState(
    isExecutive ? "saleivr@gmail.com" : "adminivr@gamil.com"
  );
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user && d.user.role === mode) {
          setCurrentUser(d.user);
        }
      })
      .catch(() => {});
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }

      if (mode === "admin" && data.user?.role !== "admin") {
        setError("This account is not an Admin. Please use the Sales Executive Login.");
        return;
      }

      if (mode === "executive" && data.user?.role !== "executive" && data.user?.role !== "admin") {
        setError("Invalid Sales Executive account.");
        return;
      }

      router.push(mode === "admin" ? "/admin" : "/executive");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Network error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black bg-grid-pattern flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-20 w-[600px] h-[300px] bg-blue-600/15 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md rounded-3xl border border-blue-900/60 bg-black/95 p-7 shadow-2xl shadow-blue-950/50 backdrop-blur-2xl relative z-10">
        <div className="flex items-center justify-between mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-blue-300/70 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to IVR Studio</span>
          </Link>

          <Link
            href={isExecutive ? "/admin/login" : "/executive/login"}
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            <span>{isExecutive ? "Admin Login" : "Sales Executive Login"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg ${
              isExecutive
                ? "bg-gradient-to-tr from-emerald-500 to-teal-400 shadow-emerald-600/30"
                : "bg-gradient-to-tr from-blue-600 to-sky-400 shadow-blue-600/30"
            }`}
          >
            {isExecutive ? (
              <Briefcase className="w-5 h-5 text-white" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-white" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">
              {isExecutive ? "Sales Executive Login" : "Admin Panel Login"}
            </h1>
            <p className="text-xs text-blue-300/70">
              {isExecutive
                ? "Sign in to view assigned leads, call customers, and update follow-ups."
                : "Sign in to manage contacts, AI outbound calling, and lead assignments."}
            </p>
          </div>
        </div>

        {currentUser && (
          <div className="mb-4 p-3 rounded-xl bg-blue-950/50 border border-blue-700/40 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="text-blue-200 font-semibold truncate">
                Signed in as {currentUser.name}
              </p>
              <p className="text-[10px] text-blue-300/70 truncate">{currentUser.email}</p>
            </div>
            <Link
              href={isExecutive ? "/executive" : "/admin"}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold shrink-0"
            >
              Open Panel
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-blue-300 mb-1">
              Mail ID
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isExecutive ? "saleivr@gmail.com" : "adminivr@gamil.com"}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-blue-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`mt-2 w-full py-2.5 px-4 rounded-xl text-white text-sm font-bold shadow-lg disabled:opacity-60 flex items-center justify-center gap-2 transition-all ${
              isExecutive
                ? "bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-emerald-950/60"
                : "bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 shadow-blue-950/60"
            }`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isExecutive ? "Login to Sales Executive Dashboard" : "Login to Admin Panel"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
