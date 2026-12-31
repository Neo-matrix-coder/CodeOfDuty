import { NextResponse } from "next/server";
import { orchestrate } from "@/lib/pipeline/orchestrator";
import type { AnalyzeRequestBody } from "@/lib/types";

const PROVIDER_KEYS: Record<string, string> = {
  groq: "GROQ_API_KEY",
  google: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

export async function POST(req: Request): Promise<NextResponse> {
  try {
    const body = (await req.json()) as AnalyzeRequestBody;

    if (
      !body ||
      typeof body.rawRequest !== "string" ||
      !body.rawRequest.trim()
    ) {
      return NextResponse.json(
        { error: "rawRequest is required and must be a non-empty string" },
        { status: 400 },
      );
    }

    const provider = (process.env.LLM_PROVIDER || "groq").toLowerCase();
    const keyName = PROVIDER_KEYS[provider] || "LLM_API_KEY";
    if (!process.env[keyName]) {
      return NextResponse.json(
        {
          error: `Missing ${keyName} API key. Set it in .env.example/.env (server-side only; never expose to client).`,
        },
        { status: 503 },
      );
    }

    const result = await orchestrate({
      rawRequest: body.rawRequest,
      enableGoldfish: body.enableGoldfish,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}
