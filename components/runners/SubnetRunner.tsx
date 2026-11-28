"use client";

import { useState } from "react";
import { normalizeAnswer } from "@/lib/answers";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

const FIELDS = [
  { key: "network", label: "Network address" },
  { key: "broadcast", label: "Broadcast address" },
  { key: "mask", label: "Subnet mask" },
  { key: "firstHost", label: "First usable host" },
  { key: "lastHost", label: "Last usable host" },
  { key: "usableHosts", label: "Usable hosts" },
] as const;

export function SubnetRunner({ lab, onComplete }: RunnerProps) {
  const drills = lab.subnets ?? [];
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [earned, setEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const drill = drills[index];
  const results = FIELDS.map((field) =>
    normalizeAnswer(values[field.key] ?? "") === normalizeAnswer(String(drill?.[field.key] ?? "")),
  );
  const points = results.filter(Boolean).length;
  useFinish(finished, earned, drills.length * FIELDS.length, onComplete);

  if (!drills.length) return <div className="error">This workbench has no subnet drills.</div>;

  if (finished) return <ResultPanel score={earned} total={drills.length * FIELDS.length} label="Workbench complete" onRestart={() => {
    setIndex(0); setValues({}); setChecked(false); setEarned(0); setFinished(false);
  }} />;

  const check = () => {
    if (checked) return;
    setEarned((value) => value + points);
    setChecked(true);
  };

  const next = () => {
    if (index + 1 >= drills.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setValues({});
    setChecked(false);
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge"><Icon name="subnet" size={14} /> Subnet drill {index + 1} of {drills.length}</div>
          <h2 style={{ marginTop: 10 }}>{drill.prompt}</h2>
        </div>
        <div className="terminal" style={{ padding: "8px 12px" }}>{drill.cidr}</div>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / drills.length) * 100}%` }} /></div>

      <div className="grid-fields">
        {FIELDS.map((field, fieldIndex) => {
          const ok = results[fieldIndex];
          return (
            <div className="field" key={field.key}>
              <label htmlFor={`sub-${field.key}`}>{field.label}</label>
              <input
                id={`sub-${field.key}`}
                className={`answer-input ${checked ? (ok ? "ok" : "no") : ""}`}
                value={values[field.key] ?? ""}
                disabled={checked}
                placeholder={field.key === "usableHosts" ? "e.g. 254" : "x.x.x.x"}
                onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                onKeyDown={(event) => { if (event.key === "Enter") check(); }}
              />
              {checked ? (
                <div className={`check-line ${ok ? "ok" : "no"}`}>
                  {ok ? "Correct" : `Answer: ${String(drill[field.key])}`}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {checked && <div className="notice">{drill.explanation}</div>}

      <div className="row between">
        <span className="helper">{earned + (checked ? points : 0)} points so far</span>
        {checked ? (
          <button className="btn primary" onClick={next}>{index + 1 >= drills.length ? "See result" : "Next drill"} <Icon name="next" size={16} /></button>
        ) : (
          <button className="btn primary" onClick={check} disabled={FIELDS.some((field) => !values[field.key]?.trim())}>Check subnet</button>
        )}
      </div>
    </div>
  );
}
