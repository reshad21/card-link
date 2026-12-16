import type { Metadata } from "next";
import { head } from "@vercel/blob";
import { notFound } from "next/navigation";
import VideoGrid from "./VideoGrid";

type Props = { params: Promise<{ id: string }> };

type CardData = { image: string; target: string; title: string; videos?: string[] };

async function getCard(id: string) {
  if (!/^[a-f0-9]{8}$/.test(id)) return null;
  try {
    const { url } = await head(`cards/${id}.json`);
    return (await (await fetch(url)).json()) as CardData;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getCard((await params).id);
  if (!card) return {};
  const title = card.title || "View";
  return {
    title,
    openGraph: { title, images: [card.image] },
    twitter: { card: "summary_large_image", title, images: [card.image] },
  };
}

export default async function Card({ params }: Props) {
  const card = await getCard((await params).id);
  if (!card) notFound();
  const videos = Array.isArray(card.videos)
    ? card.videos.filter((v): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{11}$/.test(v)).slice(0, 10)
    : [];
  return (
    <main className="card">
      <a href={card.target} rel="nofollow sponsored noopener">
        <img src={card.image} alt={card.title || "card"} />
      </a>
      {card.title && <h2>{card.title}</h2>}
      <small>Sponsored</small>
      <VideoGrid videos={videos} />
      <a className="sponsored-btn" href={card.target} target="_blank" rel="nofollow sponsored noopener">
        Sponsored অফার দেখুন
      </a>
    </main>
  );
}
