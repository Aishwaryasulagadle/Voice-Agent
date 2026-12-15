"use client";

import React from "react";
import { AgentStatus } from "@/types/voice";

interface AudioVisualizerProps {
  status: AgentStatus;
}

export default function AudioVisualizer({ status }: AudioVisualizerProps) {
  const isListening = status === "listening";
  const isSpeaking = status === "speaking";
  const isThinking = status === "thinking";
  const isTranscribing = status === "transcribing";
  const isActive = isListening || isSpeaking || isThinking || isTranscribing;

  // 16 animated audio bars
  const bars = [
    { heightClass: "h-3", activeClass: "h-9", color: "bg-blue-500" },
    { heightClass: "h-4", activeClass: "h-14", color: "bg-blue-400" },
    { heightClass: "h-2", activeClass: "h-8", color: "bg-sky-400" },
    { heightClass: "h-5", activeClass: "h-16", color: "bg-blue-600" },
    { heightClass: "h-3", activeClass: "h-12", color: "bg-blue-400" },
    { heightClass: "h-6", activeClass: "h-20", color: "bg-sky-300" },
    { heightClass: "h-2", activeClass: "h-10", color: "bg-blue-500" },
    { heightClass: "h-5", activeClass: "h-16", color: "bg-sky-400" },
    { heightClass: "h-4", activeClass: "h-18", color: "bg-blue-400" },
    { heightClass: "h-6", activeClass: "h-20", color: "bg-blue-500" },
    { heightClass: "h-3", activeClass: "h-12", color: "bg-sky-400" },
    { heightClass: "h-5", activeClass: "h-16", color: "bg-blue-600" },
    { heightClass: "h-2", activeClass: "h-8", color: "bg-blue-400" },
    { heightClass: "h-4", activeClass: "h-14", color: "bg-sky-300" },
    { heightClass: "h-3", activeClass: "h-9", color: "bg-blue-500" },
    { heightClass: "h-2", activeClass: "h-6", color: "bg-sky-400" },
  ];

  const getActiveBarColor = () => {
    if (isListening) return "bg-blue-500 shadow-blue-500/80";
    if (isTranscribing) return "bg-sky-400 shadow-sky-400/80";
    if (isThinking) return "bg-indigo-500 shadow-indigo-500/80";
    if (isSpeaking) return "bg-blue-400 shadow-blue-400/80";
    return "bg-blue-950";
  };

  return (
    <div className="w-full flex flex-col items-center justify-center gap-2 py-2">
      <div className="h-20 flex items-center justify-center gap-1.5 px-4 w-full max-w-xs">
        {bars.map((bar, idx) => {
          const delayStyle = {
            animationDelay: `${(idx % 6) * 0.12}s`,
            animationDuration: isListening ? "0.6s" : isSpeaking ? "0.8s" : "1.2s",
          };

          return (
            <div
              key={idx}
              style={isActive ? delayStyle : undefined}
              className={`w-1.5 rounded-full transition-all duration-300 ${
                isActive
                  ? `${bar.activeClass} ${getActiveBarColor()} animate-pulse shadow-sm`
                  : `${bar.heightClass} bg-blue-950/60 border border-blue-900/30`
              }`}
            />
          );
        })}
      </div>

      <div className="text-[11px] font-mono tracking-wider uppercase text-blue-300/80 flex items-center gap-1.5">
        <span
          className={`w-2 h-2 rounded-full ${
            isListening
              ? "bg-blue-500 animate-ping"
              : isSpeaking
              ? "bg-sky-400 animate-pulse"
              : isThinking
              ? "bg-indigo-400 animate-pulse"
              : isTranscribing
              ? "bg-blue-300 animate-pulse"
              : "bg-blue-900"
          }`}
        />
        <span>
          {isListening
            ? "Live Audio Inflow"
            : isSpeaking
            ? "Synthesizing Speech"
            : isThinking
            ? "Processing Neural Graph"
            : isTranscribing
            ? "Transcribing Speech"
            : "Awaiting Audio Stream"}
        </span>
      </div>
    </div>
  );
}
