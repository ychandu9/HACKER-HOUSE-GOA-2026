function decodeId(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default async function handler(req, res) {
  const id = req.query?.id;

  if (typeof id !== "string" || !id) {
    return res.status(404).send("Not found");
  }

  let imageUrl;
  try {
    imageUrl = decodeId(id);
  } catch (error) {
    return res.status(404).send("Not found");
  }

  if (!/^https:\/\//.test(imageUrl)) {
    return res.status(404).send("Not found");
  }

  const safeImageUrl = escapeHtml(imageUrl);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta property="og:title" content="HH Goa 2026 Builder Badge" />
    <meta property="og:description" content="My FrameInGoa badge is live" />
    <meta property="og:image" content="${safeImageUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="HH Goa 2026 Builder Badge" />
    <meta name="twitter:description" content="My FrameInGoa badge is live" />
    <meta name="twitter:image" content="${safeImageUrl}" />
    <meta name="robots" content="noindex,nofollow" />
    <title>HH Goa 2026 Builder Badge</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #051c18;
        color: #f7efd7;
        font-family: system-ui, sans-serif;
      }
      a {
        color: #ffd84d;
      }
      .card {
        max-width: 720px;
        padding: 24px;
        text-align: center;
      }
      img {
        max-width: 100%;
        height: auto;
        border-radius: 16px;
        margin-top: 16px;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>HH Goa 2026 Builder Badge</h1>
      <p>My FrameInGoa badge is live.</p>
      <p><a href="${safeImageUrl}" rel="noopener noreferrer">Open the image</a></p>
      <img src="${safeImageUrl}" alt="HH Goa 2026 Builder Badge" />
    </div>
  </body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(200).send(html);
}