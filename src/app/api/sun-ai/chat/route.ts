import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";
import { getMorningTimetableSummary } from "../../../../lib/timetable/dashboardQueries";

type StudyMode =
  | "learn"
  | "summary"
  | "revise"
  | "flashcards"
  | "doubt"
  | "explain";

interface HistoryTurnInput {
  id?: unknown;
  role?: unknown;
  text?: unknown;
}

interface GeminiContent {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

const VALID_MODES = new Set<StudyMode>([
  "learn",
  "summary",
  "revise",
  "flashcards",
  "doubt",
  "explain",
]);

function normalizeMode(raw: unknown): StudyMode {
  const val = String(raw ?? "").trim().toLowerCase();
  if (val === "summarize") return "summary";
  return VALID_MODES.has(val as StudyMode) ? (val as StudyMode) : "doubt";
}

function modeGuidance(mode: StudyMode): string {
  switch (mode) {
    case "learn":
      return "Explain the core concepts step by step with clear structure and intuitive analogies.";
    case "summary":
      return "Provide a concise, easy-to-scan summary with key takeaways.";
    case "revise":
      return "Create a focused quick-revision recap highlighting key definitions, formulas, and must-remember points.";
    case "flashcards":
      return "Generate 5 clear Q&A study flashcards formatted cleanly so the student can self-test.";
    case "explain":
      return "Break down the idea in simple everyday language with practical examples.";
    case "doubt":
    default:
      return "Answer the student's question directly, warmly, and clearly.";
  }
}

function buildGeminiContents(
  rawHistory: unknown,
  currentUserMessage: string,
): GeminiContent[] {
  const turns: GeminiContent[] = [];

  if (Array.isArray(rawHistory)) {
    const recent = rawHistory.slice(-8) as HistoryTurnInput[];
    for (const item of recent) {
      if (!item || typeof item !== "object") continue;
      if (item.id === "welcome") continue;
      const text = String(item.text ?? "").trim().slice(0, 1500);
      if (!text) continue;
      const roleRaw = String(item.role ?? "").trim().toLowerCase();
      if (roleRaw !== "user" && roleRaw !== "ai" && roleRaw !== "model") {
        continue;
      }
      const role: "user" | "model" = roleRaw === "user" ? "user" : "model";
      turns.push({ role, parts: [{ text }] });
    }
  }

  // Drop leading model turns so conversation always starts with a user turn.
  while (turns.length > 0 && turns[0].role === "model") {
    turns.shift();
  }

  // Append current user turn.
  turns.push({ role: "user", parts: [{ text: currentUserMessage }] });

  // Merge consecutive same-role turns to guarantee strict user/model alternation.
  const normalized: GeminiContent[] = [];
  for (const turn of turns) {
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts[0].text = `${prev.parts[0].text}\n\n${turn.parts[0].text}`;
    } else {
      normalized.push({
        role: turn.role,
        parts: [{ text: turn.parts[0].text }],
      });
    }
  }

  return normalized;
}

