import type { Metadata } from "next";
import { head } from "@vercel/blob";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

async function getCard(id: string) {
  if (!/^[a-f0-9]{8}$/.test(id)) return null;
  try {
    const { url } = await head(`cards/${id}.json`);
    return (await (await fetch(url)).json()) as { image: string; target: string; title: string };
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
  return (
    <main className="card">
      <a href={card.target} rel="nofollow sponsored noopener">
        <img src={card.image} alt={card.title || "card"} />
      </a>
      {card.title && <h2>{card.title}</h2>}
      {/* <p>বিজ্ঞাপন লিংক — ছবিতে ক্লিক করলে স্পনসরড পেজ খুলবে</p> */}
    </main>
  );
}
