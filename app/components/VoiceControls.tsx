"use client";

import React from "react";
import { Volume2, VolumeX, RefreshCw, Trash2, Square } from "lucide-react";
import { AgentStatus, VoiceAgentConfig } from "@/types/voice";

interface VoiceControlsProps {
  status: AgentStatus;
  config: VoiceAgentConfig;
  hasMessages: boolean;
  onToggleVoice: () => void;
  onToggleContinuous: () => void;
  onStopAi: () => void;
  onClear: () => void;
}

export default function VoiceControls({
  status,
  config,
  hasMessages,
  onToggleVoice,
  onToggleContinuous,
  onStopAi,
  onClear,
}: VoiceControlsProps) {
  const isSpeaking = status === "speaking";

  return (
    <div className="w-full flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-slate-800/80 relative z-10 text-xs">
      {/* Continuous Mode Toggle */}
      <button
        onClick={onToggleContinuous}
        aria-label="Toggle continuous conversation mode"
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium border transition-all ${
          config.continuousMode
            ? "bg-cyan-950/80 border-cyan-500/40 text-cyan-300 shadow-sm"
            : "bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-slate-200"
        }`}
      >
        <RefreshCw className={`w-3.5 h-3.5 ${config.continuousMode ? "animate-spin" : ""}`} />
        <span>Continuous Mode: {config.continuousMode ? "ON" : "OFF"}</span>
      </button>

      {/* Voice ON / OFF Toggle */}
      <button
        onClick={onToggleVoice}
        aria-label="Toggle AI audio speech playback"
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium border transition-all ${
          config.voiceEnabled
            ? "bg-emerald-950/80 border-emerald-500/40 text-emerald-300 shadow-sm"
            : "bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-slate-200"
        }`}
      >
        {config.voiceEnabled ? (
          <>
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>🔊 Voice ON</span>
          </>
        ) : (
          <>
            <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            <span>🔇 Voice OFF</span>
          </>
        )}
      </button>

      {/* Stop AI Button (Active when speaking) */}
      {isSpeaking && (
        <button
          onClick={onStopAi}
          aria-label="Stop current AI voice response"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium bg-rose-950/80 border border-rose-500/40 text-rose-300 hover:bg-rose-900/80 transition-all shadow-sm"
        >
          <Square className="w-3.5 h-3.5 text-rose-400" />
          <span>⏹️ Stop AI</span>
        </button>
      )}

      {/* Clear Conversation Button */}
      {hasMessages && (
        <button
          onClick={onClear}
          aria-label="Clear conversation history"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium bg-slate-800/40 border border-slate-700/40 text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-all ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>🗑️ Clear</span>
        </button>
      )}
    </div>
  );
}
