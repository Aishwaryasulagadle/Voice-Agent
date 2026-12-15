"use client";

import React, { useRef, useEffect, useState } from "react";
import { Message, AgentStatus } from "@/types/voice";
import {
  Bot,
  User,
  MessageSquare,
  Loader2,
  Brain,
  Volume2,
  Copy,
  Check,
} from "lucide-react";

interface ConversationProps {
  messages: Message[];
  status: AgentStatus;
}

export default function Conversation({ messages, status }: ConversationProps) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const copyMessage = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="w-full flex flex-col rounded-3xl border border-blue-900/60 bg-black/90 shadow-2xl shadow-blue-950/40 overflow-hidden backdrop-blur-2xl h-full min-h-[480px]">
      {/* Conversation Header */}
      <div className="flex items-center justify-between p-4 sm:p-5 border-b border-blue-950/80 bg-black/80">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-blue-950/80 border border-blue-600/40 text-blue-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-2">
              <span>Live Conversation Stream</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-600/40">
                {messages.length} {messages.length === 1 ? "Message" : "Messages"}
              </span>
            </h3>
            <p className="text-[11px] text-blue-300/70">
              Multilingual Speech Recognition & LLM Knowledge Reasoning
            </p>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div className="p-4 sm:p-5 flex-1 overflow-y-auto flex flex-col gap-3.5 max-h-[500px]">
        {messages.length === 0 && !isTranscribing && !isThinking && !isSpeaking ? (
          <div className="my-auto py-12 flex flex-col items-center justify-center text-center text-blue-400/50 gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-950/40 border border-blue-900/60 flex items-center justify-center">
              <MessageSquare className="w-6 h-6 text-blue-500/60 stroke-1" />
            </div>
            <div>
              <p className="text-xs font-semibold text-blue-200">Ready for Voice Input</p>
              <p className="text-[11px] text-blue-300/60 max-w-xs mt-1 leading-relaxed">
                Click the microphone button and start speaking in Marathi, Hindi, or English. Live transcripts will appear here instantly.
              </p>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`group flex items-start gap-2.5 text-xs leading-relaxed transition-all ${
                    isUser ? "ml-auto max-w-[85%]" : "mr-auto max-w-[85%]"
                  }`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-lg bg-blue-950 border border-blue-600/40 text-blue-300 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`p-3.5 rounded-2xl flex flex-col gap-1.5 relative shadow-md ${
                      isUser
                        ? "bg-blue-900/40 border border-blue-500/50 text-blue-100 rounded-tr-sm"
                        : "bg-blue-950/30 border border-blue-900/60 text-blue-100 rounded-tl-sm"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] text-blue-300/70">
                      <span className={`font-semibold ${isUser ? "text-blue-300" : "text-sky-300"}`}>
                        {isUser ? "You (Caller)" : "AI Receptionist"}
                      </span>
                      <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                        <span className="font-mono">{formatTimestamp(msg.timestamp)}</span>
                        <button
                          onClick={() => copyMessage(msg.content, msg.id)}
                          className="hover:text-blue-300 p-0.5 rounded transition-colors"
                          title="Copy text"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-white leading-relaxed select-text font-sans">
                      {msg.content}
                    </p>
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm shadow-blue-600/40">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })}

            {isTranscribing && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-blue-950/80 border border-blue-500/50 text-blue-200 text-xs animate-pulse max-w-[80%] mr-auto">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                <span>Transcribing caller speech...</span>
              </div>
            )}

            {isThinking && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-blue-950/80 border border-blue-500/50 text-blue-200 text-xs animate-pulse max-w-[80%] mr-auto">
                <Brain className="w-3.5 h-3.5 animate-bounce text-blue-400" />
                <span>AI evaluating knowledge base & scheduling appointments...</span>
              </div>
            )}

            {isSpeaking && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-blue-900/60 border border-blue-400/60 text-blue-100 text-xs animate-pulse max-w-[80%] mr-auto">
                <Volume2 className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
                <span>Speaking response to caller...</span>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
