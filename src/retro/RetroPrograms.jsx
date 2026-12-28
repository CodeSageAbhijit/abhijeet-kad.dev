import { SpiritSlot } from "../spirits/SpiritGuestbook";
import { authenticatedClient, spiritsEnabled } from "../spirits/api";
import { useEffect, useRef, useState, useTransition } from "react";
import { Link } from "react-router-dom";
import { designFocus, experiences, projects, technologies } from "../constants";
import {
  ControlPanelIcon,
  GamesFolderIcon,
  InternetExplorerIcon,
  MediaPlayerClassicIcon,
  MyComputerIcon,
  MyDocumentsIcon,
  PaintIcon,
  WindowsMediaPlayerIcon,
} from "./RetroIcons";
import { markEasterEggFound, track, trackHiddenFeature } from "../utils/analytics";

const site = "abhijit-kad.dev";
const pages = {
  google: "Google",
  home: "Portfolio",
  projects: "Projects",
  experience: "Experience",
  contact: "Contact",
  orkut: "orkut",
};
const profiles = {
  github: { name: "GitHub", url: "https://github.com/CodeSageAbhijit", handle: "CodeSageAbhijit" },
  linkedin: { name: "LinkedIn", url: "https://www.linkedin.com/in/abhijit-kad/", handle: "Abhijeet Kad" },
};
const favorites = {
  google: "Google India (2006)",
  home: "Retro Portfolio",
  orkut: "orkut (2007)",
  github: "GitHub",
  linkedin: "LinkedIn",
};
const notesKey = "retro-pc-notes";

