const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const { OpenAI, toFile } = require('openai');

// Load environment variables from .env.local if present
try {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach((line) => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        if (!process.env[key]) process.env[key] = value.trim();
      }
    });
  }
} catch (e) {
  console.log('No .env.local loaded');
}

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const PORT = process.env.PORT || 3000;
const NGROK_HOST = process.env.NGROK_HOST || 'dart-apron-climate.ngrok-free.dev';

// Exotel Credentials & Config
const EXOTEL_API_KEY = process.env.EXOTEL_API_KEY || '0939a107a96559d5b1edad50e45bb4212abcd6daa59df980';
const EXOTEL_API_TOKEN = process.env.EXOTEL_API_TOKEN || '14e48bedb564c3ae434d41615a5ebe6b9f6a879f4281c271';
const EXOTEL_NUMBER = process.env.EXOTEL_PHONE_NUMBER || '09513886363';

// OpenAI API Client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Company Knowledge Base
const SYSTEM_PROMPT = `You are Sara, an intelligent, polite, and professional AI voice receptionist for JDS (JDS Solutions & Services).
You are talking to a customer on a live phone call via Exotel ExoPhone (${EXOTEL_NUMBER}).

Guidelines:
1. Speak naturally, warmly, and concisely (1 to 2 sentences per response). Never use markdown, bullet points, or complex formatting since this will be read out as voice.
2. If the user asks about services, explain JDS offers:
   - Web Application Development (Starting ₹50,000)
   - Mobile App Development (Starting ₹60,000)
   - Meta & Social Media Ads (Starting ₹15,000/month)
   - Video Production & Creative Services (Starting ₹10,000)
3. If they want to book a meeting or consultation, ask for their name and preferred day or time.
4. Business hours are Monday to Saturday, 10:00 AM to 7:00 PM IST. Located at Solitaire Business Hub, Wakad, Pune.
5. If the user asks general questions, answer helpfully and offer to assist with our services.`;

/**
 * Utility: Convert Raw 8kHz 16-bit Mono PCM Buffer into a valid WAV Buffer
 */
