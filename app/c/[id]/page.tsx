import type { Metadata } from "next";
import { head } from "@vercel/blob";
import { notFound } from "next/navigation";
import CardMedia from "./CardMedia";
import { cardText, normalizeLang } from "../../../lib/i18n";

type Props = { params: Promise<{ id: string }> };

type VideoItem = { type: "youtube" | "drive"; id: string };
type CardData = { image: string; target: string; title: string; videos?: unknown[]; sponsorLink?: string; lang?: string };

async function getCard(id: string) {
  if (!/^[a-f0-9]{8}$/.test(id)) return null;
  try {
    const { url } = await head(`cards/${id}.json`);
    return (await (await fetch(url)).json()) as CardData;
  } catch {
    return null;
  }
}

function getVideos(card: CardData): VideoItem[] {
  if (!Array.isArray(card.videos)) return [];
  const out: VideoItem[] = [];
  for (const v of card.videos) {
    if (typeof v === "string" && /^[A-Za-z0-9_-]{11}$/.test(v)) {
      out.push({ type: "youtube", id: v });
      continue;
    }
    if (v && typeof v === "object") {
      const o = v as { type?: unknown; id?: unknown };
      if (o.type === "youtube" && typeof o.id === "string" && /^[A-Za-z0-9_-]{11}$/.test(o.id)) {
        out.push({ type: "youtube", id: o.id });
        continue;
      }
      if (o.type === "drive" && typeof o.id === "string" && /^[A-Za-z0-9_-]+$/.test(o.id)) {
        out.push({ type: "drive", id: o.id });
      }
    }
    if (out.length >= 10) break;
  }
  return out.slice(0, 10);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getCard((await params).id);
  if (!card) return {};
  const lang = normalizeLang(card.lang);
  const t = cardText[lang];
  const videos = getVideos(card);
  const title = card.title || (videos.length > 0 ? t.instruction : t.view);
  return {
    title,
    openGraph: { title, images: [card.image] },
    twitter: { card: "summary_large_image", title, images: [card.image] },
  };
}

export default async function Card({ params }: Props) {
  const card = await getCard((await params).id);
  if (!card) notFound();
  const lang = normalizeLang(card.lang);
  const t = cardText[lang];
  const videos = getVideos(card);
  const ownAdImageUrl = process.env.OWN_AD_IMAGE_URL || "";
  const sponsorLink = typeof card.sponsorLink === "string" ? card.sponsorLink : "";
  return (
    <main className="card" lang={lang}>
      <div className="card-panel">
        <CardMedia
          image={card.image}
          title={card.title || ""}
          target={card.target}
          videos={videos}
          ownAdImageUrl={ownAdImageUrl}
          ownAdLink={sponsorLink}
          lang={lang}
        />
        <small>{t.sponsored}</small>
        <a className="sponsored-btn" href={card.target} target="_blank" rel="nofollow sponsored noopener">
          {t.sponsoredOffer}
        </a>
      </div>
    </main>
  );
}
