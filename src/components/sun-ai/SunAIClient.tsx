"use client";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Headphones,
  HelpCircle,
  History,
  Layers,
  Lightbulb,
  ListChecks,
  MoreHorizontal,
  Paperclip,
  Pause,
  PencilLine,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Logo } from "../Logo";
import {
  createFocusTaskAction,
  type FocusTaskRow,
} from "../../lib/dashboard/actions";

interface ChatMessage {
  id: string;
  role: "ai" | "user";
  text: string;
  time: string;
  attachment?: { name: string; sizeLabel: string };
}

export interface SunAIProps {
  preferredName: string;
  subjects: string[];
  todayTopics: string[];
  initialLatestTask: FocusTaskRow | null;
}

const MODE_CARDS = [
  { id: "learn", label: "Learn a\nConcept", icon: Headphones },
  { id: "summarize", label: "Summarize\nNotes", icon: BookOpen },
  { id: "revise", label: "Revise\nToday's Classes", icon: FileText },
  { id: "flashcards", label: "Generate\nFlashcards", icon: Layers },
  { id: "doubt", label: "Ask a\nDoubt", icon: HelpCircle },
  { id: "tools", label: "More\nTools", icon: Sparkles },
] as const;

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

function SunMascotBadge() {
  return (
    <svg
      width="74"
      height="74"
      viewBox="0 0 74 74"
      fill="none"
      aria-hidden="true"
      className="ai2-mascot"
    >
      {/* Pillow */}
      <ellipse cx="37" cy="60" rx="28" ry="8" fill="#E6D7F4" />
      {/* Sun body */}
      <circle cx="37" cy="40" r="20" fill="url(#sunMascotGrad)" />
      {/* Headphones band */}
      <path
        d="M16 39C16 26.8 25.4 17 37 17C48.6 17 58 26.8 58 39"
        stroke="#8E6AB8"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <rect x="11" y="33" width="8" height="15" rx="4" fill="#9F7CCA" />
      <rect x="55" y="33" width="8" height="15" rx="4" fill="#9F7CCA" />
      {/* Happy face */}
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
}: SunAIProps) {
  const displayName = preferredName.trim() || "there";
  const [activeMode, setActiveMode] = useState<string>("learn");
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects[0] || todayTopics[0] || "General Study",
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "ai",
      time: "Now",
      text: `Sure, ${displayName}! ♡\nPick a study mode above, attach your notes, or ask any doubt below. You can pause audio playback anytime and ask questions by text.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<{
    name: string;
    sizeLabel: string;
    text: string;
  } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speechProgress, setSpeechProgress] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const [savedTask, setSavedTask] = useState<FocusTaskRow | null>(
    initialLatestTask,
  );
  const [notice, setNotice] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const conversation = useRef<HTMLElement>(null);
  useEffect(() => {
    const stream = conversation.current;
    if (stream && messages.length > 1) stream.scrollTop = stream.scrollHeight;
  }, [messages]);

  const lastAiText =
    [...messages].reverse().find((m) => m.role === "ai")?.text ?? "";

  function toggleReadAloud() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setNotice("Voice playback is not supported in this browser.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (!lastAiText) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(lastAiText);
    utterance.rate = speed;
    utterance.onstart = () => {
      setSpeaking(true);
      setSpeechProgress(15);
    };
    utterance.onboundary = (e) => {
      if (lastAiText.length > 0) {
        setSpeechProgress(
          Math.min(
            96,
            Math.max(15, Math.round((e.charIndex / lastAiText.length) * 100)),
          ),
        );
      }
    };
    utterance.onend = () => {
      setSpeaking(false);
      setSpeechProgress(100);
    };
    utterance.onerror = () => {
      setSpeaking(false);
      setSpeechProgress(0);
    };
    window.speechSynthesis.speak(utterance);
  }

  function cycleSpeed() {
    setSpeed((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  }

  async function sendToSunAI(
    promptText: string,
    mode: "doubt" | "summary" | "explain",
  ) {
    if (busy) return;
    const clean = promptText.trim();
    if (!clean && !attachment?.text) return;

    const currentAttachment = attachment;
    if (clean || currentAttachment) {
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: "user",
          time: nowTimeLabel(),
          text: clean || `Summarize ${currentAttachment?.name}`,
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
    }

    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/sun-ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          subject: selectedSubject,
          mode,
          materialText: currentAttachment?.text ?? "",
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: { reply?: string };
        message?: string;
      } | null;

      const replyText =
        res.ok && json?.ok && json.data?.reply
          ? json.data.reply
          : json?.message || "Could not reach SUN AI right now.";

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
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "ai",
          time: nowTimeLabel(),
          text: "Network error while contacting SUN AI. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void sendToSunAI(input, "doubt");
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel =
      sizeKB >= 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;

    let text = "";
    if (file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name)) {
      text = (await file.text()).slice(0, 6000);
    } else if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
      setNotice(`Reading PDF text from ${file.name}…`);
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/sun-ai/parse-pdf", {
        method: "POST",
        body: form,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: { text?: string };
        message?: string;
      } | null;
      if (!res.ok || !json?.ok || !json.data?.text) {
        setNotice(json?.message || "Could not extract text from that PDF.");
        return;
      }
      text = json.data.text;
    } else {
      text = `Attached study document: ${file.name} (${sizeLabel}).`;
    }

    setAttachment({ name: file.name, sizeLabel, text });
    setNotice(`Attached ${file.name}`);
  }

  async function handleSaveQuickNote() {
    const title =
      input.trim() ||
      (attachment ? `Study ${attachment.name}` : `Revise ${selectedSubject}`);
    const res = await createFocusTaskAction(title, true);
    if (res.ok && res.task) {
      setSavedTask(res.task);
      setNotice("Saved to your dashboard tasks!");
    } else {
      setNotice(res.error || "Could not save task.");
    }
  }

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
                <Link
                  href="/dashboard"
                  className="dash-circle-btn"
                  aria-label="Recent tasks"
                  title={savedTask ? `Latest: ${savedTask.title}` : "Tasks"}
                >
                  <History size={18} strokeWidth={1.9} />
                </Link>
                <Link
                  href="/timetable"
                  className="dash-circle-btn"
                  aria-label="Timetable"
                >
                  <MoreHorizontal size={18} strokeWidth={1.9} />
                </Link>
              </div>
            </div>

            <div className="ai2-mascot-row">
              <SunMascotBadge />
              <div className="ai2-intro-copy">
                <h1>
                  SUN AI{" "}
                  <span className="ob4-heart" aria-hidden="true">
                    ♡
                  </span>
                </h1>
                <p>Your personal study companion</p>
                <div className="ai2-greeting-bubble">
                  <strong>Hi {displayName}! ☀️</strong>
                  <span>What would you like to do today?</span>
                </div>
              </div>
            </div>
          </header>

          {/* 6 Mode Cards */}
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
                  onClick={() => {
                    setActiveMode(id);
                    if (id === "summarize") {
                      void sendToSunAI(
                        `Summarize my notes on ${selectedSubject}.`,
                        "summary",
                      );
                    } else if (id === "revise") {
                      void sendToSunAI(
                        `Help me revise today's classes (${todayTopics.join(", ") || selectedSubject}).`,
                        "explain",
                      );
                    } else if (id === "flashcards") {
                      void sendToSunAI(
                        `Create 5 quick flashcards for ${selectedSubject}.`,
                        "explain",
                      );
                    } else if (id === "doubt") {
                      inputRef.current?.focus();
                    }
                  }}
                >
                  <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Optional Subject Selector Pills when timetable subjects exist */}
          {subjects.length > 0 ? (
            <div className="ai-chips-row" aria-label="Your timetable subjects">
              {subjects.slice(0, 6).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  className={
                    selectedSubject === subj ? "ai-chip is-active" : "ai-chip"
                  }
                  onClick={() => setSelectedSubject(subj)}
                >
                  {subj}
                </button>
              ))}
            </div>
          ) : null}

          {/* Audio Study Player Card */}
          <section
            className="dash-card ai2-player-card"
            aria-label="Audio study player"
          >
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
                      {attachment ? attachment.name : "Listen while commuting"}
                    </p>
                  </div>
                  <span className="ai-status-badge">
                    <BookOpen size={12} aria-hidden="true" />
                    <span>{attachment ? "From your file" : "Audio mode"}</span>
                  </span>
                </div>

                {/* Waveform */}
                <div className="ai2-waveform" aria-hidden="true">
                  {WAVE_BARS.map((h, i) => {
                    const active =
                      (i / WAVE_BARS.length) * 100 <= speechProgress;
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
                aria-label="Playback speed"
              >
                {speed}×
              </button>
              <button
                type="button"
                className="ai2-ctrl-icon"
                onClick={() => setSpeechProgress((p) => Math.max(0, p - 15))}
                aria-label="Rewind 10 seconds"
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
                onClick={() => setSpeechProgress((p) => Math.min(100, p + 15))}
                aria-label="Forward 10 seconds"
              >
                <RotateCw size={18} />
              </button>
              <button
                type="button"
                className="ai2-ctrl-pill"
                onClick={() => setShowTranscript((v) => !v)}
              >
                <FileText size={14} aria-hidden="true" />
                <span>Transcript</span>
              </button>
            </div>

            {showTranscript ? (
              <div className="ai2-transcript">{lastAiText}</div>
            ) : null}
          </section>
        </div>
        <div className="study-conversation">
          <section
            ref={conversation}
            className="ai2-chat-stream"
            aria-label="Chat messages"
            role="log"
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
                    <span className="ai2-time">{msg.time}</span>
                  </div>
                </div>
              ),
            )}
          </section>

          {/* 4 Quick Study Chips */}
          <div className="ai2-quick-row">
            <button
              type="button"
              className="ai-chip is-active"
              onClick={() =>
                void sendToSunAI(
                  `Give a key summary of ${selectedSubject}.`,
                  "summary",
                )
              }
            >
              <FileText size={14} />
              <span>Key Summary</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              onClick={() =>
                void sendToSunAI(
                  `List the most important exam points for ${selectedSubject}.`,
                  "summary",
                )
              }
            >
              <ListChecks size={14} />
              <span>Important Points</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              onClick={() =>
                void sendToSunAI(
                  `Explain ${selectedSubject} with simple real-world examples.`,
                  "explain",
                )
              }
            >
              <Lightbulb size={14} />
              <span>Examples</span>
            </button>
            <button
              type="button"
              className="ai-chip"
              onClick={handleSaveQuickNote}
            >
              <PencilLine size={14} />
              <span>Quick Notes</span>
            </button>
          </div>

          {attachment ? (
            <div className="ai2-pending-attach">
              <span>Attached: {attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {notice ? (
            <p className="ob1-hint" role="status">
              <span>{notice}</span>
            </p>
          ) : null}

          {/* Bottom Composer */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv,.pdf,text/plain,text/markdown,application/pdf"
            onChange={handleFileSelect}
            hidden
          />
          <form
            className="ai-composer ai2-composer"
            onSubmit={handleFormSubmit}
          >
            <button
              type="button"
              className="ai2-attach-btn"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach study file"
            >
              <Paperclip size={18} strokeWidth={1.9} />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a doubt or type a message…"
              maxLength={1500}
              aria-label="Ask a doubt or type a message"
            />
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
    </main>
  );
}
