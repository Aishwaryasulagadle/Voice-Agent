"use client";

import React, { useRef, useEffect } from "react";
import { Message, AgentStatus } from "@/types/voice";
import { Bot, User, MessageSquare, Loader2, Brain, Volume2 } from "lucide-react";

interface ConversationProps {
  messages: Message[];
  status: AgentStatus;
}

export default function Conversation({ messages, status }: ConversationProps) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  const isTranscribing = status === "transcribing";
  const isThinking = status === "thinking";
  const isSpeaking = status === "speaking";

  const formatTimestamp = (ts: number) => {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="w-full flex flex-col rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl overflow-hidden backdrop-blur-xl">
      {/* Conversation Header */}
      <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-950/80 border border-indigo-500/30 text-indigo-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase">
              AI Voice Agent Conversation
            </h3>
            <p className="text-[11px] text-slate-400">Step 6: Production Conversational Pipeline</p>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div className="p-5 max-h-96 overflow-y-auto flex flex-col gap-4 scrollbar-thin scrollbar-thumb-slate-800">
        {messages.length === 0 && !isTranscribing && !isThinking && !isSpeaking ? (
          <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500 gap-2">
            <MessageSquare className="w-10 h-10 text-slate-700 stroke-1" />
            <p className="text-xs font-medium text-slate-400">No conversation yet.</p>
            <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed">
              Tap the central microphone button and speak into your mic. The AI will listen, understand, respond, and speak back automatically!
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 p-4 rounded-2xl text-xs leading-relaxed transition-all shadow-sm ${
                  msg.role === "user"
                    ? "bg-cyan-950/40 border border-cyan-500/25 text-cyan-100 ml-auto max-w-[88%]"
                    : "bg-indigo-950/40 border border-indigo-500/25 text-indigo-100 mr-auto max-w-[88%]"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl shrink-0 ${
                    msg.role === "user"
                      ? "bg-cyan-900/60 text-cyan-300 border border-cyan-500/30"
                      : "bg-indigo-900/60 text-indigo-300 border border-indigo-500/30"
                  }`}
                >
                  {msg.role === "user" ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div className="flex flex-col gap-1 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[11px] text-slate-200">
                      {msg.role === "user" ? "You" : "AI"}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {formatTimestamp(msg.timestamp)}
                    </span>
                  </div>
                  <p className="text-slate-100 select-text font-sans">{msg.content}</p>
                </div>
              </div>
            ))}

            {isTranscribing && (
              <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs animate-pulse max-w-[80%]">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>⏳ Converting speech to text...</span>
              </div>
            )}

            {isThinking && (
              <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs animate-pulse max-w-[80%]">
                <Brain className="w-4 h-4 animate-bounce text-indigo-400" />
                <span>🧠 AI is thinking...</span>
              </div>
            )}

            {isSpeaking && (
              <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-cyan-950/50 border border-cyan-500/40 text-cyan-200 text-xs animate-pulse max-w-[80%]">
                <Volume2 className="w-4 h-4 text-cyan-400 animate-pulse" />
                <span>🔊 AI is speaking...</span>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
