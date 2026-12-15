"use client";

import React from "react";
import { Sparkles, MessageSquare, Globe2 } from "lucide-react";

interface QuickPromptsProps {
  onSelectPrompt?: (text: string) => void;
}

export default function QuickPrompts({ onSelectPrompt }: QuickPromptsProps) {
  const languages = [
    { label: "English", code: "EN", flag: "🌐" },
    { label: "मराठी", code: "MR", flag: "🇮🇳" },
    { label: "हिंदी", code: "HI", flag: "🇮🇳" },
    { label: "தமிழ்", code: "TA", flag: "🇮🇳" },
    { label: "ગુજરાતી", code: "GU", flag: "🇮🇳" },
  ];

  const examplePrompts = [
    {
      lang: "EN",
      text: "Book an appointment for John on Friday at 3:00 PM for product demo",
      category: "Appointment",
    },
    {
      lang: "MR",
      text: "नमस्कार, मला कंपनीच्या सेवा आणि अपॉइंटमेंट बद्दल माहिती हवी आहे.",
      category: "Marathi",
    },
    {
      lang: "HI",
      text: "नमस्ते, क्या आप मुझे अपनी कंसल्टिंग सेवाओं की फीस बता सकते हैं?",
      category: "Hindi",
    },
    {
      lang: "EN",
      text: "What are your business hours, office address, and support email?",
      category: "Knowledge Base",
    },
  ];

  return (
    <div className="w-full flex flex-col gap-3.5 pt-2">
      {/* Languages Supported Ribbon */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-200">
          <Globe2 className="w-3.5 h-3.5 text-blue-400" />
          <span>Supported Indian Languages</span>
        </div>
        <div className="flex items-center gap-1">
          {languages.map((l) => (
            <span
              key={l.code}
              className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-blue-950/60 border border-blue-900/60 text-blue-300 hover:text-white hover:border-blue-500 transition-colors"
            >
              {l.label}
            </span>
          ))}
        </div>
      </div>

      {/* Suggested Voice Queries */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-300/70 uppercase tracking-wider">
          <Sparkles className="w-3 h-3 text-sky-400" />
          <span>Try saying or testing</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {examplePrompts.map((p, i) => (
            <div
              key={i}
              className="group p-2.5 rounded-xl bg-black/80 hover:bg-blue-950/50 border border-blue-900/60 hover:border-blue-500/60 text-left transition-all duration-200 cursor-default"
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-600/40">
                  {p.category}
                </span>
                <MessageSquare className="w-3 h-3 text-blue-500/60 group-hover:text-blue-300 transition-colors" />
              </div>
              <p className="text-xs text-blue-100/90 leading-snug line-clamp-2">
                "{p.text}"
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
