"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  PhoneOutgoing,
  PhoneCall,
  CheckCircle2,
  Globe,
  Smartphone,
  GitBranch,
  Trophy,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Radio,
  Briefcase,
  Activity,
  MessageSquare,
  UserCog,
  BarChart3,
  History,
  Sparkles,
  Trash2,
  Grid,
} from "lucide-react";
import { CallStatusBadge, DtmfBadge, formatDuration } from "@/app/components/StatusBadge";
import DtmfFlowView from "@/app/components/admin/DtmfFlowView";
import CustomerContactsPage from "@/app/components/admin/ContactsView";
import CampaignsPage from "@/app/components/admin/CampaignsView";
import AiCallMonitoringPage from "@/app/components/admin/MonitoringView";
import CustomerResponsesPage from "@/app/components/admin/ResponsesView";
import SalesExecutivesPage from "@/app/components/admin/ExecutivesView";
import LeadAssignmentPage from "@/app/components/admin/AssignmentsView";
import SalesPerformancePage from "@/app/components/admin/PerformanceView";
import CompleteCallHistoryPage from "@/app/components/admin/HistoryView";

type DashboardTab =
  | "overview"
  | "dtmf_flow"
  | "contacts"
  | "campaigns"
  | "monitoring"
  | "responses"
  | "executives"
  | "assignments"
  | "performance"
  | "history";

