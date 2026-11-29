import type { Flashcard, Lab, MatchPair, OrderStep, QuizQuestion } from "@/lib/types";

const STOPWORDS = new Set(
  `about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours alright okay yeah yeahs get got go going one two three make made way thing things video today guys have let really much lot right know think need want say said take see look come use used using`.split(
    " ",
  ),
);

interface TermInfo {
  term: string;
  count: number;
  sentence: string;
  definition: string;
  score: number;
}

function hashId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

function sentenceList(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 35 && s.length < 320);
}

function definitionFrom(sentence: string, term: string): string {
  const pattern = new RegExp(
    `\\b${escapeRegex(term)}\\b\\s+(?:is|are|means|refers to|allows|enables|provides|helps|describes|ensures|uses)\\s+([^.;]+)`,
    "i",
  );
  const match = sentence.match(pattern);
  const raw = (match?.[1] ?? sentence).trim();
  return raw.length > 150 ? `${raw.slice(0, 147).trimEnd()}…` : raw;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractTerms(sentences: string[]): TermInfo[] {
  const map = new Map<string, TermInfo>();

  for (const sentence of sentences) {
    const words = sentence
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 4 && !STOPWORDS.has(word));

    for (const word of words) {
      const existing = map.get(word);
      if (existing) {
        existing.count += 1;
        continue;
      }
      map.set(word, {
        term: word,
        count: 1,
        sentence,
        definition: definitionFrom(sentence, word),
        score: 0,
      });
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      ...item,
      score:
        item.count * 2 +
        (item.definition !== item.sentence ? 4 : 0) +
        (/^[A-Z]/.test(item.sentence.match(new RegExp(`\\b${escapeRegex(item.term)}\\b`, "i"))?.[0] ?? "") ? 1 : 0),
    }))
    .filter((item) => item.count >= 2 || item.definition !== item.sentence)
    .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
    .slice(0, 18);
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const value = key(item).toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

function makeQuizQuestions(terms: TermInfo[]): QuizQuestion[] {
  const definitions = uniqueBy(terms, (t) => t.definition);
  const questions: QuizQuestion[] = [];

  definitions.slice(0, 5).forEach((item, index) => {
    const distractors = definitions
      .filter((other) => other.term !== item.term)
      .slice(0, 3)
      .map((other) => other.definition);
    if (distractors.length < 2) return;
    const choices = [item.definition, ...distractors].sort(() => (index % 2 ? 1 : -1));
    questions.push({
      id: hashId("gen-mcq", index),
      type: "mcq",
      prompt: `Which statement best describes "${item.term}" as taught in this video?`,
      choices,
      answer: item.definition,
      explanation: `From the transcript: "${item.sentence}"`,
      topic: "Key concepts",
    });
  });

  definitions.slice(0, 4).forEach((item, index) => {
    const blanked = item.sentence.replace(new RegExp(`\\b${escapeRegex(item.term)}\\b`, "i"), "____");
    if (blanked === item.sentence) return;
    questions.push({
      id: hashId("gen-fill", index),
      type: "fill",
      prompt: `Fill in the blank: ${blanked}`,
      answer: item.term,
      explanation: `The missing term is "${item.term}".`,
      topic: "Key concepts",
    });
  });

  definitions.slice(0, 3).forEach((item, index) => {
    const fakeTerm = terms.find((other) => other.term !== item.term)?.term;
    if (!fakeTerm) return;
    const makeFalse = index % 2 === 0;
    const statement = makeFalse ? item.sentence.replace(new RegExp(`\\b${escapeRegex(item.term)}\\b`, "i"), fakeTerm) : item.sentence;
    questions.push({
      id: hashId("gen-tf", index),
      type: "truefalse",
      prompt: `True or false: ${statement}`,
      choices: ["True", "False"],
      answer: makeFalse ? "False" : "True",
      explanation: makeFalse
        ? `The video says "${item.term}", not "${fakeTerm}": "${item.sentence}"`
        : `This matches the transcript: "${item.sentence}"`,
      topic: "Key concepts",
    });
  });

  return questions;
}

function makeFlashcards(terms: TermInfo[]): Flashcard[] {
  return uniqueBy(terms, (t) => t.term)
    .slice(0, 12)
    .map((item, index) => ({
      id: hashId("gen-card", index),
      front: `What is "${item.term}"?`,
      back: item.definition,
      topic: "Key terms",
    }));
}

function makePairs(terms: TermInfo[]): MatchPair[] {
  return uniqueBy(terms, (t) => t.definition)
    .slice(0, 7)
    .map((item, index) => ({
      id: hashId("gen-pair", index),
      left: item.term,
      right: item.definition.length > 90 ? `${item.definition.slice(0, 87).trimEnd()}…` : item.definition,
      hint: item.sentence.length > 130 ? `${item.sentence.slice(0, 127)}…` : item.sentence,
    }));
}

