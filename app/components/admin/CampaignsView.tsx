"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  PhoneOutgoing,
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Webhook,
} from "lucide-react";
import { CallStatusBadge, DtmfBadge, formatDuration } from "@/app/components/StatusBadge";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [vapiConfig, setVapiConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactFilter, setContactFilter] = useState<"all" | "not_received">("all");
  const [actionError, setActionError] = useState<string | null>(null);

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/campaigns");
      const data = await res.json();
      if (res.ok) {
        setCampaigns(data.campaigns || []);
        setVapiConfig(data.vapiConfig || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCampaignContacts = useCallback(async (id: number) => {
    const res = await fetch(`/api/admin/campaigns/${id}`);
    const data = await res.json();
    if (res.ok) {
      setContacts(data.contacts || []);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // Auto-poll & tick running campaigns every 4 seconds
  useEffect(() => {
    const running = campaigns.filter((c) => c.status === "Running");
    if (running.length === 0) return;

    const timer = setInterval(async () => {
      for (const c of running) {
        await fetch(`/api/admin/campaigns/${c.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "tick" }),
        }).catch(() => {});
      }
      loadCampaigns();
      if (expandedId) loadCampaignContacts(expandedId);
    }, 4000);

    return () => clearInterval(timer);
  }, [campaigns, expandedId, loadCampaigns, loadCampaignContacts]);

  const handleAction = async (id: number, action: string) => {
    setActionError(null);
    const res = await fetch(`/api/admin/campaigns/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || `Action ${action} failed`);
    }
    loadCampaigns();
    if (expandedId === id) loadCampaignContacts(id);
  };

  const toggleExpand = (id: number) => {
    if (expandedId === id) {
      setExpandedId(null);
      setContacts([]);
    } else {
      setExpandedId(id);
      loadCampaignContacts(id);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <PhoneOutgoing className="w-6 h-6 text-blue-600" />
            <span>AI Outbound Campaigns</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage Vapi AI outbound calling queues, concurrency limits, retries, and live webhook endpoints.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/contacts"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            + New Campaign from Contacts
          </Link>
          <button
            onClick={loadCampaigns}
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Integration Status Card */}
      {vapiConfig && (
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Webhook className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900">
                Reusing Vapi Assistant ID:{" "}
                <code className="text-blue-700">{vapiConfig.assistantId || "Not set"}</code> • Caller:{" "}
                <code className="text-blue-700">{vapiConfig.callerNumber}</code>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Webhook URL:{" "}
                <code className="text-slate-700">
                  {vapiConfig.webhookUrl || "Set NEXT_PUBLIC_APP_URL in .env.local"}
                </code>
              </p>
            </div>
          </div>

          {vapiConfig.readyForOutbound ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold self-start">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Vapi Outbound Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-300 font-semibold self-start">
              <AlertTriangle className="w-3.5 h-3.5" />
              Missing: {vapiConfig.missingVars?.join(", ")}
            </span>
          )}
        </div>
      )}

      {actionError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {actionError}
        </div>
      )}

      {/* Campaign List */}
      <div className="flex flex-col gap-4">
        {campaigns.length === 0 ? (
          <div className="p-10 rounded-3xl border border-slate-200 bg-white shadow-sm text-center text-xs text-slate-500">
            No outbound campaigns created yet. Go to{" "}
            <Link href="/admin/contacts" className="text-blue-600 underline">
              Customer Contacts
            </Link>{" "}
            to select customers and click <b>START AI CALLING</b>.
          </div>
        ) : (
          campaigns.map((c) => (
            <div
              key={c.id}
              className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden"
            >
              <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-xs font-mono font-bold text-blue-700">{c.campaign_code}</span>
                    <h2 className="text-base font-extrabold text-slate-900">{c.name}</h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        c.status === "Running"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300 animate-pulse"
                          : c.status === "Completed"
                          ? "bg-blue-50 text-blue-700 border-blue-300"
                          : "bg-amber-50 text-amber-700 border-amber-500/50"
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Concurrency: <b>{c.concurrency}</b> • Max Retries: <b>{c.max_retries}</b> • Caller:{" "}
                    <b>{c.caller_number}</b> • Total Contacts: <b>{c.total_contacts}</b>
                  </p>
                </div>

                {/* Live Mini Stats + Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[11px] text-slate-700">
                    Pending: <b>{c.pending_count}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-[11px] text-blue-800">
                    Active: <b>{Number(c.initiating_count) + Number(c.ringing_count) + Number(c.answered_count)}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[11px] text-emerald-700">
                    Completed: <b>{c.completed_count}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-[11px] text-amber-800 border border-amber-200">
                    Not Received: <b>{Number(c.failed_count || 0) + Number(c.no_answer_count || 0)}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[11px] text-slate-700">
                    Press 1: <b>{c.press_1_count}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-[11px] text-purple-800">
                    Press 2: <b>{c.press_2_count}</b>
                  </span>

                  {c.status === "Running" ? (
                    <button
                      onClick={() => handleAction(c.id, "pause")}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs font-bold text-amber-800 flex items-center gap-1"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleAction(c.id, "resume")}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-1"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume</span>
                    </button>
                  )}

                  {(Number(c.failed_count) > 0 || Number(c.no_answer_count) > 0) && (
                    <button
                      onClick={() => handleAction(c.id, "retry_failed")}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs font-bold text-amber-900 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Call Not Received Again</span>
                    </button>
                  )}

                  <button
                    onClick={() => toggleExpand(c.id)}
                    className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
                  >
                    {expandedId === c.id ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {expandedId === c.id && (
                <div className="border-t border-slate-200 overflow-x-auto bg-slate-50">
                  <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setContactFilter("all")}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                          contactFilter === "all"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        All Contacts ({contacts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactFilter("not_received")}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                          contactFilter === "not_received"
                            ? "bg-amber-600 text-white"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        Not Received Only (
                        {contacts.filter((x) => x.status === "No Answer" || x.status === "Failed").length})
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Not-received numbers are auto-retried after the last number ends (up to {c.max_retries} retry pass{Number(c.max_retries) === 1 ? "" : "es"}).
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-blue-700 text-[10px] uppercase">
                      <tr>
                        <th className="p-3">Lead ID</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Attempts</th>
                        <th className="p-3">DTMF Response</th>
                        <th className="p-3">Duration</th>
                        <th className="p-3">Error / Info</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {contacts
                        .filter((ct) =>
                          contactFilter === "not_received"
                            ? ct.status === "No Answer" || ct.status === "Failed"
                            : true
                        )
                        .map((ct) => (
                        <tr key={ct.id}>
                          <td className="p-3 font-mono text-blue-700">{ct.lead_code}</td>
                          <td className="p-3 font-semibold text-slate-900">{ct.customer_name}</td>
                          <td className="p-3 font-mono">{ct.normalized_phone}</td>
                          <td className="p-3">
                            <CallStatusBadge status={ct.status} />
                          </td>
                          <td className="p-3">{ct.attempt_count}</td>
                          <td className="p-3">
                            {ct.selected_button || ct.interested_service ? (
                              <DtmfBadge button={ct.selected_button} service={ct.interested_service} />
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="p-3">{formatDuration(ct.duration_seconds)}</td>
                          <td className="p-3 text-[11px] text-red-600 max-w-xs truncate">
                            {ct.last_error || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
