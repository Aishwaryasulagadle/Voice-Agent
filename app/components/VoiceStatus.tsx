"use client";

import React from "react";
import { AgentStatus } from "@/types/voice";

interface VoiceStatusProps {
  status: AgentStatus;
}

export default function VoiceStatus({ status }: VoiceStatusProps) {
  const getStatusDisplay = () => {
    switch (status) {
      case "listening":
        return {
          icon: "🔴",
          label: "Listening...",
          subtext: "Speak clearly into your microphone",
          badgeColor: "bg-rose-950/80 text-rose-300 border-rose-500/40 animate-pulse",
          dotColor: "bg-rose-500 animate-ping",
        };
      case "transcribing":
        return {
          icon: "⏳",
          label: "Transcribing...",
          subtext: "Converting your speech to text",
          badgeColor: "bg-amber-950/80 text-amber-300 border-amber-500/40 animate-pulse",
          dotColor: "bg-amber-400 animate-pulse",
        };
      case "thinking":
        return {
          icon: "🧠",
          label: "Thinking...",
          subtext: "Formulating intelligent AI response",
          badgeColor: "bg-indigo-950/80 text-indigo-300 border-indigo-500/40 animate-pulse",
          dotColor: "bg-indigo-400 animate-pulse",
        };
      case "speaking":
        return {
          icon: "🔊",
          label: "Speaking...",
          subtext: "AI is speaking response aloud",
          badgeColor: "bg-cyan-950/80 text-cyan-300 border-cyan-500/40 animate-pulse",
          dotColor: "bg-cyan-400 animate-ping",
        };
      case "error":
        return {
          icon: "⚠️",
          label: "Error",
          subtext: "Something went wrong",
          badgeColor: "bg-rose-950/80 text-rose-300 border-rose-500/40",
          dotColor: "bg-rose-500",
        };
      case "idle":
      default:
        return {
          icon: "🎤",
          label: "Ready to talk",
          subtext: "Tap the microphone to start speaking",
          badgeColor: "bg-slate-800/80 text-slate-200 border-slate-700/60",
          dotColor: "bg-emerald-400",
        };
    }
  };

  const current = getStatusDisplay();

  return (
    <div
      aria-live="polite"
      className="w-full flex items-center justify-between pb-4 border-b border-slate-800/80 relative z-10"
    >
      <div className="flex items-center gap-2.5">
        <span className={`h-3 w-3 rounded-full ${current.dotColor}`} />
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
            {current.icon} {current.label}
          </span>
          <span className="text-[11px] text-slate-400 font-sans">{current.subtext}</span>
        </div>
      </div>
    </div>
  );
}
