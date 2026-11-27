import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createBrowserSession } from "./cdp-client.mjs";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3127";
const OUT_DIR = process.env.QA_OUTPUT_DIR ?? path.resolve(".tmp/certifications-qa");
fs.mkdirSync(OUT_DIR, { recursive: true });

const s = await createBrowserSession({ baseUrl: BASE_URL, port: 9478 });

async function screenshot(name, fullPage = false) {
  const { data } = await s.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: fullPage,
  });
  const file = path.join(OUT_DIR, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(data, "base64"));
  return file;
}

async function key(k, code = k) {
  await s.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code });
  await s.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code });
  await new Promise((r) => setTimeout(r, 140));
}

try {
  // 1. Desktop 1440×900 — wall, 4 columns, images, CLS, no overflow
  await s.setViewport(1440, 900, false);
  await s.navigate("/en/certifications");
  await s.waitFor(`document.querySelectorAll('[data-certificate]').length === 4`, "Expected 4 certificates");
  // Wait for entrance animation + images to finish decoding
  await new Promise((r) => setTimeout(r, 1500));

  const desktop = await s.evaluate(`(async () => {
    const imgs = [...document.querySelectorAll('[data-certificate] img')];
    await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
    const pieces = [...document.querySelectorAll('[data-certificate]')];
    const rects = pieces.map((el) => el.getBoundingClientRect());
    const topSpread = Math.max(...rects.map((r) => r.top)) - Math.min(...rects.map((r) => r.top));
    const h1 = document.querySelector('h1')?.textContent?.trim();
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    const alternates = [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.getAttribute('hreflang'));
    return {
      count: pieces.length,
      ids: pieces.map((el) => el.getAttribute('data-certificate')),
      topSpread,
      allLoaded: imgs.every((img) => img.complete && img.naturalWidth > 0 && /-(480|960)\.(avif|webp)$/.test(img.currentSrc)),
      aspectDiffs: imgs.map((img) => {
        const r = img.getBoundingClientRect();
        return Math.abs((r.width / r.height) - (img.naturalWidth / img.naturalHeight));
      }),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      h1,
      canonical,
      alternates,
      plaqueScopes: [...document.querySelectorAll('[data-scope]')].map((el) => ({
        scope: el.getAttribute('data-scope'),
        text: el.textContent?.trim(),
      })),
    };
  })()`);

  assert.equal(desktop.count, 4);
  assert.deepEqual(desktop.ids, ["iso-9001", "iso-14001", "iso-45001", "iso-22000"]);
  assert.ok(desktop.topSpread < 2, `Desktop frames should align in one row, topSpread=${desktop.topSpread}`);
  assert.equal(desktop.allLoaded, true, "All 4 certificate preview images must load");
  assert.ok(desktop.aspectDiffs.every((d) => d < 0.02), `Aspect distortion detected: ${desktop.aspectDiffs}`);
  assert.equal(desktop.overflow, false, "Desktop must not overflow horizontally");
  assert.equal(desktop.h1, "Trust, framed.");
  assert.equal(desktop.canonical, "https://www.agriculturecairo.com/en/certifications");
  assert.ok(desktop.alternates.includes("ar") && desktop.alternates.includes("x-default"));
  assert.equal(desktop.plaqueScopes.filter((p) => p.scope === "corporate").length, 3);
  assert.equal(desktop.plaqueScopes.filter((p) => p.scope === "herbs").length, 1);

  await screenshot("desktop-en-wall");
  await screenshot("desktop-en-full", true);

  // 2. Viewer interaction: scroll down, open ISO 22000, inspect hi-res, zoom, keyboard nav, Escape, scroll & focus restore
  await s.evaluate(`window.scrollTo({ top: 120, behavior: 'instant' })`);
  await new Promise((r) => setTimeout(r, 120));
  const scrollBefore = await s.evaluate(`window.scrollY`);

  await s.click(`[data-certificate="iso-22000"] button`);
  await s.waitFor(`document.querySelector('dialog')?.open === true`, "Viewer dialog should open");
  await s.waitFor(`(() => {
    const imgs = [...document.querySelectorAll('dialog img')];
    return imgs.some((img) => img.complete && img.naturalWidth > 0 && /-(1600|2400)\.(avif|webp)$/.test(img.currentSrc));
  })()`, "High-resolution viewer image should load");
  await new Promise((r) => setTimeout(r, 380));

  const viewerState = await s.evaluate(`(() => {
    const d = document.querySelector('dialog');
    const pdf = d.querySelector('a[type="application/pdf"]')?.getAttribute('href');
    const title = d.querySelector('#certificate-viewer-title')?.textContent?.trim();
    const zoom = d.querySelector('output')?.textContent?.trim();
    const focusedTag = document.activeElement?.tagName;
    const hiResSrcs = [...d.querySelectorAll('img')].map((i) => i.currentSrc);
    return { open: d.open, pdf, title, zoom, focusedTag, hiResSrcs };
  })()`);

  assert.equal(viewerState.open, true);
  assert.equal(viewerState.pdf, "/certificates/originals/agrica-iso-22000.pdf");
  assert.equal(viewerState.zoom, "100%");
  assert.equal(viewerState.focusedTag, "BUTTON");
  assert.ok(viewerState.hiResSrcs.some((src) => /-(1600|2400)\.(avif|webp)$/.test(src)), `Expected hi-res 1600w/2400w src, got ${viewerState.hiResSrcs}`);

  // Verify all 4 original PDFs return 200 application/pdf
  for (const id of ["iso-9001", "iso-14001", "iso-45001", "iso-22000"]) {
    const res = await fetch(`${BASE_URL}/certificates/originals/agrica-${id}.pdf`, { method: "HEAD" });
    assert.equal(res.status, 200, `PDF ${id} status`);
    assert.ok(res.headers.get("content-type")?.includes("application/pdf"), `PDF ${id} content-type`);
  }

  await screenshot("desktop-en-viewer");

  // Zoom in (+), verify 150%, then reset (0) -> 100%, then ArrowLeft -> ISO 45001
  await key("+", "Equal");
  assert.equal(await s.evaluate(`document.querySelector('dialog output')?.textContent?.trim()`), "150%");
  await key("0", "Digit0");
  assert.equal(await s.evaluate(`document.querySelector('dialog output')?.textContent?.trim()`), "100%");
  await key("ArrowLeft", "ArrowLeft");
  await s.waitFor(`document.querySelector('#certificate-viewer-title')?.textContent?.includes('45001')`, "ArrowLeft should navigate to ISO 45001");

  // Escape closes, restores focus to trigger & preserves scroll
  await key("Escape", "Escape");
  await s.waitFor(`document.querySelector('dialog') === null`, "Escape should close viewer");
  await new Promise((r) => setTimeout(r, 150));

  const afterClose = await s.evaluate(`({
    scrollY: window.scrollY,
    focusedCert: document.activeElement?.closest('[data-certificate]')?.getAttribute('data-certificate'),
  })`);
  assert.ok(Math.abs(afterClose.scrollY - scrollBefore) <= 2, `Scroll jump on close: before=${scrollBefore} after=${afterClose.scrollY}`);
  assert.equal(afterClose.focusedCert, "iso-22000", "Focus should return to the originating certificate button");

  // 3. Global navigation menu check (desktop)
  await s.click(".global-navbar-menu-btn");
  await s.waitFor(`document.querySelector('.global-menu-root.is-open') !== null`, "Global menu should open");
  const menuLink = await s.evaluate(`(() => {
    const a = [...document.querySelectorAll('.menu-nav-link')].find((el) => el.getAttribute('href')?.endsWith('/certifications'));
    return a ? { href: a.getAttribute('href'), text: a.textContent?.trim() } : null;
  })()`);
  assert.ok(menuLink && menuLink.href === "/en/certifications", `Expected /en/certifications in GlobalMenu, got ${JSON.stringify(menuLink)}`);
  await key("Escape", "Escape");

  // 4. Tablet 834×1112 — 2×2 grid, no overflow
  await s.setViewport(834, 1112, false);
  await new Promise((r) => setTimeout(r, 250));
  const tablet = await s.evaluate(`(() => {
    const rects = [...document.querySelectorAll('[data-certificate]')].map((el) => el.getBoundingClientRect());
    return {
      row1Aligned: Math.abs(rects[0].top - rects[1].top) < 2,
      row2Aligned: Math.abs(rects[2].top - rects[3].top) < 2,
      twoRows: rects[2].top > rects[0].bottom + 20,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  })()`);
  assert.equal(tablet.row1Aligned, true, "Tablet row 1 aligned");
  assert.equal(tablet.row2Aligned, true, "Tablet row 2 aligned");
  assert.equal(tablet.twoRows, true, "Tablet should be 2x2");
  assert.equal(tablet.overflow, false, "Tablet must not overflow");
  await screenshot("tablet-en-wall");

  // 5. Mobile 390×844 — single column, no overflow, mobile menu works
  await s.setViewport(390, 844, true);
  await s.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await new Promise((r) => setTimeout(r, 250));
  const mobile = await s.evaluate(`(() => {
    const rects = [...document.querySelectorAll('[data-certificate]')].map((el) => el.getBoundingClientRect());
    const stacked = rects.every((r, i) => i === 0 || r.top > rects[i - 1].bottom + 20);
    const inBounds = rects.every((r) => r.left >= -1 && r.right <= window.innerWidth + 1);
    return { stacked, inBounds, overflow: document.documentElement.scrollWidth > window.innerWidth };
  })()`);
  assert.equal(mobile.stacked, true, "Mobile frames should stack individually");
  assert.equal(mobile.inBounds, true, "Mobile frames must stay inside viewport");
  assert.equal(mobile.overflow, false, "Mobile must not overflow");
  await screenshot("mobile-en-wall");
  await screenshot("mobile-en-full", true);

  // 6. All 5 locales + Arabic RTL visual check + reduced motion
  await s.setViewport(1440, 900, false);
  await s.setEmulatedMedia([{ name: "prefers-reduced-motion", value: "reduce" }]);
  for (const locale of ["ar", "de", "fr", "ru"]) {
    await s.navigate(`/${locale}/certifications`);
    await s.waitFor(`document.documentElement.lang === ${JSON.stringify(locale)} && document.querySelectorAll('[data-certificate]').length === 4`, `Locale ${locale} failed`);
    await new Promise((r) => setTimeout(r, 350));
    const info = await s.evaluate(`({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      h1: document.querySelector('h1')?.textContent?.trim(),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    })`);
    assert.equal(info.dir, locale === "ar" ? "rtl" : "ltr");
    assert.equal(info.overflow, false, `${locale} overflow`);
    assert.equal(info.canonical, `https://www.agriculturecairo.com/${locale}/certifications`);
    if (locale === "ar") await screenshot("desktop-ar-wall");
  }

  const errors = s.getErrors();
  assert.deepEqual(errors, [], `Console/runtime errors: ${errors.join("; ")}`);
  console.log("✓ Certifications Wall browser QA passed (desktop 4-up, tablet 2×2, mobile 1-up, viewer, PDFs, 5 locales + RTL, reduced-motion, 0 errors)");
} finally {
  await s.close();
}