function pcmToWavBuffer(pcmBuffer, sampleRate = 8000, numChannels = 1, bitDepth = 16) {
  const byteRate = (sampleRate * numChannels * bitDepth) / 8;
  const blockAlign = (numChannels * bitDepth) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // SubChunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 for PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Utility: Downsample 24kHz 16-bit LE PCM to 8kHz 16-bit LE PCM (3:1 decimation)
 */
function downsample24kTo8k(buffer24k) {
  const samples24k = Math.floor(buffer24k.length / 2);
  const samples8k = Math.floor(samples24k / 3);
  const buffer8k = Buffer.alloc(samples8k * 2);

  for (let i = 0; i < samples8k; i++) {
    const sample = buffer24k.readInt16LE(i * 3 * 2);
    buffer8k.writeInt16LE(sample, i * 2);
  }
  return buffer8k;
}

// 1. Exotel Incoming Call Webhook (Fallback or Passthru IVR)
app.all('/exotel/incoming', (req, res) => {
  const callFrom = req.body.CallFrom || req.query.CallFrom || req.body.From || 'Caller';
  const callTo = req.body.CallTo || req.query.CallTo || req.body.To || EXOTEL_NUMBER;
  console.log(`[Exotel] Incoming call received from ${callFrom} to ${callTo}`);

  const ivrText = "Hello! I am Sara from JDS Solutions. How can I help you today?";
  res.set('Content-Type', 'text/plain');
  res.status(200).send(ivrText);
});

// 2. Exotel IVR DTMF Keypress Callback
app.all('/exotel/dtmf', (req, res) => {
  const digits = req.body.Digits || req.query.Digits;
  const callFrom = req.body.CallFrom || req.query.CallFrom || 'Caller';

  let selectedService = "General Inquiry";
  if (digits === '1') selectedService = "Web Application Development";
  else if (digits === '2') selectedService = "App Development";
  else if (digits === '3') selectedService = "Meta Ads";
  else if (digits === '4') selectedService = "Video Services";

  console.log(`[Exotel] Caller ${callFrom} pressed ${digits} -> ${selectedService}`);
  const responseMessage = `Thank you for selecting ${selectedService}. Sara from JDS is assisting you now.`;

  res.set('Content-Type', 'text/plain');
  res.status(200).send(responseMessage);
});

// Create standard HTTP server for Express and WebSockets
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

/**
 * Real-time Active Call Sessions
 */
const activeSessions = new Map();

// 3. WebSocket handler for live Exotel Voicebot Stream
wss.on('connection', (ws, req) => {
  console.log(`[WebSocket] New audio stream connection at ${req.url}`);

  let streamSid = null;
  let session = null;

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message.toString());

      if (data.event === 'start') {
        streamSid = data.stream_sid || data.start?.stream_sid;
        const callSid = data.start?.call_sid;
        const callerNumber = data.start?.from;
        console.log(`[Call Started] StreamSid: ${streamSid}, CallSid: ${callSid}, From: ${callerNumber}, ExoPhone: ${EXOTEL_NUMBER}`);

        session = {
          streamSid,
          callSid,
          callerNumber,
          audioChunks: [],
          isSpeaking: false,
          isBotResponding: false,
          silenceTimer: null,
          history: [{ role: 'system', content: SYSTEM_PROMPT }],
        };
        activeSessions.set(streamSid, session);

        // Send initial spoken welcome message immediately upon answering
        setTimeout(() => {
          speakToCaller(ws, streamSid, "Hello! I am Sara from JDS Solutions. How can I help you today?");
        }, 500);

      } else if (data.event === 'media') {
        if (!session) return;
        const base64Chunk = data.media?.payload;
        if (!base64Chunk) return;

        const pcmChunk = Buffer.from(base64Chunk, 'base64');
        session.audioChunks.push(pcmChunk);

        // Reset silence timer on every incoming audio packet (Voice Activity / End of speech detection)
        if (session.silenceTimer) {
          clearTimeout(session.silenceTimer);
        }

        // When caller stops speaking for 800ms, process their speech
        session.silenceTimer = setTimeout(() => {
          processCallerAudio(ws, session);
        }, 800);

      } else if (data.event === 'dtmf') {
        const digit = data.dtmf?.digit;
        console.log(`[DTMF Keypress] Stream ${streamSid}: Digit ${digit}`);
        if (session) {
          // Immediately stop any bot audio
          sendClear(ws, streamSid);
          if (digit === '1') {
            speakToCaller(ws, streamSid, "You selected Web Application Development. We build custom web portals, full-stack Next.js applications and APIs starting from 50,000 rupees. Would you like to schedule a consultation?");
          } else if (digit === '2') {
            speakToCaller(ws, streamSid, "You selected Mobile App Development. We create iOS and Android applications starting from 60,000 rupees. How can we help with your app idea?");
          } else if (digit === '3') {
            speakToCaller(ws, streamSid, "You selected Meta Ads. We manage high-converting Facebook and Instagram ad campaigns starting from 15,000 rupees per month.");
          } else if (digit === '4') {
            speakToCaller(ws, streamSid, "You selected Video Services. We produce promotional videos, ad reels, and corporate media starting from 10,000 rupees.");
          } else {
            speakToCaller(ws, streamSid, `You pressed ${digit}. How can Sara assist you with JDS services?`);
          }
        }

      } else if (data.event === 'stop') {
        console.log(`[Call Stopped] Stream ${streamSid} ended.`);
        if (session?.silenceTimer) clearTimeout(session.silenceTimer);
        activeSessions.delete(streamSid);
      }
    } catch (err) {
      console.error('[WebSocket Error] Error parsing message:', err);
    }
  });

  ws.on('close', () => {
    if (streamSid) {
      console.log(`[WebSocket Closed] Stream ${streamSid}`);
      if (session?.silenceTimer) clearTimeout(session.silenceTimer);
      activeSessions.delete(streamSid);
    }
  });

  ws.on('error', (err) => {
    console.error('[WebSocket Error]:', err);
  });
});

