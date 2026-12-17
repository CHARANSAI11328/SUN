"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  FileText,
  Headphones,
  Home,
  Layers,
  Lightbulb,
  ListChecks,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Logo } from "../Logo";
import { SunLiveClient } from "../../lib/sun-ai/live-client";
import {
  createFocusTaskAction,
  type FocusTaskRow,
} from "../../lib/dashboard/actions";

export type SunAIInitialMode =
  | "learn"
  | "summary"
  | "doubt"
  | "revise"
  | "flashcards"
  | "explain";

type ApiStudyMode =
  | "learn"
  | "summary"
  | "revise"
  | "flashcards"
  | "doubt"
  | "explain";

type ModeCardId = "learn" | "summary" | "revise" | "flashcards";

interface ChatMessage {
  id: string;
  role: "ai" | "user";
  text: string;
  time: string;
  attachment?: { name: string; sizeLabel: string };
}

interface ActiveAttachment {
  name: string;
  sizeLabel: string;
  text: string;
  truncated: boolean;
  totalPages?: number;
}

export interface SunAIProps {
  preferredName: string;
  subjects: string[];
  todayTopics: string[];
  initialLatestTask: FocusTaskRow | null;
  initialMode?: SunAIInitialMode;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_MATERIAL_CHARS = 8000;

const MODE_CARDS: Array<{
  id: ModeCardId;
  label: string;
  icon: typeof Headphones;
}> = [
  { id: "learn", label: "Learn Concept", icon: Headphones },
  { id: "summary", label: "Summarize Notes", icon: BookOpen },
  { id: "revise", label: "Revise Today", icon: FileText },
  { id: "flashcards", label: "Flashcards", icon: Layers },
];

const WAVE_BARS = [
  16, 26, 20, 34, 24, 38, 28, 18, 32, 40, 26, 20, 34, 28, 38, 22, 30, 18, 36,
  24, 28, 16, 24, 14,
];

function nowTimeLabel() {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}

function createWelcomeMessage(displayName: string): ChatMessage {
  return {
    id: "welcome",
    role: "ai",
    time: "Now",
    text: `Hi ${displayName}! Pick a topic and study goal on the left, attach your PDF or text notes if you have any, or ask any question below.`,
  };
}

function mapInitialModeToCard(mode?: SunAIInitialMode): ModeCardId {
  if (mode === "summary") return "summary";
  if (mode === "revise") return "revise";
  if (mode === "flashcards") return "flashcards";
  return "learn";
}

function sanitizeForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•+]\s+/gm, "")
    .replace(/[*_~>#]+/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[♡♥☀️✨📚]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoSentences(cleanText: string): string[] {
  if (!cleanText) return [];
  const rawParts = cleanText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return rawParts.length > 0 ? rawParts : [cleanText];
}

function SunMascotBadge() {
  return (
    <svg
      width="68"
      height="68"
      viewBox="0 0 74 74"
      fill="none"
      aria-hidden="true"
      className="ai2-mascot"
    >
      <ellipse cx="37" cy="60" rx="28" ry="8" fill="#E6D7F4" />
      <circle cx="37" cy="40" r="20" fill="url(#sunMascotGrad)" />
      <path
        d="M16 39C16 26.8 25.4 17 37 17C48.6 17 58 26.8 58 39"
        stroke="#8E6AB8"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <rect x="11" y="33" width="8" height="15" rx="4" fill="#9F7CCA" />
      <rect x="55" y="33" width="8" height="15" rx="4" fill="#9F7CCA" />
      <path
        d="M29 38C29.8 36.2 31.8 36.2 32.6 38"
        stroke="#5A3D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M41.4 38C42.2 36.2 44.2 36.2 45 38"
        stroke="#5A3D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M34 43C35.5 45 38.5 45 40 43"
        stroke="#5A3D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="27" cy="42" r="2.3" fill="#F4A5B5" opacity="0.7" />
      <circle cx="47" cy="42" r="2.3" fill="#F4A5B5" opacity="0.7" />
      <defs>
        <radialGradient
          id="sunMascotGrad"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(33 34) rotate(50) scale(24)"
        >
          <stop stopColor="#FFF2B8" />
          <stop offset="1" stopColor="#F5C36A" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function SunAIClient({
  preferredName,
  subjects,
  todayTopics,
  initialLatestTask,
  initialMode = "learn",
}: SunAIProps) {
  const displayName = preferredName.trim() || "there";

  const subjectOptions = useMemo(() => {
    const merged = [...subjects, ...todayTopics, "General Study"]
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set(merged));
  }, [subjects, todayTopics]);

  const [activeMode, setActiveMode] = useState<ModeCardId>(() =>
    mapInitialModeToCard(initialMode),
  );
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects[0] || todayTopics[0] || "General Study",
  );
  const [customTopic, setCustomTopic] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(displayName),
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<ActiveAttachment | null>(null);

  const [speaking, setSpeaking] = useState(false);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [showTranscript, setShowTranscript] = useState(false);

  const [savedTask, setSavedTask] = useState<FocusTaskRow | null>(
    initialLatestTask,
  );
  const [justSavedTask, setJustSavedTask] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState(() =>
    initialMode === "summary"
      ? "Attach a PDF/TXT file or paste notes below to summarize."
      : "",
  );
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const conversationRef = useRef<HTMLElement>(null);
  const ttsSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancellingSpeechRef = useRef(false);
  const speakingSessionRef = useRef(0);
  const liveClientRef = useRef<SunLiveClient | null>(null);
  const [liveStatus, setLiveStatus] = useState<
    "disconnected" | "connecting" | "connected" | "error"
  >("disconnected");

  async function toggleLiveVoice() {
    if (liveStatus === "connected" || liveStatus === "connecting") {
      await liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus("disconnected");
      setNotice("");
      return;
    }

    setError("");
    setNotice("Connecting to Gemini 4 Live voice…");
    const client = new SunLiveClient({
      onStatusChange: (status) => {
        setLiveStatus(status);
        if (status === "connected") {
          setNotice("Live Voice active (gemini-4-live) — speak now.");
        } else if (status === "disconnected") {
          setNotice("");
        }
      },
      onTranscript: (text, isFinal) => {
        if (!text.trim()) return;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.id.startsWith("live-") && !isFinal) {
            return [
              ...prev.slice(0, -1),
              { ...last, text: `${last.text}${text}` },
            ];
          }
          return [
            ...prev,
            {
              id: `live-${Date.now()}`,
              role: "ai",
              text,
              mode: "live",
              time: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          ];
        });
      },
      onError: (msg) => {
        setError(msg);
      },
    });

    liveClientRef.current = client;
    await client.connect();
  }

  const lastAiReply = useMemo(() => {
    const found = [...messages]
      .reverse()
      .find((m) => m.role === "ai" && m.id !== "welcome");
    return found?.text ?? "";
  }, [messages]);

  const cleanTranscript = useMemo(
    () => sanitizeForSpeech(lastAiReply),
    [lastAiReply],
  );

  const sentences = useMemo(
    () => splitIntoSentences(cleanTranscript),
    [cleanTranscript],
  );

  const speechProgress = useMemo(() => {
    if (sentences.length === 0) return 0;
    if (!speaking && sentenceIndex === 0) return 0;
    return Math.min(
      100,
      Math.round(((sentenceIndex + 1) / sentences.length) * 100),
    );
  }, [sentences.length, sentenceIndex, speaking]);

  const clearTtsSafetyTimer = useCallback(() => {
    if (ttsSafetyTimerRef.current) {
      clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
  }, []);

  const stopSpeech = useCallback(() => {
    cancellingSpeechRef.current = true;
    speakingSessionRef.current += 1;
    clearTtsSafetyTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, [clearTtsSafetyTimer]);

  // Focus textarea when arriving via ?mode=doubt or ?mode=summary
  useEffect(() => {
    if (initialMode === "doubt" || initialMode === "summary") {
      textareaRef.current?.focus({ preventScroll: true });
    }
  }, [initialMode]);

  // Cleanup speechSynthesis on unmount
  useEffect(() => {
    return () => {
      cancellingSpeechRef.current = true;
      speakingSessionRef.current += 1;
      if (ttsSafetyTimerRef.current) {
        clearTimeout(ttsSafetyTimerRef.current);
        ttsSafetyTimerRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Scroll chat stream smoothly on new messages
  useEffect(() => {
    const stream = conversationRef.current;
    if (stream && (messages.length > 1 || busy)) {
      stream.scrollTop = stream.scrollHeight;
    }
  }, [messages, busy]);

  // Auto-size textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [input]);

  const speakSentenceAt = useCallback(
    (idx: number, rate: 1 | 1.25 | 1.5) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        setNotice(
          "Voice playback is not supported in this browser. Read the transcript below instead.",
        );
        setSpeaking(false);
        return;
      }
      if (sentences.length === 0) {
        setNotice("Ask SUN AI a question first, then press Play to listen.");
        setSpeaking(false);
        return;
      }

      const runUtterance = (targetIdx: number) => {
        const clampedIdx = Math.max(
          0,
          Math.min(targetIdx, sentences.length - 1),
        );
        const sessionId = speakingSessionRef.current + 1;
        speakingSessionRef.current = sessionId;
        cancellingSpeechRef.current = true;
        clearTtsSafetyTimer();
        window.speechSynthesis.cancel();
        cancellingSpeechRef.current = false;

        setSentenceIndex(clampedIdx);
        setSpeaking(true);

        const utterance = new SpeechSynthesisUtterance(sentences[clampedIdx]);
        utterance.rate = rate;

        let started = false;
        ttsSafetyTimerRef.current = setTimeout(() => {
          if (speakingSessionRef.current !== sessionId || started) return;
          cancellingSpeechRef.current = true;
          window.speechSynthesis.cancel();
          setSpeaking(false);
          setNotice(
            "Voice playback could not start on this device. You can read the transcript instead.",
          );
        }, 1200);

        utterance.onstart = () => {
          if (speakingSessionRef.current !== sessionId) return;
          started = true;
          clearTtsSafetyTimer();
          setSpeaking(true);
        };

        utterance.onend = () => {
          if (speakingSessionRef.current !== sessionId) return;
          clearTtsSafetyTimer();
          if (cancellingSpeechRef.current) {
            setSpeaking(false);
            return;
          }
          const nextIdx = clampedIdx + 1;
          if (nextIdx < sentences.length) {
            runUtterance(nextIdx);
          } else {
            setSpeaking(false);
            setSentenceIndex(0);
          }
        };

        utterance.onerror = () => {
          if (speakingSessionRef.current !== sessionId) return;
          clearTtsSafetyTimer();
          setSpeaking(false);
          if (!cancellingSpeechRef.current) {
            setNotice(
              "Voice playback is unavailable in this browser environment. Read the transcript below instead.",
            );
          }
        };

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          clearTtsSafetyTimer();
          setSpeaking(false);
          setNotice(
            "Voice playback could not start in this browser. Read the transcript below instead.",
          );
        }
      };

      runUtterance(idx);
    },
    [clearTtsSafetyTimer, sentences],
  );

  function toggleReadAloud() {
    setError("");
    if (sentences.length === 0) {
      setNotice("Ask SUN AI a question first, then press Play to listen.");
      return;
    }
    if (speaking) {
      stopSpeech();
      return;
    }
    setNotice("");
    speakSentenceAt(sentenceIndex, speed);
  }

  function handlePrevSentence() {
    if (sentences.length === 0) {
      setNotice("Ask SUN AI a question first to navigate sentences.");
      return;
    }
    const prevIdx = Math.max(0, sentenceIndex - 1);
    setSentenceIndex(prevIdx);
    if (speaking) {
      speakSentenceAt(prevIdx, speed);
    }
  }

  function handleNextSentence() {
    if (sentences.length === 0) {
      setNotice("Ask SUN AI a question first to navigate sentences.");
      return;
    }
    const nextIdx = Math.min(sentences.length - 1, sentenceIndex + 1);
    setSentenceIndex(nextIdx);
    if (speaking) {
      speakSentenceAt(nextIdx, speed);
    }
  }

  function cycleSpeed() {
    const nextSpeed: 1 | 1.25 | 1.5 =
      speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
    setSpeed(nextSpeed);
    if (speaking) {
      speakSentenceAt(sentenceIndex, nextSpeed);
    }
  }

  async function sendToSunAI(promptText: string, mode: ApiStudyMode) {
    if (busy) return;
    const clean = promptText.trim();
    if (!clean && !attachment?.text) {
      setError("Enter a question or attach study notes first.");
      return;
    }

    const currentAttachment = attachment;
    const historyPayload = messages
      .filter((m) => m.id !== "welcome" && m.text.trim().length > 0)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 1500) }));

    const userDisplayText = clean || `Summarize ${currentAttachment?.name}`;

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        time: nowTimeLabel(),
        text: userDisplayText,
        ...(currentAttachment
          ? {
              attachment: {
                name: currentAttachment.name,
                sizeLabel: currentAttachment.sizeLabel,
              },
            }
          : {}),
      },
    ]);
    setInput("");
    setBusy(true);
    setError("");
    setNotice("");
    setJustSavedTask(false);

    try {
      const res = await fetch("/api/sun-ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          subject: selectedSubject,
          mode,
          materialText: currentAttachment?.text ?? "",
          history: historyPayload,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: { reply?: string; configured?: boolean };
        message?: string;
      } | null;

      const replyText = json?.data?.reply;
      if (!res.ok || !json?.ok || !replyText) {
        setError(
          json?.message ||
            "Could not reach SUN AI right now. Please try again.",
        );
        return;
      }

      stopSpeech();
      setSentenceIndex(0);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "ai",
          time: nowTimeLabel(),
          text: replyText,
        },
      ]);
    } catch {
      setError("Network error while contacting SUN AI. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    const apiMode: ApiStudyMode =
      activeMode === "summary"
        ? "summary"
        : activeMode === "revise"
          ? "revise"
          : activeMode === "flashcards"
            ? "flashcards"
            : "doubt";
    void sendToSunAI(input, apiMode);
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (!busy && (input.trim() || attachment)) {
        const apiMode: ApiStudyMode =
          activeMode === "summary"
            ? "summary"
            : activeMode === "revise"
              ? "revise"
              : activeMode === "flashcards"
                ? "flashcards"
                : "doubt";
        void sendToSunAI(input, apiMode);
      }
    }
  }

  function handleApplyCustomTopic(event: FormEvent) {
    event.preventDefault();
    const clean = customTopic.trim().slice(0, 120);
    if (!clean) return;
    setSelectedSubject(clean);
    setCustomTopic("");
    setNotice(`Topic set to "${clean}".`);
    setError("");
  }

  function handleModeCardClick(id: ModeCardId) {
    setActiveMode(id);
    setError("");
    setJustSavedTask(false);

    if (id === "learn") {
      const starter = `Explain the core concepts of ${selectedSubject} clearly.`;
      setInput((prev) => (prev.trim() ? prev : starter));
      setNotice(`Ready to learn ${selectedSubject}. Edit or send your prompt below.`);
      textareaRef.current?.focus();
    } else if (id === "summary") {
      if (attachment?.text) {
        void sendToSunAI(
          `Summarize my attached notes (${attachment.name}) on ${selectedSubject}.`,
          "summary",
        );
      } else {
        setNotice("Attach a PDF/TXT file or paste notes below to summarize.");
        textareaRef.current?.focus();
      }
    } else if (id === "revise") {
      void sendToSunAI(
        `Help me revise today's classes (${todayTopics.join(", ") || selectedSubject}).`,
        "revise",
      );
    } else if (id === "flashcards") {
      void sendToSunAI(
        `Create 5 quick Q&A flashcards for ${selectedSubject}.`,
        "flashcards",
      );
    }
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    setJustSavedTask(false);

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      setError("File must be between 1 byte and 10 MB.");
      return;
    }

    const isTextFile =
      /\.(txt|md|csv)$/i.test(file.name) ||
      file.type === "text/plain" ||
      file.type === "text/markdown" ||
      file.type === "text/csv";
    const isPdfFile =
      /\.pdf$/i.test(file.name) || file.type === "application/pdf";

    if (!isTextFile && !isPdfFile) {
      setError(
        "Unsupported file type. Please upload a .txt, .md, .csv, or .pdf file.",
      );
      return;
    }

    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel =
      sizeKB >= 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;

    try {
      if (isTextFile) {
        const raw = (await file.text()).trim();
        if (!raw) {
          setError("That text file appears to be empty.");
          return;
        }
        const truncated = raw.length > MAX_MATERIAL_CHARS;
        setAttachment({
          name: file.name,
          sizeLabel,
          text: raw.slice(0, MAX_MATERIAL_CHARS),
          truncated,
        });
        setNotice(
          `Notes attached from ${file.name}. Ask any follow-up questions below.`,
        );
      } else {
        setNotice(`Reading PDF text from ${file.name}…`);
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/sun-ai/parse-pdf", {
          method: "POST",
          body: form,
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          data?: { text?: string; totalPages?: number; truncated?: boolean };
          message?: string;
        } | null;

        if (!res.ok || !json?.ok || !json.data?.text) {
          setNotice("");
          setError(
            json?.message || "Could not extract readable text from that PDF.",
          );
          return;
        }

        setAttachment({
          name: file.name,
          sizeLabel,
          text: json.data.text,
          truncated: Boolean(json.data.truncated),
          totalPages: json.data.totalPages,
        });
        setNotice(
          `Notes attached from ${file.name}. Ask any follow-up questions below.`,
        );
      }
    } catch {
      setNotice("");
      setError(`Could not read ${file.name}. Please try another file.`);
    }
  }

  async function handleSaveStudyTask() {
    if (savingTask) return;
    setSavingTask(true);
    setError("");
    setJustSavedTask(false);

    const lastUserPrompt = [...messages]
      .reverse()
      .find((m) => m.role === "user")?.text;
    const title =
      input.trim() ||
      (attachment
        ? `Study ${attachment.name}`
        : lastUserPrompt
          ? `Review: ${lastUserPrompt.slice(0, 120)}`
          : `Revise ${selectedSubject}`);

    try {
      const res = await createFocusTaskAction(title, true, {
        subjectName: selectedSubject,
      });
      if (res.ok && res.task) {
        setSavedTask(res.task);
        setJustSavedTask(true);
        setNotice(`Saved "${res.task.title}" to your study tasks.`);
      } else {
        setError(res.error || "Could not save study task right now.");
      }
    } catch {
      setError("Could not save study task right now.");
    } finally {
      setSavingTask(false);
    }
  }

  function handleNewChat() {
    stopSpeech();
    setSentenceIndex(0);
    setMessages([createWelcomeMessage(displayName)]);
    setAttachment(null);
    setInput("");
    setError("");
    setNotice("");
    setJustSavedTask(false);
    setShowTranscript(false);
  }

  const allDisplayedSubjects = useMemo(() => {
    if (subjectOptions.includes(selectedSubject)) {
      return subjectOptions;
    }
    return [selectedSubject, ...subjectOptions];
  }, [subjectOptions, selectedSubject]);

  return (
    <main id="main" className="dash-shell ai2-shell">
      <div className="dash-container">
        <div className="study-tools">
          <header className="ai2-hero-card">
            <div className="dash-topbar">
              <Link
                href="/dashboard"
                className="dash-circle-btn"
                aria-label="Back to Dashboard"
                title="Back to Dashboard"
              >
                <ArrowLeft size={19} strokeWidth={2} />
              </Link>
              <div className="ob4-brand-col">
                <div className="ob4-brand-top">
                  <Logo />
                  <span className="ob1-wordmark">SunLetter</span>
                </div>
              </div>
              <div className="tt-head-actions">
                <button
                  type="button"
                  className="ai2-top-action"
                  onClick={handleNewChat}
                  aria-label="New Chat"
                >
                  <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                  <span>New Chat</span>
                </button>
                <Link
                  href="/timetable"
                  className="dash-circle-btn"
                  aria-label="Timetable"
                  title="Timetable"
                >
                  <CalendarDays size={18} strokeWidth={1.9} />
                </Link>
              </div>
            </div>

            <div className="ai2-mascot-row">
              <SunMascotBadge />
              <div className="ai2-intro-copy">
                <h1>SUN AI</h1>
                <p>Your personal study companion</p>
                <div className="ai2-greeting-bubble">
                  <strong>Hi {displayName}!</strong>
                  <span>Follow the 3 quick steps to study or listen.</span>
                </div>
              </div>
            </div>
          </header>

          {/* Step 1 — Pick Topic & Goal */}
          <section
            className="dash-card ai2-step-card"
            aria-labelledby="sunai-step1-title"
          >
            <div className="ai2-step-head">
              <span className="ai2-step-badge">Step 1</span>
              <h2 id="sunai-step1-title" className="ai2-step-title">
                Pick Topic &amp; Goal
              </h2>
            </div>

            <div
              className="ai-chips-row ai2-subject-chips"
              aria-label="Study topics"
            >
              {allDisplayedSubjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  className={
                    selectedSubject === subj ? "ai-chip is-active" : "ai-chip"
                  }
                  aria-pressed={selectedSubject === subj}
                  onClick={() => {
                    setSelectedSubject(subj);
                    setError("");
                  }}
                >
                  {subj}
                </button>
              ))}
            </div>

            <form
              className="ai2-custom-topic"
              onSubmit={handleApplyCustomTopic}
            >
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Or type any custom topic…"
                maxLength={120}
                aria-label="Custom study topic"
              />
              <button
                type="submit"
                className="ai2-custom-topic-btn"
                disabled={!customTopic.trim()}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Set topic</span>
              </button>
            </form>

            {/* 4 Study Mode Cards */}
            <div
              className="ai2-modes-row"
              role="tablist"
              aria-label="Study modes"
            >
              {MODE_CARDS.map(({ id, label, icon: Icon }) => {
                const active = activeMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={
                      active ? "ai2-mode-card is-active" : "ai2-mode-card"
                    }
                    onClick={() => handleModeCardClick(id)}
                  >
                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3 — Commute Audio Player */}
          <section
            className="dash-card ai2-player-card"
            aria-label="Commute audio player"
          >
            <div className="ai2-step-head">
              <span className="ai2-step-badge">Step 3</span>
              <span className="ai2-step-title">Commute Audio Player</span>
            </div>

            <div className="ai2-player-top">
              <Image
                src="/assets/all-set-desk-banner.jpg"
                width={160}
                height={100}
                alt=""
                className="ai2-player-thumb"
                aria-hidden="true"
              />
              <div className="ai2-player-meta">
                <div className="ai2-player-head">
                  <div>
                    <h2>{selectedSubject}</h2>
                    <p>
                      {sentences.length > 0
                        ? speaking
                          ? `Reading sentence ${sentenceIndex + 1} of ${sentences.length}`
                          : `Ready · ${sentences.length} ${sentences.length === 1 ? "sentence" : "sentences"}`
                        : "Ask SUN AI to generate audio"}
                    </p>
                  </div>
                  <span className="ai-status-badge">
                    <BookOpen size={12} aria-hidden="true" />
                    <span>{attachment ? "Notes active" : "Audio mode"}</span>
                  </span>
                </div>

                {/* Waveform */}
                <div className="ai2-waveform" aria-hidden="true">
                  {WAVE_BARS.map((h, i) => {
                    const active =
                      (i / WAVE_BARS.length) * 100 < speechProgress;
                    return (
                      <span
                        key={i}
                        className={
                          active ? "ai2-wave-bar is-active" : "ai2-wave-bar"
                        }
                        style={{ height: `${h}px` }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="ai-progress-track" aria-hidden="true">
              <div
                className="ai-progress-fill"
                style={{ width: `${speechProgress}%` }}
              />
            </div>

            <div className="ai2-player-controls">
              <button
                type="button"
                className="ai2-ctrl-pill"
                onClick={cycleSpeed}
                aria-label={`Playback speed ${speed}x`}
              >
                {speed}×
              </button>
              <button
                type="button"
                className="ai2-ctrl-icon"
                onClick={handlePrevSentence}
                aria-label="Previous sentence"
                title="Previous sentence"
              >
                <RotateCcw size={18} />
              </button>
              <button
                type="button"
                className="ai2-play-main"
                onClick={toggleReadAloud}
                aria-label={speaking ? "Pause audio" : "Play audio"}
              >
                {speaking ? (
                  <Pause size={20} fill="currentColor" />
                ) : (
                  <Play size={20} fill="currentColor" />
                )}
              </button>
              <button
                type="button"
                className="ai2-ctrl-icon"
                onClick={handleNextSentence}
                aria-label="Next sentence"
                title="Next sentence"
              >
                <RotateCw size={18} />
              </button>
              <button
                type="button"
                className="ai2-ctrl-pill"
                onClick={() => setShowTranscript((v) => !v)}
                aria-expanded={showTranscript}
              >
                <FileText size={14} aria-hidden="true" />
                <span>Transcript</span>
              </button>
            </div>

            {showTranscript ? (
              <div className="ai2-transcript">
                {cleanTranscript ||
                  "Ask SUN AI a question first to view the cleaned audio transcript here."}
              </div>
            ) : null}
          </section>
        </div>

        {/* Step 2 — Chat & Study Notes */}
        <div className="study-conversation">
          <div className="ai2-chat-header">
            <div className="ai2-step-head">
              <span className="ai2-step-badge">Step 2</span>
              <div>
                <h2 className="ai2-step-title">Chat &amp; Study Notes</h2>
                <p className="ai2-chat-sub">
                  Studying: <strong>{selectedSubject}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              className="ai2-new-chat-btn"
              onClick={handleNewChat}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>New Chat</span>
            </button>
          </div>

          <section
            ref={conversationRef}
            className="ai2-chat-stream"
            aria-label="Chat messages"
            role="log"
            aria-live="polite"
          >
            {messages.map((msg) =>
              msg.role === "user" ? (
                <div key={msg.id} className="ai2-msg-user-wrap">
                  <div className="ai2-msg-user">
                    {msg.attachment ? (
                      <div className="ai2-attach-chip">
                        <span className="ai2-pdf-badge">FILE</span>
                        <div>
                          <strong>{msg.attachment.name}</strong>
                          <small>{msg.attachment.sizeLabel}</small>
                        </div>
                      </div>
                    ) : null}
                    <p>{msg.text}</p>
                  </div>
                  <span className="ai2-time">{msg.time}</span>
                </div>
              ) : (
                <div key={msg.id} className="ai2-msg-ai-wrap">
                  <span className="ai-sun-avatar" aria-hidden="true">
                    <Sparkles size={16} strokeWidth={2} />
                  </span>
                  <div>
                    <div className="ai2-msg-ai">{msg.text}</div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        marginTop: "4px",
                      }}
                    >
                      <span className="ai2-time">{msg.time}</span>
                      {msg.id !== "welcome" ? (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.text);
                            setCopiedId(msg.id);
                            setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
                          }}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "var(--muted)",
                            fontSize: "12px",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        >
                          {copiedId === msg.id ? "Copied ✓" : "Copy"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ),
            )}

            {busy ? (
              <div className="ai2-msg-ai-wrap" aria-label="SUN AI is thinking">
                <span className="ai-sun-avatar" aria-hidden="true">
                  <Sparkles size={16} strokeWidth={2} />
                </span>
                <div className="ai2-msg-ai ai2-typing-bubble">
                  SUN AI is thinking…
                </div>
              </div>
            ) : null}
          </section>

          {/* 4 Quick Action Chips */}
          <div className="ai2-quick-row" aria-label="Quick study actions">
            <button
              type="button"
              className="ai-chip"
              disabled={busy}
              onClick={() =>
                void sendToSunAI(
                  `Give a key summary of ${selectedSubject}.`,
                  "summary",
                )
              }
            >
              <FileText size={14} aria-hidden="true" />
              <span>Key Summary</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              disabled={busy}
              onClick={() =>
                void sendToSunAI(
                  `List the most important exam points for ${selectedSubject}.`,
                  "summary",
                )
              }
            >
              <ListChecks size={14} aria-hidden="true" />
              <span>Important Exam Points</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              disabled={busy}
              onClick={() =>
                void sendToSunAI(
                  `Explain ${selectedSubject} with simple real-world examples.`,
                  "explain",
                )
              }
            >
              <Lightbulb size={14} aria-hidden="true" />
              <span>Real-World Examples</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              disabled={savingTask}
              onClick={handleSaveStudyTask}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                {savingTask ? "Saving…" : "Save Study Task"}
              </span>
            </button>
          </div>

          {attachment ? (
            <div className="ai2-pending-attach">
              <div className="ai2-attach-meta">
                <span>
                  Active notes: <strong>{attachment.name}</strong> ·{" "}
                  {attachment.text.length.toLocaleString()} chars
                </span>
                {attachment.truncated ? (
                  <span className="ai2-truncated-badge">
                    Truncated to 8,000 chars
                    {attachment.totalPages
                      ? ` (${attachment.totalPages} pages)`
                      : ""}
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                className="ai2-clear-attach"
                onClick={() => {
                  setAttachment(null);
                  setNotice("Cleared active study notes.");
                }}
                aria-label="Clear active notes"
              >
                <X size={14} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="ai2-error-banner" role="alert">
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="ai2-notice-banner" role="status">
              <span>{notice}</span>
              {justSavedTask && savedTask ? (
                <Link href="/tasks" className="ai2-tasks-link">
                  View in Tasks →
                </Link>
              ) : null}
            </div>
          ) : null}

          {/* Bottom Composer */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv,.pdf,text/plain,text/markdown,text/csv,application/pdf"
            onChange={handleFileSelect}
            hidden
          />
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "10px",
            }}
            aria-label="Quick study prompts"
          >
            {[
              {
                label: "What's on my schedule?",
                prompt: "What classes and focus tasks do I have today?",
                mode: "doubt" as ApiStudyMode,
              },
              {
                label: "Quiz me on today's classes",
                prompt: "Quiz me with 3 quick questions based on my classes today.",
                mode: "flashcards" as ApiStudyMode,
              },
              {
                label: "5-min quick revision",
                prompt: "Give me a 5-minute quick revision of my current subject.",
                mode: "revise" as ApiStudyMode,
              },
              {
                label: "Summarize my notes",
                prompt: "Summarize my uploaded study notes into key takeaways.",
                mode: "summary" as ApiStudyMode,
              },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={busy}
                onClick={() => void sendToSunAI(chip.prompt, chip.mode)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "999px",
                  border: "1px solid rgba(180, 140, 90, 0.28)",
                  background: "rgba(255, 250, 240, 0.9)",
                  color: "#4a3b2c",
                  fontSize: "0.82rem",
                  fontWeight: 500,
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <form
            className="ai-composer ai2-composer"
            onSubmit={handleFormSubmit}
          >
            <button
              type="button"
              className="ai2-attach-btn"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach PDF or text notes"
              title="Attach PDF, TXT, MD, or CSV notes (max 10 MB)"
            >
              <Paperclip size={18} strokeWidth={1.9} />
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Ask a doubt or paste study notes… (Enter to send)"
              maxLength={1500}
              aria-label="Ask a doubt or paste study notes"
            />
            <button
              type="button"
              className="ai-send-btn"
              onClick={() => void toggleLiveVoice()}
              aria-label={
                liveStatus === "connected" || liveStatus === "connecting"
                  ? "Stop Live Voice"
                  : "Start Live Voice (Gemini 4 Live)"
              }
              title={
                liveStatus === "connected"
                  ? "Stop Live Voice"
                  : "Start Live Voice (Gemini 4 Live)"
              }
              style={{
                background:
                  liveStatus === "connected"
                    ? "var(--danger, #dc2626)"
                    : liveStatus === "connecting"
                      ? "var(--warning, #d97706)"
                      : undefined,
              }}
            >
              {liveStatus === "connected" || liveStatus === "connecting" ? (
                <MicOff size={16} />
              ) : (
                <Mic size={16} />
              )}
            </button>
            <button
              type="submit"
              className="ai-send-btn"
              disabled={busy || (!input.trim() && !attachment)}
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* Mobile 5-Tab Bottom Navigation */}
      <nav className="dash-bottom-nav" aria-label="Main navigation">
        <Link href="/dashboard" className="dash-nav-item">
          <Home size={20} strokeWidth={1.9} />
          <span>Home</span>
        </Link>
        <Link href="/timetable" className="dash-nav-item">
          <CalendarDays size={20} strokeWidth={1.9} />
          <span>Timetable</span>
        </Link>
        <Link
          href="/sun-ai"
          className="dash-nav-item is-active"
          aria-current="page"
        >
          <Sparkles size={20} strokeWidth={2} />
          <span>SUN AI</span>
        </Link>
        <Link href="/tasks" className="dash-nav-item">
          <CheckSquare size={20} strokeWidth={1.9} />
          <span>Tasks</span>
        </Link>
        <Link href="/profile" className="dash-nav-item">
          <User size={20} strokeWidth={1.9} />
          <span>Profile</span>
        </Link>
      </nav>
    </main>
  );
}
