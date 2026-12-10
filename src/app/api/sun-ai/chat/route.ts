import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let body: {
    message?: string;
    subject?: string;
    mode?: "doubt" | "summary" | "explain";
    materialText?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const message = String(body.message ?? "").trim().slice(0, 1500);
  const subject = String(body.subject ?? "").trim().slice(0, 120);
  const mode = body.mode ?? "doubt";
  const materialText = String(body.materialText ?? "").trim().slice(0, 6000);

  if (!message && !materialText) {
    return timetableApiError(
      400,
      "validation",
      "Enter a question or upload study notes first.",
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return timetableApiOk({
      configured: false,
      reply:
        "SUN AI live responses require a GEMINI_API_KEY in your server environment. Your subject context, uploaded notes, voice playback, and saved assignments are connected and ready.",
    });
  }

  const systemPrompt = [
    "You are SUN AI, a warm, clear, student-friendly academic study companion inside SunLetter.",
    "Keep explanations concise, structured, and easy to follow or listen to during a bus commute.",
    subject ? `Current subject focus: ${subject}.` : "",
    mode === "summary"
      ? "Provide a concise, easy-to-scan summary with key takeaways."
      : "",
    materialText ? `Student study material:\n${materialText}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    message ||
                    `Please give a clear quick summary of my ${subject || "study"} material.`,
                },
              ],
            },
          ],
        }),
      },
    );

    if (!res.ok) {
      return timetableApiError(
        502,
        "unavailable",
        "SUN AI could not reach the language model right now. Please try again.",
      );
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const reply =
      json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim() || "I could not generate an answer for that. Please rephrase.";

    return timetableApiOk({ configured: true, reply });
  } catch {
    return timetableApiError(
      502,
      "unavailable",
      "Network error while contacting SUN AI.",
    );
  }
}
