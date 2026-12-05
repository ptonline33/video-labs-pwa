"use client";

import type { Lab, LabResult, LabSource } from "@/lib/types";
import { Icon, type IconName } from "@/components/Icon";
import { QuizRunner } from "./runners/QuizRunner";
import { FlashcardRunner } from "./runners/FlashcardRunner";
import { MatchRunner } from "./runners/MatchRunner";
import { OrderRunner } from "./runners/OrderRunner";
import { SubnetRunner } from "./runners/SubnetRunner";
import { CliRunner } from "./runners/CliRunner";
import { ScenarioRunner } from "./runners/ScenarioRunner";
import { ProjectRunner } from "./runners/ProjectRunner";

const ICONS: Record<Lab["kind"], IconName> = {
  quiz: "quiz",
  flashcards: "cards",
  matching: "match",
  ports: "match",
  ordering: "order",
  subnet: "subnet",
  cli: "terminal",
  scenario: "scenario",
  project: "project",
};

const SOURCE_LABEL: Record<LabSource, string> = {
  curated: "Hand-built lab",
  generated: "Auto generated",
  manual: "From your transcript",
  ai: "AI generated",
};

export function LabRunner({
  lab,
  result,
  onBack,
  onComplete,
}: {
  lab: Lab;
  result?: LabResult;
  onBack: () => void;
  onComplete: (score: number, total: number, knownCards?: Record<string, boolean>, checks?: Record<string, boolean>) => void;
}) {
  const props = { lab, onComplete };

  let runner: React.ReactNode;
  switch (lab.kind) {
    case "quiz":
      runner = <QuizRunner {...props} />;
      break;
    case "flashcards":
      runner = <FlashcardRunner {...props} />;
      break;
    case "matching":
    case "ports":
      runner = <MatchRunner {...props} />;
      break;
    case "ordering":
      runner = <OrderRunner {...props} />;
      break;
    case "subnet":
      runner = <SubnetRunner {...props} />;
      break;
    case "cli":
      runner = <CliRunner {...props} />;
      break;
    case "scenario":
      runner = <ScenarioRunner {...props} />;
      break;
    case "project":
      runner = <ProjectRunner {...props} initialChecks={result?.checks} previouslyCompleted={result?.completed} />;
      break;
    default:
      runner = <div className="error">Unknown lab type.</div>;
  }

  return (
    <div className="card">
      <div className="runner-top" style={{ marginBottom: 20 }}>
        <button className="btn small" onClick={onBack}><Icon name="back" size={15} /> All labs</button>
        <span className={`badge ${lab.source === "ai" || lab.kind === "project" ? "violet" : lab.source === "generated" ? "warn" : ""}`}>
          {lab.source === "ai" ? <Icon name="sparkles" size={13} /> : <Icon name={ICONS[lab.kind]} size={13} />}
          {lab.kind === "project" ? "Assigned project" : SOURCE_LABEL[lab.source]}
        </span>
      </div>
      {runner}
    </div>
  );
}
