"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Vapi from "@vapi-ai/web";
import { AgentStatus, Message, VoiceAgentConfig } from "@/types/voice";
import { DEFAULT_COMPANY_KNOWLEDGE } from "@/lib/companyKnowledge";
import { buildReceptionistSystemPrompt } from "@/lib/constants";

export function useVoiceAgent() {
  // Central State Management
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [companyKnowledge, setCompanyKnowledge] = useState<string>(DEFAULT_COMPANY_KNOWLEDGE);
  const [config, setConfig] = useState<VoiceAgentConfig>({
    continuousMode: true,
    voiceEnabled: true,
  });
  const [recordingTime, setRecordingTime] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Audio Playback & WebRTC State
  const [micAudioUrl, setMicAudioUrl] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
  const [isVapiConnected, setIsVapiConnected] = useState<boolean>(false);

  // References
  const vapiRef = useRef<Vapi | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const aiAudioRef = useRef<HTMLAudioElement | null>(null);
  const messagesRef = useRef<Message[]>([]);

  // Helper to add transcript messages
  const addTranscriptMessage = useCallback((role: "user" | "assistant", text: string) => {
    if (!text || !text.trim()) return;
    setMessages((prev) => {
      const lastMsg = prev[prev.length - 1];
      if (lastMsg && lastMsg.role === role && lastMsg.content === text.trim()) {
        return prev;
      }
      const updated = [
        ...prev,
        {
          id: Math.random().toString(36).substring(2, 9),
          role,
          content: text.trim(),
          timestamp: Date.now(),
        },
      ];
      messagesRef.current = updated;
      return updated;
    });
  }, []);

  // Save full completed conversation transcript to Neon DB
  const saveCallTranscriptToDb = useCallback(async () => {
    const currentMessages = messagesRef.current;
    if (!currentMessages || currentMessages.length === 0) return;
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "End of Call Transcript Save",
          history: currentMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
    } catch (err) {
      console.warn("Save completed call to DB error:", err);
    }
  }, []);

  // Initialize Vapi WebRTC SDK with Ejection Fallback
  useEffect(() => {
    const rawKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
    const publicKey = rawKey ? rawKey.replace(/^["']|["']$/g, "").trim() : "";

    if (publicKey && publicKey !== "your_vapi_public_key_here") {
      try {
        const vapi = new Vapi(publicKey);
        vapiRef.current = vapi;

        vapi.on("call-start", () => {
          setIsVapiConnected(true);
          setStatus("listening");
          setErrorMessage(null);
        });

        vapi.on("call-end", () => {
          setIsVapiConnected(false);
          setStatus("idle");
          saveCallTranscriptToDb();
        });

        vapi.on("speech-start", () => {
          setStatus("speaking");
        });

        vapi.on("speech-end", () => {
          setStatus("listening");
        });

        vapi.on("message", (message: any) => {
          if (message.type === "transcript" && message.transcript) {
            const role: "user" | "assistant" = message.role === "user" ? "user" : "assistant";
            if (message.transcriptType === "final") {
              addTranscriptMessage(role, message.transcript);
            }
          }
        });

        vapi.on("error", (error: any) => {
          if (error?.error?.msg?.includes("Meeting has ended") || error?.type === "daily-error") {
            setIsVapiConnected(false);
          }
        });
      } catch (err) {
        console.warn("Vapi SDK init fallback:", err);
      }
    }

    return () => {
      if (vapiRef.current) {
        try {
          vapiRef.current.stop();
          vapiRef.current.removeAllListeners();
        } catch (e) {}
      }
    };
  }, [addTranscriptMessage]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMicrophoneStream();
      stopAiAudio();
      if (micAudioUrl) {
        URL.revokeObjectURL(micAudioUrl);
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [micAudioUrl]);

  const stopMicrophoneStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const stopAiAudio = useCallback(() => {
    if (vapiRef.current && isVapiConnected) {
      try {
        vapiRef.current.stop();
      } catch (e) {}
      setIsVapiConnected(false);
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (aiAudioRef.current) {
      try {
        aiAudioRef.current.pause();
        aiAudioRef.current.currentTime = 0;
      } catch (e) {}
      aiAudioRef.current = null;
    }
    setAutoplayBlocked(false);
    setStatus("idle");
  }, [isVapiConnected]);

  const toggleVoiceEnabled = useCallback(() => {
    setConfig((prev) => {
      const nextVoiceState = !prev.voiceEnabled;
      if (!nextVoiceState) {
        stopAiAudio();
      }
      return { ...prev, voiceEnabled: nextVoiceState };
    });
  }, [stopAiAudio]);

  const toggleContinuousMode = useCallback(() => {
    setConfig((prev) => ({ ...prev, continuousMode: !prev.continuousMode }));
  }, []);

  const startRecording = useCallback(async () => {
    stopAiAudio();
    setErrorMessage(null);

    const rawAssistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
    const assistantId = rawAssistantId ? rawAssistantId.replace(/^["']|["']$/g, "").trim() : "";

    if (vapiRef.current && assistantId && assistantId !== "your_vapi_assistant_id_here") {
      try {
        setStatus("listening");
        const systemPrompt = buildReceptionistSystemPrompt(companyKnowledge);
        await vapiRef.current.start(assistantId, {
          model: {
            provider: "openai",
            model: "gpt-4o",
            temperature: 0.7,
            messages: [
              {
                role: "system",
                content: systemPrompt,
              },
            ],
          },
          firstMessage: "Hello! This is Sara speaking from JDS. How can I help you today?",
        });
        return;
      } catch (err) {
        console.warn("Vapi WebRTC start fallback to Groq pipeline:", err);
      }
    }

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

        setMicAudioUrl(newAudioUrl);
        stopMicrophoneStream();

        if (recordedBlob.size > 0) {
          await processVoicePipeline(recordedBlob);
        } else {
          setStatus("idle");
        }
      };

      mediaRecorder.start(100);
      setStatus("listening");

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error("Microphone access error:", err);
      stopMicrophoneStream();
      setStatus("idle");
      setErrorMessage("Microphone permission denied or device unavailable.");
    }
  }, [micAudioUrl, stopAiAudio, stopMicrophoneStream]);

  const stopRecording = useCallback(() => {
    if (vapiRef.current && isVapiConnected) {
      try {
        vapiRef.current.stop();
      } catch (e) {}
      setIsVapiConnected(false);
      setStatus("idle");
      saveCallTranscriptToDb();
      return;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      stopMicrophoneStream();
      setStatus("idle");
    }

    saveCallTranscriptToDb();
  }, [isVapiConnected, saveCallTranscriptToDb, stopMicrophoneStream]);

  const processVoicePipeline = async (blob: Blob) => {
    setStatus("transcribing");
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

      if (transcribeRes.ok && transcribeData.text) {
        userTranscribedText = transcribeData.text.trim();
      } else {
        userTranscribedText = await fallbackSpeechToText();
      }
    } catch (err: any) {
      userTranscribedText = await fallbackSpeechToText();
    }

    if (!userTranscribedText) {
      setStatus("idle");
      return;
    }

    addTranscriptMessage("user", userTranscribedText);

    setStatus("thinking");
    let aiTextResponse = "";

    try {
      const chatRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userTranscribedText,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          companyKnowledge,
        }),
      });

      const chatData = await chatRes.json();

      if (chatRes.ok && chatData.response) {
        aiTextResponse = chatData.response.trim();
      } else {
        aiTextResponse = generateLocalAiResponse(userTranscribedText);
      }
    } catch (err: any) {
      aiTextResponse = generateLocalAiResponse(userTranscribedText);
    }

    addTranscriptMessage("assistant", aiTextResponse);

    if (config.voiceEnabled && aiTextResponse) {
      await playAiSpeech(aiTextResponse);
    } else {
      setStatus("idle");
      if (config.continuousMode) {
        setTimeout(() => startRecording(), 400);
      }
    }
  };

  const fallbackSpeechToText = async (): Promise<string> => {
    return new Promise((resolve) => {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        resolve("Hello!");
        return;
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.interimResults = false;

        recognition.onresult = (event: any) => {
          resolve(event.results[0][0].transcript);
        };

        recognition.onerror = () => resolve("Hello!");
        recognition.start();
      } catch (e) {
        resolve("Hello!");
      }
    });
  };

  const generateLocalAiResponse = (userInput: string): string => {
    const lower = userInput.toLowerCase();
    const isMarathi = /[\u0900-\u097F]/.test(userInput) || lower.includes("namaskar");

    if (isMarathi) {
      return "नमस्कार! मी आपला कंपनी व्हॉइस असिस्टंट आहे. मी आपल्याला कशी मदत करू शकतो?";
    }

    if (lower.includes("hello") || lower.includes("hi")) {
      return "Hello! Thank you for calling. How may I assist you today?";
    }
    return `I am your company AI receptionist. I can assist you in Marathi, Hindi, English, and all Indian languages!`;
  };

  const playAiSpeech = async (textToSpeak: string) => {
    setStatus("speaking");

    try {
      const speakRes = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToSpeak }),
      });

      const contentType = speakRes.headers.get("content-type");

      if (speakRes.ok && contentType && contentType.includes("audio/mpeg")) {
        const speechBlob = await speakRes.blob();
        const url = URL.createObjectURL(speechBlob);

        const audio = new Audio(url);
        aiAudioRef.current = audio;

        audio.onended = () => {
          aiAudioRef.current = null;
          URL.revokeObjectURL(url);
          setStatus("idle");
          if (config.continuousMode) {
            setTimeout(() => startRecording(), 400);
          }
        };

        audio.onerror = () => playBrowserNativeTTS(textToSpeak);

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => playBrowserNativeTTS(textToSpeak));
        }
      } else {
        playBrowserNativeTTS(textToSpeak);
      }
    } catch (err: any) {
      playBrowserNativeTTS(textToSpeak);
    }
  };

  const playBrowserNativeTTS = (text: string) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);

      if (/[\u0900-\u097F]/.test(text)) {
        utterance.lang = "mr-IN";
      } else if (/[\u0A80-\u0AFF]/.test(text)) {
        utterance.lang = "gu-IN";
      } else if (/[\u0B80-\u0BFF]/.test(text)) {
        utterance.lang = "ta-IN";
      } else if (/[\u0C00-\u0C7F]/.test(text)) {
        utterance.lang = "te-IN";
      } else if (/[\u0C80-\u0CFF]/.test(text)) {
        utterance.lang = "kn-IN";
      } else if (/[\u0980-\u09FF]/.test(text)) {
        utterance.lang = "bn-IN";
      } else if (/[\u0A00-\u0A7F]/.test(text)) {
        utterance.lang = "pa-IN";
      } else if (/[\u0D00-\u0D7F]/.test(text)) {
        utterance.lang = "ml-IN";
      } else {
        utterance.lang = "en-US";
      }

      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        const langPrefix = utterance.lang.split("-")[0];
        const matchingVoice = voices.find((v) => v.lang.startsWith(langPrefix));
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }
      }

      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        setStatus("idle");
        if (config.continuousMode) {
          setTimeout(() => startRecording(), 400);
        }
      };

      utterance.onerror = () => setStatus("idle");
      window.speechSynthesis.speak(utterance);
    } else {
      setStatus("idle");
    }
  };

  const handleManualPlay = useCallback(() => {
    if (aiAudioRef.current) {
      setAutoplayBlocked(false);
      aiAudioRef.current.play().catch((err) => console.error("Manual play error:", err));
    }
  }, []);

  const clearConversation = useCallback(() => {
    stopAiAudio();
    saveCallTranscriptToDb();
    setMessages([]);
    setErrorMessage(null);
    if (micAudioUrl) {
      URL.revokeObjectURL(micAudioUrl);
      setMicAudioUrl(null);
    }
    setStatus("idle");
  }, [micAudioUrl, messages, saveCallTranscriptToDb, stopAiAudio]);

  return {
    status,
    messages,
    config,
    companyKnowledge,
    setCompanyKnowledge,
    recordingTime,
    errorMessage,
    autoplayBlocked,
    micAudioUrl,
    startRecording,
    stopRecording,
    stopAiAudio,
    toggleVoiceEnabled,
    toggleContinuousMode,
    handleManualPlay,
    clearConversation,
    saveCallTranscriptToDb,
  };
}
