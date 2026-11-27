"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CERTIFICATIONS, type CertificationsCopy } from "@/data/certifications";
import { CertificatePicture, WALL_SIZES } from "./CertificatePicture";
import styles from "./CertificationViewer.module.css";

const ZOOM_LEVELS = [1, 1.5, 2, 3] as const;

interface Props {
  readonly copy: CertificationsCopy;
  readonly index: number;
  readonly onNavigate: (index: number) => void;
  readonly onClose: () => void;
}

/**
 * Full-resolution certificate viewer built on the native modal <dialog>:
 * top-layer rendering, inert background and Escape handling come from the platform.
 * The page scroll position is captured on open and restored exactly on close.
 */
export function CertificationViewer({ copy, index, onNavigate, onClose }: Props): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const hiResRef = useRef<HTMLImageElement>(null);
  const focal = useRef<{ fx: number; fy: number } | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const cert = CERTIFICATIONS[index];
  const aspect = cert.width / cert.height;
  const total = CERTIFICATIONS.length;
  const label = `${cert.standard} — ${copy.titles[cert.id]}`;

  const [zoom, setZoom] = useState<number>(1);
  const [fitWidth, setFitWidth] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  // ── Open / close lifecycle: modal, scroll lock without layout shift, exact scroll restore.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const html = document.documentElement;
    const body = document.body;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const scrollbar = window.innerWidth - html.clientWidth;
    const previous = { overflow: html.style.overflow, paddingRight: body.style.paddingRight };

    html.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });

    return () => {
      if (dialog.open) dialog.close();
      html.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
        window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
      }
    };
  }, []);

  // ── Fit measurement (before paint, so the certificate never jumps in size).
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const style = getComputedStyle(stage);
      const width = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      setFitWidth(Math.max(120, Math.floor(Math.min(width, height * aspect))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [aspect]);

  // ── Keep the chosen focal point under the cursor/centre when zoom changes.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const point = focal.current;
    if (!stage || !point) return;
    stage.scrollLeft = point.fx * stage.scrollWidth - stage.clientWidth / 2;
    stage.scrollTop = point.fy * stage.scrollHeight - stage.clientHeight / 2;
    focal.current = null;
  }, [zoom, fitWidth]);

  // Cached hi-res images may complete before React attaches onLoad.
  useEffect(() => {
    if (hiResRef.current?.complete && hiResRef.current.naturalWidth > 0) setLoadedId(cert.id);
  }, [cert.id]);

  const applyZoom = useCallback((next: number, fx?: number, fy?: number) => {
    const stage = stageRef.current;
    if (stage) {
      focal.current = {
        fx: fx ?? (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth,
        fy: fy ?? (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight,
      };
    }
    setZoom(next);
  }, []);

  const step = useCallback(
    (direction: 1 | -1) => {
      const position = ZOOM_LEVELS.findIndex((level) => level >= zoom - 0.001);
      const next = ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, Math.max(0, position + direction))];
      if (next !== zoom) applyZoom(next);
    },
    [zoom, applyZoom],
  );

  const go = useCallback(
    (direction: 1 | -1) => {
      setZoom(1);
      onNavigate((index + direction + total) % total);
    },
    [index, total, onNavigate],
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = document.documentElement.dir === "rtl";
    if (event.key === "Escape") { event.preventDefault(); onClose(); }
    else if (event.key === "+" || event.key === "=") { event.preventDefault(); step(1); }
    else if (event.key === "-" || event.key === "_") { event.preventDefault(); step(-1); }
    else if (event.key === "0") { event.preventDefault(); applyZoom(1); }
    else if (zoom === 1 && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
      event.preventDefault();
      go(((event.key === "ArrowRight") !== rtl ? 1 : -1) as 1 | -1);
    }
  };

  // ── Pointer: click toggles zoom at the clicked point; mouse drag pans when zoomed.
  const onImageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    const stage = stageRef.current;
    if (!stage) return;
    if (zoom > 1) { applyZoom(1); return; }
    const rect = stage.getBoundingClientRect();
    applyZoom(2, (stage.scrollLeft + event.clientX - rect.left) / stage.scrollWidth, (stage.scrollTop + event.clientY - rect.top) / stage.scrollHeight);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || zoom === 1 || event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop, moved: false };
    stage.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    const state = drag.current;
    if (!stage || !state) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) state.moved = true;
    stage.scrollLeft = state.left - dx;
    stage.scrollTop = state.top - dy;
  };
  const onPointerUp = () => {
    suppressClick.current = drag.current?.moved ?? false;
    drag.current = null;
  };

  const boxWidth = fitWidth * zoom;
  const boxHeight = boxWidth / aspect;
  const counter = `${index + 1} ${copy.viewer.of} ${total}`;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="certificate-viewer-title"
      aria-describedby="certificate-viewer-meta"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={onKeyDown}
    >
      <div className={styles.shell}>
        <div className={styles.bar}>
          <div className={styles.heading}>
            <h2 id="certificate-viewer-title" className={styles.title}>
              <span dir="ltr" className={styles.standard}>{cert.standard}</span>
              <span className={styles.name}>{copy.titles[cert.id]}</span>
            </h2>
            <p id="certificate-viewer-meta" className={styles.meta}>
              <span>{copy.scopes[cert.scope]}</span>
              <span aria-hidden="true">·</span>
              <span>{copy.viewer.issuedBy} {cert.issuer}</span>
              <span aria-hidden="true" className={styles.metaWide}>·</span>
              <span className={styles.metaWide}>{copy.viewer.reference} <bdi>{cert.reference}</bdi></span>
            </p>
          </div>

          <div className={styles.controls}>
            <div className={styles.zoom} role="group" aria-label={`${copy.viewer.zoomOut} / ${copy.viewer.zoomIn}`}>
              <button type="button" className={styles.iconButton} onClick={() => step(-1)} disabled={zoom <= 1} aria-label={copy.viewer.zoomOut} title={copy.viewer.zoomOut}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg>
              </button>
              <button type="button" className={styles.zoomValue} onClick={() => applyZoom(1)} aria-label={copy.viewer.fit} title={copy.viewer.fit}>
                <output aria-live="polite" dir="ltr">{Math.round(zoom * 100)}%</output>
              </button>
              <button type="button" className={styles.iconButton} onClick={() => step(1)} disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]} aria-label={copy.viewer.zoomIn} title={copy.viewer.zoomIn}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10" /></svg>
              </button>
            </div>
            <a className={styles.pdf} href={cert.pdf} target="_blank" rel="noopener" type="application/pdf">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 3h6v6M17 3l-8 8M14 12v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" /></svg>
              <span className={styles.pdfLabel}>{copy.viewer.originalPdf}</span>
            </a>
            <button ref={closeRef} type="button" className={`${styles.iconButton} ${styles.close}`} onClick={onClose} aria-label={copy.viewer.close} title={copy.viewer.close}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>
          </div>
        </div>

        <div
          ref={stageRef}
          className={styles.stage}
          data-zoomed={zoom > 1 ? "true" : "false"}
          dir="ltr"
          onClick={(event) => { if (event.target === event.currentTarget && zoom === 1) onClose(); }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {fitWidth > 0 ? (
            <div
              key={cert.id}
              className={styles.sheet}
              data-loaded={loadedId === cert.id ? "true" : "false"}
              style={{ width: boxWidth, height: boxHeight }}
              onClick={onImageClick}
            >
              {/* Already-cached wall preview sits underneath: never a blank frame while hi-res decodes. */}
              <CertificatePicture cert={cert} alt="" variant="wall" sizes={WALL_SIZES} className={styles.preview} />
              <CertificatePicture
                cert={cert}
                alt={label}
                variant="viewer"
                sizes={`${Math.ceil(boxWidth)}px`}
                className={styles.full}
                imgRef={hiResRef}
                onLoad={() => setLoadedId(cert.id)}
              />
            </div>
          ) : null}
        </div>

        <div className={styles.footer}>
          <button type="button" className={`${styles.iconButton} ${styles.nav}`} onClick={() => go(-1)} aria-label={copy.viewer.previous} title={copy.viewer.previous}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" /></svg>
          </button>
          <span className={styles.counter} aria-live="polite">{counter}</span>
          <button type="button" className={`${styles.iconButton} ${styles.nav}`} onClick={() => go(1)} aria-label={copy.viewer.next} title={copy.viewer.next}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" /></svg>
          </button>
        </div>
      </div>
    </dialog>
  );
}
