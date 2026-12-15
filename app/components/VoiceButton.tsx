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
    <div className="flex flex-col items-center justify-center py-2 relative z-10 gap-4">
      {/* Outer Halo Rings */}
      <div className="relative flex items-center justify-center">
        {isListening && (
          <>
            <div className="absolute w-44 h-44 rounded-full bg-blue-500/20 animate-ping pointer-events-none" />
            <div className="absolute w-36 h-36 rounded-full border-2 border-blue-400/60 animate-pulse pointer-events-none" />
          </>
        )}
        {isSpeaking && (
          <>
            <div className="absolute w-44 h-44 rounded-full bg-sky-400/20 animate-ping pointer-events-none" />
            <div className="absolute w-36 h-36 rounded-full border-2 border-sky-400/60 animate-pulse pointer-events-none" />
          </>
        )}
        {isThinking && (
          <div className="absolute w-40 h-40 rounded-full border-2 border-dashed border-indigo-500/60 animate-spin pointer-events-none" />
        )}

        {/* Central Futuristic Voice Orb Button */}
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
          className={`w-32 h-32 rounded-full flex flex-col items-center justify-center transition-all duration-300 shadow-2xl active:scale-95 group focus:outline-none focus:ring-4 focus:ring-blue-500/40 relative overflow-hidden ${
            isListening
              ? "bg-gradient-to-tr from-blue-700 via-blue-600 to-sky-400 text-white shadow-blue-950/90 scale-105 ring-4 ring-blue-500/50"
              : isTranscribing
              ? "bg-gradient-to-tr from-blue-900 via-sky-600 to-blue-400 text-white shadow-blue-950/90 animate-pulse cursor-not-allowed ring-4 ring-sky-500/40"
              : isThinking
              ? "bg-gradient-to-tr from-indigo-900 via-blue-700 to-indigo-500 text-white shadow-indigo-950/90 animate-pulse cursor-not-allowed ring-4 ring-indigo-500/40"
              : isSpeaking
              ? "bg-gradient-to-tr from-sky-500 via-blue-600 to-indigo-700 text-white shadow-blue-950/90 hover:scale-105 ring-4 ring-sky-400/50"
              : "bg-gradient-to-tr from-blue-700 via-blue-600 to-sky-500 hover:from-blue-600 hover:via-blue-500 hover:to-sky-400 text-white shadow-blue-950/90 hover:scale-105 ring-4 ring-blue-500/30"
          }`}
        >
          {/* Subtle Inner Glass Highlight */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-black/30 pointer-events-none" />

          {isTranscribing ? (
            <Loader2 className="w-9 h-9 animate-spin text-sky-100 relative z-10" />
          ) : isThinking ? (
            <Brain className="w-9 h-9 animate-bounce text-indigo-100 relative z-10" />
          ) : isSpeaking ? (
            <Volume2 className="w-9 h-9 animate-pulse text-sky-100 relative z-10" />
          ) : isListening ? (
            <Square className="w-9 h-9 text-white relative z-10" />
          ) : (
            <Mic className="w-9 h-9 text-blue-100 group-hover:scale-110 transition-transform duration-200 relative z-10" />
          )}

          <span className="text-[11px] font-extrabold tracking-wider mt-1.5 uppercase relative z-10">
            {isListening
              ? "Stop"
              : isTranscribing
              ? "Transcribing"
              : isThinking
              ? "Thinking"
              : isSpeaking
              ? "Interrupt"
              : "Tap to Speak"}
          </span>
        </button>
      </div>

      {/* Timer & Status Label */}
      <div className="flex items-center gap-2">
        {isListening ? (
          <span className="text-xs font-mono text-blue-200 bg-blue-950/90 px-3.5 py-1 rounded-full border border-blue-500/50 font-semibold shadow-inner flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
            <span>Recording: {formatTime(recordingTime)}</span>
          </span>
        ) : (
          <span className="text-xs font-medium text-blue-300/80 bg-black/80 px-3.5 py-1 rounded-full border border-blue-900/60 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
            <span>Click to start conversation</span>
          </span>
        )}
      </div>
    </div>
  );
}
