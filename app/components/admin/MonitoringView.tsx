"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Activity,
  Users,
  PhoneCall,
  CheckCircle2,
  PhoneOff,
  AlertOctagon,
  Globe,
  Smartphone,
  Search,
  RefreshCw,
  Radio,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { CallStatusBadge, DtmfBadge, formatDuration } from "@/app/components/StatusBadge";

export default function AiCallMonitoringPage() {
  const [stats, setStats] = useState<any>({
    totalCustomers: 0,
    totalCalls: 0,
    answeredCalls: 0,
    completedCalls: 0,
    failedCalls: 0,
    noAnswerCalls: 0,
    websiteInterested: 0,
    mobileAppInterested: 0,
  });
  const [calls, setCalls] = useState<any[]>([]);
  const [notReceived, setNotReceived] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<"all" | "not_received">("all");
  const [selectedNotReceivedIds, setSelectedNotReceivedIds] = useState<number[]>([]);
  const [retrying, setRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [liveRefresh, setLiveRefresh] = useState(true);

  // Filters
  const [q, setQ] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [status, setStatus] = useState("");
  const [service, setService] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const loadMonitoring = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (campaignId) params.set("campaignId", campaignId);
    if (status) params.set("status", status);
    if (service) params.set("service", service);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    try {
      const [res, nrRes] = await Promise.all([
        fetch(`/api/admin/monitoring?${params.toString()}`),
        fetch(`/api/admin/not-received?${params.toString()}`),
      ]);
      const data = await res.json();
      if (res.ok) {
        setStats(data.stats || {});
        setCalls(data.calls || []);
      }
      if (nrRes.ok) {
        const nrData = await nrRes.json();
        setNotReceived(nrData.notReceived || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, campaignId, status, service, dateFrom, dateTo]);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  useEffect(() => {
    fetch("/api/admin/campaigns")
      .then((r) => r.json())
      .then((d) => setCampaigns(d.campaigns || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!liveRefresh) return;
    const t = setInterval(loadMonitoring, 4000);
    return () => clearInterval(t);
  }, [liveRefresh, loadMonitoring]);

  const handleCallNotReceivedAgain = async () => {
    setRetrying(true);
    setRetryFeedback(null);
    try {
      const res = await fetch("/api/admin/not-received", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerIds: selectedNotReceivedIds.length > 0 ? selectedNotReceivedIds : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRetryFeedback({ type: "err", text: data.error || "Failed to start callback campaign" });
      } else {
        setRetryFeedback({
          type: "ok",
          text: `Callback campaign ${data.campaignCode} started for ${data.queuedCount} not-received customer number(s)!`,
        });
        setSelectedNotReceivedIds([]);
        loadMonitoring();
      }
    } finally {
      setRetrying(false);
    }
  };

  const toggleNotReceived = (id: number) => {
    setSelectedNotReceivedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const statCards = [
    { label: "Total Customers", value: stats.totalCustomers, icon: Users, color: "text-blue-400" },
    { label: "Total Calls", value: stats.totalCalls, icon: PhoneCall, color: "text-blue-600" },
    { label: "Answered Calls", value: stats.answeredCalls, icon: Radio, color: "text-cyan-600" },
    { label: "Completed Calls", value: stats.completedCalls, icon: CheckCircle2, color: "text-emerald-600" },
    { label: "Failed Calls", value: stats.failedCalls, icon: AlertOctagon, color: "text-red-600" },
    { label: "No Answer", value: stats.noAnswerCalls, icon: PhoneOff, color: "text-amber-600" },
    { label: "Website Interested (Press 1)", value: stats.websiteInterested, icon: Globe, color: "text-blue-700" },
    { label: "Mobile App Interested (Press 2)", value: stats.mobileAppInterested, icon: Smartphone, color: "text-purple-600" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-blue-600" />
            <span>AI Outbound Call Monitoring</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time Vapi AI outbound call telemetry, live status updates, and DTMF Press 1 / Press 2 tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setLiveRefresh((v) => !v)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all ${
              liveRefresh
                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                : "bg-blue-50 border-slate-200 text-blue-700"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${liveRefresh ? "bg-emerald-400 animate-ping" : "bg-slate-500"}`} />
            <span>{liveRefresh ? "Live Sync ON" : "Live Sync OFF"}</span>
          </button>

          <button
            onClick={loadMonitoring}
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
            title="Refresh now"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] text-slate-500 font-medium">{card.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{card.value ?? 0}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50 border border-slate-200">
                <Icon className={`w-5 h-5 ${card.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* View Switcher: All Calls vs Separate Not Received Numbers */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setViewMode("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              viewMode === "all"
                ? "bg-blue-600 text-white shadow"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All AI Calls ({calls.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("not_received")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all ${
              viewMode === "not_received"
                ? "bg-amber-600 text-white shadow"
                : "text-amber-700 hover:bg-amber-50"
            }`}
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>Not Received Numbers ({notReceived.length})</span>
          </button>
        </div>

        {viewMode === "not_received" && notReceived.length > 0 && (
          <button
            type="button"
            onClick={handleCallNotReceivedAgain}
            disabled={retrying}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
            <span>
              {selectedNotReceivedIds.length > 0
                ? `Call Selected Again (${selectedNotReceivedIds.length})`
                : `Call All Not Received Again (${notReceived.length})`}
            </span>
          </button>
        )}
      </div>

      {retryFeedback && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
            retryFeedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{retryFeedback.text}</span>
        </div>
      )}

      {/* Filters + Live Calling Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search customer, phone, Lead ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Campaigns</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.campaign_code} • {c.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Initiating">Initiating</option>
            <option value="Ringing">Ringing</option>
            <option value="Answered">Answered</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
            <option value="No Answer">No Answer</option>
          </select>

          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Services</option>
            <option value="Website Development">Website Development (1)</option>
            <option value="Mobile Application Development">Mobile App Dev (2)</option>
            <option value="No Response">No Response</option>
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-2 py-2 rounded-xl bg-white border border-slate-300 text-[11px] text-slate-800"
              title="From Date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-2 py-2 rounded-xl bg-white border border-slate-300 text-[11px] text-slate-800"
              title="To Date"
            />
          </div>
        </div>

        {viewMode === "not_received" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50 text-amber-800 uppercase text-[10px] tracking-wider border-b border-amber-200">
                <tr>
                  <th className="p-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={
                        notReceived.length > 0 &&
                        selectedNotReceivedIds.length === notReceived.length
                      }
                      onChange={() =>
                        setSelectedNotReceivedIds(
                          selectedNotReceivedIds.length === notReceived.length
                            ? []
                            : notReceived.map((r) => r.customer_id)
                        )
                      }
                    />
                  </th>
                  <th className="p-3.5">Lead ID</th>
                  <th className="p-3.5">Customer Name</th>
                  <th className="p-3.5">Phone Number</th>
                  <th className="p-3.5">Not Received Reason</th>
                  <th className="p-3.5">Attempts</th>
                  <th className="p-3.5">Last Attempt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {notReceived.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      No unanswered or failed customer numbers right now.
                    </td>
                  </tr>
                ) : (
                  notReceived.map((row) => (
                    <tr key={row.customer_id} className="hover:bg-amber-50/40">
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={selectedNotReceivedIds.includes(row.customer_id)}
                          onChange={() => toggleNotReceived(row.customer_id)}
                        />
                      </td>
                      <td className="p-3.5 font-mono font-bold text-blue-700">{row.lead_code}</td>
                      <td className="p-3.5 font-semibold text-slate-900">{row.customer_name}</td>
                      <td className="p-3.5 font-mono text-slate-800">
                        {row.normalized_phone || row.phone_number}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <CallStatusBadge status={row.call_status} />
                          {(row.last_error || row.ended_reason) && (
                            <span className="text-[11px] text-slate-500 truncate max-w-[180px]">
                              {row.last_error || row.ended_reason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-slate-700">
                        {row.attempt_count}
                      </td>
                      <td className="p-3.5 text-[11px] text-slate-500">
                        {row.last_call_at ? new Date(row.last_call_at).toLocaleString() : "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Customer Name</th>
                  <th className="p-3.5">Phone Number</th>
                  <th className="p-3.5">Pressed Button</th>
                  <th className="p-3.5">Interested Service</th>
                  <th className="p-3.5">Call Status</th>
                  <th className="p-3.5">Duration</th>
                  <th className="p-3.5">Campaign / Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {calls.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      {loading
                        ? "Loading live call telemetry..."
                        : "No outbound AI calls recorded yet. Start a campaign from Customer Contacts."}
                    </td>
                  </tr>
                ) : (
                  calls.map((row) => (
                    <tr key={row.call_record_id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-semibold text-slate-900">{row.customer_name}</td>
                      <td className="p-3.5 font-mono text-slate-800">{row.normalized_phone || row.phone_number}</td>
                      <td className="p-3.5 font-mono font-bold">
                        {row.selected_button ? (
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                            {row.selected_button}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <DtmfBadge button={row.selected_button} service={row.interested_service} />
                      </td>
                      <td className="p-3.5">
                        <CallStatusBadge status={row.call_status} />
                      </td>
                      <td className="p-3.5 font-mono text-slate-700">
                        {formatDuration(row.duration_seconds)}
                      </td>
                      <td className="p-3.5 text-[11px] text-slate-500">
                        <span className="font-mono text-blue-700">{row.lead_code}</span>
                        {row.campaign_code && <span> • {row.campaign_code}</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
