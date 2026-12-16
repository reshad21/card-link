"use client";

import { useState } from "react";

export default function VideoGrid({ videos }: { videos: string[] }) {
  const [active, setActive] = useState<string | null>(null);
  if (videos.length === 0) return null;

  return (
    <section className="videos">
      <h3 className="videos-title">ভিডিও</h3>
      <div className="videos-grid">
        {videos.map((id, i) => {
          const playing = active === id;
          return (
            <div key={id} className="video-tile">
              {playing ? (
                <iframe
                  className="video-frame"
                  src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
                  title={`ভিডিও ${i + 1}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <button type="button" className="video-thumb-btn" onClick={() => setActive(id)} aria-label={`ভিডিও ${i + 1} চালান`}>
                  <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt={`ভিডিও ${i + 1}`} className="video-thumb" loading="lazy" />
                  <span className="video-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                  <span className="video-num">{i + 1}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
