import { NextResponse } from "next/server";
import type { Lab } from "@/lib/types";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You turn a tutorial video's title and captions (or its chapter outline) into hands-on practice labs.
Return ONLY a JSON object shaped like {"labs":[...]}. No markdown, no commentary.

Each lab object must include:
- id: string (unique)
- kind: one of "quiz" | "flashcards" | "matching" | "ordering" | "scenario" | "subnet" | "cli" | "ports"
- title: string
- description: string
- topic: string
- estimatedMinutes: number (3-12)
- source: "ai"

Kind-specific required fields:
- quiz: questions: [{id, type:"mcq"|"truefalse"|"fill", prompt, choices?:string[], answer:string, explanation?:string, topic?:string}] (5-10 items)
- flashcards: cards: [{id, front, back, topic?}] (8-15 items)
- matching or ports: pairs: [{id, left, right, hint?}] (5-10 items)
- ordering: steps: [{id, label}] (4-8 items)
- scenario: scenarios: [{id, title, prompt, options:string[], answer:number (zero-based index), explanation, topic?}] (4-6 items)
- subnet: subnets: [{id, prompt, cidr, network, broadcast, mask, firstHost, lastHost, usableHosts:number, explanation}] (3-6 items). ONLY use if the video teaches IP subnetting. Calculate every value exactly.
- cli: commands: [{id, prompt, platform, answers:string[], output:string, explanation, hint}] (3-6 items). ONLY use if the video teaches commands.

Rules:
- Create 3-5 labs that best fit THIS video's subject.
- Ground every prompt and answer in the supplied material. Do not invent unsupported facts.
- Prefer scenario, subnet or cli labs when the material genuinely supports them; otherwise use quiz/flashcards/matching/ordering.
- Keep answer strings short enough to type into a quiz box.
- If captions are sparse, make fewer labs and mention it in descriptions.`;

function stripToJson(content: string): unknown {
  let text = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  return JSON.parse(text);
}

const FIELD_BY_KIND: Record<string, string> = {
  quiz: "questions",
  flashcards: "cards",
  matching: "pairs",
  ports: "pairs",
  ordering: "steps",
  scenario: "scenarios",
  subnet: "subnets",
  cli: "commands",
};

function text(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => text(item)).filter(Boolean) : [];
}

function normalizeItems(kind: string, field: string, items: unknown[]): Record<string, unknown>[] {
  const clean = items
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, index) => {
      const id = text(item.id, `${kind}-${field}-${index + 1}`);
      if (kind === "quiz") {
        return {
          id,
          type: ["mcq", "truefalse", "fill"].includes(text(item.type)) ? text(item.type) : "mcq",
          prompt: text(item.prompt, "Question"),
          choices: textList(item.choices),
          answer: text(item.answer, "true"),
          explanation: text(item.explanation),
          topic: text(item.topic),
        };
      }
      if (kind === "flashcards") {
        return { id, front: text(item.front, "Term"), back: text(item.back, "Definition"), topic: text(item.topic) };
      }
      if (kind === "matching" || kind === "ports") {
        return { id, left: text(item.left, "Item"), right: text(item.right, "Match"), hint: text(item.hint) };
      }
      if (kind === "ordering") return { id, label: text(item.label, "Step") };
      if (kind === "scenario") {
        return {
          id,
          title: text(item.title, "Scenario"),
          prompt: text(item.prompt, "What would you do?"),
          options: textList(item.options),
          answer: typeof item.answer === "number" ? item.answer : 0,
          explanation: text(item.explanation),
          topic: text(item.topic),
        };
      }
      if (kind === "subnet") {
        return {
          id,
          prompt: text(item.prompt, "Calculate the subnet"),
          cidr: text(item.cidr),
          network: text(item.network),
          broadcast: text(item.broadcast),
          mask: text(item.mask),
          firstHost: text(item.firstHost),
          lastHost: text(item.lastHost),
          usableHosts: item.usableHosts ?? 0,
          explanation: text(item.explanation),
        };
      }
      if (kind === "cli") {
        return {
          id,
          prompt: text(item.prompt, "Enter the command"),
          platform: text(item.platform, "Cross-platform"),
          answers: textList(item.answers),
          output: text(item.output, "(simulated output)"),
          explanation: text(item.explanation),
          hint: text(item.hint, "Think about the command that fits the task."),
        };
      }
      return { id };
    });

  if (kind === "scenario") {
    return clean.filter((item) => Array.isArray(item.options) && item.options.length >= 2 && typeof item.answer === "number" && item.answer < item.options.length);
  }
  if (kind === "cli") return clean.filter((item) => Array.isArray(item.answers) && item.answers.length > 0);
  if (kind === "quiz") return clean.filter((item) => Boolean(item.prompt) && Boolean(item.answer));
  return clean;
}

function sanitizeLabs(raw: unknown, prefix: string): Lab[] {
  if (!raw || typeof raw !== "object") return [];
  const list = (raw as { labs?: unknown }).labs;
  if (!Array.isArray(list)) return [];

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, index) => {
      const kind = text(item.kind);
      const field = FIELD_BY_KIND[kind];
      if (!field || !Array.isArray(item[field]) || item[field].length === 0) return null;
      const items = normalizeItems(kind, field, item[field]);
      if (!items.length) return null;
      return {
        id: `${prefix}-ai-${index + 1}`,
        kind,
        source: "ai" as const,
        title: text(item.title, `Lab ${index + 1}`),
        description: text(item.description, "AI-generated from this video."),
        topic: text(item.topic, "AI generated"),
        estimatedMinutes:
          typeof item.estimatedMinutes === "number" ? Math.min(20, Math.max(2, item.estimatedMinutes)) : 6,
        [field]: items,
      } as Lab;
    })
    .filter((lab): lab is Lab => lab !== null)
    .slice(0, 6);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : process.env.OPENAI_API_KEY ?? "";
  if (!apiKey) {
    return NextResponse.json(
      { error: "Add an API key in Settings (or set OPENAI_API_KEY on the server) to use AI labs." },
      { status: 400 },
    );
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  if (transcript.length < 120) {
    return NextResponse.json(
      { error: "AI labs need captions or a chapter outline. Paste a transcript first." },
      { status: 400 },
    );
  }

  const baseUrl =
    typeof body.baseUrl === "string" && body.baseUrl.trim()
      ? body.baseUrl.trim().replace(/\/$/, "")
      : "https://api.openai.com/v1";
  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim() : "gpt-4o-mini";
  const title = typeof body.title === "string" ? body.title.slice(0, 200) : "Tutorial video";
  const author = typeof body.author === "string" ? body.author.slice(0, 120) : "Unknown";
  const prefix = typeof body.videoId === "string" ? body.videoId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24) : "video";

  const userContent = `Video title: ${title}\nChannel: ${author}\n\nCaptions or chapter outline:\n${transcript.slice(0, 26000)}`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
      }),
      signal: AbortSignal.timeout(90000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return NextResponse.json(
        { error: `AI provider returned ${response.status}. ${detail.slice(0, 220)}` },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return NextResponse.json({ error: "The AI returned no labs." }, { status: 502 });

    const labs = sanitizeLabs(stripToJson(content), prefix);
    if (!labs.length) return NextResponse.json({ error: "The AI response could not be turned into labs." }, { status: 502 });

    return NextResponse.json({ labs });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `AI request failed: ${message.slice(0, 180)}` }, { status: 502 });
  }
}
