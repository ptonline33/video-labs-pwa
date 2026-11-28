"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function ScenarioRunner({ lab, onComplete }: RunnerProps) {
  const scenarios = lab.scenarios ?? [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const scenario = scenarios[index];
  const isCorrect = checked && selected === scenario?.answer;
  useFinish(finished, score, scenarios.length, onComplete);

  if (!scenarios.length) return <div className="error">This lab has no scenarios.</div>;

  if (finished) return <ResultPanel score={score} total={scenarios.length} label="Scenarios complete" onRestart={() => {
    setIndex(0); setSelected(null); setChecked(false); setScore(0); setFinished(false);
  }} />;

  const check = () => {
    if (selected === null || checked) return;
    if (isCorrect) setScore((value) => value + 1);
    setChecked(true);
  };

  const next = () => {
    if (index + 1 >= scenarios.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    setChecked(false);
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge warn"><Icon name="scenario" size={14} /> Scenario {index + 1} of {scenarios.length}</div>
          <h2 style={{ marginTop: 10 }}>{scenario.title}</h2>
        </div>
        <span className="helper"><Icon name="check" size={14} /> {score} solved</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / scenarios.length) * 100}%` }} /></div>

      <p className="prompt">{scenario.prompt}</p>

      <div className="options">
        {scenario.options.map((option, optionIndex) => {
          let className = "option";
          if (checked) {
            if (optionIndex === scenario.answer) className += " correct";
            else if (optionIndex === selected) className += " wrong";
          } else if (optionIndex === selected) {
            className += " selected";
          }
          return (
            <button key={optionIndex} className={className} disabled={checked} onClick={() => setSelected(optionIndex)}>
              <span className="option-key">{String.fromCharCode(65 + optionIndex)}</span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>

      {checked && (
        <div className={`feedback ${isCorrect ? "good" : "bad"}`}>
          <strong>{isCorrect ? "Good call." : "The best answer is highlighted above."}</strong>
          <div style={{ marginTop: 4 }}>{scenario.explanation}</div>
        </div>
      )}

      <div className="row between">
        <span className="helper">{scenario.topic ?? lab.topic}</span>
        {checked ? (
          <button className="btn primary" onClick={next}>{index + 1 >= scenarios.length ? "See result" : "Next scenario"} <Icon name="next" size={16} /></button>
        ) : (
          <button className="btn primary" disabled={selected === null} onClick={check}>Choose answer</button>
        )}
      </div>
    </div>
  );
}
