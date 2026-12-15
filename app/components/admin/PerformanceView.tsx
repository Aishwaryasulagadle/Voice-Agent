"use client";

import React, { useEffect, useState, useCallback } from "react";
import { BarChart3, Users, Trophy, PhoneCall, Clock, RefreshCw } from "lucide-react";
import { formatDuration } from "@/app/components/StatusBadge";

export default function SalesPerformancePage() {
  const [executives, setExecutives] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/performance");
      const data = await res.json();
      if (res.ok) {
        setExecutives(data.executives || []);
        setSummary(data.summary || {});
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <span>Sales Performance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track executive lead conversions, outbound bridged calls, talk duration, and follow-up productivity.
          </p>
        </div>
        <button
          onClick={loadPerformance}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] text-slate-500">Active Executives</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.totalExecutives || 0}</p>
          </div>
          <Users className="w-6 h-6 text-blue-400" />
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] text-slate-500">Assigned Leads</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.totalAssignedLeads || 0}</p>
          </div>
          <BarChart3 className="w-6 h-6 text-blue-600" />
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] text-slate-500">Converted Leads</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {summary.totalConvertedLeads || 0}
            </p>
          </div>
          <Trophy className="w-6 h-6 text-emerald-600" />
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] text-slate-500">Executive Calls / Talk Time</p>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {summary.totalExecutiveCalls || 0}{" "}
              <span className="text-xs font-normal text-blue-700">
                ({formatDuration(summary.totalCallDurationSeconds)})
              </span>
            </p>
          </div>
          <PhoneCall className="w-6 h-6 text-cyan-600" />
        </div>
      </div>

      {/* Leaderboard */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-blue-700 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="p-3.5">Executive</th>
                <th className="p-3.5">Assigned</th>
                <th className="p-3.5">Contacted</th>
                <th className="p-3.5">Interested</th>
                <th className="p-3.5">Follow-up</th>
                <th className="p-3.5">Converted</th>
                <th className="p-3.5">Lost</th>
                <th className="p-3.5">Conversion %</th>
                <th className="p-3.5">Calls Made</th>
                <th className="p-3.5">Talk Time</th>
                <th className="p-3.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {executives.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400">
                    {loading ? "Loading performance data..." : "No sales executives found."}
                  </td>
                </tr>
              ) : (
                executives.map((ex) => {
                  const assigned = Number(ex.total_assigned || 0);
                  const converted = Number(ex.converted_count || 0);
                  const convRate = assigned > 0 ? ((converted / assigned) * 100).toFixed(1) : "0.0";
                  return (
                    <tr key={ex.id} className="hover:bg-slate-50">
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{ex.name}</div>
                        <div className="text-[10px] font-mono text-blue-700">{ex.executive_code}</div>
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">{assigned}</td>
                      <td className="p-3.5 text-cyan-700">{ex.contacted_count}</td>
                      <td className="p-3.5 text-indigo-700">{ex.interested_count}</td>
                      <td className="p-3.5 text-amber-700">{ex.follow_up_count}</td>
                      <td className="p-3.5 font-bold text-emerald-600">{converted}</td>
                      <td className="p-3.5 text-red-600">{ex.lost_count}</td>
                      <td className="p-3.5 font-mono font-bold text-emerald-700">{convRate}%</td>
                      <td className="p-3.5 font-bold text-blue-700">{ex.total_calls_made}</td>
                      <td className="p-3.5 font-mono text-slate-700 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-400" />
                        {formatDuration(ex.total_call_duration_seconds)}
                      </td>
                      <td className="p-3.5 text-slate-700">{ex.notes_count}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
