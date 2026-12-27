"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import { ArrowIcon, BookIcon, CrossIcon, HomeIcon, LogoMark, MoonIcon, PhoneIcon, RaysIcon } from "@/ui/icons";
import { useNextStory } from "@/features/sample/next-story";
import { ThemeToggle } from "@/ui/theme-toggle";

import {
  DIALOG_TIPS,
  FOOTER_LINKS,
  GUIDE_LABEL,
  LISTENER_LABELS,
  LISTENER_TIPS,
  nextQuestion,
  PROMPTS,
  ROLES,
  SPEECH,
  WORLD_IDS,
  WORLDS,
  isWorldId,
  worldScript,
  type DialogPage,
  type WorldId,
} from "./modes";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The mode named in the address on a first load, so the server and the browser start together. */
const worldFromHash = (): WorldId => {
  if (typeof window === "undefined") return "bedtime";
  const key = window.location.hash.slice(1);
  return isWorldId(key) ? key : "bedtime";
};

function PlayIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M4 4q0-4 4-2l14 8q3 2 0 4L8 22q-4 2-4-2z" />
    </svg>
  );
}

function Underline() {
  return (
    <svg className="underline" viewBox="0 0 320 28" preserveAspectRatio="none" aria-hidden="true">
      <path d="M5 20 Q144 -4 315 24" stroke="#ffbe19" strokeWidth="9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function WorldIcon({ id }: { id: WorldId }) {
  if (id === "bedtime") return <MoonIcon />;
  if (id === "grown-ups") return <PhoneIcon />;
  return <HomeIcon />;
}

export function Landing() {
  const next = useNextStory();
  const [world, setWorld] = useState<WorldId>(worldFromHash);
  const [stuck, setStuck] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [override, setOverride] = useState<{ world: WorldId; text: string } | null>(null);
  const [hi, setHi] = useState<{ world: WorldId } | null>(null);
  const [topic, setTopic] = useState(0);

  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<DialogPage>("ask");
  const [question, setQuestion] = useState(1);
  const [tip, setTip] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const selectorRef = useRef<HTMLElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const tipIndex = useRef(0);
  const hiTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const worldRef = useRef<WorldId>(world);

  const closePanel = useCallback(() => {
    setOpen(false);
    setPage("ask");
    setTip(false);
    setQuestion(1);
  }, []);

  // A new world starts at the top, with its own greeting and no open panel.
  const showWorld = useCallback((id: WorldId) => {
    if (worldRef.current === id) return;
    worldRef.current = id;
    setWorld(id);
    tipIndex.current = 0;
    setHi(null);
    setOverride(null);
    if (hiTimer.current) clearTimeout(hiTimer.current);
    setOpen(false);
    setPage("ask");
    setTip(false);
    setQuestion(1);
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
  }, []);

  // The address bar's #hash picks the world, and Back and Forward move between worlds.
  useEffect(() => {
    const read = () => {
      const key = window.location.hash.slice(1);
      showWorld(isWorldId(key) ? key : "bedtime");
    };
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, [showWorld]);

  const pickWorld = (event: MouseEvent<HTMLAnchorElement>, id: WorldId) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    try {
      if (window.location.hash !== "#" + id) window.history.pushState(null, "", "#" + id);
    } catch {
      // A sandboxed frame may keep the address bar still; the world still changes.
    }
    if (worldRef.current === id) {
      // Tapping the tab you are on takes you back to the top, and changes nothing else.
      window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    showWorld(id);
  };

  // The pill behind the active mode follows it, across resizes and once the fonts arrive.
  const placeSelector = useCallback(() => {
    const nav = navRef.current;
    const selector = selectorRef.current;
    if (!nav || !selector) return;
    const active = nav.querySelector<HTMLElement>("[aria-current]");
    if (!active) return;
    selector.style.width = active.offsetWidth + "px";
    selector.style.transform = "translateX(" + active.offsetLeft + "px)";
  }, []);

  useEffect(() => {
    placeSelector();
    const frame = requestAnimationFrame(() => {
      placeSelector();
      selectorRef.current?.classList.add("ready");
    });
    return () => cancelAnimationFrame(frame);
  }, [world, placeSelector]);

  useEffect(() => {
    const onResize = () => placeSelector();
    window.addEventListener("resize", onResize);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined" && navRef.current) {
      observer = new ResizeObserver(onResize);
      observer.observe(navRef.current);
    }
    document.fonts?.ready.then(onResize).catch(() => {});
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [placeSelector]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setStuck(y > 6);
      setAtTop(y === 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // An open preview closes when the world changes.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) {
      dialog.close();
      const back = returnFocus.current;
      if (back?.isConnected && back.getClientRects().length) back.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [open, page]);

  useEffect(
    () => () => {
      if (hiTimer.current) clearTimeout(hiTimer.current);
    },
    [],
  );

  function hello() {
    const tips = LISTENER_TIPS[world];
    setOverride({ world, text: tips[tipIndex.current++ % tips.length] });
    setHi({ world });
    if (hiTimer.current) clearTimeout(hiTimer.current);
    hiTimer.current = setTimeout(() => setHi((current) => (current?.world === world ? null : current)), 2300);
  }

  function openAsk() {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuestion(1);
    setPage("ask");
    setTip(false);
    setOpen(true);
  }

  function another() {
    setQuestion((q) => nextQuestion(q));
    setTip(false);
  }

  function toPage(next: DialogPage) {
    setPage(next);
    setTip(false);
  }

  function pickTopic() {
    howRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
    requestAnimationFrame(() => chipsRef.current?.querySelector("button")?.focus({ preventScroll: true }));
  }

  const dialogTitle = page === "ask" ? "One question for tonight" : page === "quiet" ? "Over to you." : "Thanks for sharing.";
  const activeQuestion = PROMPTS[topic].questions[question - 1];
  const speech = override && override.world === world ? override.text : SPEECH[WORLD_IDS.indexOf(world)];
  const tipText = DIALOG_TIPS[page];

  return (
    <div className="nh" data-world={world} data-top={atTop ? "" : undefined}>
      <header className={"top" + (stuck ? " stuck" : "")}>
        <a className="brand" href="#bedtime" aria-label="Nearhome home" onClick={(e) => pickWorld(e, "bedtime")}>
          <LogoMark className="mark" />
          Nearhome
        </a>

        <nav id="nav" aria-label="Family modes" ref={navRef}>
          <i id="selector" ref={selectorRef} aria-hidden="true" />
          {WORLD_IDS.map((id) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={world === id ? "page" : undefined}
              onClick={(e) => pickWorld(e, id)}
            >
              <WorldIcon id={id} />
              {WORLDS[id].nav}
            </a>
          ))}
        </nav>

        <div className="tools">
          <ThemeToggle id="theme" />
          <Link href="/book" className="booklink" aria-label="Family book">
            <BookIcon />
            <span>Family book</span>
          </Link>
        </div>
      </header>

      {/* Before the hero is parsed: a hash link picks the mode before any art is fetched or painted. */}
      <span hidden suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<script>${worldScript}</script>` }} />

      <main>
        <section className="hero" aria-label={WORLDS[world].nav + " mode"}>
          {WORLD_IDS.map((id) => {
            const copy = WORLDS[id];
            const [leadA, leadB] = copy.lead.split("<br>");
            return (
              <div className="intro modePanel" data-mode={id} key={id}>
                <h1>
                  {leadA}
                  <br />
                  {leadB}
                  <span>
                    {copy.em}
                    <Underline />
                  </span>
                </h1>
                <p>
                  {copy.desc[0]}
                  <br /> {copy.desc[1]}
                </p>

                <div className="hero-actions">
                  {id === "at-home" ? (
                    <>
                      <button type="button" className="btn primary" onClick={openAsk}>
                        Start a conversation
                        <ArrowIcon className="ico" />
                      </button>
                      <button type="button" className="btn" onClick={pickTopic}>
                        Pick a topic
                      </button>
                    </>
                  ) : (
                    copy.actions.map((action) =>
                      action.primary ? (
                        <Link key={action.label} href={action.href} className="btn primary">
                          {action.icon === "play" && <PlayIcon className="ico" />}
                          <span>{action.label}</span>
                          {action.icon === "arrow" && <ArrowIcon className="ico" />}
                        </Link>
                      ) : (
                        <Link key={action.label} href={action.href} onClick={action.sample ? next.onClick : undefined} className="btn">
                          {action.icon === "play" && <PlayIcon className="ico play" />}
                          {action.label}
                        </Link>
                      ),
                    )
                  )}
                </div>

                {id === "at-home" ? (
                  <div className="preview">Preview · No recording or saved answers</div>
                ) : (
                  <div className="roles" aria-label="Try a family role">
                    {ROLES.map((role) => (
                      <Link key={role.label} href={role.href}>
                        <i className={"face " + role.face} aria-hidden="true" />
                        {role.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="art">
            <Link className="grandTap" href="/demo/try" aria-label="Visit Grandma’s recording room" />
            <div className="world blue" />
            <div className="world peach" />
            <i className="shine" style={{ "--x": "65%", "--y": "16%" } as CSSProperties} />
            <i className="shine" style={{ "--x": "93%", "--y": "17%", "--d": "-2s" } as CSSProperties} />
            <i className="shine" style={{ "--x": "51%", "--y": "51%", "--d": "-1s" } as CSSProperties} />
            <i className="shine" style={{ "--x": "84%", "--y": "47%", "--d": "-3s" } as CSSProperties} />
            <button type="button" className={"listener" + (hi?.world === world ? " hi" : "")} aria-label={LISTENER_LABELS[world]} onClick={hello}>
              <span className="speech" aria-live="polite">
                {speech}
              </span>
            </button>
          </div>

          <svg className="wave" preserveAspectRatio="none" viewBox="0 0 1536 54" aria-hidden="true">
            <path
              fill="var(--milk)"
              d="M0 24 Q92 0 214 28 T451 32 T694 19 T926 19 T1142 21 T1335 18 T1536 23 V54 H0Z"
            />
          </svg>
        </section>

        {/* After the hero is parsed: its words and the speaker's name match the mode the hash picked. */}
        <span hidden suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<script>${worldScript}</script>` }} />

        <section className="how" id="how" ref={howRef}>
          {WORLD_IDS.map((id) => {
            const copy = WORLDS[id];
            return (
              <div className="modePanel" data-mode={id} key={id}>
                <h2 className="heading">
                  <RaysIcon className="rays" />
                  {id === "at-home" ? "Around the table" : "How it works"}
                  <RaysIcon className="rays" />
                </h2>
                {id === "at-home" ? (
                  <div className="modeBody">
                    <p>Choose a topic for tonight. Everyone can answer, including family joining on speakerphone.</p>
                    <div className="chips" ref={chipsRef}>
                      {PROMPTS.map((item, i) => (
                        <button key={item.topic} type="button" aria-pressed={i === topic} onClick={() => setTopic(i)}>
                          {item.topic}
                        </button>
                      ))}
                    </div>
                    <p id="questionChoice">{PROMPTS[topic].questions[0]}</p>
                    <button type="button" className="btn primary" onClick={openAsk}>
                      Use this question
                    </button>
                  </div>
                ) : (
                  <div className={"steps" + (id === "grown-ups" ? " grownSteps" : "")}>
                    <svg className="trail" viewBox="0 0 1080 80" fill="none" aria-hidden="true">
                      <path
                        d="M88 46 Q167 -5 244 41 M450 54 Q540 6 630 47 M812 43 Q883 93 974 27"
                        stroke="#cf95fa"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray="9 11"
                      />
                    </svg>
                    {copy.steps.map((step) => (
                      <Link key={step.title} href={step.href} className="step">
                        <span className={"obj" + (step.object > 1 ? " o" + (step.object - 1) : "")} />
                        <strong>{step.title}</strong>
                        <small>{step.text}</small>
                        <span className="link">{step.action} →</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="faq" id="faq">
          {WORLD_IDS.map((id) => (
            <div className="modePanel" data-mode={id} key={id}>
              <h2>Questions &amp; answers</h2>
              {WORLDS[id].faq.map(([questionText, answer]) => (
                <details key={questionText}>
                  <summary>{questionText}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          ))}
        </section>
      </main>

      <footer>
        <a className="brand" href="#bedtime" onClick={(e) => pickWorld(e, "bedtime")}>
          <LogoMark className="mark" />
          Nearhome
        </a>
        <div className="links">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        id="modal"
        aria-labelledby="title"
        data-page={page}
        className={page === "quiet" ? "night" : undefined}
        onCancel={(event) => {
          event.preventDefault();
          closePanel();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) closePanel();
        }}
      >
        {open && (
          <div className="panel" key={page}>
            <div className="bar">
              {page === "quiet" ? (
                <button type="button" className="round" aria-label="Back" onClick={() => toPage("ask")}>
                  <ArrowIcon className="ico" style={{ transform: "rotate(180deg)" }} />
                </button>
              ) : (
                <i className="spacer" />
              )}
              <button
                type="button"
                className="guide"
                aria-label={GUIDE_LABEL}
                aria-expanded={tip}
                aria-controls="familyTip"
                onClick={() => setTip((v) => !v)}
              >
                <i aria-hidden="true" className="buddy" />
                <span>At home · Preview</span>
              </button>
              <button type="button" className="round" aria-label="Close" onClick={closePanel}>
                <CrossIcon className="ico" />
              </button>
            </div>

            <h2 id="title" tabIndex={-1} ref={titleRef} aria-describedby={page === "ask" ? "tablePrompt" : undefined}>
              {dialogTitle}
            </h2>
            <div id="familyTip" className="tip" hidden={!tip}>
              {tipText}
            </div>

            {page === "ask" && (
              <>
                <i aria-hidden="true" className="buddy" />
                <p id="tablePrompt" aria-live="polite" className="question">
                  {activeQuestion}
                </p>
                <p className="sub">Read it aloud. If someone’s far away, call them on speaker first.</p>
                <button type="button" className="btn primary" onClick={() => toPage("quiet")}>
                  Phones down
                </button>
                <button type="button" className="link" onClick={another}>
                  Try a different question
                </button>
              </>
            )}

            {page === "quiet" && (
              <>
                <p className="sub">Set the phone down. Take as long as you like. Nothing is recorded.</p>
                <button type="button" className="link" onClick={() => toPage("finish")}>
                  Finish for tonight
                </button>
              </>
            )}

            {page === "finish" && (
              <>
                <i aria-hidden="true" className="buddy" />
                <p className="sub">Everything you said stays at the table.</p>
                <button type="button" className="btn primary" onClick={closePanel}>
                  Done
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
