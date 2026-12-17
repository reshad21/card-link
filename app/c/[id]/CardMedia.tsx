"use client";

import { useRef, useState } from "react";
import { cardText, normalizeLang, type Lang } from "../../../lib/i18n";

type VideoItem = { type: "youtube" | "drive"; id: string };

type Props = {
  image: string;
  title: string;
  target: string;
  videos: VideoItem[];
  ownAdImageUrl: string;
  ownAdLink: string;
  lang?: string;
};

const AD_SEEN_KEY = "own_ad_seen";

function embedSrc(video: VideoItem) {
  if (video.type === "drive") return `https://drive.google.com/file/d/${video.id}/preview`;
  return `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`;
}

function thumbSrc(video: VideoItem) {
  if (video.type === "drive") return `https://drive.google.com/thumbnail?id=${video.id}&sz=w320`;
  return `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
}

export default function CardMedia({ image, title, target, videos, ownAdImageUrl, ownAdLink, lang }: Props) {
  const l: Lang = normalizeLang(lang);
  const t = cardText[l];
  const [active, setActive] = useState<number | null>(null);
  const [pendingVideo, setPendingVideo] = useState<number | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<number, boolean>>({});
  const playerRef = useRef<HTMLDivElement | null>(null);

  const hasOwnAd = Boolean(ownAdLink);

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
      return;
    }
    startPlay(i);
  }

  function closeAd() {
    setPendingVideo(null);
  }

  function openSponsorAndPlay() {
    if (pendingVideo === null) return;
    const i = pendingVideo;
    markAdSeen();
    setPendingVideo(null);
    startPlay(i);
  }

  const activeVideo = active !== null ? videos[active] : null;
  const showInstruction = videos.length > 0;

  return (
    <div className="card-media">
      <div className="player" ref={playerRef}>
        {activeVideo ? (
          <div className="player-frame-wrap">
            <iframe
              className="player-frame"
              src={embedSrc(activeVideo)}
              title={t.video(active! + 1)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
            />
            <button type="button" className="player-close" onClick={() => setActive(null)} aria-label={t.closeVideo}>
              ✕ {t.close}
            </button>
          </div>
        ) : (
          <a href={target} rel="nofollow sponsored noopener">
            <img src={image} alt={title || "card"} className="player-image" />
          </a>
        )}
      </div>

      {title ? <h2>{title}</h2> : null}
      {showInstruction && <p className="video-instruction">{t.instruction}</p>}

      {videos.length > 0 && (
        <section className="videos">
          <h3 className="videos-title">{t.videos}</h3>
          <div className="videos-grid">
            {videos.map((video, i) => {
              const selected = active === i;
              const broken = brokenThumbs[i];
              return (
                <div key={i} className={`video-tile${selected ? " active" : ""}`}>
                  <button type="button" className="video-thumb-btn" onClick={() => handleTileClick(i)} aria-label={t.playVideo(i + 1)}>
                    {broken ? (
                      <div className="video-thumb-fallback" aria-hidden="true" />
                    ) : (
                      <img
                        src={thumbSrc(video)}
                        alt={t.video(i + 1)}
                        className="video-thumb"
                        loading="lazy"
                        onError={() => setBrokenThumbs((m) => ({ ...m, [i]: true }))}
                      />
                    )}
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
        <div className="ad-modal" role="dialog" aria-modal="true" aria-label={t.adLabel}>
          <div className="ad-modal-card">
            <div className="ad-modal-head">
              <span className="ad-badge">{t.adBadge}</span>
              <button type="button" className="ad-close" onClick={closeAd} aria-label={t.close}>
                ✕
              </button>
            </div>
            <div className="ad-modal-body">
              <p className="ad-modal-text">{t.adText}</p>
              {ownAdImageUrl ? (
                <a href={ownAdLink} target="_blank" rel="nofollow sponsored noopener" className="ad-media-link">
                  <img src={ownAdImageUrl} alt={t.adAlt} className="ad-image" />
                </a>
              ) : null}
            </div>
            <div className="ad-modal-actions">
              <a
                className="ad-sponsor-btn"
                href={ownAdLink}
                target="_blank"
                rel="nofollow sponsored noopener"
                onClick={openSponsorAndPlay}
              >
                {t.sponsorOpen}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
