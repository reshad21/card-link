import { del, head, list } from "@vercel/blob";
import { apiMessages, normalizeLang } from "../../../lib/i18n";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const isHexId = (id: string) => /^[a-f0-9]{8}$/.test(id);

type CardInfo = { id: string; image: string; title: string; createdAt: string };

async function readCard(url: string): Promise<{ image: string; target: string; title: string } | null> {
  try {
    return (await (await fetch(url)).json()) as { image: string; target: string; title: string };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let body: { password?: string; lang?: string };
  try {
    body = (await req.json()) as { password?: string; lang?: string };
  } catch {
    return fail(apiMessages.bn.badRequest);
  }
  const t = apiMessages[normalizeLang(body.lang)];
  const password = process.env.APP_PASSWORD;
  if (!password || body.password !== password) return fail(t.badPassword, 401);

  const cards: CardInfo[] = [];
  const cardBlobs: { id: string; url: string; uploadedAt: Date }[] = [];
  let usedBytes = 0;
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, limit: 1000 });
    for (const blob of page.blobs) {
      usedBytes += blob.size;
      const m = blob.pathname.match(/^cards\/([a-f0-9]{8})\.json$/);
      if (m) cardBlobs.push({ id: m[1], url: blob.url, uploadedAt: blob.uploadedAt });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  for (const blob of cardBlobs) {
    const data = await readCard(blob.url);
    if (!data) continue;
    cards.push({
      id: blob.id,
      image: data.image,
      title: data.title || "",
      createdAt: blob.uploadedAt.toISOString(),
    });
  }

  cards.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  return Response.json({ cards, usedBytes });
}

export async function DELETE(req: Request) {
  let body: { password?: string; id?: string; lang?: string };
  try {
    body = (await req.json()) as { password?: string; id?: string; lang?: string };
  } catch {
    return fail(apiMessages.bn.badRequest);
  }
  const t = apiMessages[normalizeLang(body.lang)];
  const password = process.env.APP_PASSWORD;
  if (!password || body.password !== password) return fail(t.badPassword, 401);

  const id = String(body.id ?? "");
  if (!isHexId(id)) return fail(t.badId);

  let imageUrl = "";
  try {
    const meta = await head(`cards/${id}.json`);
    const data = await readCard(meta.url);
    if (data?.image) imageUrl = data.image;
  } catch {}

  await del(`cards/${id}.json`);

  if (imageUrl) {
    try {
      const u = new URL(imageUrl);
      const pathname = u.pathname.replace(/^\//, "");
      const isBlobHost = u.hostname.endsWith(".blob.vercel-storage.com") || u.hostname.endsWith(".public.blob.vercel-storage.com");
      if (isBlobHost && pathname.startsWith("images/")) {
        await del(imageUrl);
      }
    } catch {}
  }

  return Response.json({ ok: true });
}
