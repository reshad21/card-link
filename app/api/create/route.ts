import { put } from "@vercel/blob";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const isHttp = (v: string) => {
  try { return ["http:", "https:"].includes(new URL(v).protocol); } catch { return false; }
};

export async function POST(req: Request) {
  const form = await req.formData();
  const password = process.env.APP_PASSWORD;
  if (!password || form.get("password") !== password) return fail("পাসওয়ার্ড ভুল", 401);

  const target = String(form.get("target") ?? "");
  const title = String(form.get("title") ?? "").slice(0, 80);
  let image = String(form.get("imageUrl") ?? "");
  const file = form.get("file");
  if (!isHttp(target)) return fail("Direct link সঠিক নয়");

  const id = crypto.randomUUID().slice(0, 8);
  if (file instanceof File && file.size > 0) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return fail("শুধু JPG, PNG, WEBP, GIF দিন");
    if (file.size > 4 * 1024 * 1024) return fail("ছবি 4MB এর বেশি");
    image = (await put(`images/${id}`, file, { access: "public", contentType: file.type })).url;
  }
  if (!isHttp(image)) return fail("ছবি অথবা ছবির URL দিন");

  await put(`cards/${id}.json`, JSON.stringify({ image, target, title }), {
    access: "public", addRandomSuffix: false, contentType: "application/json",
  });
  return Response.json({ id, image });
}
