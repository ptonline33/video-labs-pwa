# VideoLabs

An installable PWA that turns a tutorial video into practice labs. Paste a YouTube link, optionally paste the transcript, and get exercises built from the material.

## What it does

- **Curated Network+ course** (`CY4hn70K3r8`): hand-built quiz, flashcards, ports/protocol matching, subnetting workbench, OSI and TCP/IP ordering, a command-line simulator and troubleshooting scenarios.
- **Curated fullstack course** (`LzMnsfqjzkA`): hand-built quiz, vocabulary deck, stack/SQL matching, course and request-flow ordering, Git/npm command simulator, fullstack debugging scenarios, and two assigned practice projects with briefs and acceptance checklists.
- **Any other video**: a no-key transcript engine generates key-term flashcards, comprehension quizzes (multiple choice, true/false, fill-in), term↔description matching, and ordered-step exercises from the captions.
- **When captions are blocked**: YouTube often refuses caption requests from server IPs (especially for long freeCodeCamp courses). The app falls back to the video's chapter list and builds a course-roadmap quiz, chapter flashcards, chapter↔section matching, and chapter ordering labs.
- **Optional AI mode**: add an OpenAI-compatible API key to generate custom lab types (scenarios, subnetting, command drills) tailored to the specific course. The key is stored only in the browser and sent to this app's own `/api/ai` route. A server-side `OPENAI_API_KEY` also works.
- **Progress + offline**: labs and scores live in `localStorage`. The service worker caches the app shell so saved labs open offline.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Production check:

```bash
npm run typecheck
npm run build
npm start
```

## Environment

AI mode is optional. Copy `.env.example` to `.env.local` and set:

```bash
OPENAI_API_KEY=sk-...
```

If unset, users can still enter a key in the app's AI settings panel.

## Deploy to Vercel

The app is a standard Next.js 15 project and needs no special configuration.

```bash
vercel login
vercel
vercel --prod
```

Or import the GitHub repository in the Vercel dashboard and deploy with the default Next.js settings.

## Notes

- Caption availability varies by video. If YouTube blocks captions, chapter-based labs are generated when the description has timestamps. Paste the transcript into the form for full caption-based labs; curated labs still work.
- The no-key generator is heuristic. Review generated answers when a caption line is garbled.
- AI mode uses OpenAI-compatible JSON mode. If your provider does not support `response_format: json_object`, use the default OpenAI endpoint.