function makeOrderSteps(text: string): OrderStep[] {
  const numbered = text
    .split(/\n+/)
    .map((line) => line.match(/^\s*(\d{1,2})[.)]\s*(.{10,160})$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((match, index) => ({ id: hashId("gen-step", index), label: match[2].trim() }));

  if (numbered.length >= 4) return numbered;

  const markers = /(?:^|[.!?]\s+)(first(?:ly)?|second(?:ly)?|third(?:ly)?|next|then|after that|finally|lastly)\b[,:]?\s*([^.!?]{12,160})/gi;
  const steps: OrderStep[] = [];
  let match: RegExpExecArray | null;
  while ((match = markers.exec(text)) !== null) {
    steps.push({ id: hashId("gen-step", steps.length), label: `${match[1]}: ${match[2].trim()}` });
  }
  return steps.length >= 4 ? steps : [];
}

/** Heuristic lab generator: no API key, works entirely from transcript text. */
export function generateLabs(videoId: string, transcript: string): Lab[] {
  const text = transcript.trim();
  if (text.length < 120) return [];

  const sentences = sentenceList(text);
  if (sentences.length < 4) return [];

  const terms = extractTerms(sentences);
  if (terms.length < 4) return [];

  const labs: Lab[] = [];

  const questions = makeQuizQuestions(terms);
  if (questions.length >= 3) {
    labs.push({
      id: `${videoId}-gen-quiz`,
      kind: "quiz",
      title: "Transcript check",
      description: "Auto-generated questions from the captions. Review the explanations if an answer looks odd.",
      topic: "Comprehension",
      estimatedMinutes: Math.max(4, questions.length),
      source: "generated",
      questions,
    });
  }

  const cards = makeFlashcards(terms);
  if (cards.length >= 4) {
    labs.push({
      id: `${videoId}-gen-cards`,
      kind: "flashcards",
      title: "Key term flashcards",
      description: "Flip through the terms the video repeats most often.",
      topic: "Vocabulary",
      estimatedMinutes: 6,
      source: "generated",
      cards,
    });
  }

  const pairs = makePairs(terms);
  if (pairs.length >= 4) {
    labs.push({
      id: `${videoId}-gen-match`,
      kind: "matching",
      title: "Match terms to explanations",
      description: "Connect each highlighted term with what the video says about it.",
      topic: "Vocabulary",
      estimatedMinutes: 5,
      source: "generated",
      pairs,
    });
  }

  const steps = makeOrderSteps(text);
  if (steps.length >= 4) {
    labs.push({
      id: `${videoId}-gen-order`,
      kind: "ordering",
      title: "Put the steps in order",
      description: "Rebuild the sequence from the transcript.",
      topic: "Process",
      estimatedMinutes: 4,
      source: "generated",
      steps,
    });
  }

  return labs;
}

interface VideoChapter {
  time: string;
  label: string;
  section: string;
}

/** Pull the timestamped topic list out of a YouTube description. */
function parseChapters(description: string): VideoChapter[] {
  const chapters: VideoChapter[] = [];
  let section = "Course overview";
  const seen = new Set<string>();

  for (const rawLine of description.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^https?:\/\//i.test(line)) continue;

    const match = line.match(/^(?:[^\d\n]{0,24})?\(?(\d{1,2}):(\d{2})(?::(\d{2}))?\)?\s+(.+)$/);
    if (match) {
      const label = match[4].trim().replace(/\s{2,}/g, " ");
      const time = match[3] ? `${match[1]}:${match[2]}:${match[3]}` : `${match[1]}:${match[2]}`;
      const key = `${time}|${label.toLowerCase()}`;
      if (label.length >= 3 && label.length <= 120 && !seen.has(key)) {
        seen.add(key);
        chapters.push({ time, label, section });
      }
      continue;
    }

    // A short plain-text line between timestamps is usually the section title.
    if (
      chapters.length > 0 &&
      line.length <= 70 &&
      /^[\p{L}\p{N} &/’'()+,.:-]+$/u.test(line) &&
      !/^\d/.test(line)
    ) {
      section = line;
    }
  }

  return chapters;
}

function spread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, index) => items[Math.floor((index * items.length) / count)]);
}

