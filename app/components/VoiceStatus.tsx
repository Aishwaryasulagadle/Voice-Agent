"use client";

import React from "react";
import { AgentStatus } from "@/types/voice";
import { CheckCircle2, AlertTriangle, Sparkles, Activity } from "lucide-react";

interface VoiceStatusProps {
  status: AgentStatus;
}

export default function VoiceStatus({ status }: VoiceStatusProps) {
  const getStatusDisplay = () => {
    switch (status) {
      case "listening":
        return {
          icon: <Activity className="w-4 h-4 text-blue-400 animate-pulse" />,
          label: "Listening...",
          subtext: "Live audio streaming enabled",
          badgeColor: "bg-blue-950/90 text-blue-300 border-blue-500/50 shadow-blue-950",
          dotColor: "bg-blue-400 animate-ping",
        };
      case "transcribing":
        return {
          icon: <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />,
          label: "Transcribing...",
          subtext: "Converting voice speech to text",
          badgeColor: "bg-blue-950/90 text-sky-300 border-sky-500/50 shadow-blue-950",
          dotColor: "bg-sky-400 animate-pulse",
        };
      case "thinking":
        return {
          icon: <Sparkles className="w-4 h-4 text-indigo-400 animate-bounce" />,
          label: "Thinking...",
          subtext: "Knowledge base reasoning in progress",
          badgeColor: "bg-indigo-950/90 text-indigo-300 border-indigo-500/50 shadow-indigo-950",
          dotColor: "bg-indigo-400 animate-pulse",
        };
      case "speaking":
        return {
          icon: <Activity className="w-4 h-4 text-sky-400 animate-pulse" />,
          label: "Speaking...",
          subtext: "Streaming natural neural voice audio",
          badgeColor: "bg-blue-950/90 text-sky-300 border-blue-500/50 shadow-blue-950",
          dotColor: "bg-sky-400 animate-ping",
        };
      case "error":
        return {
          icon: <AlertTriangle className="w-4 h-4 text-red-400" />,
          label: "Error",
          subtext: "Something went wrong",
          badgeColor: "bg-red-950/90 text-red-300 border-red-500/50",
          dotColor: "bg-red-500",
        };
      case "idle":
      default:
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-blue-400" />,
          label: "System Ready",
          subtext: "Microphone & LLM ready for voice interaction",
          badgeColor: "bg-black/90 text-blue-200 border-blue-900/60",
          dotColor: "bg-blue-400",
        };
    }
  };

  const current = getStatusDisplay();

  return (
    <div
      aria-live="polite"
      className="w-full flex items-center justify-between pb-3 border-b border-blue-950/80 relative z-10"
    >
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-black border border-blue-900/80">
          {current.icon}
        </div>
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {current.label}
            </span>
            <span className={`h-2 w-2 rounded-full ${current.dotColor}`} />
          </div>
          <span className="text-[11px] text-blue-300/70 font-sans">{current.subtext}</span>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/90 border border-blue-900/80 text-[10px] font-mono text-blue-400">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
        <span>WebRTC / REST Pipeline</span>
      </div>
    </div>
  );
}
