"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  RefreshCw,
  Phone,
  Mail,
  User,
  Calendar,
  Clock,
  MapPin,
  MessageSquare,
  Globe,
  Search,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export default function LeadsDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(true);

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
    fetchLeads();
  }, []);

  const filteredLeads = leads.filter((l) => {
    const q = searchQuery.toLowerCase();
    return (
      (l.name && l.name.toLowerCase().includes(q)) ||
      (l.phone && l.phone.toLowerCase().includes(q)) ||
      (l.email && l.email.toLowerCase().includes(q)) ||
      (l.meeting_topic && l.meeting_topic.toLowerCase().includes(q)) ||
      (l.preferred_day && l.preferred_day.toLowerCase().includes(q))
    );
  });

  return (
    <div className="w-full flex flex-col rounded-3xl border border-blue-900/60 bg-black/90 text-white shadow-2xl shadow-blue-950/40 backdrop-blur-2xl overflow-hidden">
      {/* Header bar */}
      <div className="p-4 sm:p-5 bg-black/80 border-b border-blue-950/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-blue-400/50 shrink-0">
            <Database className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-sm tracking-tight text-white">
                Neon PostgreSQL CRM & Appointments
              </h3>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-600/40">
                {leads.length} Records
              </span>
            </div>
            <p className="text-[11px] text-blue-300/70">
              Real-time callers, booked slots, contact info & inquiry logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchLeads}
            disabled={loading}
            className="p-2 rounded-xl bg-blue-950/50 hover:bg-blue-900/50 text-blue-300 transition-all border border-blue-900/80 hover:border-blue-500/50"
            title="Refresh Leads from Neon DB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
          </button>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 rounded-xl bg-blue-950/50 hover:bg-blue-900/50 text-blue-300 transition-all border border-blue-900/80"
            title={isOpen ? "Collapse CRM view" : "Expand CRM view"}
          >
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          {/* Search bar */}
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search leads by name, phone, topic, or date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black border border-blue-900/80 text-xs text-blue-100 placeholder:text-blue-400/50 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Records list */}
          {leads.length === 0 ? (
            <div className="p-8 rounded-2xl bg-black/60 border border-blue-900/60 text-center flex flex-col items-center gap-2.5">
              <Database className="w-8 h-8 text-blue-500/50 animate-pulse" />
              <p className="text-xs text-blue-200 font-semibold">No caller records yet</p>
              <p className="text-[11px] text-blue-300/70 max-w-sm leading-relaxed">
                When callers provide contact details or book appointment slots during speech, the AI Receptionist parses and commits them directly to your Neon DB!
              </p>
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="p-6 text-center text-xs text-blue-300/70 bg-black/60 rounded-xl border border-blue-900/60">
              No matching records found for "{searchQuery}".
            </div>
          ) : (
            <div className="flex flex-col gap-3 max-h-[380px] overflow-y-auto pr-1">
              {filteredLeads.map((lead, idx) => (
                <div
                  key={lead.id || idx}
                  className="p-3.5 rounded-2xl bg-black/80 border border-blue-900/60 hover:border-blue-600/60 flex flex-col gap-2.5 shadow-lg transition-all"
                >
                  <div className="flex items-center justify-between border-b border-blue-950/80 pb-2">
                    <div className="flex items-center gap-2 text-blue-300 font-bold text-xs">
                      <User className="w-3.5 h-3.5 text-blue-400" />
                      <span>{lead.name || "Anonymous Caller"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-blue-300 bg-blue-950/80 px-2.5 py-0.5 rounded-full border border-blue-800/60">
                      <Globe className="w-3 h-3 text-sky-400" />
                      <span>{lead.language || "English"}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-blue-100">
                    {lead.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>{lead.phone}</span>
                      </div>
                    )}

                    {lead.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="truncate">{lead.email}</span>
                      </div>
                    )}

                    {lead.preferred_day && (
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                        <span>{lead.preferred_day}</span>
                      </div>
                    )}

                    {lead.preferred_time && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span>{lead.preferred_time}</span>
                      </div>
                    )}
                  </div>

                  {lead.address && (
                    <div className="flex items-start gap-2 text-xs text-blue-300/80 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                      <span>{lead.address}</span>
                    </div>
                  )}

                  {lead.meeting_topic && (
                    <div className="p-2.5 rounded-xl bg-blue-950/30 border border-blue-900/60 text-xs text-blue-100 flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-blue-300">Inquiry: </span>
                        <span>{lead.meeting_topic}</span>
                      </div>
                    </div>
                  )}

                  {lead.summary && (
                    <p className="text-[11px] text-blue-200/70 italic bg-blue-950/20 p-2 rounded-lg border border-blue-900/40">
                      "{lead.summary}"
                    </p>
                  )}

                  <div className="text-[10px] text-blue-400/60 text-right pt-0.5 font-mono">
                    {lead.created_at ? new Date(lead.created_at).toLocaleString() : "Just now"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
