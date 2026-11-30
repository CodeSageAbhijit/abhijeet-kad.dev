import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { authenticatedClient, spiritsEnabled } from "../../spirits/api";
import { hasMotion, launchBall, newTable, sides, STEP, stepTable } from "./table";
import { makePainter } from "./paint";
import { createPinballAudio } from "./sound";
import "./pinball.css";

const bestKey = "retro-midnight-transit-best-v2";
const usernameKey = "retro-pinball-username";
const digits = new Intl.NumberFormat();
const keyboard = {
  ArrowLeft: "left", KeyA: "left", ShiftLeft: "left",
  ArrowRight: "right", KeyD: "right", ShiftRight: "right",
  Space: "launch",
};

function getSavedUsername() {
  try {
    const val = localStorage.getItem(usernameKey) || "";
    return val.trim();
  } catch {
    return "";
  }
}

function saveUsernameLocal(name) {
  try {
    localStorage.setItem(usernameKey, name.trim());
  } catch {
    // Ignore storage errors
  }
}

function getBest() {
  try {
    const value = Number(localStorage.getItem(bestKey));
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(bestKey, String(Math.max(value, getBest())));
  } catch {
    // The current session still keeps its score.
  }
}

function statusOf({ score, balls, best, mode, multiplier, message }) {
  return { score, balls, best, mode, multiplier, message };
}

