#!/usr/bin/osascript -l JavaScript
// Renders page 1 of an official certificate PDF to a lossless PNG master using macOS PDFKit.
// The page is rasterised exactly as authored (MediaBox, no crop, no colour edits).
// Usage: osascript -l JavaScript scripts/render-certificate-pdf.js <in.pdf> <out.png> <longEdgePx>
ObjC.import("AppKit");
ObjC.import("Quartz");

function run(argv) {
  const [input, output, longEdgeArg] = argv;
  const longEdge = Number(longEdgeArg);
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(input));
  if (!doc || doc.isNil()) throw new Error(`Cannot open ${input}`);
  const page = doc.pageAtIndex(0);
  const box = page.boundsForBox($.kPDFDisplayBoxMediaBox);
  const rotated = page.rotation % 180 !== 0;
  const pageW = rotated ? box.size.height : box.size.width;
  const pageH = rotated ? box.size.width : box.size.height;
  const scale = longEdge / Math.max(pageW, pageH);
  const w = Math.round(pageW * scale);
  const h = Math.round(pageH * scale);

  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, w, h, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0,
  );
  const gctx = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext(gctx);
  const cg = gctx.CGContext;
  $.CGContextSetInterpolationQuality(cg, $.kCGInterpolationHigh);
  $.CGContextSetRGBFillColor(cg, 1, 1, 1, 1);
  $.CGContextFillRect(cg, $.CGRectMake(0, 0, w, h));
  $.CGContextScaleCTM(cg, scale, scale);
  page.drawWithBoxToContext($.kPDFDisplayBoxMediaBox, cg);
  gctx.flushGraphics;
  $.NSGraphicsContext.restoreGraphicsState;

  const data = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
  data.writeToFileAtomically(output, true);
  return `pages=${doc.pageCount} box=${pageW}x${pageH}pt rotation=${page.rotation} -> ${w}x${h}`;
}