const DASHBOARD_TABS: Array<{ id: DashboardTab; label: string; icon: any }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "dtmf_flow", label: "DTMF Flow & Content", icon: Grid },
  { id: "contacts", label: "Customer Contacts", icon: Users },
  { id: "campaigns", label: "AI Outbound Campaigns", icon: PhoneOutgoing },
  { id: "monitoring", label: "AI Call Monitoring", icon: Activity },
  { id: "responses", label: "Customer Responses", icon: MessageSquare },
  { id: "executives", label: "Sales Executives", icon: UserCog },
  { id: "assignments", label: "Lead Assignment", icon: GitBranch },
  { id: "performance", label: "Sales Performance", icon: BarChart3 },
  { id: "history", label: "Complete Call History", icon: History },
];

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [liveSync, setLiveSync] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dashboard");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!liveSync) return;
    const t = setInterval(loadDashboard, 5000);
    return () => clearInterval(t);
  }, [liveSync, loadDashboard]);

  const handleLoadSampleData = async () => {
    setSeeding(true);
    setDemoNotice(null);
    try {
      const res = await fetch("/api/admin/demo-seed", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        setDemoNotice(
          `Loaded ${json.seededCustomers} sample customers, AI calls, Press 1/2 responses, assignments, and executive history. Demo Executive login: xyz.sales@jdsolution.in / DemoExec@123`
        );
        loadDashboard();
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleClearSampleData = async () => {
    setSeeding(true);
    setDemoNotice(null);
    try {
      const res = await fetch("/api/admin/demo-seed", { method: "DELETE" });
      const json = await res.json();
      if (res.ok) {
        setDemoNotice(`Cleared ${json.clearedCustomers} sample demo customer records.`);
        loadDashboard();
      }
    } finally {
      setSeeding(false);
    }
  };

  const calling = data?.calling || {};
  const responses = data?.responses || {};
  const leads = data?.leads || {};
  const vapi = data?.integrations?.vapi;
  const exotel = data?.integrations?.exotel;

  const totalResponses =
    Number(responses.press_1 || 0) +
    Number(responses.press_2 || 0) +
    Number(responses.no_response || 0);
  const pct = (n: number, total: number) =>
    total > 0 ? Math.round((n / total) * 100) : 0;

  const kpis = [
    {
      label: "Total Customers",
      value: calling.total_customers || 0,
      sub: "Deduplicated contacts",
      icon: Users,
      color: "text-blue-400",
      tab: "contacts" as DashboardTab,
    },
    {
      label: "AI Outbound Calls",
      value: calling.total_ai_calls || 0,
      sub: `${calling.completed_calls || 0} completed • ${calling.answered_calls || 0} answered`,
      icon: PhoneOutgoing,
      color: "text-blue-600",
      tab: "monitoring" as DashboardTab,
    },
    {
      label: "Website Interested (Press 1)",
      value: responses.press_1 || 0,
      sub: "DTMF Option 1",
      icon: Globe,
      color: "text-blue-700",
      tab: "responses" as DashboardTab,
    },
    {
      label: "Mobile App Interested (Press 2)",
      value: responses.press_2 || 0,
      sub: "DTMF Option 2",
      icon: Smartphone,
      color: "text-purple-600",
      tab: "responses" as DashboardTab,
    },
    {
      label: "Unassigned Interested",
      value: leads.unassigned_interested || 0,
      sub: "Ready for sales assignment",
      icon: GitBranch,
      color: "text-amber-600",
      tab: "assignments" as DashboardTab,
    },
    {
      label: "Assigned Leads",
      value: leads.assigned_leads || 0,
      sub: `${leads.contacted_leads || 0} contacted by sales`,
      icon: Briefcase,
      color: "text-cyan-600",
      tab: "assignments" as DashboardTab,
    },
    {
      label: "Executive Calls Made",
      value: calling.total_exec_calls || 0,
      sub: "Two-leg Exotel bridged",
      icon: PhoneCall,
      color: "text-emerald-700",
      tab: "history" as DashboardTab,
    },
    {
      label: "Converted Leads",
      value: leads.converted_leads || 0,
      sub: `${leads.lost_leads || 0} lost / not interested`,
      icon: Trophy,
      color: "text-emerald-600",
      tab: "performance" as DashboardTab,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <LayoutDashboard className="w-6 h-6 text-blue-600" />
            <span>AI Outbound & Sales Dashboard</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            All-in-one control center: Contacts, AI Outbound Calling, DTMF Monitoring, Lead Assignment, Executives & History.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setLiveSync((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              liveSync
                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                : "bg-blue-50 border-slate-200 text-blue-700"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${liveSync ? "animate-pulse text-emerald-600" : ""}`} />
            <span>{liveSync ? "Live Sync ON" : "Live Sync OFF"}</span>
          </button>

          <button
            onClick={() => setActiveTab("contacts")}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <PhoneOutgoing className="w-3.5 h-3.5" />
            <span>Upload & Start AI Calling</span>
          </button>

          <button
            onClick={handleLoadSampleData}
            disabled={seeding}
            className="px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            title="Populate sample records to preview the full workflow"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Load Sample Data</span>
          </button>

          <button
            onClick={handleClearSampleData}
            disabled={seeding}
            className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            title="Remove only sample demo records"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Sample</span>
          </button>

          <button
            onClick={loadDashboard}
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {demoNotice && (
        <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-xs text-purple-900">
          {demoNotice}
        </div>
      )}

      {/* Top KPI Cards (Always visible in Dashboard) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveTab(item.tab)}
              className="text-left p-4 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-blue-500/60 transition-all flex items-start justify-between gap-3 group"
            >
              <div>
                <p className="text-[11px] text-slate-500 font-medium">{item.label}</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{item.value}</p>
                <p className="text-[10px] text-slate-500 mt-1">{item.sub}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50 border border-slate-200 group-hover:border-blue-300">
                <Icon className={`w-5 h-5 ${item.color}`} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Unified Admin Panel Tabs inside the Dashboard */}
      <div className="p-2 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-wrap gap-1.5">
        {DASHBOARD_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                active
                  ? "bg-blue-600 text-white shadow-md shadow-slate-200/60"
                  : "text-slate-500 hover:text-slate-900 hover:bg-blue-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="flex flex-col gap-6">
          {/* Integration Readiness Strip */}
          {(vapi || exotel) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">Vapi AI Outbound Integration</p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    Assistant: <code>{vapi?.assistantId || "Not set"}</code> • Caller:{" "}
                    <code>{vapi?.callerNumber}</code>
                  </p>
                </div>
                {vapi?.readyForOutbound ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 text-[11px] font-bold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-300 text-[11px] font-bold shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" /> Needs {vapi?.missingVars?.join(", ")}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">Exotel Two-Leg Sales Calling</p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    CallerId: <code>{exotel?.callerId}</code> • Subdomain:{" "}
                    <code>{exotel?.subdomain}</code>
                  </p>
                </div>
                {exotel?.readyForTwoLegCall ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 text-[11px] font-bold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-300 text-[11px] font-bold shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" /> Needs {exotel?.missingVars?.join(", ")}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Middle Row: DTMF Breakdown & Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">DTMF Interest Distribution</h2>
                <button
                  onClick={() => setActiveTab("responses")}
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span>View Responses</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex flex-col gap-3 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-700 font-semibold">Press 1 • Website Development</span>
                    <span className="font-mono text-blue-700">
                      {responses.press_1 || 0} ({pct(Number(responses.press_1 || 0), totalResponses)}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-blue-50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all"
                      style={{ width: `${pct(Number(responses.press_1 || 0), totalResponses)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-purple-800 font-semibold">Press 2 • Mobile App Development</span>
                    <span className="font-mono text-purple-700">
                      {responses.press_2 || 0} ({pct(Number(responses.press_2 || 0), totalResponses)}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-blue-50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-600 to-pink-400 transition-all"
                      style={{ width: `${pct(Number(responses.press_2 || 0), totalResponses)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-600 font-semibold">No Response / Unanswered</span>
                    <span className="font-mono text-slate-500">
                      {responses.no_response || 0} ({pct(Number(responses.no_response || 0), totalResponses)}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-blue-50 overflow-hidden">
                    <div
                      className="h-full bg-zinc-600 transition-all"
                      style={{ width: `${pct(Number(responses.no_response || 0), totalResponses)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="block text-slate-500">Failed Calls</span>
                  <span className="text-base font-extrabold text-red-600">{calling.failed_calls || 0}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="block text-slate-500">No Answer</span>
                  <span className="text-base font-extrabold text-amber-600">{calling.no_answer_calls || 0}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="block text-slate-500">Interested Leads</span>
                  <span className="text-base font-extrabold text-emerald-600">{leads.interested_leads || 0}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">Sales Executive Leaderboard</h2>
                <button
                  onClick={() => setActiveTab("performance")}
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span>Full Performance</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {!data?.executives || data.executives.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                  No sales executives created yet.{" "}
                  <button
                    onClick={() => setActiveTab("executives")}
                    className="text-blue-600 underline"
                  >
                    Add Sales Executives
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {data.executives.map((ex: any) => (
                    <div
                      key={ex.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{ex.name}</p>
                        <p className="text-[10px] font-mono text-blue-700">{ex.executive_code}</p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        <div>
                          <span className="block text-[10px] text-slate-500">Assigned</span>
                          <span className="font-bold text-slate-900">{ex.assigned_leads}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-500">Calls</span>
                          <span className="font-bold text-blue-700">{ex.calls_made}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-500">Converted</span>
                          <span className="font-bold text-emerald-600">{ex.converted_leads}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Row: Recent AI Calls + Recent Campaigns */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">Recent AI Outbound Calls</h2>
                <button
                  onClick={() => setActiveTab("monitoring")}
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span>Live Monitoring</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-blue-700 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Service</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {!data?.recentCalls || data.recentCalls.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-slate-400">
                          No AI outbound calls yet.
                        </td>
                      </tr>
                    ) : (
                      data.recentCalls.map((c: any) => (
                        <tr key={c.id}>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">{c.customer_name}</div>
                            <div className="text-[10px] font-mono text-blue-700">
                              {c.lead_code} • {c.normalized_phone}
                            </div>
                          </td>
                          <td className="p-3">
                            <DtmfBadge button={c.selected_button} service={c.interested_service} />
                          </td>
                          <td className="p-3">
                            <CallStatusBadge status={c.call_status} />
                          </td>
                          <td className="p-3 font-mono text-slate-700">
                            {formatDuration(c.duration_seconds)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">Recent Campaigns</h2>
                <button
                  onClick={() => setActiveTab("campaigns")}
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span>All Campaigns</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="p-4 flex flex-col gap-2.5">
                {!data?.campaigns || data.campaigns.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    No campaigns launched yet.
                  </p>
                ) : (
                  data.campaigns.map((camp: any) => (
                    <div
                      key={camp.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-blue-700">
                            {camp.campaign_code}
                          </span>
                          <span className="font-bold text-slate-900 truncate">{camp.name}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {camp.completed_count}/{camp.total_contacts} completed • Concurrency{" "}
                          {camp.concurrency}
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-slate-700 border border-blue-200 shrink-0">
                        {camp.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Direct link to Sales Executive Dashboard */}
          <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-emerald-800">Sales Executive Dashboard</p>
              <p className="text-[11px] text-emerald-700">
                Executives log in to view assigned leads, play AI recordings, click CALL NOW, and log follow-up notes.
              </p>
            </div>
            <Link
              href="/executive"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Open Sales Executive Dashboard</span>
            </Link>
          </div>
        </div>
      )}

      {activeTab === "dtmf_flow" && <DtmfFlowView />}
      {activeTab === "contacts" && <CustomerContactsPage />}
      {activeTab === "campaigns" && <CampaignsPage />}
      {activeTab === "monitoring" && <AiCallMonitoringPage />}
      {activeTab === "responses" && <CustomerResponsesPage />}
      {activeTab === "executives" && <SalesExecutivesPage />}
      {activeTab === "assignments" && <LeadAssignmentPage />}
      {activeTab === "performance" && <SalesPerformancePage />}
      {activeTab === "history" && <CompleteCallHistoryPage />}
    </div>
  );
}
