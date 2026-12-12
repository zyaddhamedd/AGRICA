"use client";

import React, { useEffect, useRef, useState } from "react";
import type { HerbsSpicesCatalogueItem } from "@/types/herbs-spices";
import { useCommonDictionary, useLocale } from "@/i18n/locale-context";
import { formatMessage } from "@/i18n/format";
import { submitEnquiry } from "@/lib/submit-enquiry";
import styles from "./EnquiryDrawer.module.css";

export interface EnquiryDrawerProps {
  readonly items: readonly HerbsSpicesCatalogueItem[];
  readonly onClose: () => void;
  readonly onRemove: (id: HerbsSpicesCatalogueItem["id"]) => void;
  readonly triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export function EnquiryDrawer({ items, onClose, onRemove, triggerRef }: EnquiryDrawerProps): React.JSX.Element {
  const common = useCommonDictionary();
  const locale = useLocale();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startedAtRef = useRef<number>(0);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!items.length) {
      setSubmitted(false);
      setErrorMessage(common.enquiry.addProductFirst);
      return;
    }

    const form = event.currentTarget;
    const fd = new FormData(form);
    const destination = String(fd.get("destination") ?? "").trim();
    const volume = String(fd.get("volume") ?? "").trim();
    const company = String(fd.get("company") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const honeypot = String(fd.get("website") ?? "");

    if (!destination || !volume || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSubmitted(false);
      setErrorMessage(common.enquiry.validationError);
      return;
    }

    setIsSubmitting(true);
    setSubmitted(false);
    setErrorMessage("");

    const result = await submitEnquiry({
      source: "herbs-enquiry",
      locale,
      destination,
      volume,
      company,
      email,
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        subtitle: item.familyName,
      })),
      honeypot,
      startedAt: startedAtRef.current,
    });

    setIsSubmitting(false);

    if (result.ok) {
      setSubmitted(true);
      form.reset();
      startedAtRef.current = Date.now();
    } else {
      setErrorMessage(result.error || common.enquiry.submitError);
    }
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const focusFrame = window.requestAnimationFrame(() => closeRef.current?.focus());
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) { event.preventDefault(); first.focus(); }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [onClose, triggerRef]);

  return <div className={styles.dialog} id="herbs-spices-enquiry" role="dialog" aria-modal="true" aria-labelledby="enquiry-title">
    <button className={styles.backdrop} type="button" aria-label={common.enquiry.closeEnquiry} onClick={onClose} />
    <div className={styles.panel} ref={panelRef}>
      <header><div><p>{common.enquiry.exportEnquiry}</p><h2 id="enquiry-title">{common.enquiry.selectedMaterials}</h2></div><button ref={closeRef} className={styles.close} type="button" onClick={onClose}>{common.actions.close} <span aria-hidden="true">&times;</span></button></header>
      <div className={styles.content}>
        <ul className={styles.selection} aria-label={common.enquiry.selectedMaterialsLabel}>{items.map((item) => <li key={item.id}><div><span>{item.familyName}</span><strong>{item.name}</strong></div><button type="button" onClick={() => onRemove(item.id)} aria-label={formatMessage(common.enquiry.removeItemFromEnquiry, { name: item.name })}>{common.actions.remove}</button></li>)}</ul>
        <p className={styles.notice}>{common.enquiry.directContact} <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a></p>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", opacity: 0, pointerEvents: "none" }}
          />
          <label>{common.enquiry.destination}<input name="destination" autoComplete="country-name" required /></label>
          <label>{common.enquiry.estimatedVolume}<input name="volume" required /></label>
          <label>{common.enquiry.company}<input name="company" autoComplete="organization" required /></label>
          <label>{common.enquiry.email}<input name="email" type="email" autoComplete="email" required /></label>
          <button className={styles.submit} type="submit" disabled={isSubmitting}>
            {isSubmitting ? common.actions.sendingEnquiry : common.actions.sendEnquiry}
          </button>
          {submitted && <p className={styles.notice} role="status">{common.enquiry.submitSuccess}</p>}
          {errorMessage && <p className={styles.notice} role="alert" style={{ color: "#9b2c2c" }}>{errorMessage}</p>}
        </form>
      </div>
    </div>
  </div>;
}
