"use client";

import React, { useEffect, useState, useCallback } from "react";
import { MessageSquare, Search, RefreshCw, Volume2 } from "lucide-react";
import { CallStatusBadge, DtmfBadge, LeadStatusBadge, formatDuration } from "@/app/components/StatusBadge";

export default function CustomerResponsesPage() {
  const [responses, setResponses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [button, setButton] = useState("");
  const [service, setService] = useState("");
  const [q, setQ] = useState("");

  const loadResponses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (button) params.set("button", button);
      if (service) params.set("service", service);
      if (q) params.set("q", q);

      const res = await fetch(`/api/admin/responses?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setResponses(data.responses || []);
    } finally {
      setLoading(false);
    }
  }, [button, service, q]);

  useEffect(() => {
    loadResponses();
  }, [loadResponses]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-blue-600" />
            <span>Customer Responses (DTMF)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Verified keypad selections (Press 1 = Website Development, Press 2 = Mobile Application Development) linked to each Customer & Lead ID.
          </p>
        </div>

        <button
          onClick={loadResponses}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search customer, Lead ID, Vapi Call ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={button}
            onChange={(e) => setButton(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Keypad Inputs</option>
            <option value="1">Press 1</option>
            <option value="2">Press 2</option>
            <option value="none">No Response</option>
          </select>

          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
          >
            <option value="">All Services</option>
            <option value="Website Development">Website Development</option>
            <option value="Mobile Application Development">Mobile Application Development</option>
            <option value="No Response">No Response</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3.5">Lead / Cust ID</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Pressed Button & Service</th>
                <th className="p-3.5">Call Status</th>
                <th className="p-3.5">Duration</th>
                <th className="p-3.5">Lead Status & Exec</th>
                <th className="p-3.5">Vapi Call / Recording</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {responses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    {loading ? "Loading customer responses..." : "No customer responses captured yet."}
                  </td>
                </tr>
              ) : (
                responses.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-3.5 font-mono">
                      <div className="text-blue-700 font-bold">{r.lead_code}</div>
                      <div className="text-[10px] text-slate-400">CUST-{r.customer_id}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-900">{r.customer_name}</div>
                      <div className="font-mono text-[11px] text-slate-700">{r.phone_number}</div>
                    </td>
                    <td className="p-3.5">
                      <DtmfBadge button={r.selected_button} service={r.interested_service} />
                    </td>
                    <td className="p-3.5">
                      <CallStatusBadge status={r.call_status} />
                    </td>
                    <td className="p-3.5 font-mono text-slate-700">
                      {formatDuration(r.call_duration)}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-col gap-1 items-start">
                        <LeadStatusBadge status={r.lead_status} />
                        <span className="text-[11px] text-slate-600">
                          {r.assigned_executive_name || "Unassigned"}
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <div className="text-[10px] font-mono text-slate-500 truncate max-w-[140px]">
                        {r.vapi_call_id}
                      </div>
                      {r.recording_url ? (
                        <a
                          href={r.recording_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-1"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Play Recording</span>
                        </a>
                      ) : (
                        <span className="text-[10px] text-slate-400">No recording</span>
                      )}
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
