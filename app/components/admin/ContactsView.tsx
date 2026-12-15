"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Upload,
  UserPlus,
  Search,
  PhoneOutgoing,
  Trash2,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { CallStatusBadge, DtmfBadge } from "@/app/components/StatusBadge";

export default function CustomerContactsPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Search & Filters
  const [q, setQ] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Manual Add
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [consentVerified, setConsentVerified] = useState(true);
  const [adding, setAdding] = useState(false);

  // CSV / Excel Upload
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState<any>(null);

  // Start AI Calling modal/panel
  const [campaignName, setCampaignName] = useState("");
  const [concurrency, setConcurrency] = useState(2);
  const [maxRetries, setMaxRetries] = useState(2);
  const [retryDelaySeconds, setRetryDelaySeconds] = useState(60);
  const [autoAssignLeads, setAutoAssignLeads] = useState(true);
  const [startingCalls, setStartingCalls] = useState(false);

  const [vapiStatus, setVapiStatus] = useState<any>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (sourceFilter) params.set("source", sourceFilter);
      if (serviceFilter) params.set("service", serviceFilter);
      if (statusFilter) params.set("callStatus", statusFilter);

      const res = await fetch(`/api/admin/customers?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setCustomers(data.customers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, sourceFilter, serviceFilter, statusFilter]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    fetch("/api/admin/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.vapi) setVapiStatus(data.vapi);
        if (data.settings) {
          setConcurrency(data.settings.defaultConcurrency || 2);
          setMaxRetries(data.settings.defaultMaxRetries ?? 2);
          setRetryDelaySeconds(data.settings.defaultRetryDelaySeconds || 60);
          setAutoAssignLeads(Boolean(data.settings.autoAssignEnabled));
        }
      })
      .catch(() => {});
  }, []);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setAdding(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, company, consentVerified }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to add customer" });
      } else {
        setFeedback({
          type: "ok",
          text: `Added ${data.customer.name} (${data.customer.normalized_phone}) with Lead ID ${data.lead.lead_code}.`,
        });
        setName("");
        setPhone("");
        setEmail("");
        setCompany("");
        loadCustomers();
      }
    } finally {
      setAdding(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setUploadReport(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("consentVerified", String(consentVerified));

      const res = await fetch("/api/admin/customers/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Upload failed" });
      } else {
        setUploadReport(data);
        setFeedback({
          type: "ok",
          text: `Processed ${data.totalRows} rows: ${data.insertedCount} added, ${data.duplicateCount} duplicates skipped, ${data.invalidCount} invalid.`,
        });
        loadCustomers();
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const downloadSampleCsv = () => {
    const csv =
      "name,phone,email,company\nRahul Sharma,+919800000001,rahul@example.com,Apex Web\nAmit Verma,+919700000002,amit@example.com,Nova Apps\nPriya Nair,9900000003,priya@example.com,BlueSky\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_customers_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === customers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(customers.map((c) => c.id));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/admin/customers", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds }),
    });
    if (res.ok) {
      setSelectedIds([]);
      loadCustomers();
    }
  };

  const handleStartAiCalling = async () => {
    if (selectedIds.length === 0) {
      setFeedback({ type: "err", text: "Select at least one customer to start AI calling." });
      return;
    }
    setFeedback(null);
    setStartingCalls(true);
    try {
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: campaignName,
          customerIds: selectedIds,
          concurrency,
          maxRetries,
          retryDelaySeconds,
          autoAssignLeads,
          startImmediately: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to start AI calling" });
      } else {
        setFeedback({
          type: "ok",
          text: `Campaign ${data.campaign.campaign_code} started! Dispatched ${data.dispatchSummary?.dispatched || 0} calls via Vapi Assistant.`,
        });
        setSelectedIds([]);
        router.push("/admin/monitoring");
      }
    } finally {
      setStartingCalls(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-600" />
            <span>Customer Contact Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload CSV/Excel contacts, add customers manually, prevent duplicates, and launch Vapi AI outbound calling.
          </p>
        </div>

        <button
          onClick={downloadSampleCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-blue-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-all self-start"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" />
          <span>Download CSV Template</span>
        </button>
      </div>

      {/* Vapi Outbound Config Warning if missing env vars */}
      {vapiStatus && !vapiStatus.readyForOutbound && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Vapi Outbound Calling Credentials Needed in .env.local</p>
            <p className="text-amber-800 mt-1">
              Existing Vapi Assistant ID (<code>{vapiStatus.assistantId || "missing"}</code>) is reused. To place real PSTN outbound calls via Vapi, configure:{" "}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-amber-700">
                {vapiStatus.missingVars.join(", ")}
              </code>
              {!vapiStatus.webhookUrl && (
                <>
                  {" "}and <code className="px-1.5 py-0.5 rounded bg-slate-100 text-amber-700">NEXT_PUBLIC_APP_URL</code> for live DTMF webhooks.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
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

      {/* Manual Add + CSV/Excel Upload Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Manual Entry */}
        <form
          onSubmit={handleManualAdd}
          className="p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-3.5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserPlus className="w-4 h-4 text-blue-600" />
            <span>Add Customer Manually</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Customer Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
            <input
              type="text"
              required
              placeholder="Phone Number (e.g. +9198XXXXXXXX) *"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
            <input
              type="text"
              placeholder="Company (optional)"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentVerified}
              onChange={(e) => setConsentVerified(e.target.checked)}
              className="rounded border-blue-700 bg-white"
            />
            <span>Calling consent verified & compliant with telecom regulations</span>
          </label>

          <button
            type="submit"
            disabled={adding}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
          >
            {adding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Customer Contact</span>
          </button>
        </form>

        {/* Bulk CSV / Excel Upload */}
        <div className="p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col justify-between gap-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-1">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Bulk Upload CSV / Excel (.csv, .xlsx, .xls)</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Columns supported: <code>name</code>, <code>phone</code>, <code>email</code>, <code>company</code>. Duplicate phone numbers are automatically blocked.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-sky-400/70 bg-slate-50 cursor-pointer transition-all text-center">
            {uploading ? (
              <Loader2 className="w-7 h-7 text-blue-600 animate-spin mb-2" />
            ) : (
              <Upload className="w-7 h-7 text-blue-600 mb-2" />
            )}
            <span className="text-xs font-bold text-slate-900">
              {uploading ? "Parsing & importing into Neon DB..." : "Click to choose CSV or Excel file"}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              Supports UTF-8 CSV, XLSX, and XLS workbooks
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>

          {uploadReport && (
            <div className="p-3 rounded-xl bg-slate-50 border border-blue-200 text-[11px] text-slate-800 flex flex-wrap gap-3">
              <span>Total: <b>{uploadReport.totalRows}</b></span>
              <span className="text-emerald-600">Inserted: <b>{uploadReport.insertedCount}</b></span>
              <span className="text-amber-600">Duplicates Skipped: <b>{uploadReport.duplicateCount}</b></span>
              <span className="text-red-600">Invalid: <b>{uploadReport.invalidCount}</b></span>
            </div>
          )}
        </div>
      </div>

      {/* START AI CALLING Campaign Bar */}
      <div className="p-5 rounded-3xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50 shadow-xl shadow-slate-200/60 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <PhoneOutgoing className="w-4 h-4 text-blue-600" />
              <span>AI Outbound Campaign Launcher</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-300 text-blue-800">
                {selectedIds.length} Selected
              </span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Calls selected customers via your existing Vapi Assistant ({vapiStatus?.assistantId || "from env"}) from {vapiStatus?.callerNumber || "09513886363"} and captures Press 1 / Press 2 DTMF responses.
            </p>
          </div>

          <button
            onClick={handleStartAiCalling}
            disabled={startingCalls || selectedIds.length === 0}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-extrabold text-xs tracking-wide uppercase shadow-lg shadow-emerald-200/60 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all shrink-0"
          >
            {startingCalls ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PhoneOutgoing className="w-4 h-4" />
            )}
            <span>START AI CALLING</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-200">
          <input
            type="text"
            placeholder="Campaign Name (optional)"
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
          />
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs">
            <span className="text-slate-500 whitespace-nowrap">Concurrency:</span>
            <input
              type="number"
              min={1}
              max={20}
              value={concurrency}
              onChange={(e) => setConcurrency(Number(e.target.value))}
              className="w-full bg-transparent text-slate-900 font-bold focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs">
            <span className="text-slate-500 whitespace-nowrap">Max Retries:</span>
            <input
              type="number"
              min={0}
              max={5}
              value={maxRetries}
              onChange={(e) => setMaxRetries(Number(e.target.value))}
              className="w-full bg-transparent text-slate-900 font-bold focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs">
            <span className="text-slate-500 whitespace-nowrap">Retry Delay (s):</span>
            <input
              type="number"
              min={10}
              max={3600}
              value={retryDelaySeconds}
              onChange={(e) => setRetryDelaySeconds(Number(e.target.value))}
              className="w-full bg-transparent text-slate-900 font-bold focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAssignLeads}
              onChange={(e) => setAutoAssignLeads(e.target.checked)}
            />
            <span>Auto-Assign Leads</span>
          </label>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, phone, LEAD ID..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
            >
              <option value="">All Sources</option>
              <option value="manual">Manual</option>
              <option value="csv">CSV</option>
              <option value="excel">Excel</option>
              <option value="inbound_ivr">Inbound IVR</option>
            </select>

            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
            >
              <option value="">All Services</option>
              <option value="Website Development">Website Development</option>
              <option value="Mobile Application Development">Mobile Application Development</option>
              <option value="No Response">No Response</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-800"
            >
              <option value="">All Call Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Initiating">Initiating</option>
              <option value="Ringing">Ringing</option>
              <option value="Answered">Answered</option>
              <option value="Completed">Completed</option>
              <option value="Failed">Failed</option>
              <option value="No Answer">No Answer</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                onClick={handleDeleteSelected}
                className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs text-red-700 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete ({selectedIds.length})</span>
              </button>
            )}
            <button
              onClick={loadCustomers}
              className="p-2 rounded-xl bg-slate-50 hover:bg-blue-100 border border-slate-200 text-slate-700"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={customers.length > 0 && selectedIds.length === customers.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="p-3.5">Lead ID</th>
                <th className="p-3.5">Customer Name</th>
                <th className="p-3.5">Phone Number</th>
                <th className="p-3.5">Source</th>
                <th className="p-3.5">DTMF / Service</th>
                <th className="p-3.5">Latest Call Status</th>
                <th className="p-3.5">Assigned Executive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    {loading ? "Loading customer contacts..." : "No customer contacts uploaded yet."}
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                      />
                    </td>
                    <td className="p-3.5 font-mono font-bold text-blue-700">{c.lead_code || "-"}</td>
                    <td className="p-3.5 font-semibold text-slate-900">
                      <div>{c.name}</div>
                      {c.company && <div className="text-[10px] text-slate-400">{c.company}</div>}
                    </td>
                    <td className="p-3.5 font-mono text-slate-800">{c.normalized_phone}</td>
                    <td className="p-3.5 capitalize text-slate-600">{c.source}</td>
                    <td className="p-3.5">
                      {c.selected_button || c.interested_service ? (
                        <DtmfBadge button={c.selected_button} service={c.interested_service} />
                      ) : (
                        <span className="text-slate-400">Not called</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <CallStatusBadge status={c.latest_call_status || "Pending"} />
                    </td>
                    <td className="p-3.5 text-slate-700">
                      {c.assigned_executive_name || <span className="text-slate-400">Unassigned</span>}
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