function ProjectDetails({ project, onOpenPictures, onPlayTrailer, showPreview = true }) {
  const [slide, setSlide] = useState(0);
  const [showLegacyInline, setShowLegacyInline] = useState(false);
  const [legacyIdx, setLegacyIdx] = useState(0);

  const images = project.images || [];
  const legacyImages = project.legacyImages || [];
  const hasLegacy = legacyImages.length > 0;
  const activeImg = images[Math.min(slide, Math.max(0, images.length - 1))];
  const isTrailerPoster = Boolean(project.trailer && activeImg === project.trailer.poster);

  useEffect(() => {
    setSlide(0);
    setShowLegacyInline(false);
    setLegacyIdx(0);
  }, [project.name]);

  return (
    <article className="retro-project">
      <div className="retro-project-type">{project.type} application</div>
      <h3>{project.name}</h3>
      {showPreview && images.length > 0 && (
        <div className="retro-project-preview-wrap">
          <div className="retro-project-preview">
            <img
              src={activeImg}
              alt={`${project.name} preview ${slide + 1}`}
              loading="lazy"
            />
            {isTrailerPoster && onPlayTrailer && (
              <button
                type="button"
                className="retro-trailer-overlay-btn"
                onClick={() => {
                  track("Project Trailer Played", { project_name: project.name, trigger: "xp_poster_overlay" });
                  onPlayTrailer(project);
                }}
              >
                ▶ Play trailer ({project.trailer.duration || "0:50"})
              </button>
            )}
          </div>
          {images.length > 1 && (
            <div className="retro-project-thumbs" role="tablist" aria-label={`${project.name} screenshots`}>
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  role="tab"
                  aria-selected={i === slide}
                  className={`retro-project-thumb ${i === slide ? "is-active" : ""}`}
                  onClick={() => setSlide(i)}
                  title={project.trailer && src === project.trailer.poster ? "Trailer Poster (Click to preview)" : `Slide ${i + 1}`}
                >
                  <img src={src} alt={`${project.name} thumb ${i + 1}`} loading="lazy" />
                  {project.trailer && src === project.trailer.poster && (
                    <span className="retro-thumb-play" aria-hidden="true">▶</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <p>{project.description}</p>
      <ul className="retro-tags" aria-label="Technologies">
        {project.tags.map(({ name }) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <div className="retro-project-links">
        <a
          href={project.source_code_link}
          target="_blank"
          rel="noreferrer"
          data-project-link="true"
          onClick={() => track("Project Link Clicked", { project_name: project.name, link_type: "github", url: project.source_code_link }, { transport: "sendBeacon" })}
        >
          Source code ↗
        </a>
        {project.live_link && (
          <a
            href={project.live_link}
            target="_blank"
            rel="noreferrer"
            data-project-link="true"
            onClick={() => track("Project Link Clicked", { project_name: project.name, link_type: "live", url: project.live_link }, { transport: "sendBeacon" })}
          >
            Live site ↗
          </a>
        )}
        {project.downloads?.macos && (
          <a href={project.downloads.macos} target="_blank" rel="noreferrer">
            macOS .dmg ↗
          </a>
        )}
        {project.downloads?.windows && (
          <a href={project.downloads.windows} target="_blank" rel="noreferrer">
            Windows .exe ↗
          </a>
        )}
        {project.downloads?.android && (
          <a href={project.downloads.android} target="_blank" rel="noreferrer">
            Android .apk ↗
          </a>
        )}
        {project.exe_link && (
          <a href={project.exe_link} target="_blank" rel="noreferrer">
            Download installer ↗
          </a>
        )}
        {project.apk_link && (
          <a href={project.apk_link} target="_blank" rel="noreferrer">
            Download APK ↗
          </a>
        )}
      </div>
      {(project.trailer && onPlayTrailer) || (hasLegacy && showPreview) ? (
        <div className="retro-project-actions">
          {project.trailer && onPlayTrailer && (
            <button
              type="button"
              className="retro-native-button"
              onClick={() => {
                track("Project Trailer Played", { project_name: project.name, trigger: "xp_mpc_button" });
                onPlayTrailer(project);
              }}
            >
              ▶ Play trailer in MPC ({project.trailer.duration || "0:50"})
            </button>
          )}
          {onOpenPictures && images.length > 0 && (
            <button
              type="button"
              className="retro-native-button"
              onClick={() => onOpenPictures(project.name, false)}
            >
              🖼 View screenshots
            </button>
          )}
          {hasLegacy && showPreview && (
            <button
              type="button"
              className="retro-hidden-link"
              onClick={() => {
                const next = !showLegacyInline;
                setShowLegacyInline(next);
                if (next) {
                  markEasterEggFound("rawtorrent_legacy_archive", "xp_ie_toggle");
                  track("Project Easter Egg Opened", { project_name: project.name, egg: "xp_ie_v0.1_electron" });
                }
              }}
            >
              {showLegacyInline ? "Hide _v0.1_electron_old" : "📁 _v0.1_electron_old (hidden)"}
            </button>
          )}
        </div>
      ) : null}
      {hasLegacy && showLegacyInline && (
        <div className="retro-legacy-box">
          <div className="retro-legacy-banner">
            ⚠ <strong>System Restore Relic:</strong> Original Electron + WebTorrent prototype before the refined pure Rust rewrite.
          </div>
          <div className="retro-legacy-compare">
            <span className="is-old">v0.1 · Electron Prototype</span>
            <span>→</span>
            <span className="is-new">v0.2 · Pure Rust + GPUI (11 MB)</span>
          </div>
          <div className="retro-legacy-stage">
            <img src={legacyImages[legacyIdx]} alt={`${project.name} old Electron screenshot ${legacyIdx + 1}`} loading="lazy" />
          </div>
          <div className="retro-picture-controls">
            <button type="button" className="retro-native-button" onClick={() => setLegacyIdx((legacyIdx - 1 + legacyImages.length) % legacyImages.length)}>‹</button>
            <span>{legacyIdx + 1} / {legacyImages.length}</span>
            <button type="button" className="retro-native-button" onClick={() => setLegacyIdx((legacyIdx + 1) % legacyImages.length)}>›</button>
            {onOpenPictures && (
              <button type="button" className="retro-native-button" onClick={() => onOpenPictures(project.name, true)}>
                Open in Pictures
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function pageAddress(page) {
  if (page === "google") return "https://www.google.co.in/";
  if (page === "orkut") return "https://www.orkut.co.in/Profile.aspx?uid=abhijeet";
  if (profiles[page]) return profiles[page].url;
  return `https://${site}/${page === "home" ? "" : "#" + page}`;
}

function resolvePage(text) {
  const input = text.trim().toLowerCase();
  if (Object.hasOwn(pages, input) || Object.hasOwn(profiles, input)) return input;
  try {
    const url = new URL(input.includes("://") ? input : `https://${input}`);
    if (!["https:", "http:"].includes(url.protocol)) return null;
    const host = url.hostname.replace(/^www\./, "");
    if (["google.com", "google.co.in"].includes(host)) return "google";
    if (["orkut.com", "orkut.co.in"].includes(host)) return "orkut";
    const normalized = (link) => link.hostname.replace(/^www\./, "") + link.pathname.replace(/\/$/, "");
    for (const [id, profile] of Object.entries(profiles)) {
      if (normalized(url) === normalized(new URL(profile.url.toLowerCase()))) return id;
    }
    if (![site, "abhijeet-kad.dev"].includes(normalized(url))) return null;
    const section = url.hash.slice(1);
    if (!section || section === "about" || section === "skills") return "home";
    if (section === "work") return "experience";
    return Object.hasOwn(pages, section) ? section : null;
  } catch {
    return null;
  }
}

const INITIAL_SCRAPS = [
  { from: "Rahul", time: "2 hrs ago", msg: "Heyy Abhi! Cool profile... check out my scraps too! :)" },
  { from: "Priya", time: "Yesterday", msg: "Saw your portfolio 3D CRT, total cybercafé vibes!" },
];

export function PortfolioBrowser({ onOpenProjects, onOpenPictures, onPlayTrailer /* , onNavigate */ }) {
  const [history, setHistory] = useState({ pages: ["google"], index: 0 });
  const currentTab = history.pages[history.index];
  const [url, setUrl] = useState(pageAddress("google"));
  const [error, setError] = useState(false);
  const [busy, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchedTerm, setSearchedTerm] = useState("");
  const [orkutView, setOrkutView] = useState("profile"); // "profile" | "scrapbook"
  const [scraps, setScraps] = useState(INITIAL_SCRAPS);
  const [scrapName, setScrapName] = useState("");
  const [scrapDraft, setScrapDraft] = useState("");
  const [scrapBusy, setScrapBusy] = useState(false);
  const [scrapError, setScrapError] = useState("");
  const [orkutFans, setOrkutFans] = useState(null);
  const [becameFan, setBecameFan] = useState(false);
  const [liveNotif, setLiveNotif] = useState({
    kind: "scrap",
    text: "You have 1 new scrap from Rahul!",
    actionLabel: "Read scrap »",
  });
  const body = useRef(null);
  const orkutChannelRef = useRef(null);
  const profile = profiles[currentTab];

  useEffect(() => {
    if (!spiritsEnabled) return;
    let active = true;
    let channel = null;

    const loadOrkutData = (client) => {
      client
        .rpc("orkut_scrapbook", { action: "list" })
        .then(({ data, error: rpcErr }) => {
          if (!active || rpcErr || !Array.isArray(data)) return;
          const formatted = data.map((row) => ({
            id: row.id,
            from: row.from || "Anonymous",
            time: row.created_at
              ? new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })
              : "Recently",
            msg: row.msg,
          }));
          setScraps([...formatted, ...INITIAL_SCRAPS]);
        })
        .catch(() => {});

      client
        .rpc("portfolio_fan_total", { become_fan: false })
        .then(({ data, error: fanErr }) => {
          if (!active || fanErr || data === null || data === undefined) return;
          setOrkutFans((prev) => {
            const next = Number(data);
            if (prev !== null && next > prev) {
              setLiveNotif({
                kind: "fan",
                text: `★ Live: +${next - prev} new OnlyFans supporter joined! (${next} total)`,
                actionLabel: "View profile »",
              });
            }
            return next;
          });
        })
        .catch(() => {});
    };

    authenticatedClient()
      .then((client) => {
        if (!active) return;
        loadOrkutData(client);
        channel = client
          .channel("orkut-realtime-feed")
          .on("broadcast", { event: "fan_joined" }, ({ payload }) => {
            if (!active) return;
            const total = Number(payload?.total);
            if (Number.isFinite(total)) {
              setOrkutFans(total);
              setLiveNotif({
                kind: "fan",
                text: `★ Live OnlyFans alert: Someone just became a fan! (${total} fans)`,
                actionLabel: "View profile »",
              });
            }
          })
          .on("broadcast", { event: "scrap_posted" }, ({ payload }) => {
            if (!active || !payload?.msg) return;
            const entry = {
              id: payload.id || `rt-${Date.now()}`,
              from: payload.from || "Anonymous",
              time: "Just now",
              msg: payload.msg,
            };
            setScraps((prev) => (prev.some((s) => s.id && s.id === entry.id) ? prev : [entry, ...prev]));
            setLiveNotif({
              kind: "scrap",
              text: `📩 Live scrap from ${entry.from}: "${entry.msg.slice(0, 42)}"`,
              actionLabel: "Read scrap »",
            });
          })
          .subscribe();
        orkutChannelRef.current = channel;
      })
      .catch(() => {
        // Keep seeded scraps if offline
      });

    const pollId = setInterval(() => {
      authenticatedClient().then(loadOrkutData).catch(() => {});
    }, 20000);

    return () => {
      active = false;
      clearInterval(pollId);
      if (channel) {
        authenticatedClient().then((c) => c.removeChannel(channel)).catch(() => {});
      }
      orkutChannelRef.current = null;
    };
  }, []);

  function navigate(page, step, triggerSource = "click") {
    trackHiddenFeature("ie7_portfolio_browser");
    if (page === "orkut") {
      markEasterEggFound("orkut_2007_profile", triggerSource);
    }
    setUrl(pageAddress(page));
    setError(false);
    body.current?.scrollTo(0, 0);
    startTransition(() => setHistory((previous) => {
      if (step) return { ...previous, index: previous.index + step };
      if (page === previous.pages[previous.index]) return previous;
      return { pages: [...previous.pages.slice(0, previous.index + 1), page], index: previous.index + 1 };
    }));
  }

  function submit(event) {
    event.preventDefault();
    const page = resolvePage(url);
    if (page) navigate(page, undefined, "url");
    else setError(true);
  }

  function handleGoogleSearch(e, lucky = false) {
    e?.preventDefault();
    const q = searchQuery.trim();
    trackHiddenFeature("ie7_google_search", { lucky });
    if (lucky) {
      if (q.toLowerCase().includes("orkut")) {
        navigate("orkut", undefined, "search");
      } else {
        navigate("home", undefined, "search");
      }
      return;
    }
    if (q.toLowerCase().includes("orkut")) {
      setSearchedTerm(q);
      return;
    }
    setSearchedTerm(q || "abhijeet kad portfolio");
  }

  async function postScrap(e) {
    e.preventDefault();
    const message = scrapDraft.trim();
    if (!message || scrapBusy) return;
    const sender = scrapName.trim() || "Anonymous";
    setScrapBusy(true);
    setScrapError("");
    trackHiddenFeature("orkut_scrapbook");

    if (spiritsEnabled) {
      try {
        const client = await authenticatedClient();
        const { data, error: rpcErr } = await client.rpc("orkut_scrapbook", {
          action: "post",
          payload: { sender_name: sender, message },
        });
        if (rpcErr) throw new Error(rpcErr.message);
        const created = data || { from: sender, msg: message };
        setScraps((prev) => [
          { id: created.id, from: created.from || sender, time: "Just now", msg: created.msg || message },
          ...prev,
        ]);
        setLiveNotif({
          kind: "scrap",
          text: `📩 Scrap posted by ${created.from || sender}!`,
          actionLabel: "Read scrap »",
        });
        if (orkutChannelRef.current) {
          orkutChannelRef.current
            .send({
              type: "broadcast",
              event: "scrap_posted",
              payload: { id: created.id, from: created.from || sender, msg: created.msg || message },
            })
            .catch(() => {});
        }
        setScrapDraft("");
        setScrapBusy(false);
        return;
      } catch (err) {
        const msg = err?.message || "";
        if (msg.toLowerCase().includes("moment") || msg.toLowerCase().includes("wait")) {
          setScrapError("Give your last scrap 15 seconds before posting another.");
          setScrapBusy(false);
          return;
        }
        // Fallback to local session if backend table/RPC hasn't been migrated yet
      }
    }

    setScraps((prev) => [{ from: sender, time: "Just now", msg: message }, ...prev]);
    setScrapDraft("");
    setScrapBusy(false);
  }

  return (
    <div className={`retro-ie-window${busy ? " classic-busy" : ""}`} aria-busy={busy}>
      <div className="retro-ie-toolbar" aria-label="Browser navigation">
        <button type="button" className="retro-ie-btn-circle" aria-label="Back"
          disabled={busy || history.index === 0} onClick={() => navigate(history.pages[history.index - 1], -1)}>◀</button>
        <button type="button" className="retro-ie-btn-circle" aria-label="Forward"
          disabled={busy || history.index === history.pages.length - 1} onClick={() => navigate(history.pages[history.index + 1], 1)}>▶</button>
        <button type="button" className="retro-ie-tool-btn" onClick={() => { setSearchedTerm(""); navigate("google"); }}>⌂ Home</button>
        <button type="button" className="retro-ie-tool-btn" aria-label="Refresh" onClick={() => navigate(currentTab)}>↻</button>
        <details className="retro-ie-favorites">
          <summary className="retro-ie-tool-btn">★ Favorites</summary>
          <div>
            {Object.entries(favorites).map(([id, title]) => (
              <button type="button" key={id} onClick={(event) => {
                event.currentTarget.closest("details").open = false;
                if (id === "google") setSearchedTerm("");
                navigate(id);
              }}>{title}</button>
            ))}
          </div>
        </details>
      </div>
      <form className="retro-ie-addressbar" onSubmit={submit}>
        <label htmlFor="retro-ie-address-input">Address</label>
        <div className="retro-ie-input-wrap">
          <InternetExplorerIcon size={15} />
          <input id="retro-ie-address-input" type="text" inputMode="url" autoCapitalize="none" spellCheck={false}
            value={url} onChange={(event) => { setUrl(event.target.value); setError(false); }} />
        </div>
        <button type="submit" className="retro-ie-go-btn">Go</button>
      </form>
      {error && <p className="retro-ie-error" role="alert">Try abhijit-kad.dev, google.co.in, orkut.com, or pick from Favorites.</p>}
      <div className="retro-ie-content-area" ref={body}>
        <nav className="retro-portfolio-subnav" aria-label="Portfolio pages">
          {Object.entries({ ...pages, github: "GitHub" }).map(([id, title]) => (
            <button type="button" key={id} aria-current={currentTab === id ? "page" : undefined}
              className={currentTab === id ? "is-active" : ""} onClick={() => { if (id === "google") setSearchedTerm(""); navigate(id); }}>{title}</button>
          ))}
        </nav>
        <div className={`retro-web-content${currentTab === "orkut" ? " retro-orkut-wrap" : ""}`}>
          {currentTab === "google" && (
            <div className="retro-google-page">
              <div className="retro-google-logo" aria-label="Google India">
                <span className="g-b">G</span>
                <span className="g-r">o</span>
                <span className="g-y">o</span>
                <span className="g-b">g</span>
                <span className="g-g">l</span>
                <span className="g-r">e</span>
                <sub className="g-in">India</sub>
              </div>
              <form className="retro-google-form" onSubmit={(e) => handleGoogleSearch(e, false)}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search the web, Abhijeet's work, or try 'orkut'..."
                  aria-label="Google Search"
                />
                <div className="retro-google-buttons">
                  <button type="submit" className="retro-native-button">Google Search</button>
                  <button type="button" className="retro-native-button" onClick={() => handleGoogleSearch(null, true)}>I&apos;m Feeling Lucky</button>
                </div>
              </form>

              {searchedTerm ? (
                <div className="retro-google-results">
                  <p className="retro-google-meta">Results <b>1 - 5</b> for <b>{searchedTerm}</b> (0.04 seconds)</p>
                  <article className="retro-google-hit">
                    <button type="button" onClick={() => navigate("home")}>Abhijeet Kad — Software Engineering Portfolio</button>
                    <p>Full-stack &amp; systems portfolio featuring React, Node.js, RawTorrent, and interactive 3D web builds.</p>
                    <span>https://abhijit-kad.dev/</span>
                  </article>
                  <article className="retro-google-hit">
                    <button type="button" onClick={() => navigate("orkut", undefined, "search")}>orkut - Abhijeet Kad (Mumbai, India) · 1 New Scrap!</button>
                    <p>Connect with Abhijeet on orkut · 148 friends · Trusty / Cool / Sexy ratings &amp; nostalgic scrapbook.</p>
                    <span>https://www.orkut.co.in/Profile.aspx?uid=abhijeet</span>
                  </article>
                  <article className="retro-google-hit">
                    <button type="button" onClick={() => navigate("projects")}>Projects Index — Abhijeet Kad ({projects.length} builds)</button>
                    <p>Explore desktop Electron/Node systems, mobile apps, and real-time full-stack applications.</p>
                    <span>https://abhijit-kad.dev/#projects</span>
                  </article>
                  <article className="retro-google-hit">
                    <button type="button" onClick={() => navigate("github")}>CodeSageAbhijit · GitHub Repositories</button>
                    <p>Open source contributions, system utilities, and portfolio source repositories.</p>
                    <span>https://github.com/CodeSageAbhijit</span>
                  </article>
                </div>
              ) : (
                <>
                  <p className="retro-google-langs">
                    Google.co.in offered in: <span>हिन्दी</span> <span>বাংলা</span> <span>తెలుగు</span> <span>मराठी</span> <span>தமிழ்</span>
                  </p>
                  <div className="retro-google-shortcuts">
                    <button type="button" onClick={() => navigate("home")}>Open Abhijeet Portfolio</button>
                    <span>·</span>
                    <button type="button" onClick={() => navigate("orkut", undefined, "click")}>
                      <strong style={{ color: "#ed2b91" }}>New!</strong> orkut.com Profile
                    </button>
                    <span>·</span>
                    <button type="button" onClick={() => navigate("projects")}>Projects</button>
                  </div>
                </>
              )}
            </div>
          )}

          {currentTab === "orkut" && (
            <div className="retro-orkut-page">
              <header className="retro-orkut-topbar">
                <strong className="retro-orkut-brand">orkut</strong>
                <div className="retro-orkut-nav">
                  <button type="button" onClick={() => setOrkutView("profile")}>Home</button>
                  <button type="button" onClick={() => { setOrkutView("scrapbook"); trackHiddenFeature("orkut_scrapbook"); }}>Scrapbook ({scraps.length})</button>
                  <button type="button" onClick={() => navigate("home")}>Portfolio</button>
                </div>
                <span className="retro-orkut-user">abhijeet@orkut.co.in</span>
              </header>

              <div className="retro-orkut-layout">
                <aside className="retro-orkut-sidebar">
                  <div className="retro-orkut-avatar">👨‍💻</div>
                  <h4>Abhijeet Kad</h4>
                  <p>Mumbai, India</p>
                  <p>Friends (148)</p>
                  <div className="retro-orkut-side-links">
                    <button type="button" className={orkutView === "profile" ? "is-on" : ""} onClick={() => setOrkutView("profile")}>👤 Profile</button>
                    <button type="button" className={orkutView === "scrapbook" ? "is-on" : ""} onClick={() => { setOrkutView("scrapbook"); trackHiddenFeature("orkut_scrapbook"); }}>
                      📩 Scrapbook ({scraps.length})
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (becameFan) return;
                        setBecameFan(true);
                        trackHiddenFeature("orkut_become_fan");
                        if (spiritsEnabled) {
                          try {
                            const client = await authenticatedClient();
                            const { data } = await client.rpc("portfolio_fan_total", { become_fan: true });
                            const total = Number(data);
                            if (Number.isFinite(total)) {
                              setOrkutFans(total);
                              setLiveNotif({
                                kind: "fan",
                                text: `★ You joined Abhijeet's OnlyFans! (${total} live fans)`,
                                actionLabel: "View profile »",
                              });
                              orkutChannelRef.current?.send({
                                type: "broadcast",
                                event: "fan_joined",
                                payload: { total },
                              }).catch(() => {});
                              return;
                            }
                          } catch {
                            // Fallback local increment
                          }
                        }
                        setOrkutFans((f) => (f ?? 0) + 1);
                      }}
                    >
                      ★ {becameFan ? `Fan (${orkutFans ?? 1})` : `Become a fan (${orkutFans ?? "…"})`}
                    </button>
                  </div>
                </aside>

                <div className="retro-orkut-main">
                  <div className="retro-orkut-alert">
                    <span>{liveNotif.text}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setOrkutView(liveNotif.kind === "fan" ? "profile" : "scrapbook");
                        trackHiddenFeature("orkut_scrapbook");
                      }}
                    >
                      {liveNotif.actionLabel}
                    </button>
                  </div>

                  {orkutView === "profile" ? (
                    <>
                      <div className="retro-orkut-card">
                        <h3>Abhijeet Kad</h3>
                        <div className="retro-orkut-meters">
                          <div><span>Trusty</span><strong>😊😊😊 100%</strong></div>
                          <div><span>Cool</span><strong>😎😎😎 98%</strong></div>
                          <div><span>Sexy</span><strong>♥♥♥ 96%</strong></div>
                          <div><span>Fans (OnlyFans Live)</span><strong>★ {orkutFans ?? "…"}</strong></div>
                        </div>
                        <table className="retro-orkut-table">
                          <tbody>
                            <tr><th>status:</th><td>Shipping fast, writing clean code &amp; sipping cutting chai</td></tr>
                            <tr><th>passion:</th><td>Distributed Systems, Open Source, GTA Vice City, Kishore Kumar</td></tr>
                            <tr><th>about me:</th><td>Full-stack &amp; backend engineer. Always down to build wild retro things on the web.</td></tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="retro-orkut-card">
                        <h4>Recent Visitors</h4>
                        <div className="retro-orkut-visitors">
                          {["Rahul", "Priya", "Ankit", "Neha", "Karan"].map((friend) => (
                            <span key={friend} className="retro-orkut-visitor-chip">🙂 {friend}</span>
                          ))}
                        </div>
                      </div>

                      <div className="retro-orkut-card">
                        <h4>Testimonials (2)</h4>
                        <p className="retro-orkut-testi">&ldquo;10/10 developer — fixes prod bugs faster than 2-minute Maggi.&rdquo; — <em>Ankit</em></p>
                        <p className="retro-orkut-testi">&ldquo;Came for the resume, stayed 20 mins playing Mario on his XP CRT!&rdquo; — <em>Priya</em></p>
                      </div>
                    </>
                  ) : (
                    <div className="retro-orkut-card">
                      <h4>Scrapbook ({scraps.length})</h4>
                      <form className="retro-orkut-scrapform" onSubmit={postScrap}>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="Your name (optional)..."
                          value={scrapName}
                          disabled={scrapBusy}
                          onChange={(e) => setScrapName(e.target.value)}
                          aria-label="Your name"
                        />
                        <textarea
                          rows={2}
                          maxLength={180}
                          placeholder="Leave a 2007-style scrap for Abhijeet..."
                          value={scrapDraft}
                          disabled={scrapBusy}
                          onChange={(e) => {
                            setScrapDraft(e.target.value);
                            setScrapError("");
                          }}
                          aria-label="Scrap message"
                        />
                        <div className="retro-orkut-scrapbar">
                          <button type="submit" className="retro-native-button" disabled={!scrapDraft.trim() || scrapBusy}>
                            {scrapBusy ? "Posting…" : "Post Scrap"}
                          </button>
                          <small>{scrapDraft.length}/180</small>
                        </div>
                        {scrapError && <p className="retro-ie-error" role="alert">{scrapError}</p>}
                      </form>
                      <ul className="retro-orkut-scraplist">
                        {scraps.map((s, idx) => (
                          <li key={s.id || `${s.from}-${idx}`}>
                            <strong>{s.from}</strong> <small>({s.time})</small>
                            <p>{s.msg}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentTab === "home" && (
            <>
              <div className="retro-site-hero">
                <span>Software engineering portfolio</span>
                <h3>Abhijeet Kad</h3>
                <p>Full-stack development and system design</p>
              </div>
              <h4>Engineering focus</h4>
              <p>{designFocus.join(" · ")}</p>
              <div className="retro-web-links">
                <button type="button" onClick={() => navigate("projects")}>View projects →</button>
                <Link to="/" target="_blank" rel="noopener noreferrer">Open main portfolio ↗</Link>
                <button type="button" onClick={() => navigate("linkedin")}>LinkedIn</button>
              </div>
              <h4>Technologies</h4>
              <p>{technologies.map(({ name }) => name).join(" · ")}</p>
            </>
          )}
          {currentTab === "projects" && (
            <>
              <h3>Projects</h3>
              <button type="button" className="retro-native-button" onClick={onOpenProjects}>Open Projects folder</button>
              {projects.map((project) => (
                <ProjectDetails
                  key={project.name}
                  project={project}
                  onOpenPictures={onOpenPictures}
                  onPlayTrailer={onPlayTrailer}
                />
              ))}
            </>
          )}
          {currentTab === "experience" && (
            <>
              <h3>Experience</h3>
              {experiences.map((job) => (
                <article className="retro-project" key={job.company_name}>
                  <h4>{job.title}</h4>
                  <p>
                    {job.company_name} · {job.date}
                    {job.subtitle && <><br />{job.subtitle}</>}
                  </p>
                  <ul>{job.points.map((point) => <li key={point}>{point}</li>)}</ul>
                </article>
              ))}
            </>
          )}
          {currentTab === "contact" && (
            <>
              <h3>Contact</h3>
              <div className="retro-web-links">
                <Link to="/#contact">Open portfolio contact form ↗</Link>
                <button type="button" onClick={() => navigate("linkedin")}>LinkedIn</button>
              </div>
            </>
          )}
          {profile && (
            <>
              <h3>{profile.name}</h3>
              <p>{profile.handle}</p>
              <div className="retro-web-links">
                <a href={profile.url} target="_blank" rel="noopener noreferrer">Open live {profile.name} profile ↗</a>
              </div>
              {currentTab === "github" && (
                <ul className="retro-profile-repositories">
                  {projects.filter((project) => project.source_code_link?.startsWith(`${profile.url}/`)).map((project) => (
                    <li key={project.name}><a href={project.source_code_link} target="_blank" rel="noopener noreferrer">{project.name} ↗</a></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
        {({
          google: "retro-google",
          home: "retro",
          projects: "retro-projects",
          experience: "retro-work",
          contact: "retro-contact",
          orkut: "retro-orkut",
          github: "retro-github",
        })[currentTab] && (
          <SpiritSlot
            key={({
              google: "retro-google",
              home: "retro",
              projects: "retro-projects",
              experience: "retro-work",
              contact: "retro-contact",
              orkut: "retro-orkut",
              github: "retro-github",
            })[currentTab]}
            home={({
              google: "retro-google",
              home: "retro",
              projects: "retro-projects",
              experience: "retro-work",
              contact: "retro-contact",
              orkut: "retro-orkut",
              github: "retro-github",
            })[currentTab]}
          />
        )}
      </div>
      <footer className="retro-ie-statusbar">
        <span>
          {busy
            ? "Opening…"
            : currentTab === "google"
              ? "Done · Google India Classic"
              : currentTab === "orkut"
                ? "Done · orkut (2007)"
                : profile?.name ?? site}
        </span>
      </footer>
    </div>
  );
}

export function ProjectFiles({ onOpenPictures, onPlayTrailer, onLaunch }) {
  const [navHistory, setNavHistory] = useState([{ view: "root", project: null }]);
  const [navIdx, setNavIdx] = useState(0);
  const [legacyIdx, setLegacyIdx] = useState(0);
  const current = navHistory[navIdx] || { view: "root", project: null };

  function go(nextEntry) {
    setLegacyIdx(0);
    setNavHistory((prev) => [...prev.slice(0, navIdx + 1), nextEntry]);
    setNavIdx((idx) => idx + 1);
  }

  function stepBack() {
    if (navIdx > 0) setNavIdx((idx) => idx - 1);
  }

  function stepForward() {
    if (navIdx < navHistory.length - 1) setNavIdx((idx) => idx + 1);
  }

  function stepUp() {
    if (current.view === "legacy") go({ view: "detail", project: current.project });
    else if (current.view === "detail") go({ view: "projects", project: null });
    else if (current.view !== "root") go({ view: "root", project: null });
  }

  const addressText =
    current.view === "root"
      ? "My Computer"
      : current.view === "sysinfo"
        ? "Control Panel\\System Information"
        : current.view === "projects"
          ? "D:\\Portfolio Projects"
          : current.view === "legacy"
            ? `D:\\Portfolio Projects\\${current.project?.name || ""}\\_v0.1_electron_old`
            : `D:\\Portfolio Projects\\${current.project?.name || ""}`;

  return (
    <div className="retro-explorer-window retro-xp-explorer">
      {/* Classic Explorer Menu & Navigation Toolbar */}
      <div className="retro-exp-toolbar">
        <div className="retro-exp-toolbtn-group">
          <button
            type="button"
            className="retro-exp-toolbtn"
            disabled={navIdx === 0}
            onClick={stepBack}
          >
            <span className="exp-arrow">◀</span> Back
          </button>
          <button
            type="button"
            className="retro-exp-toolbtn"
            disabled={navIdx >= navHistory.length - 1}
            onClick={stepForward}
          >
            <span className="exp-arrow">▶</span>
          </button>
          <button
            type="button"
            className="retro-exp-toolbtn"
            disabled={current.view === "root"}
            onClick={stepUp}
          >
            ▲ Up
          </button>
          <div className="retro-exp-sep" />
          <button
            type="button"
            className="retro-exp-toolbtn"
            onClick={() => go({ view: "projects", project: null })}
          >
            📁 Projects
          </button>
          <button
            type="button"
            className="retro-exp-toolbtn"
            onClick={() => go({ view: "sysinfo", project: null })}
          >
            🖥 System
          </button>
        </div>
      </div>

      {/* Address Bar */}
      <div className="retro-exp-address-row">
        <span className="retro-exp-address-label">Address</span>
        <div className="retro-exp-address-box">
          <MyComputerIcon size={15} />
          <span className="retro-exp-address-path">{addressText}</span>
        </div>
      </div>

      {/* Two-Pane XP Explorer Body */}
      <div className="retro-xp-body">
        <aside className="retro-games-sidebar retro-xp-sidebar">
          <div className="retro-gpanel">
            <header className="retro-gpanel-head">System Tasks</header>
            <div className="retro-gpanel-body">
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => go({ view: "sysinfo", project: null })}
              >
                ⓘ View system information
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => go({ view: "projects", project: null })}
              >
                📂 Browse built projects ({projects.length})
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => onLaunch?.("settings")}
              >
                ⚙ Change settings
              </button>
            </div>
          </div>

          <div className="retro-gpanel">
            <header className="retro-gpanel-head">Other Places</header>
            <div className="retro-gpanel-body">
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => go({ view: "root", project: null })}
              >
                💻 My Computer
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => onLaunch?.("music")}
              >
                🎵 My Music
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => onOpenPictures?.()}
              >
                🖼 My Pictures
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => onLaunch?.("mpc")}
              >
                🎬 Media Player Classic
              </button>
              <button
                type="button"
                className="retro-glink-btn"
                onClick={() => onLaunch?.("games")}
              >
                🎮 Games Directory
              </button>
            </div>
          </div>
        </aside>

        <div className="retro-xp-content">
          {current.view === "root" && (
            <div className="retro-xp-sections">
              <section className="retro-xp-group">
                <h4>Files Stored on This Computer</h4>
                <div className="retro-xp-tile-grid">
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => onLaunch?.("music")}
                  >
                    <WindowsMediaPlayerIcon size={32} />
                    <span>My Music</span>
                  </button>
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => onOpenPictures?.()}
                  >
                    <PaintIcon size={32} />
                    <span>My Pictures</span>
                  </button>
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => onLaunch?.("mpc")}
                  >
                    <MediaPlayerClassicIcon size={32} />
                    <span>My Videos</span>
                  </button>
                </div>
              </section>

              <section className="retro-xp-group">
                <h4>Hard Disk Drives</h4>
                <div className="retro-xp-tile-grid">
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => go({ view: "sysinfo", project: null })}
                  >
                    <ControlPanelIcon size={32} />
                    <span>Local Disk (C:)</span>
                  </button>
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => go({ view: "projects", project: null })}
                  >
                    <MyDocumentsIcon size={32} />
                    <span>Projects (D:)</span>
                  </button>
                </div>
              </section>

              <section className="retro-xp-group">
                <h4>Devices with Removable Storage</h4>
                <div className="retro-xp-tile-grid">
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => onLaunch?.("games")}
                  >
                    <GamesFolderIcon size={32} />
                    <span>Retro Disc (E:)</span>
                  </button>
                  <button
                    type="button"
                    className="retro-xp-tile"
                    onClick={() => onLaunch?.("vicecity")}
                  >
                    <MyComputerIcon size={32} />
                    <span>Vice City (F:)</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {current.view === "sysinfo" && (
            <div className="retro-xp-sysinfo">
              <div className="retro-xp-sys-head">
                <MyComputerIcon size={40} />
                <div>
                  <strong>Microsoft Windows XP</strong>
                  <div>Home Edition · Retro Edition</div>
                  <div>Service Pack 3 (Mumbai Node)</div>
                </div>
              </div>
              <dl className="retro-xp-sys-specs">
                <div><dt>Processor</dt><dd>Intel® Pentium® 4 CPU 2.80GHz</dd></div>
                <div><dt>Memory (RAM)</dt><dd>512 MB DDR SDRAM</dd></div>
                <div><dt>Graphics</dt><dd>3D WebGL Shader Accelerator</dd></div>
                <div><dt>Audio</dt><dd>Sound Blaster Retro Synth</dd></div>
                <div><dt>Built Projects</dt><dd>{projects.length} Installed in D:\</dd></div>
              </dl>
              <button
                type="button"
                className="retro-native-button"
                onClick={() => go({ view: "projects", project: null })}
              >
                Open Projects Drive (D:)
              </button>
            </div>
          )}

          {current.view === "projects" && (
            <div className="retro-xp-sections">
              <section className="retro-xp-group">
                <h4>D:\Portfolio Projects ({projects.length})</h4>
                <div className="retro-xp-tile-grid">
                  {projects.map((item) => (
                    <button
                      className="retro-xp-tile"
                      type="button"
                      key={item.name}
                      onClick={() => {
                        track("Project Opened", { project_name: item.name });
                        go({ view: "detail", project: item });
                      }}
                    >
                      <MyDocumentsIcon size={32} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {current.view === "detail" && current.project && (
            <section className="retro-web-content">
              <ProjectDetails
                project={current.project}
                onOpenPictures={onOpenPictures}
                onPlayTrailer={onPlayTrailer}
                showPreview={true}
              />
              {!!current.project.legacyImages?.length && (
                <div className="retro-hidden-folder-section">
                  <div className="retro-hidden-folder-label">Hidden system archive</div>
                  <button
                    type="button"
                    className="retro-xp-tile retro-hidden-folder"
                    title="Hidden legacy Electron build screenshots — click to inspect relic"
                    onClick={() => {
                      markEasterEggFound("rawtorrent_legacy_archive", "xp_hidden_folder");
                      track("Project Easter Egg Opened", {
                        project_name: current.project.name,
                        egg: "xp_hidden_folder_v0.1_electron",
                      });
                      go({ view: "legacy", project: current.project });
                    }}
                  >
                    <MyDocumentsIcon size={32} />
                    <span>_v0.1_electron_old</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {current.view === "legacy" && current.project?.legacyImages?.length > 0 && (
            <section className="retro-web-content">
              <div className="retro-legacy-banner">
                ⚠ <strong>Easter Egg Found!</strong> This hidden folder preserves the retired <strong>Electron + WebTorrent</strong> prototype of {current.project.name}, before it was rebuilt from scratch in pure Rust.
              </div>
              <div className="retro-legacy-compare">
                <span className="is-old">v0.1 · Electron Prototype (Retired)</span>
                <span>→</span>
                <span className="is-new">v0.2 · Pure Rust + GPUI (Refined)</span>
              </div>
              <div className="retro-legacy-stage">
                <img
                  src={current.project.legacyImages[legacyIdx]}
                  alt={`${current.project.name} legacy Electron build ${legacyIdx + 1}`}
                  loading="lazy"
                />
              </div>
              <div className="retro-picture-controls">
                <button
                  type="button"
                  className="retro-native-button"
                  onClick={() =>
                    setLegacyIdx(
                      (legacyIdx - 1 + current.project.legacyImages.length) %
                        current.project.legacyImages.length
                    )
                  }
                >
                  ‹ Prev
                </button>
                <span>
                  {legacyIdx + 1} / {current.project.legacyImages.length}
                </span>
                <button
                  type="button"
                  className="retro-native-button"
                  onClick={() =>
                    setLegacyIdx((legacyIdx + 1) % current.project.legacyImages.length)
                  }
                >
                  Next ›
                </button>
                <button
                  type="button"
                  className="retro-native-button"
                  onClick={() => onOpenPictures?.(current.project.name, true)}
                >
                  Open in Pictures
                </button>
                <button
                  type="button"
                  className="retro-native-button"
                  onClick={() => go({ view: "detail", project: current.project })}
                >
                  ↩ Back to v0.2
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <footer className="retro-explorer-statusbar">
        <span>
          {current.view === "root"
            ? "7 objects (My Computer)"
            : current.view === "sysinfo"
              ? "System Properties · Windows XP SP3"
              : current.view === "legacy"
                ? `${current.project?.legacyImages?.length || 0} hidden objects (v0.1 Electron archive)`
                : current.view === "detail"
                  ? `${current.project?.type} application${current.project?.legacyImages?.length ? " (+1 hidden archive)" : ""}`
                  : `${projects.length} portfolio projects`}
        </span>
      </footer>
    </div>
  );
}

/**
 * Authentic Untitled - Notepad (matches Image 3)
 */
export function Notes() {
  const [text, setText] = useState(() => {
    try {
      return localStorage.getItem(notesKey) ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(notesKey, text);
    } catch {
      // Ignored
    }
  }, [text]);

  return (
    <div className="retro-notepad-window">
      <textarea
        className="retro-notepad-textarea"
        aria-label="Notepad Editor"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

/**
 * Display & Retro Settings
 */
export function DisplaySettings({ toggles }) {
  return (
    <div className="retro-settings">
      <fieldset>
        <legend>Sound Effects & Hardware</legend>
        <label>
          <input type="checkbox" checked={toggles.sound} onChange={toggles.onSound} />
          Startup, desktop and game sounds
        </label>
        {/* Cartoon cameos paused.
        <label>
          <input type="checkbox" checked={toggles.cameos} onChange={toggles.onCameos} />
          Cartoon cameos
        </label>
        */}
        <label>
          <input type="checkbox" checked={toggles.scanlines} onChange={toggles.onScanlines} />
          CRT Monitor scanlines simulation
        </label>
      </fieldset>

      <fieldset>
        <legend>Display Mode</legend>
        <button type="button" className="retro-native-button" onClick={toggles.onFullscreen}>
          {toggles.fullscreen ? "Exit Full Screen" : "Full Screen"}
        </button>
      </fieldset>

      <a href={`${import.meta.env.BASE_URL}retro/credits.txt`} target="_blank" rel="noreferrer">
        Photo, Sounds & Software Credits ↗
      </a>
    </div>
  );
}

