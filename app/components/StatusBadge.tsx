"use client";

import React from "react";

export function CallStatusBadge({ status }: { status?: string | null }) {
  const s = status || "Pending";
  const styles: Record<string, string> = {
    Pending: "bg-slate-900 text-slate-300 border-slate-700",
    Initiating: "bg-sky-950 text-sky-300 border-sky-600/50 animate-pulse",
    Ringing: "bg-indigo-950 text-indigo-300 border-indigo-500/50 animate-pulse",
    Answered: "bg-cyan-950 text-cyan-300 border-cyan-500/50",
    Completed: "bg-emerald-950 text-emerald-300 border-emerald-600/50",
    Failed: "bg-red-950 text-red-300 border-red-600/50",
    "No Answer": "bg-amber-950 text-amber-300 border-amber-600/50",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
        styles[s] || styles.Pending
      }`}
    >
      {s}
    </span>
  );
}

export function LeadStatusBadge({ status }: { status?: string | null }) {
  const s = status || "New Lead";
  const styles: Record<string, string> = {
    "New Lead": "bg-slate-900 text-slate-300 border-slate-700",
    Assigned: "bg-blue-950 text-blue-300 border-blue-600/50",
    Contacted: "bg-cyan-950 text-cyan-300 border-cyan-600/50",
    Interested: "bg-indigo-950 text-indigo-300 border-indigo-500/50",
    "Follow-up Pending": "bg-amber-950 text-amber-300 border-amber-600/50",
    Converted: "bg-emerald-950 text-emerald-300 border-emerald-500/50",
    "Not Interested": "bg-zinc-900 text-zinc-400 border-zinc-700",
    Lost: "bg-red-950 text-red-300 border-red-600/50",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
        styles[s] || styles["New Lead"]
      }`}
    >
      {s}
    </span>
  );
}

export function DtmfBadge({
  button,
  service,
}: {
  button?: string | null;
  service?: string | null;
}) {
  if (button === "1") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-950 text-blue-200 border border-blue-500/50">
        <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center">
          1
        </span>
        {service || "Website Development"}
      </span>
    );
  }
  if (button === "2") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-950 text-purple-200 border border-purple-500/50">
        <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[10px] flex items-center justify-center">
          2
        </span>
        {service || "Mobile Application Development"}
      </span>
    );
  }
  if (button && button !== "-") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950 text-emerald-200 border border-emerald-500/50">
        <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center">
          {button}
        </span>
        {service || `Option ${button}`}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-900 text-zinc-400 border border-zinc-700">
      {service && service !== "-" ? service : "No Response"}
    </span>
  );
}

export function formatDuration(seconds?: number | null): string {
  const s = Number(seconds || 0);
  if (!s || s <= 0) return "0s";
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem}s`;
  return `${mins}m ${rem}s`;
}
