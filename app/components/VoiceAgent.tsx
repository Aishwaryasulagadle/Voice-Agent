"use client";

import React, { useState } from "react";
import { useVoiceAgent } from "@/hooks/useVoiceAgent";
import VoiceStatus from "./VoiceStatus";
import VoiceButton from "./VoiceButton";
import VoiceControls from "./VoiceControls";
import AudioVisualizer from "./AudioVisualizer";
import QuickPrompts from "./QuickPrompts";
import Conversation from "./Conversation";
import LeadsDashboard from "./LeadsDashboard";
import {
  AlertCircle,
  Play,
  Building2,
  ChevronDown,
  ChevronUp,
  Save,
  Check,
} from "lucide-react";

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
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Interactive Voice Studio Card */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        <div className="w-full p-6 sm:p-7 rounded-3xl border border-blue-900/60 bg-black/90 text-white shadow-2xl shadow-blue-950/40 backdrop-blur-2xl relative overflow-hidden flex flex-col gap-5">
          {/* Dynamic Glow backdrop */}
          <div
            className={`absolute -top-24 -right-24 h-56 w-56 rounded-full blur-3xl transition-opacity duration-700 pointer-events-none ${
              status === "listening"
                ? "bg-blue-600/30 opacity-100 animate-pulse"
                : status === "transcribing"
                ? "bg-sky-500/30 opacity-100 animate-spin"
                : status === "thinking"
                ? "bg-indigo-600/35 opacity-100 animate-pulse"
                : status === "speaking"
                ? "bg-blue-500/40 opacity-100 animate-pulse"
                : "bg-blue-600/20 opacity-70"
            }`}
          />

          {/* Status Indicator Banner */}
          <VoiceStatus status={status} />

          {/* Error Alert Banner */}
          {errorMessage && (
            <div className="w-full p-3.5 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs flex items-start gap-2.5 relative z-10 shadow-lg">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Central Voice Button */}
          <VoiceButton
            status={status}
            recordingTime={recordingTime}
            onStart={startRecording}
            onStop={stopRecording}
          />

          {/* Audio Waveform Spectrum Visualizer */}
          <AudioVisualizer status={status} />

          {/* Autoplay restriction fallback button */}
          {autoplayBlocked && (
            <div className="w-full pt-1 flex items-center justify-center relative z-10">
              <button
                onClick={handleManualPlay}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-500 hover:to-sky-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-950/80 transition-all animate-bounce"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>▶️ Click to Play AI Voice Audio</span>
              </button>
            </div>
          )}

          {/* Voice Controls (Continuous Mode, Voice ON/OFF, Clear) */}
          <VoiceControls
            status={status}
            config={config}
            hasMessages={messages.length > 0}
            onToggleVoice={toggleVoiceEnabled}
            onToggleContinuous={toggleContinuousMode}
            onStopAi={stopAiAudio}
            onClear={clearConversation}
          />

          {/* Quick Prompts & Language Helpers */}
          <QuickPrompts />

          {/* Company Knowledge Base Configurator Drawer */}
          <div className="w-full pt-4 border-t border-blue-950/80 relative z-10">
            <button
              onClick={() => setShowKnowledgeConfig(!showKnowledgeConfig)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-950/40 hover:bg-blue-950/80 border border-blue-900/60 text-xs font-semibold text-blue-300 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-400" />
                <span>🏢 Custom Company Knowledge Base</span>
              </div>
              {showKnowledgeConfig ? (
                <ChevronUp className="w-4 h-4 text-blue-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-blue-400" />
              )}
            </button>

            {showKnowledgeConfig && (
              <div className="mt-3 p-4 rounded-2xl bg-black/95 border border-blue-900/80 flex flex-col gap-3 shadow-xl shadow-black">
                <p className="text-[11px] text-blue-200/70 leading-relaxed">
                  Provide company details, business hours, services, and FAQ rules. The AI receptionist replies strictly from this ground truth!
                </p>

                <textarea
                  value={knowledgeDraft}
                  onChange={(e) => setKnowledgeDraft(e.target.value)}
                  rows={8}
                  placeholder="Enter Company Name, Hours, Contact, Services, Pricing, FAQs..."
                  className="w-full p-3 rounded-xl bg-black border border-blue-900/80 text-blue-100 text-xs font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-y"
                />

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-blue-400/60">
                    {knowledgeDraft.length} characters
                  </span>

                  <button
                    onClick={handleSaveKnowledge}
                    className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-blue-950"
                  >
                    {savedNotice ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-white" />
                        <span>Knowledge Saved!</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5 text-white" />
                        <span>Save Knowledge Base</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Live Conversation Stream & Neon DB CRM */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        {/* Live Conversation Stream Component */}
        <Conversation messages={messages} status={status} />

        {/* Neon PostgreSQL Leads & Appointments Dashboard Component */}
        <LeadsDashboard />
      </div>
    </div>
  );
}