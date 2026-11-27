"use client";

import React, { useCallback, useRef, useState } from "react";
import { CERTIFICATIONS, type CertificationsCopy } from "@/data/certifications";
import { CertificatePicture, WALL_SIZES } from "./CertificatePicture";
import { CertificationViewer } from "./CertificationViewer";
import styles from "./CertificationWall.module.css";

/**
 * The Certification Wall — four original certificates, framed and mounted.
 *
 * Stability notes (the previous implementation flashed and replayed):
 * • Everything visible is server-rendered; render output depends only on props — no
 *   window/matchMedia/Date reads during render, so hydration cannot mismatch.
 * • The entrance is a one-shot CSS keyframe that starts on first paint of the SSR markup.
 *   No JS toggles visibility classes, so hydration and re-renders can never replay it.
 * • The viewer is mounted on demand and never re-keys the gallery nodes.
 */
export function CertificationWall({ copy }: { readonly copy: CertificationsCopy }): React.JSX.Element {
  const [viewer, setViewer] = useState<{ readonly index: number; readonly origin: number } | null>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);

  const close = useCallback(() => {
    setViewer((current) => {
      if (current) {
        const origin = triggers.current[current.origin];
        // Return focus to the frame that opened the viewer, without scrolling the page.
        requestAnimationFrame(() => origin?.focus({ preventScroll: true }));
      }
      return null;
    });
  }, []);

  const navigate = useCallback((index: number) => {
    setViewer((current) => (current ? { ...current, index } : current));
  }, []);

  return (
    <section className={styles.wall} aria-labelledby="certifications-title">
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h1 id="certifications-title" className={styles.title}>
          {copy.titleLead} <em>{copy.titleEmphasis}</em>
        </h1>
      </header>

      <ul className={styles.gallery} aria-label={copy.galleryLabel}>
        {CERTIFICATIONS.map((cert, index) => {
          const label = `${cert.standard} — ${copy.titles[cert.id]}`;
          return (
            <li
              key={cert.id}
              className={styles.piece}
              data-certificate={cert.id}
              style={{ "--i": index, "--ar": `${cert.width} / ${cert.height}` } as React.CSSProperties}
            >
              <figure className={styles.figure}>
                <button
                  ref={(node) => {
                    triggers.current[index] = node;
                  }}
                  type="button"
                  className={styles.frame}
                  aria-haspopup="dialog"
                  aria-label={copy.viewer.open.replace("{title}", label)}
                  onClick={() => setViewer({ index, origin: index })}
                >
                  <span className={styles.moulding}>
                    <span className={styles.mat}>
                      <span className={styles.bevel}>
                        <span className={styles.art}>
                          <CertificatePicture cert={cert} alt={label} variant="wall" sizes={WALL_SIZES} className={styles.image} />
                        </span>
                      </span>
                    </span>
                    <span className={styles.glass} aria-hidden="true" />
                  </span>
                </button>
                <figcaption className={styles.plaque}>
                  <span className={styles.plaqueStandard} dir="ltr">{cert.standard}</span>
                  <span className={styles.plaqueTitle}>{copy.titles[cert.id]}</span>
                  <span className={styles.plaqueScope} data-scope={cert.scope}>{copy.scopes[cert.scope]}</span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>

      {viewer ? (
        <CertificationViewer copy={copy} index={viewer.index} onNavigate={navigate} onClose={close} />
      ) : null}
    </section>
  );
}
