import { useEffect, useState } from "react";
import { projects } from "../constants";
import { markEasterEggFound, track } from "../utils/analytics";

// Viewer navigation adapted from PortfolioXP's Pictures.vue. See public/retro/credits.txt.
const albums = projects.filter((project) => project.images?.length);

export default function RetroPictures({ projectName, initialLegacy = false }) {
  const [selected, setSelected] = useState(() => {
    const idx = albums.findIndex((project) => project.name === projectName);
    return idx >= 0 ? idx : 0;
  });
  const [showLegacy, setShowLegacy] = useState(Boolean(initialLegacy));
  const [index, setIndex] = useState(0);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (!projectName) return;
    const idx = albums.findIndex((project) => project.name === projectName);
    if (idx >= 0) {
      setSelected(idx);
      setShowLegacy(Boolean(initialLegacy && albums[idx].legacyImages?.length));
      setIndex(0);
      setRotation(0);
    }
  }, [projectName, initialLegacy]);

  const album = albums[Math.max(0, selected)];
  const hasLegacy = Boolean(album.legacyImages?.length);
  const activeImages = showLegacy && hasLegacy ? album.legacyImages : album.images;
  const safeIndex = Math.min(index, Math.max(0, activeImages.length - 1));
  const picture = activeImages[safeIndex];

  function move(step) {
    setIndex((safeIndex + step + activeImages.length) % activeImages.length);
    setRotation(0);
  }

  return (
    <div className="retro-pictures">
      <header className="retro-file-path">
        <label htmlFor="retro-album">Project</label>
        <select id="retro-album" value={Math.max(selected, 0)} onChange={(event) => {
          setSelected(Number(event.target.value));
          setShowLegacy(false);
          setIndex(0);
          setRotation(0);
        }}>
          {albums.map((project, number) => <option key={project.name} value={number}>{project.name}</option>)}
        </select>
        {hasLegacy && (
          <label className="retro-legacy-check" title="Toggle hidden v0.1 Electron prototype screenshots">
            <input
              type="checkbox"
              checked={showLegacy}
              onChange={(event) => {
                const next = event.target.checked;
                setShowLegacy(next);
                setIndex(0);
                setRotation(0);
                if (next) {
                  markEasterEggFound("rawtorrent_legacy_archive", "xp_pictures_toggle");
                  track("Project Easter Egg Opened", { project_name: album.name, egg: "xp_pictures_v0.1_electron" });
                }
              }}
            />
            <span>Show hidden v0.1</span>
          </label>
        )}
      </header>
      {showLegacy && hasLegacy && (
        <div className="retro-legacy-banner">
          ⚠ Hidden archive: <strong>RawTorrent v0.1 (Electron prototype)</strong> — before the refined pure Rust build.
        </div>
      )}
      <figure className="retro-picture">
        <img src={picture} alt={`${album.name} ${showLegacy ? "legacy v0.1 " : ""}screenshot ${safeIndex + 1}`} loading="lazy"
          style={{ transform: `rotate(${rotation}deg)${Math.abs(rotation % 180) === 90 ? " scale(0.72)" : ""}` }} />
      </figure>
      <div className="retro-picture-controls">
        <button type="button" className="retro-native-button" aria-label="Previous screenshot" onClick={() => move(-1)}>‹</button>
        <span role="status">{safeIndex + 1} / {activeImages.length}</span>
        <button type="button" className="retro-native-button" aria-label="Next screenshot" onClick={() => move(1)}>›</button>
        <button type="button" className="retro-native-button" aria-label="Rotate left" onClick={() => setRotation((rotation - 90) % 360)}>↶</button>
        <button type="button" className="retro-native-button" aria-label="Rotate right" onClick={() => setRotation((rotation + 90) % 360)}>↷</button>
        <a href={picture} target="_blank" rel="noreferrer">Open image ↗</a>
      </div>
    </div>
  );
}
