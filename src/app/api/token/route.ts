import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        httpOptions: { apiVersion: "v1beta" },
      },
    });

    if (!token?.name) {
      return NextResponse.json(
        { error: "Failed to mint ephemeral token." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      token: token.name,
      model: "gemini-4-live",
      apiVersion: "v1beta",
      expireTime,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create ephemeral token.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
