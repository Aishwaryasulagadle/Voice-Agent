"use client";

import React, { useEffect, useState, useCallback } from "react";
import { GitBranch, Zap, RefreshCw, CheckCircle2, UserCheck } from "lucide-react";
import { CallStatusBadge, DtmfBadge, LeadStatusBadge } from "@/app/components/StatusBadge";

export default function LeadAssignmentPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [executives, setExecutives] = useState<any[]>([]);
  const [autoAssignEnabled, setAutoAssignEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  const [serviceFilter, setServiceFilter] = useState("");
  const [execFilter, setExecFilter] = useState("");
  const [onlyInterested, setOnlyInterested] = useState(true);
  const [selectedMap, setSelectedMap] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("onlyInterested", String(onlyInterested));
      if (serviceFilter) params.set("service", serviceFilter);
      if (execFilter) params.set("executiveId", execFilter);

      const res = await fetch(`/api/admin/assignments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setLeads(data.leads || []);
        setExecutives(data.executives || []);
        setAutoAssignEnabled(Boolean(data.autoAssignEnabled));
      }
    } finally {
      setLoading(false);
    }
  }, [onlyInterested, serviceFilter, execFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleAutoAssignSetting = async () => {
    const next = !autoAssignEnabled;
    setAutoAssignEnabled(next);
    await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autoAssignEnabled: next }),
    });
    setNotice(`Automatic lead assignment ${next ? "enabled" : "disabled"}.`);
  };

  const handleAutoAssignAll = async () => {
    setNotice(null);
    const res = await fetch("/api/admin/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "auto_assign_all" }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Auto-assigned ${data.assignedCount} unassigned interested lead(s).`);
      loadData();
    }
  };

  const handleAssignLead = async (leadId: number, currentExecId?: number | null) => {
    const chosenId = Number(selectedMap[leadId] || currentExecId || "");
    if (!chosenId) return;

    setNotice(null);
    const res = await fetch("/api/admin/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, executiveId: chosenId }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Assigned lead to ${data.executiveName}.`);
      loadData();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <GitBranch className="w-6 h-6 text-blue-600" />
            <span>Lead Assignment</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Assign or reassign interested Press 1 / Press 2 leads manually or enable automatic round-robin assignment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={toggleAutoAssignSetting}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              autoAssignEnabled
                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                : "bg-slate-100 border-slate-300 text-slate-600"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Auto-Assign: {autoAssignEnabled ? "ON" : "OFF"}</span>
          </button>

          <button
            onClick={handleAutoAssignAll}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            Auto-Assign Unassigned
          </button>

          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Services</option>
            <option value="Website Development">Website Development (Press 1)</option>
            <option value="Mobile Application Development">Mobile Application Development (Press 2)</option>
          </select>

          <select
            value={execFilter}
            onChange={(e) => setExecFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Executives</option>
            <option value="unassigned">Unassigned Only</option>
            {executives.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} ({ex.executive_code})
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={onlyInterested}
              onChange={(e) => setOnlyInterested(e.target.checked)}
            />
            <span>Show Interested (Press 1 / 2) only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3.5">Lead ID</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Interested Service</th>
                <th className="p-3.5">AI Call Status</th>
                <th className="p-3.5">Lead Status</th>
                <th className="p-3.5">Assigned Executive</th>
                <th className="p-3.5">Assign / Reassign</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    {loading ? "Loading leads..." : "No matching leads available for assignment."}
                  </td>
                </tr>
              ) : (
                leads.map((l) => (
                  <tr key={l.lead_id} className="hover:bg-slate-50">
                    <td className="p-3.5 font-mono font-bold text-blue-700">{l.lead_code}</td>
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-900">{l.customer_name}</div>
                      <div className="font-mono text-[11px] text-slate-700">
                        {l.normalized_phone || l.customer_phone}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <DtmfBadge button={l.selected_button} service={l.interested_service} />
                    </td>
                    <td className="p-3.5">
                      <CallStatusBadge status={l.ai_call_status || "Pending"} />
                    </td>
                    <td className="p-3.5">
                      <LeadStatusBadge status={l.lead_status} />
                    </td>
                    <td className="p-3.5 text-slate-800">
                      {l.assigned_executive_name ? (
                        <span className="font-semibold text-emerald-700">
                          {l.assigned_executive_name} ({l.assigned_executive_code})
                        </span>
                      ) : (
                        <span className="text-amber-700">Unassigned</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedMap[l.lead_id] ?? String(l.assigned_executive_id || "")}
                          onChange={(e) =>
                            setSelectedMap((prev) => ({ ...prev, [l.lead_id]: e.target.value }))
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                        >
                          <option value="">Select Executive...</option>
                          {executives.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.name}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleAssignLead(l.lead_id, l.assigned_executive_id)}
                          disabled={!selectedMap[l.lead_id] && !l.assigned_executive_id}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{l.assigned_executive_id ? "Reassign" : "Assign"}</span>
                        </button>
                      </div>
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
