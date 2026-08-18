"use client";

import React, { useState } from "react";
import { useVoiceAgent } from "@/hooks/useVoiceAgent";
import VoiceStatus from "./VoiceStatus";
import VoiceButton from "./VoiceButton";
import VoiceControls from "./VoiceControls";
import Conversation from "./Conversation";
import { AlertCircle, Play, Building2, ChevronDown, ChevronUp, Save, Check } from "lucide-react";

export default function VoiceAgent() {
  const {
    status,
    messages,
    config,
    companyKnowledge,
    setCompanyKnowledge,
    recordingTime,
    errorMessage,
    autoplayBlocked,
    startRecording,
    stopRecording,
    stopAiAudio,
    toggleVoiceEnabled,
    toggleContinuousMode,
    handleManualPlay,
    clearConversation,
  } = useVoiceAgent();

  const [showKnowledgeConfig, setShowKnowledgeConfig] = useState(false);
  const [knowledgeDraft, setKnowledgeDraft] = useState(companyKnowledge);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveKnowledge = () => {
    setCompanyKnowledge(knowledgeDraft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
      
      {/* Central Interactive Voice Agent Card */}
      <div className="w-full p-8 rounded-3xl border border-slate-800 bg-slate-900/90 text-white shadow-2xl backdrop-blur-xl relative overflow-hidden flex flex-col gap-6">
        
        {/* Dynamic Glow backdrop */}
        <div
          className={`absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl transition-opacity duration-500 pointer-events-none ${
            status === "listening"
              ? "bg-rose-500/25 opacity-100 animate-pulse"
              : status === "transcribing"
              ? "bg-amber-500/25 opacity-100 animate-spin"
              : status === "thinking"
              ? "bg-indigo-500/30 opacity-100 animate-pulse"
              : status === "speaking"
              ? "bg-cyan-500/35 opacity-100 animate-pulse"
              : "bg-cyan-500/15 opacity-60"
          }`}
        />

        {/* Status Indicator Banner */}
        <VoiceStatus status={status} />

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="w-full p-3.5 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5 relative z-10 shadow-lg">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Central Large Voice Button (Tap to Talk) */}
        <VoiceButton
          status={status}
          recordingTime={recordingTime}
          onStart={startRecording}
          onStop={stopRecording}
        />

        {/* Autoplay restriction fallback button */}
        {autoplayBlocked && (
          <div className="w-full pt-1 flex items-center justify-center relative z-10">
            <button
              onClick={handleManualPlay}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition-all animate-bounce"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>▶️ Play AI Response</span>
            </button>
          </div>
        )}

        {/* Voice Controls (Continuous Mode, Voice ON/OFF, Stop AI, Clear) */}
        <VoiceControls
          status={status}
          config={config}
          hasMessages={messages.length > 0}
          onToggleVoice={toggleVoiceEnabled}
          onToggleContinuous={toggleContinuousMode}
          onStopAi={stopAiAudio}
          onClear={clearConversation}
        />

        {/* Company Receptionist Knowledge Base Configurator Toggle */}
        <div className="w-full pt-4 border-t border-slate-800/80 relative z-10">
          <button
            onClick={() => setShowKnowledgeConfig(!showKnowledgeConfig)}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950/80 hover:bg-slate-950 border border-slate-800 text-xs font-semibold text-cyan-300 flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-400" />
              <span>🏢 Company Receptionist Knowledge Base</span>
            </div>
            {showKnowledgeConfig ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showKnowledgeConfig && (
            <div className="mt-3 p-4 rounded-2xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-3">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Paste or edit your company data below. The AI Receptionist will answer callers <b>strictly and exclusively</b> from this knowledge base!
              </p>

              <textarea
                value={knowledgeDraft}
                onChange={(e) => setKnowledgeDraft(e.target.value)}
                rows={8}
                placeholder="Enter Company Name, Hours, Contact, Services, Pricing, FAQs..."
                className="w-full p-3 rounded-xl bg-slate-900 text-slate-200 border border-slate-800 text-xs font-mono focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 resize-y"
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-500">
                  {knowledgeDraft.length} characters
                </span>

                <button
                  onClick={handleSaveKnowledge}
                  className="py-2 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-cyan-950/50"
                >
                  {savedNotice ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-slate-950" />
                      <span>Knowledge Saved!</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 text-slate-950" />
                      <span>Save Knowledge Base</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Conversation History Stream Component */}
      <Conversation messages={messages} status={status} />

    </div>
  );
}