import type { Metadata } from "next";
import { head } from "@vercel/blob";
import { notFound } from "next/navigation";
import CardMedia from "./CardMedia";

type Props = { params: Promise<{ id: string }> };

type CardData = { image: string; target: string; title: string; videos?: string[]; sponsorLink?: string };
const VIDEO_INSTRUCTION = "নিচের বাটনে চাপ দিয়ে ভিডিও দেখুন";

async function getCard(id: string) {
  if (!/^[a-f0-9]{8}$/.test(id)) return null;
  try {
    const { url } = await head(`cards/${id}.json`);
    return (await (await fetch(url)).json()) as CardData;
  } catch {
    return null;
  }
}

function getVideos(card: CardData) {
  return Array.isArray(card.videos)
    ? card.videos.filter((v): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{11}$/.test(v)).slice(0, 10)
    : [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getCard((await params).id);
  if (!card) return {};
  const videos = getVideos(card);
  const title = card.title || (videos.length > 0 ? VIDEO_INSTRUCTION : "View");
  return {
    title,
    openGraph: { title, images: [card.image] },
    twitter: { card: "summary_large_image", title, images: [card.image] },
  };
}

export default async function Card({ params }: Props) {
  const card = await getCard((await params).id);
  if (!card) notFound();
  const videos = getVideos(card);
  const ownAdImageUrl = process.env.OWN_AD_IMAGE_URL || "";
  const sponsorLink = typeof card.sponsorLink === "string" ? card.sponsorLink : "";
  return (
    <main className="card">
      <CardMedia
        image={card.image}
        title={card.title || ""}
        target={card.target}
        videos={videos}
        ownAdImageUrl={ownAdImageUrl}
        ownAdLink={sponsorLink}
      />
      <small>Sponsored</small>
      <a className="sponsored-btn" href={card.target} target="_blank" rel="nofollow sponsored noopener">
        Sponsored অফার দেখুন
      </a>
    </main>
  );
}
