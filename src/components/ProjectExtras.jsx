import React, { useEffect, useState } from "react";

export function ImpactMetrics({ metrics = [], accentColor = "var(--accent)", compact = false }) {
  if (!metrics.length) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "mb-3" : "mb-3.5"}`}>
      {metrics.map((metric) => (
        <span
          key={metric}
          style={{
            borderColor: `color-mix(in srgb, ${accentColor} 38%, transparent)`,
            background: `color-mix(in srgb, ${accentColor} 10%, transparent)`,
            color: accentColor,
          }}
          className={`font-mono uppercase tracking-[1.4px] border px-2.5 py-1 ${
            compact ? "text-[9px]" : "text-[10px]"
          }`}
        >
          // {metric}
        </span>
      ))}
    </div>
  );
}

export function ProjectLightbox({
  images = [],
  index = 0,
  name = "",
  trailer = null,
  onClose,
  onStep,
}) {
  const [playTrailer, setPlayTrailer] = useState(false);

  useEffect(() => {
    setPlayTrailer(false);
  }, [name]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
      else if (playTrailer) return;
      else if (e.key === "ArrowRight") onStep?.(index + 1);
      else if (e.key === "ArrowLeft") onStep?.(index - 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, onClose, onStep, playTrailer]);

  if (!images.length && !trailer) return null;
  const safeIdx = images.length ? ((index % images.length) + images.length) % images.length : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${name} screenshot preview`}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(4, 7, 14, 0.92)",
        backdropFilter: "blur(8px)",
      }}
      className="flex flex-col items-center justify-center p-4 sm:p-8"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl flex items-center justify-between gap-2 flex-wrap mb-3 font-mono text-xs uppercase tracking-[2px]"
      >
        <span className="text-white/90">
          {name}{" "}
          {!playTrailer && images.length > 0 && (
            <span className="text-accent ml-2">
              {String(safeIdx + 1).padStart(2, "0")}/{String(images.length).padStart(2, "0")}
            </span>
          )}
          {playTrailer && trailer && (
            <span className="text-[#ffb700] ml-2">
              trailer · {trailer.duration || "0:50"}
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {trailer && (
            <button
              type="button"
              onClick={() => setPlayTrailer((prev) => !prev)}
              className="px-3 py-1 border border-[#ffb700]/60 text-[#ffb700] hover:bg-[#ffb700]/15 cursor-pointer"
            >
              {playTrailer ? "[ slides ]" : "[ ▶ trailer ]"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 border border-white/25 text-white/80 hover:text-white hover:border-white cursor-pointer"
          >
            [ esc / close ]
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-5xl w-full flex items-center justify-center border border-[rgb(var(--accent-rgb)/0.35)] bg-[#060911] p-2 sm:p-4"
      >
        {playTrailer && trailer ? (
          <div style={{ width: "100%", aspectRatio: trailer.aspectRatio || "16 / 9", background: "#000" }}>
            <video
              src={trailer.src}
              poster={trailer.poster}
              controls
              autoPlay
              playsInline
              preload="metadata"
              aria-label={trailer.title || `${name} trailer`}
              onLoadedMetadata={(e) => {
                e.currentTarget.volume = 0.6;
              }}
              className="w-full h-full object-contain block"
            />
          </div>
        ) : (
          <>
            {images.length > 1 && (
              <button
                type="button"
                onClick={() => onStep?.(safeIdx - 1)}
                aria-label="Previous screenshot"
                className="absolute left-3 z-10 w-10 h-10 flex items-center justify-center border border-white/20 bg-black/75 text-white hover:border-accent hover:text-accent cursor-pointer font-mono text-lg"
              >
                &lsaquo;
              </button>
            )}

            <img
              src={images[safeIdx]}
              alt={`${name} fullscreen screenshot ${safeIdx + 1}`}
              className="max-h-[78vh] max-w-full object-contain select-none"
            />

            {images.length > 1 && (
              <button
                type="button"
                onClick={() => onStep?.(safeIdx + 1)}
                aria-label="Next screenshot"
                className="absolute right-3 z-10 w-10 h-10 flex items-center justify-center border border-white/20 bg-black/75 text-white hover:border-accent hover:text-accent cursor-pointer font-mono text-lg"
              >
                &rsaquo;
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
