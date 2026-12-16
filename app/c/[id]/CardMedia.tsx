"use client";

import { useRef, useState } from "react";

type Props = {
  image: string;
  title: string;
  target: string;
  videos: string[];
};

const INSTRUCTION = "নিচের বাটনে চাপ দিয়ে ভিডিও দেখুন";

export default function CardMedia({ image, title, target, videos }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);

  function play(i: number) {
    setActive(i);
    requestAnimationFrame(() => {
      playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const activeId = active !== null ? videos[active] : null;
  const showInstruction = videos.length > 0;

  return (
    <div className="card-media">
      <div className="player" ref={playerRef}>
        {activeId ? (
          <div className="player-frame-wrap">
            <iframe
              className="player-frame"
              src={`https://www.youtube-nocookie.com/embed/${activeId}?autoplay=1&playsinline=1&rel=0`}
              title={`ভিডিও ${active! + 1}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
            <button type="button" className="player-close" onClick={() => setActive(null)} aria-label="ভিডিও বন্ধ করুন">
              ✕ বন্ধ করুন
            </button>
          </div>
        ) : (
          <a href={target} rel="nofollow sponsored noopener">
            <img src={image} alt={title || "card"} className="player-image" />
          </a>
        )}
      </div>

      {title ? <h2>{title}</h2> : null}
      {showInstruction && <p className="video-instruction">{INSTRUCTION}</p>}

      {videos.length > 0 && (
        <section className="videos">
          <h3 className="videos-title">ভিডিও</h3>
          <div className="videos-grid">
            {videos.map((id, i) => {
              const selected = active === i;
              return (
                <div key={i} className={`video-tile${selected ? " active" : ""}`}>
                  <button type="button" className="video-thumb-btn" onClick={() => play(i)} aria-label={`ভিডিও ${i + 1} চালান`}>
                    <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt={`ভিডিও ${i + 1}`} className="video-thumb" loading="lazy" />
                    <span className="video-play" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                    <span className="video-num">{i + 1}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
