"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ResultPanel, useFinish, type RunnerProps } from "./shared";

export function FlashcardRunner({ lab, onComplete }: RunnerProps) {
  const cards = lab.cards ?? [];
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  const card = cards[index];
  const knownCount = Object.values(known).filter(Boolean).length;
  useFinish(finished, knownCount, cards.length, onComplete, known);

  if (!cards.length) return <div className="error">This deck has no cards.</div>;

  if (finished) return <ResultPanel score={knownCount} total={cards.length} label="Deck finished" onRestart={() => {
    setIndex(0); setFlipped(false); setKnown({}); setFinished(false);
  }} />;

  const advance = (isKnown: boolean) => {
    if (!card) return;
    const nextKnown = { ...known, [card.id]: isKnown };
    setKnown(nextKnown);
    setFlipped(false);
    if (index + 1 >= cards.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div className="badge violet">Flip to reveal</div>
          <h2 style={{ marginTop: 10 }}>Card {index + 1} of {cards.length}</h2>
        </div>
        <span className="helper"><Icon name="check" size={14} /> {knownCount} known</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(index / cards.length) * 100}%` }} /></div>

      <div className="flashcard" onClick={() => setFlipped(!flipped)} role="button" tabIndex={0} onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") setFlipped(!flipped);
      }}>
        <div>
          <div className="side-label">{flipped ? "Answer" : "Question"}</div>
          <div className="side-text">{flipped ? card.back : card.front}</div>
          <div className="helper" style={{ marginTop: 18 }}>Tap the card to flip</div>
        </div>
      </div>

      <div className="row between">
        <span className="helper">{card.topic ?? lab.topic}</span>
        <div className="row">
          <button className="btn" onClick={() => advance(false)}>Review again</button>
          <button className="btn primary" onClick={() => advance(true)}>Got it <Icon name="check" size={16} /></button>
        </div>
      </div>
    </div>
  );
}