/**
 * Process Caller's Accumulated Voice Audio (Speech-to-Text -> LLM -> Text-to-Speech)
 */
async function processCallerAudio(ws, session) {
  if (!session || session.audioChunks.length === 0 || session.isBotResponding) return;

  const totalBuffer = Buffer.concat(session.audioChunks);
  session.audioChunks = []; // Reset buffer

  // Ignore tiny ambient noises (less than ~0.4s of audio)
  if (totalBuffer.length < 6400) return;

  try {
    session.isBotResponding = true;
    console.log(`[STT] Transcribing ${totalBuffer.length} bytes of audio from caller...`);

    // 1. Convert raw 8kHz PCM to WAV
    const wavBuffer = pcmToWavBuffer(totalBuffer, 8000, 1, 16);
    const audioFile = await toFile(wavBuffer, 'caller_speech.wav', { type: 'audio/wav' });

    // 2. OpenAI Whisper Speech-to-Text
    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      language: 'en',
    });

    const userText = transcription.text?.trim();
    if (!userText || userText.length < 2) {
      session.isBotResponding = false;
      return;
    }

    console.log(`[Caller Said]: "${userText}"`);

    // 3. OpenAI GPT-4o-mini Reasoning
    session.history.push({ role: 'user', content: userText });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: session.history,
      max_tokens: 150,
      temperature: 0.7,
    });

    const botReply = completion.choices[0]?.message?.content?.trim() || "I am here to assist you with JDS services. How can I help?";
    console.log(`[Sara Reply]: "${botReply}"`);
    session.history.push({ role: 'assistant', content: botReply });

    // 4. OpenAI TTS -> 8000 Hz Linear PCM -> Stream back to Exotel
    await speakToCaller(ws, session.streamSid, botReply);
  } catch (error) {
    console.error('[AI Processing Error]:', error);
  } finally {
    if (session) {
      session.isBotResponding = false;
    }
  }
}

/**
 * Synthesize text into 8000 Hz 16-bit PCM and stream to Exotel WebSocket
 */
async function speakToCaller(ws, streamSid, text) {
  if (ws.readyState !== WebSocket.OPEN) return;

  try {
    console.log(`[TTS] Synthesizing speech for stream ${streamSid}: "${text}"`);
    const mp3Response = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'shimmer',
      input: text,
      response_format: 'pcm', // 24kHz raw 16-bit PCM Mono
    });

    const rawPcm24k = Buffer.from(await mp3Response.arrayBuffer());
    const pcm8k = downsample24kTo8k(rawPcm24k);

    const CHUNK_SIZE = 640; // 40ms audio chunks
    for (let i = 0; i < pcm8k.length; i += CHUNK_SIZE) {
      if (ws.readyState !== WebSocket.OPEN) break;

      const chunk = pcm8k.subarray(i, i + CHUNK_SIZE);
      const payload = {
        event: 'media',
        stream_sid: streamSid,
        media: {
          payload: chunk.toString('base64'),
        },
      };

      ws.send(JSON.stringify(payload));
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  } catch (err) {
    console.error('[TTS Error]:', err);
  }
}

/**
 * Flush/Clear Exotel audio buffer (Interruption / Barge-in)
 */
function sendClear(ws, streamSid) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event: 'clear', stream_sid: streamSid }));
  }
}

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🤖 JDS Sara AI Voice Agent running on http://localhost:${PORT}`);
  console.log(`📞 ExoPhone Number: ${EXOTEL_NUMBER}`);
  console.log(`📡 Exotel WebSocket: wss://${NGROK_HOST}/media-stream`);
  console.log(`🌐 Exotel Passthru:  http://${NGROK_HOST}/exotel/incoming`);
  console.log(`🔢 Exotel DTMF:      http://${NGROK_HOST}/exotel/dtmf`);
  console.log(`====================================================`);
});

