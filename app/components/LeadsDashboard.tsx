"use client";

import React, { useState, useEffect } from "react";
import { Database, RefreshCw, Phone, Mail, User, Calendar, Clock, MapPin, MessageSquare, Globe } from "lucide-react";

export default function LeadsDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/leads");
      const data = await res.json();
      if (data.leads) {
        setLeads(data.leads);
      }
    } catch (err) {
      console.error("Failed to fetch leads:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLeads();
    }
  }, [isOpen]);

  return (
    <div className="w-full max-w-xl mx-auto mt-6">
      <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/90 text-white shadow-2xl backdrop-blur-xl p-6 flex flex-col gap-4">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/40">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white flex items-center gap-2">
                <span>Neon PostgreSQL Leads & Appointments</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-500/30">
                  Live DB
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Auto-saved caller name, phone, email, date, time, and topic records
              </p>
            </div>
          </button>

          <button
            onClick={fetchLeads}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all border border-slate-700"
            title="Refresh Leads from Neon DB"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-cyan-400" : ""}`} />
          </button>
        </div>

        {isOpen && (
          <div className="mt-2 pt-4 border-t border-slate-800 flex flex-col gap-3">
            {leads.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800/80 text-center flex flex-col items-center gap-2">
                <Database className="w-8 h-8 text-slate-600 animate-pulse" />
                <p className="text-xs text-slate-400 font-medium">No caller appointments saved yet.</p>
                <p className="text-[11px] text-slate-500 max-w-sm">
                  Connect your <b>DATABASE_URL</b> in <code className="text-cyan-400 font-mono">.env.local</code> to save caller contact details and appointment times automatically!
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-[400px] overflow-y-auto pr-1">
                {leads.map((lead, idx) => (
                  <div
                    key={lead.id || idx}
                    className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-2.5 shadow-lg relative"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                      <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
                        <User className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{lead.name || "Anonymous Caller"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-900 px-2.5 py-0.5 rounded-full border border-slate-800">
                        <Globe className="w-3 h-3 text-cyan-400" />
                        <span>{lead.language || "English"}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                      {lead.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{lead.phone}</span>
                        </div>
                      )}

                      {lead.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-indigo-400" />
                          <span className="truncate">{lead.email}</span>
                        </div>
                      )}

                      {lead.preferred_day && (
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          <span>{lead.preferred_day}</span>
                        </div>
                      )}

                      {lead.preferred_time && (
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-rose-400" />
                          <span>{lead.preferred_time}</span>
                        </div>
                      )}
                    </div>

                    {lead.address && (
                      <div className="flex items-start gap-2 text-xs text-slate-400 pt-1">
                        <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        <span>{lead.address}</span>
                      </div>
                    )}

                    {lead.meeting_topic && (
                      <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300 flex items-start gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-cyan-400">Topic: </span>
                          <span>{lead.meeting_topic}</span>
                        </div>
                      </div>
                    )}

                    {lead.summary && (
                      <p className="text-[11px] text-slate-400 italic">
                        "{lead.summary}"
                      </p>
                    )}

                    <div className="text-[10px] text-slate-500 text-right pt-1">
                      {lead.created_at ? new Date(lead.created_at).toLocaleString() : "Just now"}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
