export type LabKind =
  | "quiz"
  | "flashcards"
  | "matching"
  | "ordering"
  | "scenario"
  | "subnet"
  | "ports"
  | "cli"
  | "project";

export type LabSource = "curated" | "generated" | "manual" | "ai";

export interface VideoMeta {
  id: string;
  title: string;
  author: string;
  thumbnail: string;
  url: string;
}

export interface QuizQuestion {
  id: string;
  type: "mcq" | "truefalse" | "fill";
  prompt: string;
  choices?: string[];
  answer: string;
  explanation?: string;
  topic?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  topic?: string;
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
  hint?: string;
}

export interface OrderStep {
  id: string;
  label: string;
}

export interface Scenario {
  id: string;
  title: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  topic?: string;
}

export interface SubnetDrill {
  id: string;
  prompt: string;
  cidr: string;
  network: string;
  broadcast: string;
  mask: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number | string;
  explanation: string;
}

export interface CliDrill {
  id: string;
  prompt: string;
  platform: string;
  answers: string[];
  output: string;
  explanation: string;
  hint: string;
}

export interface ProjectRequirement {
  id: string;
  title: string;
  detail: string;
}

export interface ProjectBrief {
  scenario: string;
  goal: string;
  deliverable: string;
  requirements: ProjectRequirement[];
  stretch: string[];
  hints: string[];
}

export interface Lab {
  id: string;
  kind: LabKind;
  title: string;
  description: string;
  topic?: string;
  estimatedMinutes: number;
  source: LabSource;
  questions?: QuizQuestion[];
  cards?: Flashcard[];
  pairs?: MatchPair[];
  steps?: OrderStep[];
  scenarios?: Scenario[];
  subnets?: SubnetDrill[];
  commands?: CliDrill[];
  project?: ProjectBrief;
}

export interface GeneratedCourse {
  video: VideoMeta;
  labs: Lab[];
  transcriptAvailable: boolean;
  transcript?: string;
  transcriptNote?: string;
  sources: LabSource[];
}

export interface LabResult {
  completed: boolean;
  score: number;
  total: number;
  attempts: number;
  lastAt: string;
  knownCards?: Record<string, boolean>;
  checks?: Record<string, boolean>;
}

export interface SavedCourse extends GeneratedCourse {
  savedAt: string;
  results: Record<string, LabResult>;
}
