"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  AlertCircle,
  Play,
  Pause,
  Loader2,
  Bot,
  User,
  Trash2,
  Sparkles,
  Brain,
  MessageSquare,
} from "lucide-react";

/**
 * Step 5 Conversation Message Schema
 */
export type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
};

/**
 * Step 5 Recording & AI Status Flow
 */
export type RecordingStatus =
  | "Ready to talk"
  | "Listening..."
  | "Transcribing..."
  | "Thinking..."
  | "Speaking..."
  | "Recording stopped";

export interface VoiceRecorderProps {
  onAiResponseComplete?: (aiText: string) => void;
}

export default function VoiceRecorder({ onAiResponseComplete }: VoiceRecorderProps) {
  // Complete Step 5 Status Flow
  const [status, setStatus] = useState<RecordingStatus>("Ready to talk");
  const [recordingTime, setRecordingTime] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 4 & 5 Conversation History State
  const [messages, setMessages] = useState<Message[]>([]);

  // Step 5 AI Audio & Autoplay Fallback State
  const [aiAudioUrl, setAiAudioUrl] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);

  // Mic Audio Playback Preview State
  const [micAudioBlob, setMicAudioBlob] = useState<Blob | null>(null);
  const [micAudioUrl, setMicAudioUrl] = useState<string | null>(null);
  const [isMicPlaybackPlaying, setIsMicPlaybackPlaying] = useState<boolean>(false);

  // Web API Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const micAudioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const aiAudioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll conversation to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  // Cleanup audio resources on unmount
  useEffect(() => {
    return () => {
      stopMicrophoneStream();
      stopAiAudioPlayback();
      if (micAudioUrl) {
        URL.revokeObjectURL(micAudioUrl);
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [micAudioUrl]);

  /**
   * Release active microphone tracks
   */
  const stopMicrophoneStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  /**
   * Immediately stop any currently playing AI audio and revoke object URL
   */
  const stopAiAudioPlayback = () => {
    if (aiAudioRef.current) {
      try {
        aiAudioRef.current.pause();
        aiAudioRef.current.currentTime = 0;
      } catch (e) {
        // Ignored
      }
      aiAudioRef.current = null;
    }

    if (aiAudioUrl) {
      URL.revokeObjectURL(aiAudioUrl);
      setAiAudioUrl(null);
    }

    setAutoplayBlocked(false);
    if (status === "Speaking...") {
      setStatus("Ready to talk");
    }
  };

  /**
   * Step 2 & 5: Start Microphone Voice Recording
   */
  const startRecording = async () => {
    // Stop any existing AI audio playback first
    stopAiAudioPlayback();

    // Reset temporary states
    setErrorMessage(null);
    setMicAudioBlob(null);
    if (micAudioUrl) {
      URL.revokeObjectURL(micAudioUrl);
      setMicAudioUrl(null);
    }
    audioChunksRef.current = [];
    setRecordingTime(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      let mimeType = "audio/webm";
      if (!MediaRecorder.isTypeSupported("audio/webm")) {
        if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
          mimeType = "audio/ogg";
        } else {
          mimeType = "";
        }
      }

      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const finalMimeType = mediaRecorder.mimeType || "audio/webm";
        const recordedBlob = new Blob(audioChunksRef.current, { type: finalMimeType });
        const newAudioUrl = URL.createObjectURL(recordedBlob);

        setMicAudioBlob(recordedBlob);
        setMicAudioUrl(newAudioUrl);

        stopMicrophoneStream();

        if (recordedBlob.size > 0) {
          await processVoicePipeline(recordedBlob);
        } else {
          setErrorMessage("Recorded audio was empty. Please try speaking again.");
          setStatus("Ready to talk");
        }
      };

      mediaRecorder.start(100);
      setStatus("Listening...");

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error("Microphone access error:", err);
      stopMicrophoneStream();
      setStatus("Ready to talk");

      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setErrorMessage("Microphone permission denied. Please allow microphone access in your browser.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setErrorMessage("No microphone device found on your system.");
      } else {
        setErrorMessage(err.message || "Failed to access microphone.");
      }
    }
  };

  /**
   * Stop Recording
   */
  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      stopMicrophoneStream();
    }
  };

  /**
   * Complete Pipeline Execution:
   * 1. Speech-to-Text (/api/transcribe)
   * 2. AI Reasoning (/api/chat)
   * 3. Text-to-Speech (/api/speak) & Auto Playback
   */
  const processVoicePipeline = async (blob: Blob) => {
    // ----------------------------------------------------
    // STEP 3: Speech-to-Text Transcription
    // ----------------------------------------------------
    setStatus("Transcribing...");
    setErrorMessage(null);

    let userTranscribedText = "";

    try {
      const fileExtension = blob.type.includes("mp4") ? "mp4" : "webm";
      const audioFile = new File([blob], `speech.${fileExtension}`, {
        type: blob.type || "audio/webm",
      });

      const formData = new FormData();
      formData.append("file", audioFile);

      const transcribeRes = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      const transcribeData = await transcribeRes.json();

      if (!transcribeRes.ok) {
        throw new Error(transcribeData.error || "Failed to transcribe audio.");
      }

      userTranscribedText = transcribeData.text?.trim() || "";

      if (!userTranscribedText) {
        setErrorMessage("No speech could be recognized in the recording. Please try speaking again.");
        setStatus("Ready to talk");
        return;
      }
    } catch (err: any) {
      console.error("Transcription step error:", err);
      setErrorMessage(err.message || "Sorry, I couldn't transcribe that audio. Please try again.");
      setStatus("Ready to talk");
      return;
    }

    // Append user transcribed text to conversation state
    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const newUserMessage: Message = {
      role: "user",
      content: userTranscribedText,
      timestamp,
    };

    const updatedHistory = [...messages, newUserMessage];
    setMessages(updatedHistory);

    // ----------------------------------------------------
    // STEP 4: AI Reasoning Chat API (/api/chat)
    // ----------------------------------------------------
    setStatus("Thinking...");
    let aiTextResponse = "";

    try {
      const chatRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userTranscribedText,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const chatData = await chatRes.json();

      if (!chatRes.ok) {
        throw new Error(chatData.error || "Failed to generate AI response.");
      }

      aiTextResponse = chatData.response?.trim() || "";

      if (!aiTextResponse) {
        setErrorMessage("AI generated an empty response.");
        setStatus("Ready to talk");
        return;
      }

      const newAiMessage: Message = {
        role: "assistant",
        content: aiTextResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, newAiMessage]);

      if (onAiResponseComplete) {
        onAiResponseComplete(aiTextResponse);
      }
    } catch (err: any) {
      console.error("AI reasoning step error:", err);
      setErrorMessage(err.message || "Sorry, I couldn't process that request right now. Please try again.");
      setStatus("Ready to talk");
      return;
    }

    // ----------------------------------------------------
    // STEP 5: Text-to-Speech & Auto Voice Playback (/api/speak)
    // ----------------------------------------------------
    await generateAndPlayAiSpeech(aiTextResponse);
  };

  /**
   * Step 5 Text-to-Speech synthesis and automatic playback
   */
  const generateAndPlayAiSpeech = async (textToSpeak: string) => {
    setStatus("Speaking...");

    try {
      const speakRes = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToSpeak }),
      });

      if (!speakRes.ok) {
        const errorJson = await speakRes.json();
        throw new Error(errorJson.error || "Failed to synthesize AI speech.");
      }

      const speechBlob = await speakRes.blob();
      const url = URL.createObjectURL(speechBlob);
      setAiAudioUrl(url);

      const audio = new Audio(url);
      aiAudioRef.current = audio;

      audio.onended = () => {
        stopAiAudioPlayback();
        setStatus("Ready to talk");
      };

      audio.onerror = () => {
        console.error("Audio playback error");
        setErrorMessage("Sorry, I couldn't play the voice response. Please try again.");
        stopAiAudioPlayback();
        setStatus("Ready to talk");
      };

      // Attempt automatic playback
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err: any) => {
          console.warn("Browser autoplay restricted:", err);
          setAutoplayBlocked(true);
        });
      }
    } catch (err: any) {
      console.error("TTS step error:", err);
      setErrorMessage(err.message || "Sorry, I couldn't play the voice response. Please try again.");
      stopAiAudioPlayback();
      setStatus("Ready to talk");
    }
  };

  /**
   * Manual play button handler when browser blocks autoplay
   */
  const handleManualPlay = () => {
    if (aiAudioRef.current) {
      setAutoplayBlocked(false);
      aiAudioRef.current.play().catch((err) => {
        console.error("Manual playback error:", err);
        setErrorMessage("Failed to play audio. Please check your speaker output.");
      });
    }
  };

  /**
   * Clear Conversation History
   */
  const clearConversation = () => {
    stopAiAudioPlayback();
    setMessages([]);
    setErrorMessage(null);
    setMicAudioBlob(null);
    if (micAudioUrl) {
      URL.revokeObjectURL(micAudioUrl);
      setMicAudioUrl(null);
    }
    setStatus("Ready to talk");
  };

  /**
   * Mic audio preview toggle
   */
  const toggleMicPlayback = () => {
    if (!micAudioPlayerRef.current) return;
    if (isMicPlaybackPlaying) {
      micAudioPlayerRef.current.pause();
      setIsMicPlaybackPlaying(false);
    } else {
      micAudioPlayerRef.current.play();
      setIsMicPlaybackPlaying(true);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const isRecording = status === "Listening...";
  const isTranscribing = status === "Transcribing...";
  const isThinking = status === "Thinking...";
  const isSpeaking = status === "Speaking...";
  const isProcessing = isRecording || isTranscribing || isThinking || isSpeaking;

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
      
      {/* Voice Controller & Status Display Card */}
      <div className="w-full p-8 rounded-3xl border border-slate-800 bg-slate-900/90 text-white shadow-2xl backdrop-blur-xl relative overflow-hidden flex flex-col gap-6">
        
        {/* Dynamic Glow backdrop */}
        <div
          className={`absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl transition-opacity duration-500 pointer-events-none ${
            isRecording
              ? "bg-rose-500/25 opacity-100 animate-pulse"
              : isTranscribing
              ? "bg-amber-500/25 opacity-100 animate-spin"
              : isThinking
              ? "bg-indigo-500/30 opacity-100 animate-pulse"
              : isSpeaking
              ? "bg-cyan-500/35 opacity-100 animate-pulse"
              : "bg-cyan-500/15 opacity-60"
          }`}
        />

        {/* Header Status Indicator */}
        <div className="w-full flex items-center justify-between pb-4 border-b border-slate-800/80 relative z-10">
          <div className="flex items-center gap-2">
            <span
              className={`h-3 w-3 rounded-full ${
                isRecording
                  ? "bg-rose-500 animate-ping"
                  : isTranscribing
                  ? "bg-amber-400 animate-pulse"
                  : isThinking
                  ? "bg-indigo-400 animate-pulse"
                  : isSpeaking
                  ? "bg-cyan-400 animate-ping"
                  : "bg-emerald-400"
              }`}
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {isRecording
                ? "🎙️ Listening..."
                : isTranscribing
                ? "⏳ Transcribing..."
                : isThinking
                ? "🤔 Thinking..."
                : isSpeaking
                ? "🔊 AI is speaking..."
                : "🎤 Ready to talk"}
            </span>
          </div>

          {isRecording && (
            <div className="text-xs font-mono text-rose-400 bg-rose-950/60 px-3 py-1 rounded-full border border-rose-500/30 font-semibold">
              {formatTime(recordingTime)}
            </div>
          )}
        </div>

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="w-full p-3.5 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5 relative z-10 shadow-lg">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Central Visual Display */}
        <div className="flex flex-col items-center justify-center py-3 relative z-10">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <div className="absolute w-36 h-36 rounded-full border-2 border-rose-500/40 animate-ping pointer-events-none" />
            )}
            {isSpeaking && (
              <div className="absolute w-36 h-36 rounded-full border-2 border-cyan-400/40 animate-ping pointer-events-none" />
            )}

            <div
              className={`w-28 h-28 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 ${
                isRecording
                  ? "bg-gradient-to-tr from-rose-600 to-rose-500 text-white shadow-rose-950/80 scale-105"
                  : isTranscribing
                  ? "bg-gradient-to-tr from-amber-600 to-amber-500 text-white shadow-amber-950/80 animate-pulse"
                  : isThinking
                  ? "bg-gradient-to-tr from-indigo-600 to-cyan-600 text-white shadow-indigo-950/80 animate-pulse"
                  : isSpeaking
                  ? "bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-cyan-950/80 scale-105"
                  : "bg-slate-800 text-cyan-400 border border-slate-700/60"
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="w-10 h-10 animate-spin text-amber-100" />
              ) : isThinking ? (
                <Brain className="w-10 h-10 animate-bounce text-indigo-100" />
              ) : isSpeaking ? (
                <Volume2 className="w-10 h-10 animate-pulse text-cyan-100" />
              ) : (
                <Mic className={`w-10 h-10 ${isRecording ? "animate-pulse" : ""}`} />
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons: 🎤 Start Talking, ⏹️ Stop Recording & ⏹️ Stop AI */}
        <div className="grid grid-cols-2 gap-3 relative z-10">
          <button
            onClick={startRecording}
            disabled={isProcessing}
            className={`flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-xs font-semibold transition-all shadow-lg ${
              isProcessing
                ? "bg-slate-800 text-slate-500 border border-slate-800 cursor-not-allowed"
                : "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-cyan-950/60 active:scale-95"
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>🎤 Start Talking</span>
          </button>

          {isRecording ? (
            <button
              onClick={stopRecording}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-semibold shadow-lg shadow-rose-950/60 active:scale-95 transition-all"
            >
              <Square className="w-4 h-4" />
              <span>⏹️ Stop Recording</span>
            </button>
          ) : isSpeaking ? (
            <button
              onClick={stopAiAudioPlayback}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-semibold shadow-lg shadow-rose-950/60 active:scale-95 transition-all"
            >
              <VolumeX className="w-4 h-4" />
              <span>⏹️ Stop AI</span>
            </button>
          ) : (
            <button
              disabled
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-slate-800 text-slate-500 border border-slate-800 text-xs font-semibold cursor-not-allowed"
            >
              <Square className="w-4 h-4" />
              <span>⏹️ Stop Recording</span>
            </button>
          )}
        </div>

        {/* Autoplay restriction fallback button */}
        {autoplayBlocked && (
          <div className="w-full pt-2 flex items-center justify-center relative z-10">
            <button
              onClick={handleManualPlay}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition-all animate-bounce"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>▶️ Play AI Response</span>
            </button>
          </div>
        )}

        {/* Mic Recording Preview */}
        {micAudioUrl && micAudioBlob && (
          <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2 relative z-10">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-emerald-400 flex items-center gap-1 text-[11px]">
                <Sparkles className="w-3.5 h-3.5" /> Mic Recording Preview
              </span>
              <span className="font-mono text-[10px]">
                {(micAudioBlob.size / 1024).toFixed(1)} KB ({micAudioBlob.type})
              </span>
            </div>

            <audio
              ref={micAudioPlayerRef}
              src={micAudioUrl}
              onEnded={() => setIsMicPlaybackPlaying(false)}
              className="hidden"
            />

            <button
              onClick={toggleMicPlayback}
              className="flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 text-xs font-medium text-slate-300 transition-all"
            >
              {isMicPlaybackPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Pause Mic Audio</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Play Mic Audio</span>
                </>
              )}
            </button>
          </div>
        )}

      </div>

      {/* Step 5 Conversation Console UI */}
      <div className="w-full flex flex-col rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl overflow-hidden backdrop-blur-xl">
        
        {/* Console Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800/80 bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-950/80 border border-indigo-500/30 text-indigo-400">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase">
                AI Voice Agent Conversation
              </h3>
              <p className="text-[11px] text-slate-400">Step 5: Voice → STT → AI → TTS Speech Output</p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              onClick={clearConversation}
              className="p-2 text-xs text-slate-400 hover:text-rose-400 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/40 rounded-xl transition-all flex items-center gap-1"
              title="Clear Conversation"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear Chat</span>
            </button>
          )}
        </div>

        {/* Message Log */}
        <div className="p-5 max-h-96 overflow-y-auto flex flex-col gap-4 scrollbar-thin scrollbar-thumb-slate-800">
          {messages.length === 0 && !isTranscribing && !isThinking && !isSpeaking ? (
            <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500 gap-2">
              <MessageSquare className="w-10 h-10 text-slate-700 stroke-1" />
              <p className="text-xs font-medium text-slate-400">No conversation yet.</p>
              <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed">
                Click <b>🎤 Start Talking</b>, speak your question, then click <b>⏹️ Stop Recording</b>. The AI will transcribe your voice, generate an answer, and speak it aloud!
              </p>
            </div>
          ) : (
            <>
              {messages.map((msg, idx) => (
                <div
                  key={idx}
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
                        {msg.role === "user" ? "You:" : "🤖 AI:"}
                      </span>
                      {msg.timestamp && (
                        <span className="text-[10px] text-slate-500 font-mono">{msg.timestamp}</span>
                      )}
                    </div>
                    <p className="text-slate-100 select-text font-sans">{msg.content}</p>
                  </div>
                </div>
              ))}

              {isTranscribing && (
                <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs animate-pulse max-w-[80%]">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Transcribing your speech to text...</span>
                </div>
              )}

              {isThinking && (
                <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs animate-pulse max-w-[80%]">
                  <Brain className="w-4 h-4 animate-bounce text-indigo-400" />
                  <span>🤔 Thinking... Generating AI response...</span>
                </div>
              )}

              {isSpeaking && (
                <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-cyan-950/50 border border-cyan-500/40 text-cyan-200 text-xs animate-pulse max-w-[80%]">
                  <Volume2 className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <span>🔊 AI is speaking response aloud...</span>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

      </div>

    </div>
  );
}
