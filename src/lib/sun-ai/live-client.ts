"use client";

import { GoogleGenAI, Modality, ThinkingLevel } from "@google/genai";

export interface LiveSessionCallbacks {
  onStatusChange?: (status: "connecting" | "connected" | "disconnected" | "error") => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
}

const LIVE_SYSTEM_INSTRUCTION =
  "You are SUN AI, a concise academic and productivity assistant. Give direct, factual, 1 to 3 sentence spoken answers. If you do not know something or cannot verify it, state that clearly instead of guessing.";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export class SunLiveClient {
  private session: Awaited<ReturnType<GoogleGenAI["live"]["connect"]>> | null = null;
  private captureCtx: AudioContext | null = null;
  private playbackCtx: AudioContext | null = null;
  private captureNode: AudioWorkletNode | null = null;
  private playbackNode: AudioWorkletNode | null = null;
  private mediaStream: MediaStream | null = null;
  private callbacks: LiveSessionCallbacks;

  constructor(callbacks: LiveSessionCallbacks = {}) {
    this.callbacks = callbacks;
  }

  async connect(): Promise<void> {
    this.callbacks.onStatusChange?.("connecting");

    try {
      const tokenRes = await fetch("/api/token", { method: "POST" });
      const tokenData = (await tokenRes.json()) as {
        token?: string;
        model?: string;
        error?: string;
      };

      if (!tokenRes.ok || !tokenData.token) {
        throw new Error(tokenData.error || "Unable to obtain ephemeral Live API token.");
      }

      const ai = new GoogleGenAI({
        apiKey: tokenData.token,
        httpOptions: { apiVersion: "v1beta" },
      });

      // Initialize 24 kHz playback AudioContext + AudioWorklet
      this.playbackCtx = new AudioContext({ sampleRate: 24000 });
      await this.playbackCtx.audioWorklet.addModule("/audio/pcm-worklet.js");
      this.playbackNode = new AudioWorkletNode(this.playbackCtx, "sun-pcm-processor");
      this.playbackNode.connect(this.playbackCtx.destination);

      // Connect to Gemini 4 Live API
      this.session = await ai.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO, Modality.TEXT],
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          tools: [{ googleSearch: {} }],
          systemInstruction: LIVE_SYSTEM_INSTRUCTION,
        },
        callbacks: {
          onopen: () => {
            this.callbacks.onStatusChange?.("connected");
          },
          onmessage: (msg) => {
            const parts = msg.serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.text) {
                this.callbacks.onTranscript?.(part.text, Boolean(msg.serverContent?.turnComplete));
              }
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/pcm")) {
                const pcmBuffer = base64ToArrayBuffer(part.inlineData.data);
                this.playbackNode?.port.postMessage({ type: "audio", buffer: pcmBuffer }, [
                  pcmBuffer,
                ]);
              }
            }
            if (msg.serverContent?.interrupted) {
              this.playbackNode?.port.postMessage({ type: "clear" });
            }
          },
          onerror: (err) => {
            this.callbacks.onStatusChange?.("error");
            this.callbacks.onError?.(err.message || "Gemini Live connection error.");
          },
          onclose: () => {
            this.callbacks.onStatusChange?.("disconnected");
          },
        },
      });

      // Initialize 16 kHz mic capture AudioContext + AudioWorklet
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      this.captureCtx = new AudioContext({ sampleRate: 16000 });
      await this.captureCtx.audioWorklet.addModule("/audio/pcm-worklet.js");
      const source = this.captureCtx.createMediaStreamSource(this.mediaStream);
      this.captureNode = new AudioWorkletNode(this.captureCtx, "sun-pcm-processor");

      this.captureNode.port.onmessage = (event) => {
        if (event.data?.type === "mic" && event.data.buffer && this.session) {
          const base64Audio = arrayBufferToBase64(event.data.buffer as ArrayBuffer);
          this.session.sendRealtimeInput({
            audio: {
              data: base64Audio,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
      };

      source.connect(this.captureNode);
    } catch (err) {
      this.callbacks.onStatusChange?.("error");
      this.callbacks.onError?.(
        err instanceof Error ? err.message : "Failed to start Gemini Live session.",
      );
      await this.disconnect();
    }
  }

  async disconnect(): Promise<void> {
    try {
      this.session?.close();
    } catch {
      // ignore close errors
    }
    this.session = null;

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.captureNode) {
      this.captureNode.disconnect();
      this.captureNode = null;
    }
    if (this.playbackNode) {
      this.playbackNode.disconnect();
      this.playbackNode = null;
    }
    if (this.captureCtx) {
      await this.captureCtx.close().catch(() => {});
      this.captureCtx = null;
    }
    if (this.playbackCtx) {
      await this.playbackCtx.close().catch(() => {});
      this.playbackCtx = null;
    }
    this.callbacks.onStatusChange?.("disconnected");
  }
}
