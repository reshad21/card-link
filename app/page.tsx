"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { LANG_KEY, normalizeLang, ui, type Lang } from "../lib/i18n";

const PW_KEY = "cardlink_password";
const SPONSOR_KEY = "cardlink_sponsor";
const TARGET_KEY = "cardlink_target";
const OG_W = 1200;
const OG_H = 630;
const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

function fbDebugUrl(cardUrl: string) {
  return `https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(cardUrl)}`;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function toBn(n: number) {
  return String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

type Preview = { id: string; image: string; title: string; link: string };
type CardItem = { id: string; image: string; title: string; createdAt: string };

async function makeOgImage(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = OG_W;
    canvas.height = OG_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");

    const coverScale = Math.max(OG_W / img.width, OG_H / img.height);
    const cw = img.width * coverScale;
    const ch = img.height * coverScale;
    ctx.save();
    ctx.filter = "blur(24px)";
    ctx.drawImage(img, (OG_W - cw) / 2 - 24, (OG_H - ch) / 2 - 24, cw + 48, ch + 48);
    ctx.restore();

    const containScale = Math.min(OG_W / img.width, OG_H / img.height);
    const dw = img.width * containScale;
    const dh = img.height * containScale;
    ctx.drawImage(img, (OG_W - dw) / 2, (OG_H - dh) / 2, dw, dh);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/jpeg", 0.92);
    });
    return new File([blob], "card.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [target, setTarget] = useState("");
  const [sponsorLink, setSponsorLink] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [videos, setVideos] = useState<string[]>([""]);
  const [cards, setCards] = useState<CardItem[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [usedBytes, setUsedBytes] = useState<number | null>(null);
  const [lang, setLang] = useState<Lang>("bn");
  const [cardLang, setCardLang] = useState<Lang>("bn");

  const t = ui[lang];
  const locale = lang === "bn" ? "bn-BD" : "en-US";

  const filledVideos = videos.filter((v) => v.trim() !== "").length;
  const videoCounter =
    lang === "bn" ? `${toBn(filledVideos)}/${toBn(10)}` : `${filledVideos}/10`;

  function addVideo() {
    if (videos.length >= 10) return;
    setVideos([...videos, ""]);
  }

  function removeVideo(index: number) {
    if (videos.length <= 1) return;
    setVideos(videos.filter((_, i) => i !== index));
  }

  function setVideo(index: number, value: string) {
    const parts = value.split("\n");
    if (parts.length === 1) {
      const next = [...videos];
      next[index] = value;
      setVideos(next);
      return;
    }
    const next = [...videos];
    next.splice(index, 1, ...parts);
    if (next.length > 10) next.length = 10;
    setVideos(next);
  }

  const loadCards = useCallback(async (pw: string, l: Lang) => {
    if (!pw) {
      setCards([]);
      setUsedBytes(null);
      return;
    }
    setCardsLoading(true);
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pw, lang: l }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCards(Array.isArray(data.cards) ? data.cards : []);
      setUsedBytes(typeof data.usedBytes === "number" ? data.usedBytes : null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : ui[l].toastLoadFail;
      toast.error(msg);
      setCards([]);
      setUsedBytes(null);
    } finally {
      setCardsLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const savedLang = normalizeLang(localStorage.getItem(LANG_KEY));
      setLang(savedLang);
      setCardLang(savedLang);
      const saved = localStorage.getItem(PW_KEY);
      if (saved) {
        setPassword(saved);
        void loadCards(saved, savedLang);
      }
      const savedTarget = localStorage.getItem(TARGET_KEY);
      if (savedTarget) setTarget(savedTarget);
      const savedSponsor = localStorage.getItem(SPONSOR_KEY);
      if (savedSponsor) setSponsorLink(savedSponsor);
    } catch {}
  }, [loadCards]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      const image = params.get("image");
      if (image && /^https?:\/\//.test(image)) {
        setImageUrl(image);
      }
    } catch {}
  }, []);

  function changeLang(next: Lang) {
    setLang(next);
    try { localStorage.setItem(LANG_KEY, next); } catch {}
  }

  function forgetPassword() {
    try {
      localStorage.removeItem(PW_KEY);
    } catch {}
    setPassword("");
    setCards([]);
    setUsedBytes(null);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setPreview(null);
    try {
      const form = new FormData(e.currentTarget);
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        form.set("file", await makeOgImage(file));
      }
      form.set("lang", cardLang);
      form.set("videos", videos.filter((v) => v.trim()).join("\n"));
      const res = await fetch("/api/create", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const cardLink = `${location.origin}/c/${data.id}`;
      const title = String(form.get("title") ?? "").trim();
      setPreview({ id: data.id, image: data.image, title, link: cardLink });
      const pw = String(form.get("password") ?? "");
      const targetValue = String(form.get("target") ?? "").trim();
      const sponsor = String(form.get("sponsorLink") ?? "").trim();
      try {
        if (pw) {
          localStorage.setItem(PW_KEY, pw);
        }
        localStorage.setItem(TARGET_KEY, targetValue);
        localStorage.setItem(SPONSOR_KEY, sponsor);
      } catch {}
      if (pw) await loadCards(pw, lang);
      toast.success(t.toastCreated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.toastGenericFail);
    } finally {
      setBusy(false);
    }
  }

  async function deleteCard(id: string) {
    if (!password) return;
    toast.loading(t.deleting, { id });
    try {
      const res = await fetch("/api/cards", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, id, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await loadCards(password, lang);
      toast.success(t.toastDeleteOk, { id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.toastDeleteFail, { id });
    }
  }

  async function confirmDelete(id: string) {
    const result = await Swal.fire({
      icon: "warning",
      title: t.deleteConfirmTitle,
      text: t.deleteConfirmText,
      showCancelButton: true,
      confirmButtonText: t.delete,
      cancelButtonText: t.cancel,
      confirmButtonColor: "#dc2626",
      focusCancel: true,
      reverseButtons: true,
    });
    if (result.isConfirmed) {
      await deleteCard(id);
    }
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t.toastCopied);
    } catch {
      toast.error(t.toastCopyFail);
    }
  }

  return (
    <main className="app">
      <header>
        <div className="app-header-row">
          <div className="app-logo">C</div>
          <h1>{t.homeTitle}</h1>
        </div>
        <div className="lang-switch" aria-label={t.langSwitchLabel}>
          <button type="button" className={`lang-btn${lang === "bn" ? " active" : ""}`} onClick={() => changeLang("bn")}>বাংলা</button>
          <span className="lang-sep">|</span>
          <button type="button" className={`lang-btn${lang === "en" ? " active" : ""}`} onClick={() => changeLang("en")}>English</button>
        </div>
      </header>
      <form className="panel" onSubmit={submit}>
        <label>
          {t.uploadLabel}
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" />
        </label>
        <label>
          {t.imageUrlLabel}
          <input type="url" name="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder={t.imageUrlPlaceholder} />
        </label>
        <label>
          {t.directLinkLabel}
          <input
            type="url"
            name="target"
            required
            placeholder={t.directLinkPlaceholder}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label>
          {t.sponsorLabel}
          <input
            type="url"
            name="sponsorLink"
            placeholder={t.sponsorPlaceholder}
            value={sponsorLink}
            onChange={(e) => setSponsorLink(e.target.value)}
          />
        </label>
        <label>
          {t.titleLabel}
          <input name="title" maxLength={80} placeholder={t.titlePlaceholder} />
        </label>
        <label>
          {t.videosLabel}
          <span className="video-counter">{videoCounter}</span>
          {videos.map((v, i) => (
            <div key={i} className="video-row">
              <span className="video-num">{i + 1}.</span>
              <input
                type="url"
                value={v}
                onChange={(e) => setVideo(i, e.target.value)}
                placeholder={t.videosPlaceholder}
              />
              <button
                type="button"
                className="btn-remove-video"
                onClick={() => removeVideo(i)}
                disabled={videos.length <= 1}
                aria-label={t.removeVideo}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn-secondary btn-add-video"
            onClick={addVideo}
            disabled={videos.length >= 10}
          >
            {t.addVideo}
          </button>
        </label>
        <label>
          {t.cardLangLabel}
          <select name="lang" value={cardLang} onChange={(e) => setCardLang(normalizeLang(e.target.value))}>
            <option value="bn">বাংলা</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          {t.passwordLabel}
          <div className="pw-row">
            <div className="pw-input-wrap">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t.hidePassword : t.showPassword}
                title={showPassword ? t.hidePassword : t.showPassword}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            <button type="button" className="btn-ghost" onClick={forgetPassword}>
              {t.forget}
            </button>
          </div>
        </label>
        <button disabled={busy}>{busy ? t.creating : t.create}</button>
      </form>
      {preview && (
        <div className="preview">
          <p className="preview-label">{t.preview}</p>
          <a href={preview.link} target="_blank" rel="noreferrer" className="preview-img-link">
            <img src={preview.image} alt={preview.title || "card preview"} className="preview-img" />
          </a>
          {preview.title && <p className="preview-title">{preview.title}</p>}
          <p className="preview-link">
            <a href={preview.link} target="_blank" rel="noreferrer">
              {preview.link}
            </a>
          </p>
          <div className="preview-actions">
            <button type="button" onClick={() => copyText(preview.link)}>
              {t.copyLink}
            </button>
            <a className="btn-link" href={preview.link} target="_blank" rel="noreferrer">
              {t.open}
            </a>
            <a className="btn-link" href={fbDebugUrl(preview.link)} target="_blank" rel="noreferrer">
              {t.fbDebug}
            </a>
          </div>
          <p className="help-note">{t.helpNote}</p>
          <button type="button" className="btn-secondary" onClick={() => copyText(`${preview.link}?v=${Date.now()}`)}>
            {t.copyNewLink}
          </button>
        </div>
      )}

      <section className="my-cards">
        <div className="my-cards-head">
          <h2>{t.myCards}</h2>
          <button type="button" className="btn-secondary btn-small" onClick={() => loadCards(password, lang)} disabled={cardsLoading || !password}>
            {cardsLoading ? t.loading : t.refresh}
          </button>
        </div>
        {usedBytes !== null && (() => {
          const usedMB = (usedBytes / (1024 * 1024)).toFixed(1);
          const remainingMB = Math.max(0, (STORAGE_LIMIT_BYTES - usedBytes) / (1024 * 1024)).toFixed(1);
          const pct = Math.min(100, (usedBytes / STORAGE_LIMIT_BYTES) * 100);
          const danger = pct > 80;
          return (
            <div className="storage">
              <p className="storage-text">{t.storageUsed(usedMB, remainingMB)}</p>
              <div className="storage-bar" aria-label={t.storageLabel}>
                <div className={`storage-fill${danger ? " danger" : ""}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })()}
        {!password && <p className="muted">{t.noPassword}</p>}
        {password && !cardsLoading && cards.length === 0 && <p className="muted">{t.noCards}</p>}
        <div className="cards-grid">
          {cards.map((card) => {
            const cardLink = `${typeof window !== "undefined" ? window.location.origin : ""}/c/${card.id}`;
            return (
              <div key={card.id} className="card-item">
                <a href={`/c/${card.id}`} target="_blank" rel="noreferrer" className="card-thumb-link">
                  <img src={card.image} alt={card.title || "card"} className="card-thumb" />
                </a>
                <div className="card-item-body">
                  <p className="card-item-title">{card.title || t.cardNoTitle}</p>
                  <p className="card-item-date">{new Date(card.createdAt).toLocaleString(locale)}</p>
                  <div className="card-item-actions">
                    <button type="button" className="btn-secondary btn-small" onClick={() => copyText(cardLink)}>
                      {t.copyLinkShort}
                    </button>
                    <button type="button" className="btn-secondary btn-small" onClick={() => copyText(`${cardLink}?v=${Date.now()}`)}>
                      {t.copyNewLink}
                    </button>
                    <a className="btn-link btn-small" href={fbDebugUrl(cardLink)} target="_blank" rel="noreferrer">
                      {t.fbDebug}
                    </a>
                    <button type="button" className="btn-danger btn-small" onClick={() => void confirmDelete(card.id)}>
                      {t.delete}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
