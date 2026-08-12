import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Upload, Download, Shuffle, ZoomIn, Move, Sparkles, ImageOff, Check } from "lucide-react";

/* ---------------------------------------------------------------------------
   FrameInGoa — Builder ID Card
   Palette: tropical-hacker-badge — deep tide ink, sand card, coral + palm-teal
   accents, gold foil edge. Signature element: a real "conference badge" —
   punched lanyard hole, holographic edge strip, WYSIWYG live canvas.
--------------------------------------------------------------------------- */

const INK = "#0A1F1C";
const INK_2 = "#0F2E2A";
const SAND = "#F3E8D2";
const SAND_2 = "#E9D9B8";
const CORAL = "#FF6B4A";
const TEAL = "#1F9E89";
const GOLD = "#E8B23D";
const INKTEXT = "#173330";

const UI_DARK = "#051C18";
const UI_PANEL = "rgba(9, 42, 34, 0.78)";
const UI_PANEL_2 = "rgba(14, 57, 44, 0.82)";
const UI_LINE = "rgba(255, 216, 77, 0.22)";
const UI_GOLD = "#FFD84D";
const UI_PINK = "#FF4FB8";
const UI_GREEN = "#39B56E";
const UI_CREAM = "#F7EFD7";
const UI_GREEN_SOFT = "rgba(57, 181, 110, 0.16)";
const UI_PINK_SOFT = "rgba(255, 79, 184, 0.18)";

// Set this once you've deployed the frameingoa-share-service (see README).
// Leave it empty to fall back to a text-only X share (no live link preview).
const SHARE_API_BASE = window.location.origin; // same-origin share backend when deployed

const CANVAS_W = 1080;
const CANVAS_H = 1350;
const FRAME = 700; // square photo box, canvas space
const FRAME_X = (CANVAS_W - FRAME) / 2;
const FRAME_Y = 230;

const ROLE_OPTIONS = [
  "Frontend", "Backend", "Full-Stack", "AI/ML", "Design",
  "Product", "DevOps", "Mobile", "Web3", "Data", "Founder", "Growth",
];

