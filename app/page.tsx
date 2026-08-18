import VoiceAgent from "@/app/components/VoiceAgent";
import LeadsDashboard from "@/app/components/LeadsDashboard";
import {
  Activity,
  Sparkles,
  CheckCircle2,
  Mic,
  Volume2,
  Database,
} from "lucide-react";

export default function Home() {
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-between p-4 sm:p-8 md:p-12 overflow-hidden bg-slate-950 text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      
      {/* Dynamic Ambient Background Glow Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-cyan-600/15 via-indigo-600/10 to-transparent blur-3xl pointer-events-none rounded-full" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-indigo-900/10 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute top-1/3 left-0 w-[500px] h-[500px] bg-blue-900/10 blur-3xl pointer-events-none rounded-full" />

      {/* Header Navigation Bar */}
      <header className="w-full max-w-6xl flex items-center justify-between py-4 relative z-10 border-b border-slate-800/80 mb-8 sm:mb-12">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/40">
            <Activity className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                Voice AI Studio
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-500/30">
                Neon DB Active
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Multilingual Company AI Receptionist & Appointment Booking</p>
          </div>
        </div>

        {/* Live Status Badges */}
        <div className="flex items-center space-x-3">
          <div className="hidden md:flex items-center space-x-2 text-xs text-slate-300 bg-slate-900/90 px-3.5 py-1.5 rounded-full border border-slate-800 shadow-sm">
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            <span>Neon PostgreSQL</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping ml-1" />
          </div>
          <div className="hidden sm:flex items-center space-x-2 text-xs text-slate-300 bg-slate-900/90 px-3.5 py-1.5 rounded-full border border-slate-800 shadow-sm">
            <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Multilingual Voice</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="w-full max-w-4xl mx-auto flex flex-col items-center text-center relative z-10 my-4">
        
        {/* Top Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-950/80 via-slate-900 to-indigo-950/80 border border-cyan-500/30 text-xs font-semibold text-cyan-300 mb-6 shadow-xl backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
          <span>Multilingual • Neon PostgreSQL • Automated Lead Capture</span>
        </div>

        {/* Main Title */}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent max-w-3xl leading-[1.15] mb-4">
          Company AI Receptionist
        </h1>
        
        <p className="text-base sm:text-lg text-slate-400 max-w-2xl leading-relaxed mb-10">
          Speak in <b>Marathi, Hindi, English</b> or any Indian language. The AI Receptionist answers strictly from your company knowledge base and saves caller details & meeting appointments to <b>Neon PostgreSQL DB</b>!
        </p>

        {/* Main Voice Agent Component */}
        <div className="w-full my-2">
          <VoiceAgent />
        </div>

        {/* Neon PostgreSQL Leads Dashboard Component */}
        <div className="w-full my-4">
          <LeadsDashboard />
        </div>

      </div>

      {/* Feature Guarantee Pills */}
      <div className="w-full max-w-4xl mx-auto mt-16 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 relative z-10 border-t border-slate-800/60 pt-8">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Neon PostgreSQL Integration</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Name, Phone, Email & Time Capture</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Multilingual Indian Languages</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Strict Company Knowledge Base</span>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-6xl py-8 mt-16 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 relative z-10 gap-4">
        <p>© 2026 Voice AI Studio. Neon PostgreSQL AI Voice Receptionist.</p>
        <div className="flex items-center space-x-4 text-slate-400">
          <span>Powered by <code className="text-cyan-400 font-mono">Neon DB & Groq AI</code></span>
        </div>
      </footer>

    </main>
  );
}
