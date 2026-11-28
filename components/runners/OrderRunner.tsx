"use client";

import { useState } from "react";
import { shuffled } from "@/lib/answers";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function OrderRunner({ lab, onComplete }: RunnerProps) {
  const steps = lab.steps ?? [];
  const [items, setItems] = useState(() => shuffled(steps, `${lab.id}-order`));
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const correctLabels = steps.map((step) => step.label);
  const positionResults = items.map((item, index) => item.label === correctLabels[index]);
  useFinish(finished, score, steps.length, onComplete);

  if (!steps.length) return <div className="error">This lab has no steps.</div>;

  if (finished) return <ResultPanel score={score} total={steps.length} label="Sequence checked" onRestart={() => {
    setItems(shuffled(steps, `${lab.id}-order-${Date.now()}`)); setSelected(null); setChecked(false); setScore(0); setFinished(false);
  }} />;

  const move = (direction: -1 | 1) => {
    if (selected === null || checked) return;
    const target = selected + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[selected], next[target]] = [next[target], next[selected]];
    setItems(next);
    setSelected(target);
  };

  const check = () => {
    const points = positionResults.filter(Boolean).length;
    setScore(points);
    setChecked(true);
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge violet">Order from first to last</div>
          <h2 style={{ marginTop: 10 }}>{lab.title}</h2>
        </div>
      </div>

      <div className="order-list">
        {items.map((item, index) => {
          let className = "order-item";
          if (selected === index && !checked) className += " selected";
          if (checked) className += positionResults[index] ? " ok" : " no";
          return (
            <button key={item.id} className={className} onClick={() => !checked && setSelected(index)}>
              <span className="order-index">{index + 1}</span>
              <span style={{ flex: 1 }}>{item.label}</span>
              {checked ? <Icon name={positionResults[index] ? "check" : "close"} size={16} /> : null}
            </button>
          );
        })}
      </div>

      {!checked ? (
        <div className="row between">
          <span className="helper">Select a step, then move it.</span>
          <div className="row">
            <button className="btn" disabled={selected === null || selected === 0} onClick={() => move(-1)}>Move up</button>
            <button className="btn" disabled={selected === null || selected === items.length - 1} onClick={() => move(1)}>Move down</button>
            <button className="btn primary" onClick={check}>Check order</button>
          </div>
        </div>
      ) : (
        <div className={`feedback ${score === steps.length ? "good" : "bad"}`}>
          {score === steps.length ? "Perfect order." : `${score} of ${steps.length} steps are in the right position.`}
          <div style={{ marginTop: 8 }}>
            <strong>Correct order:</strong>
            <ol style={{ margin: "6px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>
              {correctLabels.map((label, index) => <li key={index}>{label}</li>)}
            </ol>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} onClick={() => setFinished(true)}>Continue</button>
        </div>
      )}
    </div>
  );
}
