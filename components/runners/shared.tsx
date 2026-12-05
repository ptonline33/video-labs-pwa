"use client";

import { useEffect, useRef } from "react";
import type { Lab } from "@/lib/types";

export interface RunnerProps {
  lab: Lab;
  onComplete: (
    score: number,
    total: number,
    knownCards?: Record<string, boolean>,
    checks?: Record<string, boolean>,
  ) => void;
}

export function useFinish(
  done: boolean,
  score: number,
  total: number,
  onComplete: RunnerProps["onComplete"],
  knownCards?: Record<string, boolean>,
) {
  const called = useRef(false);
  useEffect(() => {
    if (done && !called.current) {
      called.current = true;
      onComplete(score, total, knownCards);
    }
  }, [done, score, total, onComplete, knownCards]);
}

export function ResultPanel({
  score,
  total,
  onRestart,
  label = "Lab complete",
}: {
  score: number;
  total: number;
  onRestart: () => void;
  label?: string;
}) {
  const percent = total ? Math.round((score / total) * 100) : 0;
  return (
    <div className="card result-card">
      <div className="badge">{label}</div>
      <div className="result-score" style={{ marginTop: 14 }}>{percent}%</div>
      <p className="helper" style={{ marginTop: 4 }}>
        {score} of {total} points earned
      </p>
      <button className="btn primary" style={{ marginTop: 16 }} onClick={onRestart}>
        Practice again
      </button>
    </div>
  );
}