function getModelCandidates(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite";
  const candidates = [
    primary,
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
  ];
  return Array.from(new Set(candidates.filter(Boolean)));
}

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let body: {
    message?: unknown;
    subject?: unknown;
    mode?: unknown;
    materialText?: unknown;
    history?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const message = String(body.message ?? "").trim().slice(0, 1500);
  const subject = String(body.subject ?? "").trim().slice(0, 120);
  const mode = normalizeMode(body.mode);
  const materialText = String(body.materialText ?? "").trim().slice(0, 8000);

  if (!message && !materialText) {
    return timetableApiError(
      400,
      "validation",
      "Enter a question or upload study notes first.",
    );
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!groqKey && !openRouterKey && !apiKey) {
    return timetableApiOk({
      configured: false,
      reply:
        "SUN AI live responses require GROQ_API_KEY, OPENROUTER_API_KEY, or GEMINI_API_KEY in your server environment.",
    });
  }

  let scheduleContext = "";
  try {
    const [studentRes, tasksRes] = await Promise.all([
      auth.client
        .from("student_profiles")
        .select("timezone")
        .eq("user_id", auth.user.id)
        .maybeSingle(),
      auth.client
        .from("focus_tasks")
        .select("title, completed")
        .eq("user_id", auth.user.id)
        .eq("completed", false)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    const tz = studentRes.data?.timezone || "UTC";
    const morning = await getMorningTimetableSummary(
      auth.client,
      auth.user.id,
      tz,
    );

    const classesText = morning.classes.length
      ? morning.classes
          .map(
            (c) =>
              `- ${c.subject.name} (${c.startTime.slice(0, 5)}–${c.endTime.slice(0, 5)}${c.room ? `, ${c.room}` : ""})`,
          )
          .join("\n")
      : "No classes scheduled today.";

    const openTasks = tasksRes.data ?? [];
    const tasksText = openTasks.length
      ? openTasks.map((t) => `- ${t.title}`).join("\n")
      : "No open tasks.";

    scheduleContext = [
      `Student's classes today:\n${classesText}`,
      `Student's open focus tasks:\n${tasksText}`,
    ].join("\n\n");
  } catch {
    // Non-fatal: proceed without schedule/task context if query fails.
  }

  const systemPrompt = [
    "You are SUN AI, a warm, clear, student-friendly academic study companion inside SunLetter.",
    "Keep explanations concise, structured, and easy to follow or listen to during a bus commute.",
    subject ? `Current subject focus: ${subject}.` : "",
    modeGuidance(mode),
    scheduleContext,
    materialText ? `Student study material:\n${materialText}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const currentUserPrompt =
    message ||
    `Please give a clear quick summary of my ${subject || "study"} material.`;
  const contents = buildGeminiContents(body.history, currentUserPrompt);

  const openAiMessages = [
    { role: "system" as const, content: systemPrompt },
    ...contents.map((c) => ({
      role: c.role === "model" ? ("assistant" as const) : ("user" as const),
      content: c.parts.map((p) => p.text).join("\n"),
    })),
  ];

  // 1. Try Groq (ultra-fast + accurate) if configured
  if (groqKey) {
    const groqModel = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        signal: AbortSignal.timeout(9_000),
        body: JSON.stringify({
          model: groqModel,
          messages: openAiMessages,
          temperature: 0.4,
          max_tokens: 1024,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const reply = json.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return timetableApiOk({ configured: true, model: groqModel, reply });
        }
      }
    } catch {
      // Fall through to next provider
    }
  }

  // 2. Try OpenRouter (free fast models) if configured
  if (openRouterKey) {
    const orModel =
      process.env.OPENROUTER_MODEL?.trim() ||
      "meta-llama/llama-3.3-70b-instruct:free";
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openRouterKey}`,
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          model: orModel,
          messages: openAiMessages,
          temperature: 0.4,
          max_tokens: 1024,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const reply = json.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return timetableApiOk({ configured: true, model: orModel, reply });
        }
      }
    } catch {
      // Fall through to Gemini
    }
  }

  if (!apiKey) {
    return timetableApiError(
      502,
      "unavailable",
      "SUN AI could not reach the language model right now. Please try again.",
    );
  }

  const models = getModelCandidates();

  let lastStatus = 502;
  let lastErrorText = "";

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(9_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.4,
            },
          }),
        },
      );

      if (res.status === 429) {
        return timetableApiError(
          429,
          "rate-limited",
          "SUN AI is receiving too many requests right now. Please wait a moment and try again.",
        );
      }

      if (!res.ok) {
        lastStatus = res.status;
        lastErrorText = await res.text().catch(() => "");
        const shouldFallback =
          (res.status === 404 || res.status === 503 || res.status === 500) &&
          i < models.length - 1;
        if (shouldFallback) {
          continue;
        }
        return timetableApiError(
          502,
          "unavailable",
          `SUN AI could not reach the language model right now (HTTP ${lastStatus}). Please try again.`,
        );
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: unknown; thought?: unknown }>;
          };
        }>;
      };

      const parts = json.candidates?.[0]?.content?.parts ?? [];
      const reply =
        parts
          .filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text as string)
          .join("")
          .trim() ||
        "I could not generate an answer for that. Please try rephrasing your question.";

      return timetableApiOk({ configured: true, model, reply });
    } catch (err) {
      lastStatus = 502;
      lastErrorText = err instanceof Error ? err.message : "Network error";
      if (i < models.length - 1) {
        continue;
      }
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError");
      return timetableApiError(
        502,
        "unavailable",
        isTimeout
          ? "SUN AI took too long to respond. Please try again."
          : "Network error while contacting SUN AI.",
      );
    }
  }

  void lastStatus;
  void lastErrorText;
  return timetableApiError(
    502,
    "unavailable",
    "SUN AI could not reach the language model right now. Please try again.",
  );
}
