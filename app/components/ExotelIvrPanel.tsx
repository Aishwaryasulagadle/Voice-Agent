"use client";

import React, { useState } from "react";
import {
  PhoneCall,
  Radio,
  Grid,
  Hash,
  Globe,
  Copy,
  Check,
  Zap,
  Server,
  Sparkles,
  Volume2,
  Cpu,
} from "lucide-react";

export default function ExotelIvrPanel() {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const exotelNumber = "09513886363";
  const ngrokHost = "dart-apron-climate.ngrok-free.dev";
  const wsUrl = `wss://${ngrokHost}/media-stream`;
  const incomingUrl = `https://${ngrokHost}/api/exotel/incoming`;
  const dtmfUrl = `https://${ngrokHost}/api/exotel/dtmf`;

  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const ivrOptions = [
    {
      digit: "1",
      title: "Web Application",
      description: "Custom portals, Next.js, APIs",
      price: "₹50,000+",
      color: "from-blue-500 to-cyan-400",
    },
    {
      digit: "2",
      title: "App Development",
      description: "iOS & Android mobile apps",
      price: "₹60,000+",
      color: "from-indigo-500 to-blue-400",
    },
    {
      digit: "3",
      title: "Meta Ads",
      description: "Facebook & Instagram campaigns",
      price: "₹15,000/mo",
      color: "from-purple-500 to-pink-400",
    },
    {
      digit: "4",
      title: "Video Services",
      description: "Promo reels & corporate video",
      price: "₹10,000+",
      color: "from-sky-500 to-teal-400",
    },
  ];

  return (
    <div className="w-full rounded-3xl border border-blue-900/60 bg-black/90 p-5 sm:p-6 shadow-2xl shadow-blue-950/40 backdrop-blur-2xl relative overflow-hidden flex flex-col gap-5">
      {/* Background ambient lighting */}
      <div className="absolute -top-16 -left-16 h-48 w-48 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-950/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 text-white shadow-lg shadow-blue-600/30">
            <PhoneCall className="w-5 h-5 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-white tracking-wide uppercase">
                Exotel Phone IVR & Voicebot
              </h3>
              <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-600/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                ACTIVE
              </span>
            </div>
            <p className="text-[11px] text-blue-300/70">
              Live PSTN ExoPhone Stream • Real-time AI Voice • Keypad IVR Routing
            </p>
          </div>
        </div>

        {/* Live ExoPhone Pill with 1-click copy */}
        <button
          onClick={() => copyToClipboard(exotelNumber, "phone")}
          className="flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl bg-blue-950/90 hover:bg-blue-900/80 border border-blue-600/50 text-white transition-all shadow-md group"
          title="Click to copy number"
        >
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
            <span className="text-xs font-mono font-bold text-sky-200">
              {exotelNumber}
            </span>
          </div>
          {copiedField === "phone" ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-blue-400 group-hover:text-white transition-colors" />
          )}
        </button>
      </div>

      {/* Dual Column: Keypad IVR Tree & Endpoint Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: IVR Keypad Buttons Mapping */}
        <div className="p-4 rounded-2xl bg-black/60 border border-blue-950 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-200 flex items-center gap-1.5">
              <Grid className="w-3.5 h-3.5 text-blue-400" />
              <span>Keypad (DTMF) Menu Options</span>
            </span>
            <span className="text-[10px] text-blue-400/70 font-mono">
              Auto-AI on Speech
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ivrOptions.map((opt) => (
              <div
                key={opt.digit}
                className="p-2.5 rounded-xl bg-blue-950/40 border border-blue-900/50 flex items-start gap-2.5 hover:border-blue-500/50 transition-all"
              >
                <span className="w-6 h-6 rounded-lg bg-blue-900/80 border border-blue-500/40 text-blue-200 text-xs font-extrabold flex items-center justify-center shrink-0">
                  {opt.digit}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-white truncate">
                    {opt.title}
                  </span>
                  <span className="text-[10px] text-blue-300/60 truncate">
                    {opt.description}
                  </span>
                  <span className="text-[10px] font-mono text-sky-400 font-semibold mt-0.5">
                    {opt.price}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded-xl bg-blue-950/20 border border-blue-900/30 text-[11px] text-blue-300/70 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              Caller can speak naturally at any time without pressing buttons.
            </span>
          </div>
        </div>

        {/* Right: Telephony Stream Endpoints & AI Stack */}
        <div className="p-4 rounded-2xl bg-black/60 border border-blue-950 flex flex-col gap-3 justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-200 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-sky-400" />
              <span>Exotel Stream Configuration</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Node.js server.js
            </span>
          </div>

          {/* Endpoint URL Copiers */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between p-2 rounded-xl bg-blue-950/30 border border-blue-900/40 text-[11px]">
              <span className="text-blue-400 font-mono text-[10px]">WebSocket:</span>
              <span className="text-blue-200 font-mono text-[10px] truncate max-w-[170px]">
                {wsUrl}
              </span>
              <button
                onClick={() => copyToClipboard(wsUrl, "ws")}
                className="text-blue-400 hover:text-white text-[10px] flex items-center gap-1 ml-2 shrink-0"
              >
                {copiedField === "ws" ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-blue-950/30 border border-blue-900/40 text-[11px]">
              <span className="text-blue-400 font-mono text-[10px]">Passthru:</span>
              <span className="text-blue-200 font-mono text-[10px] truncate max-w-[170px]">
                {incomingUrl}
              </span>
              <button
                onClick={() => copyToClipboard(incomingUrl, "inc")}
                className="text-blue-400 hover:text-white text-[10px] flex items-center gap-1 ml-2 shrink-0"
              >
                {copiedField === "inc" ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          {/* Telephony Specs */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-blue-950/60 text-center">
            <div className="p-1.5 rounded-lg bg-blue-950/20 border border-blue-900/30">
              <span className="block text-[9px] text-blue-400 uppercase">Audio</span>
              <span className="text-[11px] font-bold text-white">8kHz PCM</span>
            </div>
            <div className="p-1.5 rounded-lg bg-blue-950/20 border border-blue-900/30">
              <span className="block text-[9px] text-blue-400 uppercase">Latency</span>
              <span className="text-[11px] font-bold text-sky-300">~400ms</span>
            </div>
            <div className="p-1.5 rounded-lg bg-blue-950/20 border border-blue-900/30">
              <span className="block text-[9px] text-blue-400 uppercase">Engine</span>
              <span className="text-[11px] font-bold text-white">Whisper + GPT</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
