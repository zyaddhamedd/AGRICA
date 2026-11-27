"use client";

import React from "react";
import { certificationImage, type CertificationAsset } from "@/data/certifications";

/** Wall-preview `sizes`: art width inside the mat is ≈200–240 CSS px at every breakpoint. */
export const WALL_SIZES = "(max-width: 639px) 240px, 210px";

/**
 * The original certificate artwork as a responsive AVIF/WebP picture.
 * Intrinsic width/height are always set so layout space is reserved before decode.
 * `object-fit: contain` (in CSS) guarantees the artwork is never cropped or distorted.
 */
export function CertificatePicture({
  cert,
  alt,
  variant,
  sizes,
  className,
  onLoad,
  imgRef,
}: {
  readonly cert: CertificationAsset;
  readonly alt: string;
  readonly variant: "wall" | "viewer";
  readonly sizes: string;
  readonly className?: string;
  readonly onLoad?: () => void;
  readonly imgRef?: React.Ref<HTMLImageElement>;
}): React.JSX.Element {
  const widths = variant === "wall" ? ([480, 960] as const) : ([1600, 2400] as const);
  const srcSet = (format: "avif" | "webp") =>
    widths.map((w) => `${certificationImage(cert.id, w, format)} ${w}w`).join(", ");
  const height = Math.round((widths[0] * cert.height) / cert.width);

  return (
    <picture>
      <source type="image/avif" srcSet={srcSet("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet("webp")} sizes={sizes} />
      <img
        ref={imgRef}
        className={className}
        src={certificationImage(cert.id, widths[0], "webp")}
        width={widths[0]}
        height={height}
        alt={alt}
        decoding="async"
        loading="eager"
        draggable={false}
        onLoad={onLoad}
      />
    </picture>
  );
}
