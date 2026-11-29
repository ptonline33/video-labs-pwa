const ID_PATTERN = /[A-Za-z0-9_-]{11}/;

export function parseVideoId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") {
    return ID_PATTERN.test(url.pathname.slice(1)) ? url.pathname.slice(1) : null;
  }

  if (!host.endsWith("youtube.com") && !host.endsWith("youtube-nocookie.com")) {
    return null;
  }

  const id =
    url.searchParams.get("v") ??
    url.pathname.match(/\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)?.[1] ??
    null;

  return id && ID_PATTERN.test(id) ? id : null;
}

export function canonicalUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

const INNERTUBE_CLIENT_VERSION = "2.20261125.00.00";

function findObject(value: unknown, key: string): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findObject(item, key);
      if (found) return found;
    }
    return null;
  }

  for (const [currentKey, currentValue] of Object.entries(value as Record<string, unknown>)) {
    if (currentKey === key && currentValue && typeof currentValue === "object" && !Array.isArray(currentValue)) {
      return currentValue as Record<string, unknown>;
    }
    if (currentValue && typeof currentValue === "object") {
      const found = findObject(currentValue, key);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Fetch the video description through YouTube's `next` endpoint. This endpoint
 * stays reachable even when the player API is returning a bot check, which is
 * common for long tutorials hosted on cloud/server IPs.
 */
export async function fetchVideoDescription(id: string): Promise<string> {
  try {
    const response = await fetch("https://www.youtube.com/youtubei/v1/next?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: INNERTUBE_CLIENT_VERSION,
            hl: "en",
            gl: "US",
          },
        },
        videoId: id,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return "";

    const data: unknown = await response.json();
    const body = findObject(data, "attributedDescriptionBodyText");
    return typeof body?.content === "string" ? body.content : "";
  } catch {
    return "";
  }
}
