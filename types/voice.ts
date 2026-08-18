/**
 * Centralized TypeScript types for Step 6 AI Voice Agent
 */

export type AgentStatus =
  | "idle"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "error";

export type MessageRole = "user" | "assistant";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
}

export interface VoiceAgentConfig {
  continuousMode: boolean;
  voiceEnabled: boolean;
}
