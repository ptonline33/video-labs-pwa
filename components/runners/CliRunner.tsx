"use client";

import { useState } from "react";
import { answersMatch } from "@/lib/answers";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function CliRunner({ lab, onComplete }: RunnerProps) {
  const commands = lab.commands ?? [];
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const drill = commands[index];
  useFinish(finished, score, commands.length, onComplete);

  if (!commands.length) return <div className="error">This simulator has no commands.</div>;

  if (finished) return <ResultPanel score={score} total={commands.length} label="Simulator complete" onRestart={() => {
    setIndex(0); setInput(""); setStatus("idle"); setShowHint(false); setScore(0); setFinished(false);
  }} />;

  const check = () => {
    if (!input.trim() || status !== "idle") return;
    if (answersMatch(input, drill.answers)) {
      setScore((value) => value + 1);
      setStatus("correct");
    } else {
      setStatus("wrong");
    }
  };

  const next = () => {
    if (index + 1 >= commands.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setInput("");
    setStatus("idle");
    setShowHint(false);
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge"><Icon name="terminal" size={14} /> {drill.platform}</div>
          <h2 style={{ marginTop: 10 }}>Command {index + 1} of {commands.length}</h2>
        </div>
        <span className="helper"><Icon name="check" size={14} /> {score} correct</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / commands.length) * 100}%` }} /></div>

      <p className="prompt">{drill.prompt}</p>

      <div className="field">
        <label htmlFor="cli-command">Command</label>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <span className="terminal" style={{ padding: "10px 12px" }}>$</span>
          <input
            id="cli-command"
            className={`answer-input ${status === "correct" ? "ok" : status === "wrong" ? "no" : ""}`}
            value={input}
            disabled={status === "correct"}
            placeholder="Type a command…"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") check(); }}
          />
        </div>
      </div>

      {status === "correct" ? (
        <>
          <div className="feedback good"><strong>That's the command.</strong> Simulated output:</div>
          <pre className="terminal">{drill.output}</pre>
          <div className="notice">{drill.explanation}</div>
        </>
      ) : null}

      {status === "wrong" ? (
        <div className="feedback bad">
          <strong>Not quite.</strong>
          <button className="btn small ghost" style={{ marginLeft: 8 }} onClick={() => setShowHint(true)}>Show hint</button>
          {showHint ? <div style={{ marginTop: 8 }}>{drill.hint}</div> : null}
        </div>
      ) : null}

      <div className="row between">
        <span className="helper">Accepted: {drill.answers.join(" · ")}</span>
        {status === "correct" ? (
          <button className="btn primary" onClick={next}>{index + 1 >= commands.length ? "See result" : "Next command"} <Icon name="next" size={16} /></button>
        ) : (
          <button className="btn primary" disabled={!input.trim()} onClick={check}>Run command</button>
        )}
      </div>
    </div>
  );
}
