"use client";

import React from "react";
import { Mic, Square, Loader2, Brain, Volume2 } from "lucide-react";
import { AgentStatus } from "@/types/voice";

interface VoiceButtonProps {
  status: AgentStatus;
  recordingTime: number;
  onStart: () => void;
  onStop: () => void;
}

export default function VoiceButton({
  status,
  recordingTime,
  onStart,
  onStop,
}: VoiceButtonProps) {
  const isListening = status === "listening";
  const isTranscribing = status === "transcribing";
  const isThinking = status === "thinking";
  const isSpeaking = status === "speaking";
  const isProcessing = isTranscribing || isThinking;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col items-center justify-center py-4 relative z-10 gap-3">
      {/* Central Large Voice Button */}
      <div className="relative flex items-center justify-center">
        {/* Pulsing ring during listening */}
        {isListening && (
          <div className="absolute w-36 h-36 rounded-full border-2 border-rose-500/40 animate-ping pointer-events-none" />
        )}
        {isSpeaking && (
          <div className="absolute w-36 h-36 rounded-full border-2 border-cyan-400/40 animate-ping pointer-events-none" />
        )}

        <button
          onClick={isListening ? onStop : onStart}
          disabled={isProcessing}
          aria-label={
            isListening
              ? "Stop recording voice input"
              : isProcessing
              ? "Processing audio request"
              : "Start voice conversation"
          }
          className={`w-32 h-32 rounded-full flex flex-col items-center justify-center transition-all duration-300 shadow-2xl active:scale-95 group focus:outline-none focus:ring-4 focus:ring-slate-700/50 ${
            isListening
              ? "bg-gradient-to-tr from-rose-600 to-red-500 text-white shadow-rose-950/80 scale-105"
              : isTranscribing
              ? "bg-gradient-to-tr from-amber-600 to-amber-500 text-white shadow-amber-950/80 animate-pulse cursor-not-allowed"
              : isThinking
              ? "bg-gradient-to-tr from-indigo-600 to-cyan-600 text-white shadow-indigo-950/80 animate-pulse cursor-not-allowed"
              : isSpeaking
              ? "bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-cyan-950/80 hover:scale-105"
              : "bg-gradient-to-tr from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-cyan-950/80 hover:scale-105"
          }`}
        >
          {isTranscribing ? (
            <Loader2 className="w-10 h-10 animate-spin text-amber-100" />
          ) : isThinking ? (
            <Brain className="w-10 h-10 animate-bounce text-indigo-100" />
          ) : isSpeaking ? (
            <Volume2 className="w-10 h-10 animate-pulse text-cyan-100" />
          ) : isListening ? (
            <Square className="w-10 h-10 text-white" />
          ) : (
            <Mic className="w-10 h-10 text-cyan-100 group-hover:scale-110 transition-transform" />
          )}

          <span className="text-[11px] font-bold tracking-wide mt-2">
            {isListening
              ? "Stop"
              : isTranscribing
              ? "Transcribing"
              : isThinking
              ? "Thinking"
              : isSpeaking
              ? "Tap to Interrupt"
              : "Tap to Talk"}
          </span>
        </button>
      </div>

      {/* Timer display during listening */}
      {isListening && (
        <span className="text-xs font-mono text-rose-400 bg-rose-950/60 px-3.5 py-1 rounded-full border border-rose-500/30 font-semibold">
          {formatTime(recordingTime)}
        </span>
      )}
    </div>
  );
}
