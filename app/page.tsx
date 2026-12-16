"use client";
import { useState } from "react";

export default function Home() {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(""); setLink("");
    try {
      const res = await fetch("/api/create", { method: "POST", body: new FormData(e.currentTarget) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setLink(`${location.origin}/c/${data.id}`);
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
        <label>ছবি আপলোড করুন (সর্বোচ্চ 4MB)<input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" /></label>
        <label>অথবা ছবির URL<input type="url" name="imageUrl" placeholder="https://..." /></label>
        <label>Adsterra direct link<input type="url" name="target" required placeholder="https://..." /></label>
        <label>Card title<input name="title" maxLength={80} placeholder="ঐচ্ছিক" /></label>
        <label>পাসওয়ার্ড<input type="password" name="password" required /></label>
        <button disabled={busy}>{busy ? "তৈরি হচ্ছে..." : "Card বানান"}</button>
      </form>
      {error && <p className="err">{error}</p>}
      {link && (
        <div className="box">
          <p><a href={link} target="_blank">{link}</a></p>
          <button type="button" onClick={() => navigator.clipboard.writeText(link)}>Link কপি করুন</button>
        </div>
      )}
    </main>
  );
}
