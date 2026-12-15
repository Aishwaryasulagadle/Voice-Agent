"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  History,
  Search,
  RefreshCw,
  Bot,
  PhoneCall,
  KeyRound,
  UserCheck,
  StickyNote,
  Volume2,
} from "lucide-react";
import { DtmfBadge, LeadStatusBadge, formatDuration } from "@/app/components/StatusBadge";

export default function CompleteCallHistoryPage() {
  const [histories, setHistories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      const res = await fetch(`/api/admin/history?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setHistories(data.histories || []);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const iconForType = (type: string) => {
    switch (type) {
      case "ai_call":
        return <Bot className="w-4 h-4 text-blue-600" />;
      case "customer_response":
        return <KeyRound className="w-4 h-4 text-purple-600" />;
      case "lead_assignment":
        return <UserCheck className="w-4 h-4 text-blue-400" />;
      case "executive_call":
        return <PhoneCall className="w-4 h-4 text-emerald-600" />;
      default:
        return <StickyNote className="w-4 h-4 text-amber-600" />;
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <History className="w-6 h-6 text-blue-600" />
            <span>Complete Call History</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Unified chronological audit trail per Customer & canonical Lead ID (AI Calls + DTMF + Assignments + Executive Calls + Notes).
          </p>
        </div>

        <button
          onClick={loadHistory}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search Lead ID (LEAD-001), customer, phone, service, executive..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white shadow-sm border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Customer / Lead Timelines */}
      <div className="flex flex-col gap-5">
        {histories.length === 0 ? (
          <div className="p-10 rounded-3xl border border-slate-200 bg-white shadow-sm text-center text-xs text-slate-400">
            {loading ? "Loading complete call history..." : "No customer lead histories found yet."}
          </div>
        ) : (
          histories.map((item) => (
            <div
              key={item.lead_id}
              className="rounded-3xl border border-slate-200 bg-white shadow-sm p-5 flex flex-col gap-4"
            >
              {/* Canonical Customer + Lead Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-mono font-bold text-xs">
                    {item.lead_code}
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900">{item.customer_name}</h2>
                  <span className="font-mono text-xs text-slate-700">
                    {item.normalized_phone || item.customer_phone}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <DtmfBadge button={item.selected_button} service={item.interested_service} />
                  <LeadStatusBadge status={item.lead_status} />
                  {item.assigned_executive_name && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Exec: {item.assigned_executive_name}
                    </span>
                  )}
                </div>
              </div>

              {/* Chronological Timeline */}
              {item.timeline.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Customer contact created. Awaiting first AI outbound call.
                </p>
              ) : (
                <div className="flex flex-col gap-3 pl-2 border-l-2 border-slate-200 ml-2">
                  {item.timeline.map((ev: any, idx: number) => (
                    <div key={ev.id} className="relative pl-5">
                      <span className="absolute -left-[13px] top-1 w-6 h-6 rounded-full bg-white border border-blue-200 flex items-center justify-center">
                        {iconForType(ev.type)}
                      </span>
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {idx + 1}. {ev.title}
                          </div>
                          <div className="text-[11px] text-slate-700 mt-0.5">{ev.subtitle}</div>
                          {ev.durationSeconds > 0 && (
                            <div className="text-[10px] font-mono text-blue-700 mt-0.5">
                              Duration: {formatDuration(ev.durationSeconds)}
                            </div>
                          )}
                          {ev.recordingUrl && (
                            <a
                              href={ev.recordingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-1"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>Listen to Call Recording</span>
                            </a>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
