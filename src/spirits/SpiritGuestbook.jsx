import SpiritFire from "./SpiritFire";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { guestbook, spiritsEnabled } from "./api";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { markEasterEggFound, track, trackHiddenFeature } from "../utils/analytics";
import "./spirits.css";

const INVITE_DELAY_MS = 120000;
const INVITE_STORAGE_KEY = "spirit_invite_handled";

const Field = createContext(null);
const names = {
  hero: "Welcome",
  search: "Search",
  overview: "Overview",
  work: "Experience",
  projects: "Projects",
  contact: "Contact",
  retro: "the XP portfolio",
  "retro-google": "Retro Google",
  "retro-projects": "Retro Projects",
  "retro-work": "Retro Experience",
  "retro-contact": "Retro Contact",
  "retro-orkut": "Retro Orkut",
  "retro-github": "Retro GitHub",
};
const prompts = {
  hero: "What would you tell a friend to try here first?",
  search: "What did you discover on the retro computer?",
  overview: "What surprised you about Abhijit’s work?",
  work: "Which detail from Abhijit’s experience stuck with you?",
  projects: "Which project deserves a closer look, and why?",
  contact: "What will you remember from this visit?",
  retro: "What should the next visitor try on this old PC?",
  "retro-google": "What should the next explorer search on Google India?",
  "retro-projects": "Which retro project caught your eye?",
  "retro-work": "What stood out in the experience log?",
  "retro-contact": "Leave a quick signal for the next explorer.",
  "retro-orkut": "Drop a nostalgic Orkut-era thought!",
  "retro-github": "Which repository should someone star next?",
};
export function SpiritField({ children }) {
  const [homes, setHomes] = useState({});
  const [visible, setVisible] = useState([]);
  const [limit, setLimit] = useState(1);
  const [active, setActive] = useState(null);
  const [landing, setLanding] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteMode, setInviteMode] = useState("greet"); // "greet" | "write" | "read" | "saving"
  const [inviteDraft, setInviteDraft] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteNote, setInviteNote] = useState(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const discoveredRef = useRef(false);
  const inviteSubmissionRef = useRef(null);
  const releasedNotes = useRef(new Map());
  const request = useRef(0);

  const markDiscovered = useCallback(() => {
    discoveredRef.current = true;
    try {
      sessionStorage.setItem(INVITE_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissInvite = useCallback(
    (reason = "backdrop") => {
      setInviteOpen(false);
      markDiscovered();
      track("Spirit Invite Dismissed", { reason });
    },
    [markDiscovered],
  );

  useEffect(() => {
    if (active) markDiscovered();
  }, [active, markDiscovered]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (/^\/(retro|globe)/i.test(window.location.pathname)) return;
    try {
      if (sessionStorage.getItem(INVITE_STORAGE_KEY) === "1") return;
    } catch {
      // Ignore storage errors
    }
    const timer = setTimeout(() => {
      if (discoveredRef.current) return;
      if (/^\/(retro|globe)/i.test(window.location.pathname)) return;
      setInviteMode("greet");
      setInviteOpen(true);
      track("Spirit Invite Shown", { delay_seconds: INVITE_DELAY_MS / 1000 });
    }, INVITE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!inviteOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && inviteMode !== "saving") {
        dismissInvite("escape");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inviteOpen, inviteMode, dismissInvite]);
  const refresh = useCallback(async () => {
    const version = ++request.current;
    const result = await guestbook("homes");
    if (version === request.current) setHomes(result);
  }, []);
  const visibility = useCallback(
    (home, on) =>
      setVisible((previous) => {
        if (previous.includes(home) === on) return previous;
        return on ? [...previous, home] : previous.filter((id) => id !== home);
      }),
    [],
  );
  useEffect(() => {
    if (spiritsEnabled) refresh().catch(() => { });
    const media = matchMedia("(min-width: 768px)");
    const resize = () => setLimit(media.matches ? 2 : 1);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [refresh]);
  useEffect(() => {
    if (!landing) return;
    const timer = setTimeout(() => setLanding(""), 4000);
    return () => clearTimeout(timer);
  }, [landing]);
  const populated = Object.values(homes).some(({ total }) => total > 0) || releasedNotes.current.size > 0;
  const slots = visible.filter(id =>
    id === active || id === "overview" || homes[id]?.total > 0 || releasedNotes.current.has(id)
  );
  const priority = (id) => homes[id]?.priority ?? Infinity;
  slots.sort(
    (a, b) =>
      Number(b === active) - Number(a === active) ||
      Number(b === "overview") - Number(a === "overview") ||
      priority(a) - priority(b) ||
      Number(releasedNotes.current.has(b)) - Number(releasedNotes.current.has(a)),
  );
  const totalSparksCount = Object.values(homes).reduce((acc, h) => acc + (h?.total || 0), 0);

  async function peekInviteNote() {
    markDiscovered();
    markEasterEggFound("wandering_spirit", "invite_overlay");
    setInviteMode("read");
    setInviteLoading(true);
    setInviteError("");
    setInviteNote(null);
    try {
      const candidates = Object.entries(homes)
        .filter(([, stats]) => (stats?.total || 0) > 0)
        .sort((a, b) => (b[1]?.unread || 0) - (a[1]?.unread || 0) || (b[1]?.total || 0) - (a[1]?.total || 0))
        .map(([id]) => id);
      const searchOrder = candidates.length > 0 ? candidates : ["overview", "contact", "hero", "projects", "work", "retro"];
      let found = null;
      for (const h of searchOrder) {
        found =
          (await guestbook("open", { home: h, revisit: false, exclude: inviteNote?.id })) ||
          (await guestbook("open", { home: h, revisit: true, exclude: inviteNote?.id }));
        if (found) break;
      }
      setInviteNote(found);
      if (!found) {
        setInviteError("no sparks floating just yet — yours can be the very first! 🕯️");
      }
    } catch {
      setInviteError("the spirit realm is resting right now — try leaving your own spark! ✨");
    } finally {
      setInviteLoading(false);
    }
  }

  async function submitInviteSpark(e) {
    e.preventDefault();
    if (!inviteDraft.trim() || inviteMode === "saving") return;
    markDiscovered();
    markEasterEggFound("wandering_spirit", "invite_overlay");
    setInviteMode("saving");
    setInviteError("");
    inviteSubmissionRef.current ??= crypto.randomUUID();
    try {
      const savedName = inviteName.trim() || null;
      const { home: destination } = await guestbook("release", {
        id: inviteSubmissionRef.current,
        body: inviteDraft.trim(),
        display_name: savedName,
      });
      releasedNotes.current.set(destination, {
        id: inviteSubmissionRef.current,
        body: inviteDraft.trim(),
        display_name: savedName,
      });
      trackHiddenFeature("spirit_note_released", { destination_home: destination, source: "invite_overlay" });
      inviteSubmissionRef.current = null;
      setInviteDraft("");
      setInviteName("");
      setInviteOpen(false);
      setLanding(destination);
      refresh().catch(() => { });
    } catch (caught) {
      setInviteMode("write");
      setInviteError(caught?.message || "Couldn't release spark right now.");
    }
  }

  return (
    <Field.Provider
      value={{
        homes,
        refresh,
        visibility,
        slots: slots.slice(0, limit),
        active,
        setActive,
        setLanding,
        releasedNotes,
      }}
    >
      {children}
      <AnimatePresence>
        {inviteOpen && (
          <motion.div
            key="spirit-invite-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="spirit-invite-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Wandering spirit invite"
            onDoubleClick={() => {
              if (inviteMode !== "saving") dismissInvite("backdrop_dblclick");
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="spirit-invite-stage"
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <div className="spirit-invite-orb" aria-hidden="true">
                <div className="spirit-perch">
                  <button type="button" className="spirit-trigger" tabIndex={-1}>
                    <span className="spirit-fire-volume">
                      <img src={`${import.meta.env.BASE_URL}spirit-fire.webp`} alt="" />
                      <SpiritFire />
                    </span>
                  </button>
                </div>
              </div>

              {inviteMode === "greet" && (
                <div className="spirit-invite-bubble">
                  <p className="spirit-invite-hello">heyy explorer! 👻✨</p>
                  <p className="spirit-invite-copy">
                    i carry tiny time-capsules from real humans who wandered through this multiverse of binary ocean ⚡ drop a quick thought — your own glowing spirit will haunt a random corner for the next stranger to discover 🔮
                  </p>
                  <div className="spirit-invite-links">
                    <button
                      type="button"
                      className="is-main"
                      onClick={() => {
                        markDiscovered();
                        markEasterEggFound("wandering_spirit", "invite_overlay");
                        setInviteMode("write");
                      }}
                    >
                      ✨ Leave my spark
                    </button>
                    <button type="button" onClick={peekInviteNote}>
                      🔮 Peek at a stranger&apos;s note
                    </button>
                    <button type="button" className="is-quiet" onClick={() => dismissInvite("maybe_later")}>
                      keep exploring
                    </button>
                  </div>
                </div>
              )}

              {(inviteMode === "write" || inviteMode === "saving") && (
                <form className="spirit-invite-bubble spirit-invite-form" onSubmit={submitInviteSpark}>
                  <p className="spirit-invite-hello">seal your time-capsule 🕯️✨</p>
                  <textarea
                    rows={3}
                    autoFocus
                    required
                    maxLength={180}
                    placeholder="leave a vibe, say hi from your city, or drop a wild thought… 🚀"
                    value={inviteDraft}
                    disabled={inviteMode === "saving"}
                    onChange={(e) => {
                      setInviteDraft(e.target.value);
                      inviteSubmissionRef.current = null;
                    }}
                  />
                  <div className="spirit-invite-meta">
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="your name (optional ✨)"
                      value={inviteName}
                      disabled={inviteMode === "saving"}
                      onChange={(e) => setInviteName(e.target.value)}
                    />
                    <small>{inviteDraft.length}/180</small>
                  </div>
                  {inviteError && <p className="spirit-invite-error">{inviteError}</p>}
                  <div className="spirit-invite-links">
                    <button
                      type="submit"
                      className="is-main"
                      disabled={!inviteDraft.trim() || inviteMode === "saving"}
                    >
                      {inviteMode === "saving" ? "sending into orbit… 🚀" : "release my spirit 👻"}
                    </button>
                    <button
                      type="button"
                      className="is-quiet"
                      disabled={inviteMode === "saving"}
                      onClick={() => dismissInvite("cancel_write")}
                    >
                      never mind
                    </button>
                  </div>
                </form>
              )}

              {inviteMode === "read" && (
                <div className="spirit-invite-bubble">
                  <p className="spirit-invite-hello">🔮 time-capsule from a fellow explorer</p>
                  <p className="spirit-invite-quote">
                    {inviteLoading
                      ? "tuning into the spirit frequency… ✨"
                      : inviteError || inviteNote?.body || "no sparks here yet — be the first! 🕯️"}
                  </p>
                  {inviteNote && !inviteLoading && (
                    <small className="spirit-invite-author">
                      — {inviteNote.display_name || "Anonymous Explorer"} ✨
                    </small>
                  )}
                  <div className="spirit-invite-links">
                    <button type="button" className="is-main" onClick={() => setInviteMode("write")}>
                      ✨ leave mine
                    </button>
                    <button type="button" onClick={peekInviteNote} disabled={inviteLoading}>
                      another one 🔮
                    </button>
                    <button type="button" className="is-quiet" onClick={() => dismissInvite("done_reading")}>
                      back to site
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {landing && (
        <div className="spirit-arrival" role="status">
          Your note landed near {names[landing]}.
        </div>
      )}
    </Field.Provider>
  );
}

function flyToHome(trigger, home) {
  if (!trigger || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const start = trigger.getBoundingClientRect();
  const target = document.querySelector(`[data-spirit-home="${home}"] .spirit-perch`)?.getBoundingClientRect();
  const ghost = new Image();
  ghost.src = import.meta.env.BASE_URL + "spirit-fire.webp";
  ghost.className = "spirit-flight";
  const x = start.left + start.width / 2, y = start.top + start.height / 2;
  Object.assign(ghost.style, { left: x - 22 + "px", top: y - 32 + "px" });
  document.body.append(ghost);
  const dx = (target ? target.left + target.width / 2 : innerWidth - 24) - x;
  const dy = Math.max(0, Math.min(innerHeight, target ? target.top : 0)) - y;
  ghost.animate([{ transform: "translate(0,0)" }, { transform: `translate(${dx * .45}px,${dy * .45 - 35}px)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.4)`, opacity: 0 }], { duration: 750, easing: "ease-in-out" }).finished.finally(() => ghost.remove());
}

export function SpiritSlot({ home }) {
  const reduced = useReducedMotion();
  const { homes, refresh, visibility, slots, active, setActive, setLanding, releasedNotes } =
    useContext(Field);
  const lane = useRef(null);
  const trigger = useRef(null);
  const generation = useRef(0);
  const leaveTimer = useRef();
  const submission = useRef(null);
  const saving = useRef(false);
  const [mode, setMode] = useState("closed");
  const [note, setNote] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [above, setAbove] = useState(false);
  const open = active === home && mode !== "closed";
  const composing = mode === "write" || mode === "saving";
  const total = homes[home]?.total || 0;
  const ready = slots.includes(home) || (open && composing);
  const close = useCallback(() => {
    generation.current++;
    clearTimeout(leaveTimer.current);
    setMode("closed");
    setActive((previous) => (previous === home ? null : previous));
  }, [home, setActive]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => visibility(home, entry.isIntersecting),
      { threshold: 0.65 },
    );
    observer.observe(lane.current);
    return () => {
      observer.disconnect();
      visibility(home, false);
      clearTimeout(leaveTimer.current);
      generation.current++;
    };
  }, [home, visibility]);
  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!lane.current.contains(event.target) && !saving.current) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, close]);
  useEffect(() => {
    if (!open || mode !== "read" || !note || !ready) return;
    let timer;
    const observe = () => {
      clearTimeout(timer);
      if (!document.hidden && visibleNote)
        timer = setTimeout(
          () =>
            guestbook("read", { id: note.id })
              .then(refresh)
              .catch(() => { }),
          1000,
        );
    };
    let visibleNote = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visibleNote = entry.intersectionRatio >= 0.5;
        observe();
      },
      { threshold: 0.5 },
    );
    observer.observe(lane.current.querySelector(".spirit-message"));
    document.addEventListener("visibilitychange", observe);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", observe);
    };
  }, [open, mode, note, ready, refresh]);

  async function reveal(revisit = false, exclude = null) {
    clearTimeout(leaveTimer.current);
    const version = ++generation.current;
    setAbove(trigger.current.getBoundingClientRect().bottom > innerHeight / 2);
    setActive(home);
    setMode("loading");
    setError("");
    setNote(null);
    try {
      // The server excludes the author's own spark from discovery counts.
      // On arrival, show the receipt from their successful cloud write once.
      const arrival = releasedNotes.current.get(home);
      let result;
      if (arrival && !exclude && !revisit) {
        result = arrival;
        releasedNotes.current.delete(home);
      } else {
        result = await guestbook("open", { home, revisit, exclude });
        if (!result && !revisit && total > 0) {
          result = await guestbook("open", { home, revisit: true, exclude });
        }
      }
      if (version !== generation.current) return;
      setNote(result);
      setMode("read");
    } catch {
      if (version === generation.current) {
        setMode("error");
        setError("The guestbook is offline.");
      }
    }
  }
  function enter() {
    clearTimeout(leaveTimer.current);
    if (!open && !saving.current) {
      markEasterEggFound("wandering_spirit", "click");
      if (home === "overview") {
        setAbove(trigger.current?.getBoundingClientRect().bottom > innerHeight / 2);
        setActive(home);
        setError("");
        setMode("write");
      } else {
        reveal();
      }
    }
  }
  async function release(event) {
    event.preventDefault();
    if (saving.current || !draft.trim()) return;
    saving.current = true;
    setError("");
    setMode("saving");
    submission.current ??= crypto.randomUUID();
    try {
      const { home: destination, display_name: savedName } = await guestbook("release", {
        id: submission.current,
        body: draft.trim(),
        display_name: displayName.trim() || null,
      });
      releasedNotes.current.set(destination, { id: submission.current, body: draft.trim(), display_name: savedName });
      trackHiddenFeature("spirit_note_released", { destination_home: destination });
      flyToHome(trigger.current, destination);
      setLanding(destination);
      submission.current = null;
      setDraft("");
      setDisplayName("");
      close();
      refresh().catch(() => { });
    } catch (cause) {
      setMode("write");
      setError(
        cause.message?.includes("moment")
          ? "Give your last spark a moment before sending another."
          : "Couldn’t release your spark. Your draft is here to retry.",
      );
    } finally {
      saving.current = false;
    }
  }

  return (
    <div
      ref={lane}
      className={"spirit-lane spirit-lane-" + home}
      data-spirit-home={home}

    >
      <div
        className="spirit-perch"
        onPointerEnter={() => clearTimeout(leaveTimer.current)}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch" && !composing)
            leaveTimer.current = setTimeout(close, 180);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && !composing)
            close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !saving.current) {
            trigger.current.focus();
            close();
          }
        }}
      >
        {ready && (
          <>
            <button
              ref={trigger}
              className={
                "spirit-trigger" +
                (total && !homes[home]?.unread ? " spirit-seen" : "")
              }
              aria-label={`Discover a spirit near ${names[home]}`}
              aria-expanded={open}
              onFocus={enter}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") enter();
              }}
              onClick={enter}
            ><SpiritFire /></button>
            {/* {!open && home === "hero" && (
              <span className="spirit-hero-hint" aria-hidden="true">
                leave a note
              </span>
            )} */}
          </>
        )}
        <AnimatePresence>
          {ready && open && (
            <motion.div
              key="letter"
              initial={{
                opacity: 0,
                y: reduced ? 0 : above ? 7 : -7,
                scale: reduced ? 1 : 0.96,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduced ? 0 : above ? 4 : -4 }}
              transition={{ duration: reduced ? 0 : 0.19, ease: "easeOut" }}
              className={"spirit-bubble" + (above ? " above" : "")}
              aria-label="Spirit note"
            >
              {composing ? (
                <form onSubmit={release}>
                  <label>
                    {prompts[home]}
                    <textarea
                      placeholder="Whisper a thought — it becomes a wandering spirit in this space…"
                      autoFocus
                      required
                      maxLength={180}
                      value={draft}
                      disabled={saving.current}
                      onChange={(event) => {
                        setDraft(event.target.value);
                        submission.current = null;
                      }}
                    />
                  </label>
                  <small className="spirit-length">{draft.length} / 180</small>
                  <label className="spirit-signature-field">
                    Name (optional)
                    <input type="text" maxLength={40} placeholder="Anonymous" value={displayName}
                      disabled={saving.current} onChange={event => {
                        setDisplayName(event.target.value);
                        submission.current = null;
                      }} />
                  </label>
                  <div className="spirit-actions">
                    <button
                      type="button"
                      disabled={saving.current}
                      onClick={close}
                    >
                      Close
                    </button>
                    {total > 0 && (
                      <button
                        type="button"
                        disabled={saving.current}
                        onClick={() => reveal()}
                      >
                        Read sparks
                      </button>
                    )}
                    <button disabled={!draft.trim() || saving.current}>
                      {saving.current ? "Releasing…" : "Release spark"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p
                    key={note?.id ?? mode}
                    className="spirit-message"
                    aria-live="polite"
                  >
                    {mode === "error" ? null : mode === "loading"
                      ? "Listening…"
                      : note?.body ||
                      (total
                        ? "No other notes here yet."
                        : "Leave a tip for the next explorer.")}
                  </p>
                  {note && <small className="spirit-signature">— {note.display_name || "Anonymous"}</small>}
                  <div className="spirit-actions">
                    {mode === "error" && (
                      <button onClick={() => reveal()}>Retry</button>
                    )}
                    {mode === "read" && total > 0 && (!note || total > 1) && (
                      <button onClick={() => reveal(!note, note?.id)}>
                        {note ? "Another spark" : "Revisit sparks"}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        generation.current++;
                        clearTimeout(leaveTimer.current);
                        setError("");
                        setMode("write");
                      }}
                    >
                      Leave a note
                    </button>
                  </div>
                </>
              )}
              {error && <p role="alert">{error}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
