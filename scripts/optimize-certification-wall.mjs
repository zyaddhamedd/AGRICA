// Certification Wall asset pipeline.
// Run from the repository root (macOS — uses PDFKit through JXA for faithful rasterisation):
//   node scripts/optimize-certification-wall.mjs
//
// 1. Copies each official PDF (byte-for-byte) to public/certificates/originals/.
// 2. Rasterises page 1 of each PDF at 3400px long edge (lossless PNG master in .tmp/).
// 3. Emits AVIF + WebP derivatives — resize only; no crop, no retouching, aspect preserved.
//    • wall previews: 480w / 960w (gallery frames)
//    • viewer:        1600w / 2400w (loaded only when the certificate viewer opens)
//
// ISO 22000: "AGRICA - ISO22000.pdf" and "AGRICA - ISO22000 (1).pdf" are byte-identical
// (same SHA-256), as are the two ISO 9001 files. Each certificate is published once.
import sharp from "sharp";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const certificates = [
  { id: "iso-9001", pdf: "Agrica Company ISO 9001-2015.pdf", duplicates: ["Agrica Company ISO 9001-2015 (1).pdf"] },
  { id: "iso-14001", pdf: "Agrica Company ISO 14001 - 2015.pdf", duplicates: [] },
  { id: "iso-45001", pdf: "Agrica Company ISO 45001- 2018 .pdf", duplicates: [] },
  { id: "iso-22000", pdf: "AGRICA - ISO22000.pdf", duplicates: ["AGRICA - ISO22000 (1).pdf"] },
];

const sha = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");
const masters = path.join(root, ".tmp/certification-masters");
const originals = path.join(root, "public/certificates/originals");
const wall = path.join(root, "public/certificates/wall");
await Promise.all([mkdir(masters, { recursive: true }), mkdir(originals, { recursive: true }), mkdir(wall, { recursive: true })]);

const manifest = [];
for (const cert of certificates) {
  const source = path.join(root, cert.pdf);
  const digest = await sha(source);
  for (const dup of cert.duplicates) {
    const dupDigest = await sha(path.join(root, dup)).catch(() => null);
    if (dupDigest && dupDigest !== digest) throw new Error(`${dup} differs from ${cert.pdf} — not a duplicate`);
    if (dupDigest) console.log(`✓ ${dup} is byte-identical to ${cert.pdf} — published once`);
  }

  await copyFile(source, path.join(originals, `agrica-${cert.id}.pdf`));
  const master = path.join(masters, `${cert.id}.png`);
  execFileSync("osascript", ["-l", "JavaScript", path.join(root, "scripts/render-certificate-pdf.js"), source, master, "3400"], { stdio: "inherit" });

  const meta = await sharp(master).metadata();
  for (const width of [480, 960, 1600, 2400]) {
    const pipeline = sharp(master).resize({ width, withoutEnlargement: true, kernel: "lanczos3" });
    await pipeline.clone().avif({ quality: width <= 960 ? 62 : 58, effort: 6, chromaSubsampling: "4:4:4" }).toFile(path.join(wall, `${cert.id}-${width}.avif`));
    await pipeline.clone().webp({ quality: width <= 960 ? 84 : 82, effort: 6, smartSubsample: true }).toFile(path.join(wall, `${cert.id}-${width}.webp`));
  }
  manifest.push({ id: cert.id, sha256: digest, master: `${meta.width}x${meta.height}` });
}
console.table(manifest);
