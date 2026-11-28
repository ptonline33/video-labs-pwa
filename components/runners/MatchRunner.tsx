"use client";

import { useEffect, useState } from "react";
import { shuffled } from "@/lib/answers";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function MatchRunner({ lab, onComplete }: RunnerProps) {
  const pairs = lab.pairs ?? [];
  const [leftItems] = useState(() => shuffled(pairs, `${lab.id}-left`));
  const [rightItems] = useState(() => shuffled(pairs, `${lab.id}-right`));
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<{ left: string; right: string } | null>(null);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [finished, setFinished] = useState(false);

  useFinish(finished, hits, pairs.length, onComplete);

  useEffect(() => {
    if (pairs.length && matched.size === pairs.length) setFinished(true);
  }, [matched.size, pairs.length]);

  if (!pairs.length) return <div className="error">This lab has no pairs.</div>;

  if (finished) return <ResultPanel score={hits} total={pairs.length} label="All pairs matched" onRestart={() => {
    setSelectedLeft(null); setMatched(new Set()); setWrong(null); setHits(0); setMisses(0); setFinished(false);
  }} />;

  const pickLeft = (id: string) => {
    if (matched.has(id)) return;
    setWrong(null);
    setSelectedLeft(id);
  };

  const pickRight = (id: string) => {
    if (!selectedLeft || matched.has(id)) return;
    setWrong(null);
    if (selectedLeft === id) {
      setMatched((current) => new Set(current).add(id));
      setHits((value) => value + 1);
      setSelectedLeft(null);
      return;
    }
    setMisses((value) => value + 1);
    setWrong({ left: selectedLeft, right: id });
    setSelectedLeft(null);
  };

  const hint = pairs.find((pair) => pair.id === selectedLeft)?.hint;

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge">Click a left item, then its match</div>
          <h2 style={{ marginTop: 10 }}>Matching lab</h2>
        </div>
        <span className="helper">{matched.size}/{pairs.length} matched · {misses} misses</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(matched.size / pairs.length) * 100}%` }} /></div>

      <div className="match-grid">
        <div className="match-column">
          <h4>Item</h4>
          {leftItems.map((pair) => {
            const isMatched = matched.has(pair.id);
            let className = "match-item";
            if (isMatched) className += " matched";
            else if (selectedLeft === pair.id) className += " selected";
            else if (wrong?.left === pair.id) className += " wrong";
            return (
              <button key={pair.id} className={className} disabled={isMatched} onClick={() => pickLeft(pair.id)}>
                {pair.left}
              </button>
            );
          })}
        </div>
        <div className="match-column">
          <h4>Description</h4>
          {rightItems.map((pair) => {
            const isMatched = matched.has(pair.id);
            let className = "match-item";
            if (isMatched) className += " matched";
            else if (wrong?.right === pair.id) className += " wrong";
            return (
              <button key={pair.id} className={className} disabled={isMatched} onClick={() => pickRight(pair.id)}>
                {pair.right}
              </button>
            );
          })}
        </div>
      </div>

      {hint ? <div className="notice">Hint: {hint}</div> : null}
      {wrong ? <div className="feedback bad"><Icon name="close" size={14} /> Not a pair — try again.</div> : null}
    </div>
  );
}
