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
