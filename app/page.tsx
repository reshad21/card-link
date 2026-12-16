"use client";
import { useEffect, useState } from "react";

const PW_KEY = "cardlink_password";

type Preview = { id: string; image: string; title: string; link: string };

export default function Home() {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PW_KEY);
      if (saved) setHasSaved(true);
    } catch {}
  }, []);

  function fillPassword() {
    try {
      const saved = localStorage.getItem(PW_KEY);
      if (saved) {
        setPassword(saved);
        setHasSaved(true);
      }
    } catch {}
  }

  function forgetPassword() {
    try {
      localStorage.removeItem(PW_KEY);
    } catch {}
    setHasSaved(false);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setLink("");
    setPreview(null);
    try {
      const form = new FormData(e.currentTarget);
      const res = await fetch("/api/create", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const cardLink = `${location.origin}/c/${data.id}`;
      const title = String(form.get("title") ?? "").trim();
      setLink(cardLink);
      setPreview({ id: data.id, image: data.image, title, link: cardLink });
      try {
        const pw = String(form.get("password") ?? "");
        if (pw) {
          localStorage.setItem(PW_KEY, pw);
          setHasSaved(true);
        }
      } catch {}
    } catch (err) {
      setError(err instanceof Error ? err.message : "কিছু একটা সমস্যা হয়েছে");
    } finally {
      setBusy(false);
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
          Adsterra direct link
          <input type="url" name="target" required placeholder="https://..." />
        </label>
        <label>
          Card title
          <input name="title" maxLength={80} placeholder="ঐচ্ছিক" />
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
            <button type="button" className="btn-secondary" onClick={fillPassword} disabled={!hasSaved}>
              Password
            </button>
            <button type="button" className="btn-ghost" onClick={forgetPassword}>
              ভুলে যান
            </button>
          </div>
        </label>
        <button disabled={busy}>{busy ? "তৈরি হচ্ছে..." : "Card বানান"}</button>
      </form>
      {error && <p className="err">{error}</p>}
      {link && (
        <div className="box">
          <p>
            <a href={link} target="_blank" rel="noreferrer">
              {link}
            </a>
          </p>
          <button type="button" onClick={() => navigator.clipboard.writeText(link)}>
            Link কপি করুন
          </button>
        </div>
      )}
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
            <button type="button" onClick={() => navigator.clipboard.writeText(preview.link)}>
              Link কপি করুন
            </button>
            <a className="btn-link" href={preview.link} target="_blank" rel="noreferrer">
              Open
            </a>
          </div>
        </div>
      )}
    </main>
  );
}
