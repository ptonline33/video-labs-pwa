"use client";

import { useState } from "react";
import { normalizeAnswer } from "@/lib/answers";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function QuizRunner({ lab, onComplete }: RunnerProps) {
  const questions = lab.questions ?? [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const question = questions[index];
  const isCorrect = checked && normalizeAnswer(selected) === normalizeAnswer(question?.answer ?? "");

  useFinish(finished, score, questions.length, onComplete);

  if (!questions.length) return <div className="error">This lab has no questions.</div>;

  if (finished) return <ResultPanel score={score} total={questions.length} onRestart={() => {
    setIndex(0); setSelected(""); setChecked(false); setScore(0); setFinished(false);
  }} />;

  const check = () => {
    if (!selected.trim() || checked) return;
    if (isCorrect) setScore((value) => value + 1);
    setChecked(true);
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setSelected("");
    setChecked(false);
  };

  const choices = question.type === "fill" ? [] : question.choices ?? ["True", "False"];

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge">{question.type === "fill" ? "Fill in" : question.type === "truefalse" ? "True / false" : "Multiple choice"}</div>
          <h2 style={{ marginTop: 10 }}>Question {index + 1} of {questions.length}</h2>
        </div>
        <div className="row">
          <span className="helper"><Icon name="check" size={14} /> {score} correct</span>
        </div>
      </div>

      <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / questions.length) * 100}%` }} /></div>

      <p className="prompt">{question.prompt}</p>

      {question.type === "fill" ? (
        <div className="field">
          <label htmlFor="fill-answer">Your answer</label>
          <input
            id="fill-answer"
            className="answer-input"
            value={selected}
            disabled={checked}
            placeholder="Type the missing term…"
            onChange={(event) => setSelected(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") check(); }}
          />
        </div>
      ) : (
        <div className="options">
          {choices.map((choice, choiceIndex) => {
            let className = "option";
            if (checked) {
              if (normalizeAnswer(choice) === normalizeAnswer(question.answer)) className += " correct";
              else if (normalizeAnswer(choice) === normalizeAnswer(selected)) className += " wrong";
            } else if (normalizeAnswer(choice) === normalizeAnswer(selected)) {
              className += " selected";
            }
            return (
              <button key={choiceIndex} className={className} disabled={checked} onClick={() => setSelected(choice)}>
                <span className="option-key">{String.fromCharCode(65 + choiceIndex)}</span>
                <span>{choice}</span>
              </button>
            );
          })}
        </div>
      )}

      {checked && (
        <div className={`feedback ${isCorrect ? "good" : "bad"}`}>
          <strong>{isCorrect ? "Correct." : `Not quite — the answer is: ${question.answer}`}</strong>
          {question.explanation ? <div style={{ marginTop: 4 }}>{question.explanation}</div> : null}
        </div>
      )}

      <div className="row between">
        <span className="helper">{question.topic ?? lab.topic}</span>
        {checked ? (
          <button className="btn primary" onClick={next}>
            {index + 1 >= questions.length ? "See result" : "Next question"} <Icon name="next" size={16} />
          </button>
        ) : (
          <button className="btn primary" disabled={!selected.trim()} onClick={check}>Check answer</button>
        )}
      </div>
    </div>
  );
}
