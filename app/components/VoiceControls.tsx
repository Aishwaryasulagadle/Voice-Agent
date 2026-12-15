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
    <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-blue-950/80 relative z-10 text-xs">
      {/* Left controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Continuous Mode Toggle */}
        <button
          onClick={onToggleContinuous}
          aria-label="Toggle continuous conversation mode"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium border transition-all ${
            config.continuousMode
              ? "bg-blue-950/90 border-blue-500/60 text-blue-200 shadow-sm shadow-blue-950"
              : "bg-black/90 border-blue-900/60 text-blue-400/70 hover:text-blue-200 hover:border-blue-700"
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${config.continuousMode ? "animate-spin text-blue-400" : ""}`} />
          <span>Continuous: <b className={config.continuousMode ? "text-blue-300" : "text-blue-600"}>{config.continuousMode ? "ON" : "OFF"}</b></span>
        </button>

        {/* Voice ON / OFF Toggle */}
        <button
          onClick={onToggleVoice}
          aria-label="Toggle AI audio speech playback"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium border transition-all ${
            config.voiceEnabled
              ? "bg-blue-950/90 border-blue-500/60 text-sky-200 shadow-sm shadow-blue-950"
              : "bg-black/90 border-blue-900/60 text-blue-400/70 hover:text-blue-200 hover:border-blue-700"
          }`}
        >
          {config.voiceEnabled ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Voice: <b className="text-sky-300">ON</b></span>
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 text-blue-500" />
              <span>Voice: <b className="text-blue-600">OFF</b></span>
            </>
          )}
        </button>

        {/* Stop AI Button (Active when speaking) */}
        {isSpeaking && (
          <button
            onClick={onStopAi}
            aria-label="Stop current AI voice response"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold bg-blue-900 border border-blue-400 text-white hover:bg-blue-800 transition-all shadow-sm animate-pulse"
          >
            <Square className="w-3.5 h-3.5 text-sky-300" />
            <span>Interrupt AI</span>
          </button>
        )}
      </div>

      {/* Clear Conversation Button */}
      {hasMessages && (
        <button
          onClick={onClear}
          aria-label="Clear conversation history"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium bg-black/90 border border-blue-900/60 text-blue-400/80 hover:text-red-400 hover:border-red-500/50 transition-all ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Chat</span>
        </button>
      )}
    </div>
  );
}
