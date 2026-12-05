"use client";

import { useState } from "react";
import type { Lab } from "@/lib/types";
import { Icon } from "@/components/Icon";
import type { RunnerProps } from "./shared";

export function ProjectRunner({
  lab,
  onComplete,
  initialChecks,
  previouslyCompleted,
}: RunnerProps & {
  initialChecks?: Record<string, boolean>;
  previouslyCompleted?: boolean;
}) {
  const project = lab.project;
  const requirements = project?.requirements ?? [];

  const [checks, setChecks] = useState<Record<string, boolean>>(() => {
    if (initialChecks) return initialChecks;
    if (previouslyCompleted) {
      return Object.fromEntries(requirements.map((requirement) => [requirement.id, true]));
    }
    return {};
  });
  const [submitted, setSubmitted] = useState(Boolean(previouslyCompleted));

  if (!project) {
    return <div className="error">This project is missing its brief.</div>;
  }

  const checked = requirements.filter((requirement) => checks[requirement.id]).length;
  const total = requirements.length;
  const percent = total ? Math.round((checked / total) * 100) : 0;
  const ready = total > 0 && checked === total;

  const markComplete = () => {
    if (!ready || submitted) return;
    setSubmitted(true);
    onComplete(checked, total, undefined, checks);
  };

  return (
    <div className="runner project-runner">
      <div className="runner-top">
        <div>
          <div className="row" style={{ gap: 8 }}>
            <span className="badge violet"><Icon name="project" size={13} /> Assigned project</span>
            <span className="badge"><Icon name="clock" size={13} /> about {lab.estimatedMinutes} min</span>
          </div>
          <h2 style={{ marginTop: 12 }}>{lab.title}</h2>
          <p className="helper" style={{ margin: 0 }}>{lab.description}</p>
        </div>
        <div className="project-progress">
          <strong>{checked}/{total}</strong>
          <span>criteria met</span>
        </div>
      </div>

      <div className="project-brief">
        <h4>Your brief</h4>
        <p>{project.scenario}</p>
        <div className="brief-grid">
          <div>
            <span className="brief-label">Goal</span>
            <p>{project.goal}</p>
          </div>
          <div>
            <span className="brief-label">Deliverable</span>
            <p>{project.deliverable}</p>
          </div>
        </div>
      </div>

      <div>
        <div className="row between" style={{ marginBottom: 8 }}>
          <h4 style={{ margin: 0 }}>Acceptance criteria</h4>
          <span className="helper">{percent}%</span>
        </div>
        <div className="progress-track" style={{ marginBottom: 12 }}>
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="project-checklist">
          {requirements.map((requirement) => {
            const done = Boolean(checks[requirement.id]);
            return (
              <label key={requirement.id} className={`project-check${done ? " done" : ""}`}>
                <input
                  type="checkbox"
                  checked={done}
                  disabled={submitted}
                  onChange={(event) =>
                    setChecks((previous) => ({ ...previous, [requirement.id]: event.target.checked }))
                  }
                />
                <span className="check-box"><Icon name="check" size={14} /></span>
                <span className="check-copy">
                  <strong>{requirement.title}</strong>
                  <span>{requirement.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="project-two-col">
        <div className="project-notes">
          <h4>Stretch goals</h4>
          <ul>
            {project.stretch.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div className="project-notes">
          <h4>Hints</h4>
          <ul>
            {project.hints.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>

      <div className="row between">
        <span className="helper">
          {ready
            ? "Every acceptance criterion is checked. Mark the project complete when your repo and deployed link are ready."
            : "Check each criterion after you have built and tested it. Partial progress is not saved until you complete the project."}
        </span>
        <button className="btn primary" disabled={!ready || submitted} onClick={markComplete}>
          {submitted
            ? <><Icon name="check" size={16} /> Project complete</>
            : <><Icon name="project" size={16} /> Mark project complete</>}
        </button>
      </div>

      {submitted ? (
        <div className="notice">
          <strong>Assignment complete.</strong> Your project score is saved with this course. Keep the repo and deployment
          link in your portfolio, and revisit the checklist whenever you want to improve it.
        </div>
      ) : null}
    </div>
  );
}
