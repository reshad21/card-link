"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  image: string;
  title: string;
  target: string;
  videos: string[];
  ownAdImageUrl: string;
  ownAdLink: string;
};

const INSTRUCTION = "নিচের বাটনে চাপ দিয়ে ভিডিও দেখুন";
const AD_SEEN_KEY = "own_ad_seen";

export default function CardMedia({ image, title, target, videos, ownAdImageUrl, ownAdLink }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [pendingVideo, setPendingVideo] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(5);
  const playerRef = useRef<HTMLDivElement | null>(null);

  const hasOwnAd = Boolean(ownAdImageUrl && ownAdLink);

  function startPlay(i: number) {
    setActive(i);
    requestAnimationFrame(() => {
      playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function hasSeenAd() {
    try {
      return sessionStorage.getItem(AD_SEEN_KEY) === "1";
    } catch {
      return false;
    }
  }

  function markAdSeen() {
    try {
      sessionStorage.setItem(AD_SEEN_KEY, "1");
    } catch {}
  }

  function handleTileClick(i: number) {
    if (hasOwnAd && !hasSeenAd()) {
      setPendingVideo(i);
      setCountdown(5);
      markAdSeen();
      return;
    }
    startPlay(i);
  }

  function closeAd() {
    setPendingVideo(null);
  }

  function continueToVideo() {
    if (pendingVideo === null) return;
    const i = pendingVideo;
    setPendingVideo(null);
    startPlay(i);
  }

  useEffect(() => {
    if (pendingVideo === null) return;
    setCountdown(5);
    const timer = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pendingVideo]);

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
                  <button type="button" className="video-thumb-btn" onClick={() => handleTileClick(i)} aria-label={`ভিডিও ${i + 1} চালান`}>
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

      {pendingVideo !== null && hasOwnAd && (
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label="বিজ্ঞাপন">
          <div className="ad-modal-card">
            <div className="ad-modal-head">
              <span className="ad-badge">বিজ্ঞাপন</span>
              <button type="button" className="ad-close" onClick={closeAd} aria-label="বন্ধ করুন">
                ✕
              </button>
            </div>
            <a href={ownAdLink} target="_blank" rel="nofollow sponsored noopener" className="ad-media-link">
              <img src={ownAdImageUrl} alt="বিজ্ঞাপন" className="ad-image" />
            </a>
            <div className="ad-modal-actions">
              {countdown > 0 ? (
                <button type="button" className="ad-wait" disabled>
                  ভিডিও দেখুন ({countdown})
                </button>
              ) : (
                <button type="button" className="ad-continue" onClick={continueToVideo}>
                  ভিডিও দেখুন
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