function rotated<T>(items: T[], offset: number): T[] {
  const start = offset % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

/**
 * Labs built from the video's chapter outline. This keeps long tutorials usable
 * when YouTube refuses to serve captions to the server (common for fCC courses).
 */
export function generateLabsFromDescription(videoId: string, description: string): Lab[] {
  const chapters = uniqueBy(parseChapters(description), (chapter) => chapter.label);
  if (chapters.length < 6) return [];

  const sections = Array.from(new Set(chapters.map((chapter) => chapter.section)));
  const labs: Lab[] = [];
  const prefix = `${videoId}-outline`;

  const questions: QuizQuestion[] = [];

  if (sections.length >= 4) {
    sections
      .slice(0, 5)
      .map((section) => chapters.find((chapter) => chapter.section === section))
      .filter((chapter): chapter is VideoChapter => Boolean(chapter))
      .forEach((chapter, index) => {
        const distractors = sections.filter((section) => section !== chapter.section).slice(0, 3);
        questions.push({
          id: `${prefix}-section-${index + 1}`,
          type: "mcq",
          prompt: `In this video, which section covers "${chapter.label}"?`,
          choices: rotated([chapter.section, ...distractors], index),
          answer: chapter.section,
          explanation: `At ${chapter.time}, the chapter "${chapter.label}" is listed under "${chapter.section}".`,
          topic: "Video roadmap",
        });
      });
  }

  spread(chapters.slice(0, -1), 3).forEach((chapter, index) => {
    const next = chapters[chapters.indexOf(chapter) + 1];
    const otherLabels = chapters.filter((item) => item.label !== next.label).slice(0, 3).map((item) => item.label);
    questions.push({
      id: `${prefix}-next-${index + 1}`,
      type: "mcq",
      prompt: `After "${chapter.label}", which chapter comes next in the video?`,
      choices: rotated([next.label, ...otherLabels], index + 1),
      answer: next.label,
      explanation: `The chapter list shows ${chapter.time} ${chapter.label}, then ${next.time} ${next.label}.`,
      topic: "Video roadmap",
    });
  });

  const trueFalseChapter = chapters[Math.floor(chapters.length / 2)];
  const wrongSection = sections.find((section) => section !== trueFalseChapter.section) ?? "Course overview";
  const showWrongSection = sections.length >= 2;
  questions.push({
    id: `${prefix}-tf-1`,
    type: "truefalse",
    prompt: `True or false: "${trueFalseChapter.label}" is listed under the "${showWrongSection ? wrongSection : trueFalseChapter.section}" section.`,
    choices: ["True", "False"],
    answer: showWrongSection ? "False" : "True",
    explanation: `The video lists "${trueFalseChapter.label}" under "${trueFalseChapter.section}".`,
    topic: "Video roadmap",
  });

  const fillChapter = chapters.find((chapter) => chapter.section !== "Course overview") ?? chapters[0];
  questions.push({
    id: `${prefix}-fill-1`,
    type: "fill",
    prompt: `The chapter "${fillChapter.label}" appears in the ____ section of this video.`,
    answer: fillChapter.section,
    explanation: `See ${fillChapter.time} ${fillChapter.label} in "${fillChapter.section}".`,
    topic: "Video roadmap",
  });

  if (questions.length >= 3) {
    labs.push({
      id: `${prefix}-quiz`,
      kind: "quiz",
      title: "Follow the course outline",
      description: "Answer questions built from the video's own chapter list.",
      topic: "Course roadmap",
      estimatedMinutes: 6,
      source: "generated",
      questions,
    });
  }

  const cards = spread(chapters, 10).map((chapter, index) => ({
    id: `${prefix}-card-${index + 1}`,
    front: `Where in the video is "${chapter.label}" covered?`,
    back: `${chapter.section} · ${chapter.time}`,
    topic: chapter.section,
  }));
  if (cards.length >= 4) {
    labs.push({
      id: `${prefix}-cards`,
      kind: "flashcards",
      title: "Chapter locator",
      description: "Recall where each topic appears in this tutorial.",
      topic: "Course roadmap",
      estimatedMinutes: 6,
      source: "generated",
      cards,
    });
  }

  const pairs = sections
    .map((section) => ({ section, chapter: chapters.find((chapter) => chapter.section === section) }))
    .filter((item): item is { section: string; chapter: VideoChapter } => Boolean(item.chapter))
    .slice(0, 6)
    .map((item, index) => ({
      id: `${prefix}-pair-${index + 1}`,
      left: item.chapter.label,
      right: item.section,
      hint: `Timestamp ${item.chapter.time}`,
    }));
  if (pairs.length >= 4) {
    labs.push({
      id: `${prefix}-match`,
      kind: "matching",
      title: "Match chapters to sections",
      description: "Connect each chapter with the part of the course it belongs to.",
      topic: "Course roadmap",
      estimatedMinutes: 5,
      source: "generated",
      pairs,
    });
  }

  const longestSection = sections
    .map((section) => chapters.filter((chapter) => chapter.section === section))
    .sort((a, b) => b.length - a.length)[0] ?? [];
  const ordered = longestSection.length >= 4 ? longestSection.slice(0, 6) : chapters.slice(0, 6);
  if (ordered.length >= 4) {
    labs.push({
      id: `${prefix}-order`,
      kind: "ordering",
      title: "Put the chapters in order",
      description: "Rebuild the sequence the video follows.",
      topic: "Course roadmap",
      estimatedMinutes: 4,
      source: "generated",
      steps: ordered.map((chapter, index) => ({
        id: `${prefix}-step-${index + 1}`,
        label: chapter.label,
      })),
    });
  }

  return labs;
}
