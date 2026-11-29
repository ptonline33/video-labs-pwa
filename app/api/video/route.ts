import { NextResponse } from "next/server";
import { YoutubeTranscript } from "youtube-transcript";
import { canonicalUrl, fetchVideoDescription, parseVideoId } from "@/lib/youtube";
import { generateLabs, generateLabsFromDescription } from "@/lib/generator";
import { NETWORK_PLUS_VIDEO_ID, networkPlusLabs } from "@/lib/curriculum/network-plus";
import { FULLSTACK_VIDEO_ID, fullstackLabs } from "@/lib/curriculum/fullstack";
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
  // Some videos expose English captions as "en-US"/"en-GB" rather than "en".
  for (const lang of ["en", "en-US", "en-GB", undefined]) {
    try {
      const rows = await YoutubeTranscript.fetchTranscript(id, lang ? { lang } : undefined);
      const text = rows
        .map((row) => row.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text.length >= 120) return text;
    } catch {
      // Try the next language variant.
    }
  }
  return "";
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
  const [video, autoTranscript, description] = await Promise.all([
    fetchMeta(id),
    manual ? Promise.resolve("") : fetchCaptions(id),
    fetchVideoDescription(id),
  ]);

  const transcript = manual || autoTranscript;
  const curated = [
    ...(id === NETWORK_PLUS_VIDEO_ID ? networkPlusLabs : []),
    ...(id === FULLSTACK_VIDEO_ID ? fullstackLabs : []),
  ];
  const generated = transcript ? generateLabs(id, transcript) : [];
  const outlineLabs = curated.length || generated.length ? [] : generateLabsFromDescription(id, description);
  const labs = uniqueLabs([...curated, ...generated, ...outlineLabs]);
  const sources = Array.from(new Set(labs.map((lab) => lab.source))) as LabSource[];

  return NextResponse.json({
    video,
    labs,
    transcript,
    transcriptAvailable: Boolean(transcript),
    transcriptNote: manual
      ? generated.length
        ? "Using the transcript you pasted."
        : outlineLabs.length
          ? "The transcript you pasted was too sparse for caption labs, so we added labs from the video's chapter list."
          : "The transcript you pasted was too sparse to build labs. Add more captions and try again."
      : autoTranscript
        ? "Captions were fetched from YouTube."
        : outlineLabs.length
          ? "YouTube captions weren't available here, so we built labs from the video's chapter list. Paste a transcript for full caption-based labs."
          : curated.length
            ? "Curated labs are ready for this course. Captions were unavailable; paste a transcript to add caption-based labs."
            : "This video has no usable captions or chapter list. Paste a transcript to generate labs; curated labs are still available.",
    sources,
    description,
  });
}
