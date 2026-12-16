"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";

const PW_KEY = "cardlink_password";
const SPONSOR_KEY = "cardlink_sponsor";
const TARGET_KEY = "cardlink_target";
const OG_W = 1200;
const OG_H = 630;
const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

function fbDebugUrl(cardUrl: string) {
  return `https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(cardUrl)}`;
}

type Preview = { id: string; image: string; title: string; link: string };
type CardItem = { id: string; image: string; title: string; createdAt: string };

async function makeOgImage(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("ছবি পড়া যায়নি"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = OG_W;
    canvas.height = OG_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas সমর্থিত নয়");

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
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("ছবি তৈরি করা যায়নি"))), "image/jpeg", 0.92);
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
  const [cards, setCards] = useState<CardItem[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [usedBytes, setUsedBytes] = useState<number | null>(null);

  const loadCards = useCallback(async (pw: string) => {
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
        body: JSON.stringify({ password: pw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCards(Array.isArray(data.cards) ? data.cards : []);
      setUsedBytes(typeof data.usedBytes === "number" ? data.usedBytes : null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "কার্ড লোড করা যায়নি";
      toast.error(msg);
      setCards([]);
      setUsedBytes(null);
    } finally {
      setCardsLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PW_KEY);
      if (saved) {
        setPassword(saved);
        void loadCards(saved);
      }
      const savedTarget = localStorage.getItem(TARGET_KEY);
      if (savedTarget) setTarget(savedTarget);
      const savedSponsor = localStorage.getItem(SPONSOR_KEY);
      if (savedSponsor) setSponsorLink(savedSponsor);
    } catch {}
  }, [loadCards]);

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
      if (pw) await loadCards(pw);
      toast.success("Card তৈরি হয়েছে");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "কিছু একটা সমস্যা হয়েছে");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCard(id: string) {
    if (!password) return;
    toast.loading("ডিলিট হচ্ছে...", { id });
    try {
      const res = await fetch("/api/cards", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await loadCards(password);
      toast.success("কার্ড ডিলিট হয়েছে", { id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ডিলিট করা যায়নি", { id });
    }
  }

  async function confirmDelete(id: string) {
    const result = await Swal.fire({
      icon: "warning",
      title: "কার্ডটি ডিলিট করবেন?",
      text: "এই link আর কাজ করবে না",
      showCancelButton: true,
      confirmButtonText: "ডিলিট",
      cancelButtonText: "বাতিল",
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
      toast.success("Link কপি হয়েছে");
    } catch {
      toast.error("কপি করা যায়নি");
    }
  }

  return (
    <main>
      <h1>Card Link Maker</h1>
      <form onSubmit={submit}>
        <label>
          ছবি আপলোড করুন (সর্বোচ্চ 4MB)
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" />
        </label>
        <label>
          অথবা ছবির URL
          <input type="url" name="imageUrl" placeholder="https://..." />
        </label>
        <label>
        <label>
          ????? Direct link
          <input
            type="url"
            name="target"
            required
            placeholder="https://..."
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label>
          ????? Sponsor link (popup-?? ????)
          <input
            type="url"
            name="sponsorLink"
            placeholder="https://..."
            value={sponsorLink}
            onChange={(e) => setSponsorLink(e.target.value)}
          />
        </label>
          Card title
          <input name="title" maxLength={80} placeholder="ঐচ্ছিক" />
        </label>
        <label>
          YouTube ভিডিও লিংক (প্রতি লাইনে একটি, সর্বোচ্চ ১০টি)
          <textarea name="videos" rows={4} placeholder={"https://www.youtube.com/watch?v=...\nhttps://youtu.be/..."} />
        </label>
        <label>
          নিজের Sponsor link (popup-এর জন্য)
          <input
            type="url"
            name="sponsorLink"
            placeholder="https://..."
            value={sponsorLink}
            onChange={(e) => setSponsorLink(e.target.value)}
          />
        </label>
        <label>
          পাসওয়ার্ড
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
                aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
                title={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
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
              ভুলে যান
            </button>
          </div>
        </label>
        <button disabled={busy}>{busy ? "তৈরি হচ্ছে..." : "Card বানান"}</button>
      </form>
      {preview && (
        <div className="preview box">
          <p className="preview-label">প্রিভিউ</p>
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
              Link কপি করুন
            </button>
            <a className="btn-link" href={preview.link} target="_blank" rel="noreferrer">
              Open
            </a>
            <a className="btn-link" href={fbDebugUrl(preview.link)} target="_blank" rel="noreferrer">
              FB Debug
            </a>
          </div>
        </div>
      )}

      <section className="my-cards">
        <div className="my-cards-head">
          <h2>আমার Cards</h2>
          <button type="button" className="btn-secondary btn-small" onClick={() => loadCards(password)} disabled={cardsLoading || !password}>
            {cardsLoading ? "লোড হচ্ছে..." : "রিফ্রেশ"}
          </button>
        </div>
        {usedBytes !== null && (() => {
          const usedMB = usedBytes / (1024 * 1024);
          const remainingMB = Math.max(0, (STORAGE_LIMIT_BYTES - usedBytes) / (1024 * 1024));
          const pct = Math.min(100, (usedBytes / STORAGE_LIMIT_BYTES) * 100);
          const danger = pct > 80;
          return (
            <div className="storage">
              <p className="storage-text">
                ব্যবহার হয়েছে {usedMB.toFixed(1)} MB / 1 GB, বাকি {remainingMB.toFixed(1)} MB
              </p>
              <div className="storage-bar" aria-label="স্টোরেজ ব্যবহার">
                <div className={`storage-fill${danger ? " danger" : ""}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })()}
        {!password && <p className="muted">পাসওয়ার্ড দিলে আপনার কার্ডগুলো দেখা যাবে।</p>}
        {password && !cardsLoading && cards.length === 0 && <p className="muted">এখনো কোনো কার্ড নেই।</p>}
        <div className="cards-grid">
          {cards.map((card) => {
            const cardLink = `${typeof window !== "undefined" ? window.location.origin : ""}/c/${card.id}`;
            return (
              <div key={card.id} className="card-item">
                <a href={`/c/${card.id}`} target="_blank" rel="noreferrer" className="card-thumb-link">
                  <img src={card.image} alt={card.title || "card"} className="card-thumb" />
                </a>
                <div className="card-item-body">
                  <p className="card-item-title">{card.title || "শিরোনাম নেই"}</p>
                  <p className="card-item-date">{new Date(card.createdAt).toLocaleString("bn-BD")}</p>
                  <div className="card-item-actions">
                    <button type="button" className="btn-secondary btn-small" onClick={() => copyText(cardLink)}>
                      Link কপি
                    </button>
                    <a className="btn-link btn-small" href={fbDebugUrl(cardLink)} target="_blank" rel="noreferrer">
                      FB Debug
                    </a>
                    <button type="button" className="btn-danger btn-small" onClick={() => void confirmDelete(card.id)}>
                      ডিলিট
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
