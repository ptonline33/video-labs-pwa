"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { LabRunner } from "@/components/LabRunner";
import type { GeneratedCourse, Lab, SavedCourse } from "@/lib/types";

const COURSE_KEY = "videolabs.courses.v1";
const SETTINGS_KEY = "videolabs.settings.v1";
const EXAMPLE_URL = "https://youtu.be/CY4hn70K3r8?si=3ao5r92rn3__YMFx";
const FULLSTACK_EXAMPLE_URL = "https://youtu.be/LzMnsfqjzkA";

type View = "create" | "course" | "library" | "progress";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

interface AiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
}

const DEFAULT_SETTINGS: AiSettings = {
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  apiKey: "",
};

const LAB_ICONS: Record<Lab["kind"], IconName> = {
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

function courseProgress(course: SavedCourse) {
  const completed = course.labs.filter((lab) => course.results[lab.id]?.completed).length;
  return {
    completed,
    total: course.labs.length,
    percent: course.labs.length ? Math.round((completed / course.labs.length) * 100) : 0,
  };
}

export default function Home() {
  const [view, setView] = useState<View>("create");
  const [url, setUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [course, setCourse] = useState<SavedCourse | null>(null);
  const [activeLab, setActiveLab] = useState<string | null>(null);
  const [savedCourses, setSavedCourses] = useState<SavedCourse[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    try {
      const rawCourses = localStorage.getItem(COURSE_KEY);
      if (rawCourses) setSavedCourses(JSON.parse(rawCourses) as SavedCourse[]);
      const rawSettings = localStorage.getItem(SETTINGS_KEY);
      if (rawSettings) setSettings({ ...DEFAULT_SETTINGS, ...(JSON.parse(rawSettings) as Partial<AiSettings>) });
    } catch {
      // Corrupted local data is ignored; the app still works.
    }
    setHydrated(true);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(COURSE_KEY, JSON.stringify(savedCourses));
  }, [savedCourses, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, hydrated]);

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  const openCourse = (target: SavedCourse) => {
    setCourse(target);
    setActiveLab(null);
    setView("course");
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const generate = async () => {
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const response = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, transcript }),
      });
      const data = (await response.json()) as GeneratedCourse & { error?: string; description?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not process that video.");

      let labs = data.labs ?? [];
      let aiMessage = "";

      if (aiEnabled) {
        const aiTranscript =
          (typeof data.transcript === "string" && data.transcript) ||
          transcript ||
          (typeof data.description === "string" ? data.description : "");
        if (aiTranscript.trim().length < 120) {
          aiMessage = "AI labs skipped: no captions or chapter list was available for this video.";
        } else {
          const aiResponse = await fetch("/api/ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url,
              videoId: data.video.id,
              title: data.video.title,
              author: data.video.author,
              transcript: aiTranscript,
              ...settings,
            }),
          });
          const aiData = (await aiResponse.json()) as { labs?: Lab[]; error?: string };
          if (aiResponse.ok && Array.isArray(aiData.labs) && aiData.labs.length) {
            labs = [...labs.filter((lab) => lab.source === "curated"), ...aiData.labs];
            aiMessage = "AI labs generated for this video.";
          } else {
            aiMessage = `AI labs skipped: ${aiData.error ?? "unknown error"}`;
          }
        }
      }

      const newCourse: SavedCourse = {
        video: data.video,
        labs,
        transcriptAvailable: data.transcriptAvailable,
        transcript: data.transcript,
        transcriptNote: data.transcriptNote,
        sources: Array.from(new Set(labs.map((lab) => lab.source))),
        savedAt: new Date().toISOString(),
        results: {},
      };

      setSavedCourses((previous) => {
        const existing = previous.find((item) => item.video.id === newCourse.video.id);
        const entry: SavedCourse = {
          ...newCourse,
          savedAt: existing?.savedAt ?? newCourse.savedAt,
          results: existing?.results ?? {},
        };
        return [entry, ...previous.filter((item) => item.video.id !== entry.video.id)];
      });
      setCourse(newCourse);
      setActiveLab(null);
      setView("course");
      setNotice([data.transcriptNote, aiMessage].filter(Boolean).join(" "));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const completeLab = useCallback((
    labId: string,
    score: number,
    total: number,
    knownCards?: Record<string, boolean>,
    checks?: Record<string, boolean>,
  ) => {
    const update = (previous: SavedCourse | null) => {
      if (!previous) return previous;
      const old = previous.results[labId];
      return {
        ...previous,
        results: {
          ...previous.results,
          [labId]: {
            completed: true,
            score,
            total,
            attempts: (old?.attempts ?? 0) + 1,
            lastAt: new Date().toISOString(),
            ...(knownCards ? { knownCards } : {}),
            ...(checks ? { checks } : {}),
          },
        },
      };
    };

    setCourse((previous) => update(previous));
    setSavedCourses((previous) =>
      previous.map((item) => (course && item.video.id === course.video.id ? (update(item) ?? item) : item)),
    );
  }, [course]);

  const deleteCourse = (id: string) => {
    if (!window.confirm("Remove this course and its saved progress?")) return;
    setSavedCourses((previous) => previous.filter((item) => item.video.id !== id));
    if (course?.video.id === id) {
      setCourse(null);
      setView("library");
    }
  };

  const totals = useMemo(() => {
    let points = 0;
    let possible = 0;
    let completed = 0;
    let labCount = 0;
    savedCourses.forEach((item) => {
      labCount += item.labs.length;
      item.labs.forEach((lab) => {
        const result = item.results[lab.id];
        if (result?.completed) {
          completed += 1;
          points += result.score;
          possible += result.total;
        }
      });
    });
    return {
      courses: savedCourses.length,
      completed,
      labCount,
      percent: possible ? Math.round((points / possible) * 100) : 0,
    };
  }, [savedCourses]);

  const activeLabData = course?.labs.find((lab) => lab.id === activeLab) ?? null;
  const projectLabs = course?.labs.filter((lab) => lab.kind === "project") ?? [];
  const practiceLabs = course?.labs.filter((lab) => lab.kind !== "project") ?? [];

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Icon name="play" size={22} /></div>
          <div>
            <div className="brand-name">VideoLabs</div>
            <div className="brand-tag">Watch it. Practise it. Remember it.</div>
          </div>
        </div>
        <nav className="nav">
          <button className={view === "create" ? "active" : ""} onClick={() => { setView("create"); setError(""); }}>
            <Icon name="plus" size={15} /> New labs
          </button>
          <button className={view === "library" ? "active" : ""} onClick={() => setView("library")}>
            <Icon name="library" size={15} /> Library {savedCourses.length ? `(${savedCourses.length})` : ""}
          </button>
          <button className={view === "progress" ? "active" : ""} onClick={() => setView("progress")}>
            <Icon name="progress" size={15} /> Progress
          </button>
          {installEvent ? <button className="btn primary" onClick={install}><Icon name="install" size={15} /> Install</button> : null}
        </nav>
      </header>

      {view === "create" ? (
        <>
          <section className="hero">
            <h1>Turn any tutorial into <span className="accent">practice labs</span>.</h1>
            <p>
              Paste a YouTube video and get hands-on exercises built from the material. The Network+ course comes with
              hand-built simulators; other videos get labs from their transcript — or custom AI labs if you add a key.
            </p>
          </section>

          <section className="card input-card">
            <div className="field">
              <label htmlFor="video-url">Tutorial video</label>
              <input
                id="video-url"
                value={url}
                placeholder="https://youtu.be/…"
                onChange={(event) => setUrl(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter" && !loading) generate(); }}
              />
              <div className="row between">
                <span className="helper">YouTube link, youtu.be link, or the 11-character video ID.</span>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn small ghost" onClick={() => setUrl(EXAMPLE_URL)}>Network+ example</button>
                  <button className="btn small ghost" onClick={() => setUrl(FULLSTACK_EXAMPLE_URL)}>Fullstack example</button>
                </div>
              </div>
            </div>

            <div>
              <button className="btn small" onClick={() => setShowTranscript(!showTranscript)}>
                {showTranscript ? "Hide transcript" : "Paste transcript (optional)"}
              </button>
              <span className="helper" style={{ marginLeft: 10 }}>
                Some videos disable captions — pasting the transcript makes labs reliable.
              </span>
            </div>

            {showTranscript ? (
              <div className="field">
                <label htmlFor="transcript">Video transcript / captions</label>
                <textarea
                  id="transcript"
                  value={transcript}
                  placeholder="Paste the video's captions here…"
                  onChange={(event) => setTranscript(event.target.value)}
                />
                <span className="helper">Used for generated flashcards, quizzes, matching and step ordering.</span>
              </div>
            ) : null}

            <div className="card" style={{ boxShadow: "none", background: "var(--bg-soft)" }}>
              <div className="row between">
                <div>
                  <div className="row"><Icon name="sparkles" size={17} /><strong>Optional AI labs</strong></div>
                  <span className="helper">
                    Generate custom lab types for this specific course. Works with OpenAI-compatible APIs.
                  </span>
                </div>
                <label className="row" style={{ cursor: "pointer" }}>
                  <input type="checkbox" checked={aiEnabled} onChange={(event) => setAiEnabled(event.target.checked)} />
                  <span style={{ fontSize: 14 }}>Enable</span>
                </label>
              </div>

              {aiEnabled ? (
                <div style={{ marginTop: 16 }} className="grid-fields">
                  <div className="field">
                    <label htmlFor="api-key">API key</label>
                    <input
                      id="api-key"
                      type="password"
                      value={settings.apiKey}
                      placeholder="sk-…"
                      autoComplete="off"
                      onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="model">Model</label>
                    <input
                      id="model"
                      value={settings.model}
                      onChange={(event) => setSettings({ ...settings, model: event.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="base-url">Base URL</label>
                    <input
                      id="base-url"
                      value={settings.baseUrl}
                      onChange={(event) => setSettings({ ...settings, baseUrl: event.target.value })}
                    />
                  </div>
                  <div style={{ alignSelf: "end" }}>
                    <button className="btn small" onClick={() => setShowSettings(!showSettings)}>
                      {showSettings ? "Hide details" : "How keys are handled"}
                    </button>
                  </div>
                  {showSettings ? (
                    <div className="notice" style={{ gridColumn: "1 / -1" }}>
                      The key stays in this browser's local storage and is sent only to this app's own <code>/api/ai</code> route,
                      which forwards it to your provider. You can instead set <code>OPENAI_API_KEY</code> on the server and leave
                      the field blank. AI is optional — everything else works without a key.
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {error ? <div className="error">{error}</div> : null}
            {notice ? <div className="notice">{notice}</div> : null}

            <div className="row between">
              <span className="helper"><Icon name="clock" size={14} /> Labs are saved on this device and work offline.</span>
              <button className="btn primary" disabled={loading || !url.trim()} onClick={generate}>
                {loading ? <><span className="spinner" /> Building labs…</> : <><Icon name="bolt" size={16} /> Generate labs</>}
              </button>
            </div>
          </section>

          <div className="lab-grid" style={{ marginTop: 18 }}>
            <div className="card" style={{ boxShadow: "none" }}>
              <span className="badge">Included</span>
              <h3 style={{ margin: "12px 0 6px" }}>Hand-built Network+ labs</h3>
              <p className="helper" style={{ margin: 0 }}>
                Subnetting workbench, ports drill, CLI simulator, OSI ordering and troubleshooting scenarios for the example course.
              </p>
            </div>
            <div className="card" style={{ boxShadow: "none" }}>
              <span className="badge warn">No key needed</span>
              <h3 style={{ margin: "12px 0 6px" }}>Transcript engine</h3>
              <p className="helper" style={{ margin: 0 }}>
                Any tutorial becomes flashcards, comprehension questions, matching and ordered steps from its own captions.
              </p>
            </div>
            <div className="card" style={{ boxShadow: "none" }}>
              <span className="badge violet">Optional</span>
              <h3 style={{ margin: "12px 0 6px" }}>AI upgrade</h3>
              <p className="helper" style={{ margin: 0 }}>
                Add a key to generate scenario, subnet or command labs tailored to whatever course you paste.
              </p>
            </div>
          </div>
        </>
      ) : null}

      {view === "course" && course ? (
        <>
          <section className="card">
            <div className="video-head">
              <img className="video-thumb" src={course.video.thumbnail} alt="" />
              <div style={{ flex: 1 }}>
                <div className="row" style={{ gap: 8 }}>
                  <span className="badge"><Icon name="video" size={13} /> Video loaded</span>
                  {course.sources.includes("curated") ? <span className="badge violet">Curated labs</span> : null}
                  {course.sources.includes("ai") ? <span className="badge violet"><Icon name="sparkles" size={13} /> AI labs</span> : null}
                  {course.sources.includes("generated") ? <span className="badge warn">Auto-generated labs</span> : null}
                  {projectLabs.length ? (
                    <span className="badge warn"><Icon name="project" size={13} /> {projectLabs.length} project assigned</span>
                  ) : null}
                </div>
                <h2>{course.video.title}</h2>
                <div className="video-sub">{course.video.author}</div>
                <div className="row" style={{ marginTop: 12 }}>
                  <a className="btn small" href={course.video.url} target="_blank" rel="noreferrer">Watch on YouTube</a>
                  <button className="btn small" onClick={() => setView("create")}><Icon name="plus" size={14} /> New video</button>
                </div>
              </div>
            </div>
            {course.transcriptNote ? <div className="notice" style={{ marginTop: 16 }}>{course.transcriptNote}</div> : null}
            {notice ? <div className="notice" style={{ marginTop: 10 }}>{notice}</div> : null}
          </section>

          {activeLabData ? (
            <section style={{ marginTop: 18 }}>
              <LabRunner
                key={activeLabData.id}
                lab={activeLabData}
                result={course.results[activeLabData.id]}
                onBack={() => setActiveLab(null)}
                onComplete={(score, total, knownCards, checks) =>
                  completeLab(activeLabData.id, score, total, knownCards, checks)}
              />
            </section>
          ) : (
            <>
              {projectLabs.length ? (
                <>
                  <h2 className="section-title">Assigned projects <small>briefs to practise the whole stack</small></h2>
                  <div className="lab-grid">
                    {projectLabs.map((lab) => {
                      const result = course.results[lab.id];
                      return (
                        <button key={lab.id} className="lab-card project-card" onClick={() => setActiveLab(lab.id)}>
                          <div className="row between" style={{ gap: 8 }}>
                            <div className="lab-icon"><Icon name="project" size={19} /></div>
                            <span className="badge violet">Assigned</span>
                          </div>
                          <h3>{lab.title}</h3>
                          <p>{lab.description}</p>
                          <div className="lab-meta">
                            <span><Icon name="clock" size={13} /> about {lab.estimatedMinutes} min</span>
                            <span className={result?.completed ? "progress-pill" : ""}>
                              {result?.completed ? `Complete · ${result.score}/${result.total}` : "Start project →"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : null}

              <h2 className="section-title">
                {projectLabs.length ? "Practice labs" : "Your labs"}{" "}
                <small>{practiceLabs.length} exercises</small>
              </h2>
              <div className="lab-grid">
                {practiceLabs.map((lab) => {
                  const result = course.results[lab.id];
                  return (
                    <button key={lab.id} className="lab-card" onClick={() => setActiveLab(lab.id)}>
                      <div className="lab-icon"><Icon name={LAB_ICONS[lab.kind]} size={19} /></div>
                      <h3>{lab.title}</h3>
                      <p>{lab.description}</p>
                      <div className="lab-meta">
                        <span><Icon name="clock" size={13} /> {lab.estimatedMinutes} min</span>
                        <span className={result?.completed ? "progress-pill" : ""}>
                          {result?.completed ? `${result.score}/${result.total}` : (lab.source === "ai" ? "AI" : "Not started")}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </>
      ) : null}

      {view === "library" ? (
        <>
          <section className="hero">
            <h1>Your library</h1>
            <p>Every video you've processed is saved here with its labs and scores — no account needed.</p>
          </section>
          {savedCourses.length === 0 ? (
            <div className="card notice">Nothing here yet. Generate labs from a video to get started.</div>
          ) : (
            <div className="card" style={{ display: "grid", gap: 10 }}>
              {savedCourses.map((item) => {
                const progress = courseProgress(item);
                return (
                  <div className="library-item" key={item.video.id}>
                    <img src={item.video.thumbnail} alt="" />
                    <div className="grow">
                      <h3>{item.video.title}</h3>
                      <div className="helper">{item.video.author} · {progress.completed}/{progress.total} labs done</div>
                      <div className="progress-track" style={{ marginTop: 8 }}>
                        <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
                      </div>
                    </div>
                    <button className="btn small primary" onClick={() => openCourse(item)}>Open</button>
                    <button className="icon-btn" aria-label="Delete course" onClick={() => deleteCourse(item.video.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : null}

      {view === "progress" ? (
        <>
          <section className="hero">
            <h1>Progress</h1>
            <p>Scores stay on this device. They sync nowhere — which is why they still work offline.</p>
          </section>
          <div className="stats-grid">
            <div className="stat"><div className="value">{totals.courses}</div><div className="label">Videos saved</div></div>
            <div className="stat"><div className="value">{totals.completed}/{totals.labCount}</div><div className="label">Labs completed</div></div>
            <div className="stat"><div className="value">{totals.percent}%</div><div className="label">Average score</div></div>
          </div>
          <div className="card" style={{ marginTop: 16, display: "grid", gap: 12 }}>
            {savedCourses.length === 0 ? <div className="notice">No progress yet.</div> : null}
            {savedCourses.map((item) => {
              const progress = courseProgress(item);
              return (
                <div key={item.video.id}>
                  <div className="row between">
                    <strong style={{ fontSize: 14 }}>{item.video.title}</strong>
                    <span className="helper">{progress.percent}%</span>
                  </div>
                  <div className="progress-track" style={{ marginTop: 7 }}>
                    <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      <footer className="footer">
        VideoLabs · Installable PWA · Labs and progress are stored locally in your browser.
      </footer>
    </main>
  );
}