const TITLES = [
  "Ships Code Before Sunset", "Debugs by Day, DJs by Night",
  "Full-Stack Beach Hacker", "Merges PRs at High Tide",
  "Prompt Whisperer of the Coast", "Turns Coconuts Into Commits",
  "404: Sleep Not Found", "Shipping From a Hammock",
  "Compiles Faster Than the Tide", "Runs on Chai and console.log",
  "Left the Grid for the Coastline", "Builder by Trade, Wanderer by Choice",
  "Refactors Reality One Sprint at a Time", "Deploys on Fridays, Fearlessly",
  "Caffeinated Cartographer of Code", "Optimizing for Vibes and Velocity",
  "Zero Downtime, Zero Regrets", "Reads the Docs, Ignores the Tan Lines",
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function App() {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const fileInputRef = useRef(null);
  const dragState = useRef(null);
  const cardWrapRef = useRef(null);

  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [name, setName] = useState("");
  const [roles, setRoles] = useState([]);
  const [title, setTitle] = useState(TITLES[0]);
  const [fontsReady, setFontsReady] = useState(false);
  const [pngUrl, setPngUrl] = useState(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [shareState, setShareState] = useState("idle"); // idle | shared | fallback
  const [isDragging, setIsDragging] = useState(false);

  const badgeId = useMemo(
    () => "#" + String(Math.floor(1000 + Math.random() * 9000)),
    []
  );

  // Load webfonts
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@500;700&family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
    let cancelled = false;
    Promise.all([
      document.fonts.load('700 64px "Space Grotesk"'),
      document.fonts.load('700 24px "JetBrains Mono"'),
      document.fonts.load('600 24px "Inter"'),
    ])
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setFontsReady(true);
      });
    const t = setTimeout(() => setFontsReady(true), 1200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  const geometry = useCallback((img) => {
    const W = img.naturalWidth, H = img.naturalHeight;
    const base = Math.max(FRAME / W, FRAME / H);
    const scale = base * zoom;
    const dispW = W * scale, dispH = H * scale;
    const maxX = Math.max(0, (dispW - FRAME) / 2);
    const maxY = Math.max(0, (dispH - FRAME) / 2);
    return { dispW, dispH, maxX, maxY };
  }, [zoom]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // --- background ---
    const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    bg.addColorStop(0, "#0A2E24");
    bg.addColorStop(0.55, "#081F1A");
    bg.addColorStop(1, "#041612");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const bgGlow = ctx.createRadialGradient(CANVAS_W * 0.22, CANVAS_H * 0.16, 12, CANVAS_W * 0.22, CANVAS_H * 0.16, 360);
    bgGlow.addColorStop(0, "rgba(255,79,184,0.14)");
    bgGlow.addColorStop(1, "rgba(255,79,184,0)");
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const goldGlow = ctx.createRadialGradient(CANVAS_W * 0.82, CANVAS_H * 0.18, 10, CANVAS_W * 0.82, CANVAS_H * 0.18, 420);
    goldGlow.addColorStop(0, "rgba(255,216,77,0.26)");
    goldGlow.addColorStop(1, "rgba(255,216,77,0)");
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // dot grain
    ctx.fillStyle = "rgba(255,216,77,0.04)";
    for (let y = 20; y < CANVAS_H; y += 26) {
      for (let x = 20; x < CANVAS_W; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // tropical edge motifs
    ctx.save();
    ctx.strokeStyle = "rgba(255,216,77,0.22)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const offsetY = 170 + i * 112;
      ctx.beginPath();
      ctx.moveTo(26, offsetY);
      ctx.bezierCurveTo(56, offsetY - 28, 78, offsetY - 34, 104, offsetY - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CANVAS_W - 26, offsetY + 12);
      ctx.bezierCurveTo(CANVAS_W - 58, offsetY - 18, CANVAS_W - 84, offsetY - 20, CANVAS_W - 112, offsetY + 6);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,79,184,0.14)";
    ctx.beginPath();
    ctx.arc(126, 150, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(57,181,110,0.16)";
    ctx.beginPath();
    ctx.arc(CANVAS_W - 136, 178, 20, 0, Math.PI * 2);
    ctx.fill();

    // sun glow
    const glow = ctx.createRadialGradient(CANVAS_W * 0.84, 120, 10, CANVAS_W * 0.84, 120, 420);
    glow.addColorStop(0, "rgba(255,216,77,0.28)");
    glow.addColorStop(1, "rgba(255,216,77,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // wave lines top
    ctx.strokeStyle = "rgba(57,181,110,0.38)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const yy = 40 + i * 22;
      ctx.moveTo(-20, yy);
      for (let x = -20; x <= CANVAS_W + 20; x += 40) {
        ctx.quadraticCurveTo(x + 20, yy + (i % 2 ? 14 : -14), x + 40, yy);
      }
      ctx.stroke();
    }

    // --- card shadow ---
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.42)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 24;
    roundRectPath(ctx, 90, 150, 900, 1070, 40);
    ctx.fillStyle = "#CBBF9B";
    ctx.fill();
    ctx.restore();

    // card fill again crisp (no shadow) + subtle inner gradient
    roundRectPath(ctx, 90, 150, 900, 1070, 40);
    const cardGrad = ctx.createLinearGradient(90, 150, 90, 1220);
    cardGrad.addColorStop(0, "#173A30");
    cardGrad.addColorStop(0.52, "#102B24");
    cardGrad.addColorStop(1, "#0B211C");
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.save();
    ctx.clip();

    // lanyard hole (punch)
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(CANVAS_W / 2, 150 + 6, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(255,216,77,0.22)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CANVAS_W / 2, 150 + 6, 24, 0, Math.PI * 2);
    ctx.stroke();

    // header row
    ctx.fillStyle = "#F7EFD7";
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("HACKER HOUSE GOA", 140, 195);
    ctx.fillStyle = "#FF4FB8";
    ctx.textAlign = "right";
    ctx.fillText("HH GOA 2026", CANVAS_W - 140, 195);

    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(255,216,77,0.9)";
    ctx.textAlign = "right";
    ctx.fillText(badgeId, CANVAS_W - 140, 221);

    ctx.strokeStyle = "rgba(255,216,77,0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 232);
    ctx.lineTo(CANVAS_W - 140, 232);
    ctx.stroke();

    // photo frame
    const px = FRAME_X, py = FRAME_Y;
    roundRectPath(ctx, px, py, FRAME, FRAME, 26);
    ctx.save();
    ctx.clip();
    const img = imgRef.current;
    if (img && photoLoaded) {
      const { dispW, dispH, maxX, maxY } = geometry(img);
      const px_ = clamp(pan.x, -maxX, maxX);
      const py_ = clamp(pan.y, -maxY, maxY);
      const cx = px + FRAME / 2 + px_;
      const cy = py + FRAME / 2 + py_;
      ctx.drawImage(img, cx - dispW / 2, cy - dispH / 2, dispW, dispH);
    } else {
      ctx.fillStyle = "#D8C9A6";
      ctx.fillRect(px, py, FRAME, FRAME);
      ctx.fillStyle = "rgba(5,18,15,0.48)";
      ctx.font = '600 26px "Inter", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("your photo here", px + FRAME / 2, py + FRAME / 2);
    }
    ctx.restore();
    // photo border ring
    roundRectPath(ctx, px, py, FRAME, FRAME, 26);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#FFD84D";
    ctx.stroke();
    roundRectPath(ctx, px - 10, py - 10, FRAME + 20, FRAME + 20, 32);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,79,184,0.28)";
    ctx.stroke();

    // corner tabs
    ctx.fillStyle = "#FF4FB8";
    [[px - 4, py - 4], [px + FRAME - 26, py - 4], [px - 4, py + FRAME - 26], [px + FRAME - 26, py + FRAME - 26]].forEach(([x, y]) => {
      roundRectPath(ctx, x, y, 30, 30, 8);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(255,216,77,0.9)";
    [[px + 10, py + 10], [px + FRAME - 40, py + 10], [px + 10, py + FRAME - 40], [px + FRAME - 40, py + FRAME - 40]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // name
    let ny = py + FRAME + 78;
    ctx.fillStyle = "#F7EFD7";
    ctx.textAlign = "center";
    ctx.font = '800 60px "Space Grotesk", sans-serif';
    const displayName = (name || "Your Name").toUpperCase();
    ctx.fillText(displayName, CANVAS_W / 2, ny, 800);

    // role pills
    ny += 62;
    const activeRoles = roles.length ? roles : ["Builder"];
    ctx.font = '700 22px "JetBrains Mono", monospace';
    const gap = 14;
    const paddingX = 22;
    const pillH = 42;
    const widths = activeRoles.map((r) => ctx.measureText(r.toUpperCase()).width + paddingX * 2);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
    let sx = CANVAS_W / 2 - totalW / 2;
    activeRoles.forEach((r, i) => {
      const w = widths[i];
      roundRectPath(ctx, sx, ny, w, pillH, pillH / 2);
      ctx.fillStyle = i % 3 === 0 ? "#39B56E" : i % 3 === 1 ? "#FF4FB8" : "#FFD84D";
      ctx.fill();
      ctx.fillStyle = i % 3 === 2 ? "#081B16" : "#FFF7EC";
      ctx.textAlign = "center";
      ctx.fillText(r.toUpperCase(), sx + w / 2, ny + pillH / 2 + 1);
      sx += w + gap;
    });

    // divider
    ny += pillH + 30;
    ctx.strokeStyle = "rgba(255,216,77,0.22)";
    ctx.setLineDash([2, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(160, ny);
    ctx.lineTo(CANVAS_W - 160, ny);
    ctx.stroke();
    ctx.setLineDash([]);

    // title
    const titleTop = ny + 30;
    const titleMaxWidth = 720;
    const minTitleFontSize = 20;
    const maxTitleBlockHeight = 64;
    let titleFontSize = 30;
    let titleLines = [title];
    let titleLineHeight = 36;
    for (let size = titleFontSize; size >= minTitleFontSize; size -= 1) {
      ctx.font = `italic 700 ${size}px "Space Grotesk", sans-serif`;
      const wrapped = wrapText(ctx, title, titleMaxWidth);
      const lineHeight = Math.round(size * 1.16);
      const height = wrapped.length * lineHeight;
      const widestLine = wrapped.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0);
      if (widestLine <= titleMaxWidth && height <= maxTitleBlockHeight) {
        titleFontSize = size;
        titleLines = wrapped;
        titleLineHeight = lineHeight;
        break;
      }
      if (size === minTitleFontSize) {
        titleFontSize = size;
        titleLines = wrapped;
        titleLineHeight = lineHeight;
      }
    }
    const titleBottom = titleTop + titleLines.length * titleLineHeight;
    const fy = Math.min(1174, Math.max(1160, titleBottom + 16));
    ctx.fillStyle = "#F2E5C4";
    ctx.font = `italic 700 ${titleFontSize}px "Space Grotesk", sans-serif`;
    titleLines.forEach((line, i) => {
      ctx.fillText(line, CANVAS_W / 2, titleTop + i * titleLineHeight);
    });

    // footer
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(247,239,215,0.62)";
    ctx.textAlign = "left";
    ctx.fillText("GOA, INDIA", 140, fy);
    ctx.textAlign = "right";
    ctx.fillText("EST. 2026", CANVAS_W - 140, fy);
    ctx.textAlign = "center";

    // barcode
    let bx = CANVAS_W / 2 - 160;
    for (let i = 0; i < 42; i++) {
      const w = (i % 5 === 0) ? 4 : 2;
      ctx.fillStyle = i % 6 === 0 ? "rgba(255,79,184,0.62)" : i % 5 === 0 ? "rgba(255,216,77,0.62)" : "rgba(247,239,215,0.46)";
      ctx.fillRect(bx, fy + 16, w, 20);
      bx += w + 5;
    }

    ctx.restore(); // end card clip

    // holographic foil strip along bottom of card
    const stripH = 34;
    const stripY = 150 + 1070 - stripH;
    roundRectPath(ctx, 90, stripY, 900, stripH, 0);
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, 90, 150, 900, 1070, 40);
    ctx.clip();
    const holo = ctx.createLinearGradient(90, 0, 990, 0);
    ["#FF4FB8", "#FFD84D", "#39B56E", "#FFD84D", "#FF4FB8"].forEach((c, i, arr) =>
      holo.addColorStop(i / (arr.length - 1), c)
    );
    ctx.fillStyle = holo;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(90, stripY, 900, stripH);
    ctx.globalAlpha = 1;
    ctx.restore();

    // outer card stroke
    roundRectPath(ctx, 90, 150, 900, 1070, 40);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,216,77,0.7)";
    ctx.stroke();

    setPngUrl(canvas.toDataURL("image/png"));
  }, [pan, zoom, name, roles, title, photoLoaded, geometry, badgeId]);

  useEffect(() => {
    if (fontsReady) draw();
  }, [draw, fontsReady]);

  // ---- photo upload ----
  const handleFile = (file) => {
    if (!file) return;
    setPhotoError("");
    const isHeic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setPhotoLoaded(true);
      setPan({ x: 0, y: 0 });
      setZoom(1);
    };
    img.onerror = () => {
      setPhotoError(
        isHeic
          ? "This browser can't decode HEIC directly. Export it as JPG or PNG from your Photos app and try again."
          : "Couldn't read that image — try a JPG or PNG."
      );
    };
    img.src = url;
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  // ---- drag to pan on canvas ----
  const toCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const onPointerDown = (e) => {
    if (!photoLoaded) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    dragState.current = { startX: pt.x, startY: pt.y, panX: pan.x, panY: pan.y };
  };
  const onPointerMove = (e) => {
    if (!dragState.current) return;
    const pt = toCanvasPoint(e);
    const dx = pt.x - dragState.current.startX;
    const dy = pt.y - dragState.current.startY;
    const img = imgRef.current;
    if (!img) return;
    const { maxX, maxY } = geometry(img);
    setPan({
      x: clamp(dragState.current.panX + dx, -maxX, maxX),
      y: clamp(dragState.current.panY + dy, -maxY, maxY),
    });
  };
  const onPointerUp = () => {
    dragState.current = null;
  };
  const onWheel = (e) => {
    if (!photoLoaded) return;
    e.preventDefault();
    setZoom((z) => clamp(z + (e.deltaY < 0 ? 0.06 : -0.06), 1, 2.4));
  };

  // ---- tilt hover on the whole card wrapper ----
  const onCardMouseMove = (e) => {
    const el = cardWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (py - 0.5) * -10,
      ry: (px - 0.5) * 10,
      gx: px * 100,
      gy: py * 100,
    });
  };
  const onCardMouseLeave = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const toggleRole = (r) => {
    setRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : prev.length >= 3 ? prev : [...prev, r]
    );
  };

  const shuffleTitle = () => {
    let next = title;
    while (next === title) next = TITLES[Math.floor(Math.random() * TITLES.length)];
    setTitle(next);
  };

  const caption = () => {
    const roleText = roles.length ? roles.join(" · ") : "Builder";
    return `My FrameInGoa badge is live 🌴⚡\n${(name || "Anonymous Builder")} — ${roleText}\n"${title}"\n\n#FrameInGoa`;
  };

  const handleDownload = () => {
    if (!pngUrl) return;
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = "frameingoa-badge.png";
    a.click();
  };

  const handleShare = async () => {
    setShareState("busy");
    const text = caption();

    // 1) Best case on mobile: native share sheet with the actual file attached.
    if (pngUrl && navigator.share) {
      try {
        const res = await fetch(pngUrl);
        const blob = await res.blob();
        const file = new File([blob], "frameingoa-badge.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text });
          setShareState("shared");
          return;
        }
      } catch (e) {
        /* user cancelled or share failed — fall through */
      }
    }

    // 2) If a share service is configured, upload and share a link whose
    //    OG/Twitter meta tags render the real badge as the preview image.
    if (SHARE_API_BASE && pngUrl) {
      try {
        const res = await fetch(`${SHARE_API_BASE}/api/upload`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: pngUrl }),
        });
        if (res.ok) {
          const { id } = await res.json();
          const n = encodeURIComponent(name || "A builder");
          const t = encodeURIComponent(title);
          const pageUrl = `${SHARE_API_BASE}/badge/${id}?n=${n}&t=${t}`;
          const tweetText = `My FrameInGoa badge is live 🌴⚡\n\n#FrameInGoa`;
          window.open(
            `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(pageUrl)}`,
            "_blank"
          );
          setShareState("linked");
          return;
        }
      } catch (e) {
        /* upload failed — fall through to text-only */
      }
    }

    // 3) Fallback: text-only intent, user attaches the downloaded PNG themselves.
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank");
    setShareState("fallback");
  };

  return (
    <div
      style={{ fontFamily: '"Inter", sans-serif', background: UI_DARK, color: UI_CREAM }}
      className="min-h-screen w-full relative overflow-x-hidden"
    >
      {/* ambient background */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0" style={{
          backgroundImage:
            "linear-gradient(rgba(255,216,77,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,216,77,0.08) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }} />
        <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full opacity-18" style={{ background: "radial-gradient(circle, rgba(255,79,184,0.28), rgba(255,79,184,0))" }} />
        <div className="absolute -bottom-40 -left-40 w-[560px] h-[560px] rounded-full opacity-20" style={{ background: "radial-gradient(circle, rgba(57,181,110,0.26), rgba(57,181,110,0))" }} />
      </div>

      <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-6 sm:pb-8 relative">
        <div className="absolute left-3 top-8 sm:left-6 sm:top-10 hidden md:block">
          <div className="relative h-20 w-20 rotate-[-12deg]">
            <span className="absolute left-4 top-1 h-8 w-4 rounded-full rounded-br-none bg-[#39B56E] rotate-[-28deg]" />
            <span className="absolute left-9 top-4 h-8 w-4 rounded-full rounded-br-none bg-[#FFD84D] rotate-[24deg]" />
            <span className="absolute left-6 top-8 h-8 w-4 rounded-full rounded-br-none bg-[#FF4FB8] rotate-[96deg]" />
            <span className="absolute inset-0 rounded-full border border-[rgba(255,216,77,0.35)]" />
          </div>
        </div>
        <div className="absolute right-4 top-8 sm:right-6 sm:top-10 hidden md:flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] tracking-[0.32em] uppercase" style={{ borderColor: UI_LINE, color: UI_GOLD, background: "rgba(255,216,77,0.08)" }}>
          <span>28 — 31 OCT</span>
        </div>
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 sm:gap-5">
          <div className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] sm:text-xs uppercase tracking-[0.34em]" style={{ borderColor: "rgba(255,79,184,0.26)", color: UI_PINK, background: UI_PINK_SOFT, fontFamily: '"JetBrains Mono", monospace' }}>
            <Sparkles size={14} /> FrameInGoa
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] sm:text-xs uppercase tracking-[0.36em]" style={{ fontFamily: '"JetBrains Mono", monospace', color: UI_GOLD }}>
            <span className="rounded-full border px-3 py-1" style={{ borderColor: UI_LINE, background: "rgba(255,216,77,0.06)" }}>Hacker House</span>
            <span className="rounded-full border px-3 py-1" style={{ borderColor: UI_LINE, background: "rgba(255,79,184,0.08)", color: UI_PINK }}>Goa 2026</span>
            <span className="rounded-full border px-3 py-1" style={{ borderColor: UI_LINE, background: "rgba(57,181,110,0.08)", color: UI_GREEN }}>Goa, India</span>
          </div>
          <div className="inline-flex items-center rounded-full border px-4 py-1.5 text-[11px] sm:text-xs uppercase tracking-[0.34em]" style={{ borderColor: "rgba(255,216,77,0.24)", color: UI_GOLD, background: "rgba(255,216,77,0.06)", fontFamily: '"JetBrains Mono", monospace' }}>
            Official HH Goa 2026 Poster
          </div>
          <div className="w-full overflow-hidden rounded-[28px] border sm:rounded-[30px]" style={{ borderColor: "rgba(255,216,77,0.22)", background: "rgba(6,27,22,0.55)" }}>
            <img
              src="/hh-goa-2026.webp"
              alt="HH Goa 2026 poster"
              className="block h-auto w-full"
              loading="eager"
              decoding="async"
              style={{ aspectRatio: "1200 / 800", objectFit: "cover" }}
            />
          </div>
          <div className="max-w-2xl text-center">
            <h1 className="text-3xl sm:text-4xl font-black leading-[0.96] tracking-[-0.04em]" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
              Create your Goa Builder Badge.
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: "rgba(247,239,215,0.78)" }}>
              Upload your photo, add your builder identity, and get your HH Goa 2026 badge in seconds.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.3em]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
              <span className="rounded-full border px-3 py-1.5" style={{ borderColor: "rgba(255,216,77,0.24)", background: "rgba(255,216,77,0.08)", color: UI_GOLD }}>GOA, INDIA</span>
              <span className="rounded-full border px-3 py-1.5" style={{ borderColor: "rgba(255,79,184,0.24)", background: "rgba(255,79,184,0.08)", color: UI_PINK }}>28 — 31 OCT 2026</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-24 grid gap-6 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10 items-start">
        <section
          className="rounded-[30px] border p-4 sm:p-6"
          style={{ background: UI_PANEL, borderColor: "rgba(255,216,77,0.2)" }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.34em]" style={{ color: UI_GOLD, fontFamily: '"JetBrains Mono", monospace' }}>
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: UI_PINK, boxShadow: "0 0 0 4px rgba(255,79,184,0.12)" }} />
                Hacker House Goa 2026
              </div>
              <p className="mt-3 max-w-md text-sm sm:text-[15px] leading-relaxed" style={{ color: "rgba(247,239,215,0.74)" }}>
                Create your Goa Builder Badge.
                <br />
                Upload your photo, add your builder identity, and get your HH Goa 2026 badge in seconds.
              </p>
            </div>
            <div className="hidden sm:flex flex-col items-end gap-2 text-right">
              <div className="rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.28em]" style={{ borderColor: UI_LINE, background: "rgba(57,181,110,0.08)", color: UI_GREEN }}>
                Goa, India
              </div>
              <div className="rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.28em]" style={{ borderColor: UI_LINE, background: "rgba(255,79,184,0.08)", color: UI_PINK }}>
                28 — 31 Oct 2026
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-5">
            {/* upload */}
            <section
              className="rounded-[26px] border p-4 sm:p-5 transition-colors"
            style={{
                borderColor: isDragging ? UI_PINK : "rgba(255,216,77,0.16)",
                background: `linear-gradient(180deg, ${UI_PANEL_2}, rgba(6, 29, 24, 0.72))`,
            }}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.34em]" style={{ color: UI_GOLD, fontFamily: '"JetBrains Mono", monospace' }}>
                  1 · Your photo
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black tracking-[-0.03em]" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
                  DROP YOUR PHOTO
                </div>
              </div>
              {photoLoaded && (
                <span className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.28em]" style={{ color: UI_GREEN, borderColor: "rgba(57,181,110,0.3)", background: UI_GREEN_SOFT }}>
                  <Check size={14} /> PHOTO READY
                </span>
              )}
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 w-full rounded-[22px] border-2 border-dashed px-4 py-8 flex flex-col items-center gap-2 transition-transform hover:-translate-y-0.5"
              style={{ borderColor: isDragging ? UI_GOLD : "rgba(255,216,77,0.38)", background: "rgba(255,216,77,0.06)" }}
            >
              <Upload size={22} color={UI_GOLD} />
              <span className="text-sm font-semibold tracking-[0.24em] uppercase" style={{ color: UI_CREAM, fontFamily: '"JetBrains Mono", monospace' }}>
                Drop your photo
              </span>
              <span className="text-[11px] sm:text-xs uppercase tracking-[0.3em]" style={{ color: "rgba(247,239,215,0.62)", fontFamily: '"JetBrains Mono", monospace' }}>JPG · PNG · WEBP · HEIC</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {photoError && (
              <div className="mt-3 flex items-start gap-2 rounded-2xl p-3 text-xs" style={{ background: "rgba(255,79,184,0.12)", color: UI_PINK }}>
                <ImageOff size={16} className="shrink-0 mt-0.5" />
                {photoError}
              </div>
            )}
            {photoLoaded && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border px-3 py-2" style={{ borderColor: "rgba(255,216,77,0.16)", background: "rgba(255,216,77,0.05)" }}>
                <Move size={16} color={UI_GOLD} />
                <span className="text-xs uppercase tracking-[0.24em]" style={{ color: "rgba(247,239,215,0.68)", fontFamily: '"JetBrains Mono", monospace' }}>Drag to reframe</span>
                <span className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.24em]" style={{ borderColor: "rgba(57,181,110,0.28)", color: UI_GREEN }}>Live</span>
              </div>
            )}
            {photoLoaded && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border px-3 py-2" style={{ borderColor: "rgba(255,79,184,0.18)", background: "rgba(255,79,184,0.06)" }}>
                <ZoomIn size={16} color={UI_PINK} />
                <input
                  type="range" min="1" max="2.4" step="0.01" value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-[#FF4FB8]"
                />
              </div>
            )}
          </section>

          {/* details */}
          <section className="rounded-[26px] border p-4 sm:p-5" style={{ borderColor: "rgba(255,216,77,0.16)", background: "rgba(8,35,29,0.9)" }}>
            <div className="text-[11px] uppercase tracking-[0.34em]" style={{ color: UI_GOLD, fontFamily: '"JetBrains Mono", monospace' }}>2 · Your details</div>
            <div className="mt-2 text-2xl sm:text-3xl font-black tracking-[-0.03em]" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>Choose your identity</div>

            <label className="block mt-4 text-[11px] uppercase tracking-[0.32em]" style={{ color: "rgba(247,239,215,0.6)", fontFamily: '"JetBrains Mono", monospace' }}>Name</label>
            <input
              value={name}
              maxLength={26}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your festival badge name"
              className="mt-1 w-full rounded-[20px] border px-4 py-3 text-base outline-none transition-all"
              style={{ borderColor: "rgba(255,216,77,0.22)", color: UI_CREAM, background: "rgba(255,255,255,0.03)" }}
              onFocus={(e) => (e.target.style.borderColor = UI_PINK)}
              onBlur={(e) => (e.target.style.borderColor = "rgba(255,216,77,0.22)")}
            />

            <label className="block mt-4 text-[11px] uppercase tracking-[0.32em]" style={{ color: "rgba(247,239,215,0.6)", fontFamily: '"JetBrains Mono", monospace' }}>
              Stack / role <span className="opacity-50">(up to 3)</span>
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((r) => {
                const active = roles.includes(r);
                return (
                  <button
                    key={r}
                    onClick={() => toggleRole(r)}
                    className="rounded-full border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.18em] transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: active ? (r === "Design" || r === "Product" ? UI_PINK : UI_GOLD) : "rgba(255,216,77,0.18)",
                      background: active
                        ? `linear-gradient(135deg, ${r === "Design" || r === "Product" ? UI_PINK : UI_GOLD}, ${r === "Design" || r === "Product" ? UI_GOLD : UI_GREEN})`
                        : "rgba(255,255,255,0.02)",
                      color: active ? "#041411" : "rgba(247,239,215,0.82)",
                      boxShadow: active ? "0 10px 30px rgba(255,79,184,0.16)" : "none",
                    }}
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <label className="text-[11px] uppercase tracking-[0.32em]" style={{ color: "rgba(247,239,215,0.6)", fontFamily: '"JetBrains Mono", monospace' }}>Builder title</label>
              <button onClick={shuffleTitle} className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] uppercase tracking-[0.22em] transition-transform hover:-translate-y-0.5" style={{ borderColor: UI_PINK, color: UI_PINK, background: "rgba(255,79,184,0.08)" }}>
                <Shuffle size={12} /> shuffle vibe
              </button>
            </div>
            <div className="mt-3 rounded-[20px] border px-4 py-3 text-sm italic" style={{ background: "linear-gradient(135deg, rgba(255,79,184,0.1), rgba(57,181,110,0.08))", borderColor: "rgba(255,216,77,0.16)", color: UI_CREAM, fontFamily: '"Space Grotesk", sans-serif' }}>
              "{title}"
            </div>
          </section>
          </div>
        </section>

        {/* ---------------- RIGHT: live preview ---------------- */}
        <div className="flex flex-col items-center gap-4 lg:sticky lg:top-8">
          <div className="flex w-full max-w-[420px] items-center justify-between px-1 text-[11px] uppercase tracking-[0.34em]" style={{ fontFamily: '"JetBrains Mono", monospace', color: UI_GOLD }}>
            <span>Live badge</span>
            <span>HH Goa 2026</span>
          </div>
          <div
            ref={cardWrapRef}
            onMouseMove={onCardMouseMove}
            onMouseLeave={onCardMouseLeave}
            className="relative w-full max-w-[420px] rounded-[34px] border p-3 sm:p-4"
            style={{
              background: "linear-gradient(180deg, rgba(9,37,30,0.92), rgba(5,24,20,0.96))",
              borderColor: "rgba(255,216,77,0.2)",
              transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }}
          >
            <div className="absolute inset-0 rounded-[34px] pointer-events-none" style={{ boxShadow: "0 18px 48px rgba(0,0,0,0.24), inset 0 0 0 1px rgba(255,216,77,0.08)" }} />
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full h-auto rounded-[26px] select-none"
              style={{ touchAction: "none", cursor: photoLoaded ? "grab" : "default", display: "block" }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
              onWheel={onWheel}
            />
            {/* glare sweep */}
            <div
              className="pointer-events-none absolute inset-3 rounded-[26px] opacity-0 hover:opacity-100 transition-opacity duration-200"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.12), transparent 42%)`,
              }}
            />
          </div>
          <p className="max-w-[420px] text-center text-xs sm:text-[13px] leading-relaxed" style={{ color: "rgba(247,239,215,0.62)" }}>
            The live canvas below is the final badge. Drag to reframe, scroll or use the slider to zoom, then download or share.
          </p>
        </div>

        {/* actions */}
        <section className="rounded-[28px] border p-4 sm:p-5 lg:col-span-2" style={{ borderColor: "rgba(255,216,77,0.18)", background: "linear-gradient(135deg, rgba(255,79,184,0.09), rgba(57,181,110,0.08))" }}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-[0.34em]" style={{ color: UI_GOLD, fontFamily: '"JetBrains Mono", monospace' }}>3 · Download & share</div>
              <div className="mt-2 text-2xl sm:text-3xl font-black tracking-[-0.03em]" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>Take the badge home</div>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] uppercase tracking-[0.24em]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
              <span className="rounded-full border px-3 py-1.5" style={{ borderColor: "rgba(255,79,184,0.24)", color: UI_PINK, background: "rgba(255,79,184,0.08)" }}>Poster energy</span>
              <span className="rounded-full border px-3 py-1.5" style={{ borderColor: "rgba(57,181,110,0.24)", color: UI_GREEN, background: "rgba(57,181,110,0.08)" }}>Fast canvas</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleDownload}
              disabled={!pngUrl}
              className="flex-1 flex items-center justify-center gap-2 rounded-[18px] py-3.5 text-sm font-black uppercase tracking-[0.18em] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
              style={{ background: `linear-gradient(135deg, ${UI_GOLD}, #fff089)`, color: "#091612" }}
            >
              <Download size={18} /> Download PNG
            </button>
            <button
              onClick={handleShare}
              disabled={!pngUrl}
              className="flex-1 flex items-center justify-center gap-2 rounded-[18px] border py-3.5 text-sm font-black uppercase tracking-[0.18em] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
              style={{ background: `linear-gradient(135deg, ${UI_PINK}, ${UI_GREEN})`, color: "#05140f", borderColor: "rgba(255,255,255,0.18)" }}
            >
              <XLogo /> Share to X
            </button>
          </div>
          {shareState === "fallback" && (
            <p className="mt-3 text-xs leading-relaxed" style={{ color: "rgba(247,239,215,0.72)" }}>
              Opened X with your caption ready. This browser can’t attach the image automatically, so download the PNG and add it to the post.
            </p>
          )}
          {shareState === "linked" && (
            <p className="mt-3 text-xs" style={{ color: UI_GREEN }}>
              Opened X with a link to your badge — the preview will show the real graphic.
            </p>
          )}
          {shareState === "shared" && (
            <p className="mt-3 text-xs" style={{ color: UI_GREEN }}>Shared — check your X composer.</p>
          )}
        </section>
      </main>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-10 text-[11px] uppercase tracking-[0.24em]" style={{ color: "rgba(247,239,215,0.42)" }}>
        Hacker House Goa 2026 · Goa, India · 28 — 31 Oct 2026
      </footer>
    </div>
  );
}

function XLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.24 2H21l-6.6 7.54L22.2 22h-6.16l-4.83-6.32L5.6 22H2.83l7.06-8.07L1.8 2h6.32l4.37 5.78L18.24 2Zm-1.08 18h1.71L7.9 3.9H6.06L17.16 20Z" />
    </svg>
  );
}
