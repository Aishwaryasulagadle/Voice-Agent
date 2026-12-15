"use client";

import React, { useEffect, useState, useCallback } from "react";
import { UserCog, UserPlus, CheckCircle2, AlertTriangle, Loader2, RefreshCw } from "lucide-react";

export default function SalesExecutivesPage() {
  const [executives, setExecutives] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [autoAssignEnabled, setAutoAssignEnabled] = useState(true);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadExecutives = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/executives");
      const data = await res.json();
      if (res.ok) setExecutives(data.executives || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExecutives();
  }, [loadExecutives]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/executives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password, autoAssignEnabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to create executive" });
      } else {
        setFeedback({
          type: "ok",
          text: `Created Sales Executive ${data.executive.name} (${data.executive.executive_code}). They can now log in at /login.`,
        });
        setName("");
        setEmail("");
        setPhone("");
        setPassword("");
        loadExecutives();
      }
    } finally {
      setCreating(false);
    }
  };

  const toggleFlag = async (id: number, field: "isActive" | "autoAssignEnabled", value: boolean) => {
    await fetch("/api/admin/executives", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, [field]: value }),
    });
    loadExecutives();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <UserCog className="w-6 h-6 text-blue-600" />
            <span>Sales Executive Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create individual Sales Executive logins and configure their real bridging phone numbers for CALL NOW.
          </p>
        </div>

        <button
          onClick={loadExecutives}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-300 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Create Executive Form */}
      <form
        onSubmit={handleCreate}
        className="p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserPlus className="w-4 h-4 text-blue-600" />
          <span>Add New Sales Executive</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Full Name (e.g. XYZ) *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
          <input
            type="email"
            required
            placeholder="Login Email *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
          <input
            type="text"
            required
            placeholder="Real Phone for CALL NOW (+91...) *"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Login Password (min 6 chars) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAssignEnabled}
              onChange={(e) => setAutoAssignEnabled(e.target.checked)}
            />
            <span>Include in automatic round-robin lead assignment</span>
          </label>

          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Create Executive Account</span>
          </button>
        </div>
      </form>

      {/* Executives Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3.5">Code</th>
                <th className="p-3.5">Executive Name</th>
                <th className="p-3.5">Login Email</th>
                <th className="p-3.5">Bridging Phone</th>
                <th className="p-3.5">Assigned Leads</th>
                <th className="p-3.5">Converted</th>
                <th className="p-3.5">Calls Made</th>
                <th className="p-3.5">Auto-Assign</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {executives.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    {loading ? "Loading sales executives..." : "No sales executives created yet."}
                  </td>
                </tr>
              ) : (
                executives.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="p-3.5 font-mono font-bold text-blue-700">{ex.executive_code}</td>
                    <td className="p-3.5 font-semibold text-slate-900">{ex.name}</td>
                    <td className="p-3.5 text-slate-700">{ex.email}</td>
                    <td className="p-3.5 font-mono text-slate-800">{ex.normalized_phone}</td>
                    <td className="p-3.5 font-bold text-slate-900">{ex.assigned_leads_count}</td>
                    <td className="p-3.5 font-bold text-emerald-600">{ex.converted_leads_count}</td>
                    <td className="p-3.5 font-bold text-blue-700">{ex.executive_calls_count}</td>
                    <td className="p-3.5">
                      <button
                        onClick={() => toggleFlag(ex.id, "autoAssignEnabled", !ex.auto_assign_enabled)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          ex.auto_assign_enabled
                            ? "bg-blue-50 text-slate-700 border-blue-300"
                            : "bg-slate-100 text-slate-500 border-slate-300"
                        }`}
                      >
                        {ex.auto_assign_enabled ? "Auto ON" : "Auto OFF"}
                      </button>
                    </td>
                    <td className="p-3.5">
                      <button
                        onClick={() => toggleFlag(ex.id, "isActive", !ex.is_active)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          ex.is_active
                            ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {ex.is_active ? "Active" : "Disabled"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
