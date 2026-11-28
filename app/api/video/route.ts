import { NextResponse } from "next/server";
import { YoutubeTranscript } from "youtube-transcript";
import { canonicalUrl, parseVideoId } from "@/lib/youtube";
import { generateLabs } from "@/lib/generator";
import { NETWORK_PLUS_VIDEO_ID, networkPlusLabs } from "@/lib/curriculum/network-plus";
import type { Lab, LabSource, VideoMeta } from "@/lib/types";

export const runtime = "nodejs";

async function fetchMeta(id: string): Promise<VideoMeta> {
  const fallback: VideoMeta = {
    id,
    title: `YouTube video ${id}`,
    author: "YouTube",
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    url: canonicalUrl(id),
  };

  try {
    const response = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl(id))}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) return fallback;
    const data = (await response.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      error?: string;
    };
    if (data.error) return fallback;
    return {
      ...fallback,
      title: data.title || fallback.title,
      author: data.author_name || fallback.author,
      thumbnail: data.thumbnail_url || fallback.thumbnail,
    };
  } catch {
    return fallback;
  }
}

async function fetchCaptions(id: string): Promise<string> {
  try {
    const rows = await YoutubeTranscript.fetchTranscript(id, { lang: "en" });
    const text = rows
      .map((row) => row.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    return text.length >= 120 ? text : "";
  } catch {
    return "";
  }
}

function uniqueLabs(labs: Lab[]): Lab[] {
  const seen = new Set<string>();
  return labs.filter((lab) => {
    if (seen.has(lab.id)) return false;
    seen.add(lab.id);
    return true;
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { url?: unknown; transcript?: unknown }
    | null;

  if (!body || typeof body.url !== "string") {
    return NextResponse.json({ error: "Paste a YouTube URL to get started." }, { status: 400 });
  }

  const id = parseVideoId(body.url);
  if (!id) {
    return NextResponse.json({ error: "That link doesn't look like a YouTube video." }, { status: 400 });
  }

  const manual = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const [video, autoTranscript] = await Promise.all([
    fetchMeta(id),
    manual ? Promise.resolve("") : fetchCaptions(id),
  ]);

  const transcript = manual || autoTranscript;
  const curated = id === NETWORK_PLUS_VIDEO_ID ? networkPlusLabs : [];
  const generated = transcript ? generateLabs(id, transcript) : [];
  const labs = uniqueLabs([...curated, ...generated]);
  const sources = Array.from(new Set(labs.map((lab) => lab.source))) as LabSource[];

  return NextResponse.json({
    video,
    labs,
    transcript,
    transcriptAvailable: Boolean(transcript),
    transcriptNote: manual
      ? "Using the transcript you pasted."
      : autoTranscript
        ? "Captions were fetched from YouTube."
        : "This video has no usable captions. Paste a transcript to generate extra labs; curated labs are still available.",
    sources,
  });
}
