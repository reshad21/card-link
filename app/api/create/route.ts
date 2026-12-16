import { put } from "@vercel/blob";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const isHttp = (v: string) => {
  try { return ["http:", "https:"].includes(new URL(v).protocol); } catch { return false; }
};

function parseYouTubeId(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const idRe = /^[A-Za-z0-9_-]{11}$/;
  if (idRe.test(v)) return v;
  try {
    const u = new URL(v);
    const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.split("/").filter(Boolean)[0] || "";
      return idRe.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") {
        const id = u.searchParams.get("v") || "";
        return idRe.test(id) ? id : null;
      }
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch {}
  return null;
}

async function scrapeFacebook(cardUrl: string) {
  const appId = process.env.FB_APP_ID;
  const appSecret = process.env.FB_APP_SECRET;
  if (!appId || !appSecret) return;

  try {
    const host = new URL(cardUrl).hostname;
    if (host === "localhost" || host === "127.0.0.1") return;
  } catch {
    return;
  }

  const body = new URLSearchParams({
    id: cardUrl,
    scrape: "true",
    access_token: `${appId}|${appSecret}`,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch("https://graph.facebook.com/", {
      method: "POST",
      body,
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("FB scrape failed", res.status, text.slice(0, 200));
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("FB scrape error", msg);
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: Request) {
  const form = await req.formData();
  const password = process.env.APP_PASSWORD;
  if (!password || form.get("password") !== password) return fail("পাসওয়ার্ড ভুল", 401);

  const target = String(form.get("target") ?? "").trim();
  const title = String(form.get("title") ?? "").slice(0, 80);
  let image = String(form.get("imageUrl") ?? "").trim();
  const file = form.get("file");
  const sponsorLink = String(form.get("sponsorLink") ?? "").trim();
  if (!isHttp(target)) return fail("Direct link সঠিক নয়");
  if (sponsorLink && !isHttp(sponsorLink)) return fail("Sponsor link সঠিক নয়");
  if (sponsorLink && sponsorLink === target) return fail("Sponsor link এবং Direct link একই হতে পারবে না");

  const videosRaw = String(form.get("videos") ?? "");
  const videoLines = videosRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (videoLines.length > 10) return fail("সর্বোচ্চ ১০টি ভিডিও লিংক দিন");
  const videos: string[] = [];
  for (const line of videoLines) {
    const id = parseYouTubeId(line);
    if (!id) return fail("YouTube ভিডিও লিংক সঠিক নয়");
    videos.push(id);
  }

  const id = crypto.randomUUID().slice(0, 8);
  if (file instanceof File && file.size > 0) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return fail("শুধু JPG, PNG, WEBP, GIF দিন");
    if (file.size > 4 * 1024 * 1024) return fail("ছবি 4MB এর বেশি");
    image = (await put(`images/${id}`, file, { access: "public", contentType: file.type })).url;
  }
  if (!isHttp(image)) return fail("ছবি অথবা ছবির URL দিন");

  await put(`cards/${id}.json`, JSON.stringify({ image, target, title, videos, sponsorLink }), {
    access: "public", addRandomSuffix: false, contentType: "application/json",
  });

  const origin = new URL(req.url).origin;
  await scrapeFacebook(`${origin}/c/${id}`);

  return Response.json({ id, image });
}