export default function RetroPinball({ toggles, active }) {
  const machine = useRef(null);
  machine.current ??= newTable(getBest());
  const [status, setStatus] = useState(() => statusOf(machine.current));
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [canvasMissing, setCanvasMissing] = useState(false);
  const [pressed, setPressed] = useState({});
  const [leaderboard, setLeaderboard] = useState([]);
  const [playerName, setPlayerName] = useState(() => getSavedUsername());
  const [draftName, setDraftName] = useState("");
  const [scoreNotice, setScoreNotice] = useState("");
  const [submittingScore, setSubmittingScore] = useState(false);
  const submittedGameRef = useRef(false);
  const root = useRef(null);
  const glass = useRef(null);
  const painter = useRef(null);
  const audio = useRef(null);
  const frame = useRef(0);
  const lastTime = useRef(null);
  const carry = useRef(0);
  const dirty = useRef(false);
  const savedBest = useRef(machine.current.best);
  const stopped = useRef(false);
  const press = useRef({ left: new Set(), right: new Set(), launch: new Set() });
  const activeRef = useRef(active);
  activeRef.current = active;

  function updateScoreboard() {
    const current = statusOf(machine.current);
    if (current.best > savedBest.current) {
      savedBest.current = current.best;
      saveBest(current.best);
    }
    setStatus(current);
  }

  function emit(cue) {
    audio.current?.play(cue);
    dirty.current = true;
  }

  function invalidate() {
    if (!frame.current && painter.current && activeRef.current && !document.hidden) frame.current = requestAnimationFrame(draw);
  }

  function draw(time) {
    frame.current = 0;
    const current = machine.current;
    const before = lastTime.current;
    lastTime.current = time;
    if (!stopped.current) {
      carry.current += before === null ? 1 / 60 : Math.min(0.034, (time - before) / 1000);
      while (carry.current >= STEP) {
        stepTable(current, STEP, emit);
        carry.current -= STEP;
      }
    }
    painter.current?.(current);
    if (dirty.current) {
      dirty.current = false;
      updateScoreboard();
    }
    if (!stopped.current && hasMotion(current)) invalidate();
    else {
      lastTime.current = null;
      carry.current = 0;
    }
  }

  function clearInput() {
    const current = machine.current;
    for (const id of Object.keys(press.current)) press.current[id].clear();
    for (const side of sides) {
      const f = current.flippers[side];
      f.held = false;
      f.angle = f.rest;
      f.rate = 0;
    }
    current.charging = false;
    current.charge = 0;
    setPressed({});
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    lastTime.current = null;
    carry.current = 0;
    invalidate();
  }

  function setPause(next) {
    stopped.current = next;
    setPaused(next);
    if (next) clearInput();
    else invalidate();
  }

  function begin(id, source) {
    const current = machine.current;
    if (stopped.current || canvasMissing || !activeRef.current) return;
    if (id === "launch" && current.mode !== "ready") return;
    if (press.current[id].has(source)) return;
    const first = press.current[id].size === 0;
    press.current[id].add(source);
    if (!first) return;
    audio.current?.unlock();
    if (id === "launch") current.charging = true;
    else {
      current.flippers[id].held = true;
      audio.current?.play("flip");
    }
    setPressed((previous) => ({ ...previous, [id]: true }));
    invalidate();
  }

  function end(id, source, canceled = false) {
    if (!press.current[id].delete(source) || press.current[id].size) return;
    const current = machine.current;
    if (id === "launch") {
      current.charging = false;
      if (canceled) current.charge = 0;
      else {
        root.current?.focus({ preventScroll: true });
        launchBall(current, emit);
        dirty.current = false;
        updateScoreboard();
      }
    } else current.flippers[id].held = false;
    setPressed((previous) => ({ ...previous, [id]: false }));
    invalidate();
  }

  function pointerControl(id) {
    return {
      onPointerDown(event) {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        begin(id, event.pointerId);
      },
      onPointerUp: (event) => end(id, event.pointerId),
      onPointerCancel: (event) => end(id, event.pointerId, true),
      onLostPointerCapture: (event) => end(id, event.pointerId, true),
      onClick(event) {
        if (event.detail !== 0) return;
        begin(id, "button");
        end(id, "button");
      },
    };
  }

  function onKey(event, down) {
    if (down && expanded && event.code === "Tab") {
      const buttons = [...root.current.querySelectorAll("button:not(:disabled)")];
      const first = buttons.at(0);
      const last = buttons.at(-1);
      if (event.shiftKey && (event.target === first || event.target === root.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first?.focus();
      }
      return;
    }
    const id = keyboard[event.code];
    if (id && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      if (down) begin(id, event.code);
      else end(id, event.code);
    } else if (down && !event.repeat && event.code === "KeyP" && machine.current.mode === "playing") {
      event.preventDefault();
      event.stopPropagation();
      setPause(!stopped.current);
    } else if (down && event.code === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
    }
  }

  useEffect(() => {
    const sound = createPinballAudio();
    audio.current = sound;
    return () => {
      audio.current = null;
      sound.dispose();
    };
  }, []);

  useEffect(() => {
    audio.current?.setEnabled(toggles.sound);
  }, [toggles.sound]);

  useEffect(() => {
    const render = makePainter(glass.current, matchMedia("(prefers-reduced-motion: reduce)").matches);
    painter.current = render;
    setCanvasMissing(!render);
    if (render) {
      render(machine.current);
      invalidate();
    }
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      lastTime.current = null;
      carry.current = 0;
      painter.current = null;
    };
  }, [expanded]);

  useEffect(() => {
    if (active) {
      if (!root.current?.contains(document.activeElement)) root.current?.focus({ preventScroll: true });
      invalidate();
    } else {
      if (machine.current.mode === "playing") setPause(true);
      else clearInput();
      setExpanded(false);
    }
  }, [active, expanded]);

  useEffect(() => {
    function pauseWhenHidden() {
      if (machine.current.mode === "playing") setPause(true);
      else clearInput();
    }
    function visibility() {
      if (document.hidden) pauseWhenHidden();
    }
    window.addEventListener("blur", pauseWhenHidden);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", pauseWhenHidden);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (!spiritsEnabled) return;
    let mounted = true;
    authenticatedClient()
      .then((client) => client.rpc("pinball_scores", { action: "list" }))
      .then(({ data, error }) => {
        if (!mounted || error || !data) return;
        if (Array.isArray(data.leaderboard) && data.leaderboard.length > 0) {
          setLeaderboard(data.leaderboard);
        }
        if (data.my_profile?.username) {
          setPlayerName(data.my_profile.username);
          saveUsernameLocal(data.my_profile.username);
        }
      })
      .catch(() => {
        // Keep seeded karoly38 fallback if migration pending or offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function submitHighScore(nameToUse, finalScore) {
    const cleanName = nameToUse.trim();
    if (cleanName.length < 2) return;
    setSubmittingScore(true);
    setScoreNotice("");
    saveUsernameLocal(cleanName);
    setPlayerName(cleanName);

    if (spiritsEnabled) {
      try {
        const client = await authenticatedClient();
        const { data, error } = await client.rpc("pinball_scores", {
          action: "submit",
          payload: { username: cleanName, score: finalScore },
        });
        if (!error && data) {
          if (Array.isArray(data.leaderboard) && data.leaderboard.length > 0) {
            setLeaderboard(data.leaderboard);
          }
          setScoreNotice(
            data.updated
              ? `New personal record saved for ${cleanName}!`
              : `Score ${digits.format(finalScore)} did not beat your personal best.`
          );
          setSubmittingScore(false);
          return;
        }
      } catch {
        // Fall through to local update
      }
    }

    setLeaderboard((prev) => {
      const idx = prev.findIndex((r) => r.is_self || r.username.toLowerCase() === cleanName.toLowerCase());
      const next = [...prev];
      if (idx >= 0) {
        if (finalScore > next[idx].score) {
          next[idx] = { username: cleanName, score: finalScore, is_self: true };
          setScoreNotice(`New personal record saved for ${cleanName}!`);
        } else {
          setScoreNotice(`Score ${digits.format(finalScore)} did not beat your best.`);
        }
      } else {
        next.push({ username: cleanName, score: finalScore, is_self: true });
        setScoreNotice(`Username ${cleanName} locked & score saved!`);
      }
      return next.sort((a, b) => b.score - a.score).slice(0, 10);
    });
    setSubmittingScore(false);
  }

  useEffect(() => {
    if (status.mode !== "over") {
      submittedGameRef.current = false;
      return;
    }
    if (playerName && !submittedGameRef.current) {
      submittedGameRef.current = true;
      submitHighScore(playerName, status.score);
    }
  }, [status.mode, status.score, playerName]);

  function newGame() {
    machine.current = newTable(machine.current.best);
    submittedGameRef.current = false;
    setScoreNotice("");
    setPause(false);
    clearInput();
    updateScoreboard();
  }

  const panel = (
    <div className={`pinball ${expanded ? "pinball-expanded" : ""}`} ref={root} tabIndex={0} role="group"
      aria-label="Midnight Transit pinball table" aria-describedby="pinball-help"
      onKeyDown={(event) => {
        if (event.target?.tagName === "INPUT") return;
        onKey(event, true);
      }}
      onKeyUp={(event) => {
        if (event.target?.tagName === "INPUT") return;
        onKey(event, false);
      }}
      onBlur={(event) => {
        if (!event.relatedTarget || event.currentTarget.contains(event.relatedTarget)) return;
        if (machine.current.mode === "playing") setPause(true);
        else clearInput();
      }}>
      <div className="pinball-cabinet">
        <div className="pinball-playfield">
          <canvas ref={glass} aria-label="Neon rail-themed playfield" role="img" />
          {(paused || status.mode === "over" || canvasMissing) && (
            <div className="pinball-cover">
              {canvasMissing ? "The playfield needs a browser with Canvas support." : paused ? (
                <div>
                  <strong>Paused</strong>
                  <button type="button" onClick={() => setPause(false)}>Resume</button>
                </div>
              ) : (
                <div className="pinball-gameover-card">
                  <strong>Game over · {digits.format(status.score)}</strong>
                  {!playerName ? (
                    <form
                      className="pinball-name-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draftName.trim() || draftName.trim().length < 2 || submittingScore) return;
                        submittedGameRef.current = true;
                        submitHighScore(draftName, status.score);
                      }}
                    >
                      <label htmlFor="pinball-username-input">Enter username (one-time):</label>
                      <input
                        id="pinball-username-input"
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        placeholder="Your arcade tag..."
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                      />
                      <button type="submit" disabled={draftName.trim().length < 2 || submittingScore}>
                        {submittingScore ? "Saving..." : "Save High Score"}
                      </button>
                    </form>
                  ) : (
                    <>
                      <p className="pinball-record-note">
                        {scoreNotice || `Player: ${playerName}`}
                      </p>
                      <button type="button" onClick={newGame}>New game</button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <aside className="pinball-readout">
          <div className="pinball-score"><span>Score</span><strong>{digits.format(status.score)}</strong></div>
          <dl className="pinball-stats">
            <div><dt>Best</dt><dd>{digits.format(status.best)}</dd></div>
            <div><dt>Balls</dt><dd>{status.balls}</dd></div>
            <div><dt>Bonus</dt><dd>{status.multiplier}×</dd></div>
          </dl>
          <div className="pinball-leaderboard" aria-label="High Score Leaderboard">
            <div className="pinball-lb-title">🏆 High Scores</div>
            {leaderboard.length > 0 ? (
              <ol className="pinball-lb-list">
                {leaderboard.slice(0, 5).map((row, idx) => (
                  <li key={`${row.username}-${idx}`} className={row.is_self ? "is-self" : ""}>
                    <span>{idx + 1}. {row.username}</span>
                    <strong>{digits.format(row.score)}</strong>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="pinball-lb-empty">No scores yet</p>
            )}
          </div>
          <p className="pinball-status" role="status">{paused ? "Paused" : status.message}</p>
          <p id="pinball-help" className="pinball-help">← / → flip · Space launches · P pauses</p>
          <div className="pinball-options">
            <button type="button" onClick={() => setExpanded(!expanded)}>{expanded ? "Back to desktop" : "Expand table"}</button>
            <button type="button" disabled={status.mode !== "playing"} onClick={() => setPause(!paused)}>{paused ? "Resume" : "Pause"}</button>
          </div>
        </aside>
      </div>
      <div className="pinball-controls" aria-label="Pinball controls">
        <button type="button" aria-label="Left flipper" aria-pressed={!!pressed.left} {...pointerControl("left")}>← Flip</button>
        <button type="button" aria-label="Launch ball" aria-pressed={!!pressed.launch}
          disabled={paused || status.mode !== "ready" || canvasMissing} {...pointerControl("launch")}>Launch</button>
        <button type="button" aria-label="Right flipper" aria-pressed={!!pressed.right} {...pointerControl("right")}>Flip →</button>
      </div>
    </div>
  );

  return expanded ? createPortal(
    <div className="pinball-screen" role="dialog" aria-modal="true" aria-label="Midnight Transit Pinball">{panel}</div>,
    document.body,
  ) : panel;
}
