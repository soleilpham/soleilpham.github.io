/** Client-side photo prep for the blog maker. */

export const MAX_GIF_MB = 15;
const MAX_EDGE = 2000;

const isHeicFile = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]/.test(f.type);
const isGifFile = (f: File) => f.type === "image/gif" || /\.gif$/i.test(f.name);

/**
 * Photos → JPEG, at most 2000px on the long edge. iPhone HEIC/HEIF photos are converted first.
 * Re-drawing through a canvas also strips EXIF metadata, including GPS location.
 * GIFs are uploaded unchanged so they keep animating.
 */
export async function preparePhoto(file: File): Promise<{ blob: Blob; ext: string }> {
  if (isGifFile(file)) {
    if (file.size > MAX_GIF_MB * 1024 * 1024) {
      throw new Error(`${file.name} is ${(file.size / 1048576).toFixed(0)} MB. GIFs must be under ${MAX_GIF_MB} MB. Longer clips work better on YouTube.`);
    }
    return { blob: file, ext: "gif" };
  }
  let source: Blob = file;
  if (isHeicFile(file)) {
    try {
      const { heicTo } = await import("heic-to"); // large decoder, only loaded when needed
      source = await heicTo({ blob: file, type: "image/jpeg", quality: 0.95 });
    } catch {
      throw new Error(`${file.name}: couldn't convert this HEIC photo. Try exporting it as JPEG.`);
    }
  } else if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) {
    throw new Error(`${file.name}: use a JPG, PNG, WebP, HEIC or GIF image.`);
  }
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(source, { imageOrientation: "from-image" }); }
  catch { throw new Error(`${file.name}: this image couldn't be read.`); }
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // transparent PNGs → white, not black
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error(`${file.name}: couldn't process this image.`);
  return { blob, ext: "jpg" };
}

/**
 * Title → URL slug: lowercase, accents removed (đ → d), apostrophes dropped,
 * every other non-letter/number becomes "-", no repeated/leading/trailing dashes.
 * "Soleil's Trip to Đà Lạt!" → "soleils-trip-to-da-lat"
 */
export function slugify(s: string, max = 80) {
  return s.replace(/[đĐ]/g, "d").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/['’‘`]/g, "").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, max).replace(/-+$/, "");
}
