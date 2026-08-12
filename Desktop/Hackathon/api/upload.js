import { put } from "@vercel/blob";

function encodeId(value) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const image = body?.image;

    if (typeof image !== "string" || !image.startsWith("data:image/png;base64,")) {
      return res.status(400).json({ error: "Expected an image/png data URL" });
    }

    const base64 = image.split(",")[1];
    if (!base64) {
      return res.status(400).json({ error: "Invalid image data" });
    }

    const buffer = Buffer.from(base64, "base64");
    const id = crypto.randomUUID();

    const blob = await put(`badges/${id}.png`, buffer, {
      access: "public",
      contentType: "image/png",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    const encodedId = encodeId(blob.url);
    return res.status(200).json({ id: encodedId, imageUrl: blob.url });
  } catch (error) {
    return res.status(500).json({ error: "Upload failed" });
  }
}