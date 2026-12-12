"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { HerbsSpicesCatalogueItem } from "@/types/herbs-spices";
import { useCommonDictionary, useLocale } from "@/i18n/locale-context";
import { formatMessage } from "@/i18n/format";
import { submitEnquiry } from "@/lib/submit-enquiry";
import { formatWhatsApp, getVolumeOptions, resolveVolumeText } from "@/lib/enquiry-volume";
import controlStyles from "@/components/enquiry/EnquiryControls.module.css";
import {
  AdditionalDetailsField,
  DestinationSelector,
  EnquirySuccessPanel,
  VolumeSelector,
  WhatsAppField,
  type VolumeOptionKey,
} from "@/components/enquiry/EnquiryControls";
import styles from "./EnquiryDrawer.module.css";

export interface EnquiryDrawerProps {
  readonly items: readonly HerbsSpicesCatalogueItem[];
  readonly onClose: () => void;
  readonly onRemove: (id: HerbsSpicesCatalogueItem["id"]) => void;
  readonly triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export function EnquiryDrawer({
  items,
  onClose,
  onRemove,
  triggerRef,
}: EnquiryDrawerProps): React.JSX.Element {
  const common = useCommonDictionary();
  const locale = useLocale();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startedAtRef = useRef<number>(0);

  const [country, setCountry] = useState("");
  const [port, setPort] = useState("");
  const [volumeKey, setVolumeKey] = useState<VolumeOptionKey | "">("1-5");
  const [customVolume, setCustomVolume] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [dialCode, setDialCode] = useState("+49");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const volumeOptions = useMemo(() => getVolumeOptions(common.enquiry), [common.enquiry]);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const focusFrame = window.requestAnimationFrame(() => closeRef.current?.focus());
    document.body.style.overflow = "hidden";
    const triggerEl = triggerRef.current;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerEl?.focus();
    };
  }, [onClose, triggerRef]);

  const resetForm = () => {
    setCountry("");
    setPort("");
    setVolumeKey("1-5");
    setCustomVolume("");
    setCompany("");
    setEmail("");
    setWhatsappPhone("");
    setNotes("");
    setErrorMessage("");
    setSubmitted(false);
    startedAtRef.current = Date.now();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!items.length) {
      setErrorMessage(common.enquiry.addProductFirst);
      return;
    }

    const cleanCountry = country.trim();
    const cleanPort = port.trim();
    const cleanCompany = company.trim();
    const cleanEmail = email.trim();
    const { volume, volumeOption } = resolveVolumeText(common.enquiry, volumeKey, customVolume);

    if (!cleanCountry || !volume || !cleanCompany || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage(common.enquiry.validationError);
      return;
    }

    const destination = cleanPort ? `${cleanCountry} — ${cleanPort}` : cleanCountry;
    const whatsapp = formatWhatsApp(dialCode, whatsappPhone);

    setIsSubmitting(true);
    setErrorMessage("");

    const result = await submitEnquiry({
      source: "herbs-enquiry",
      locale,
      destination,
      destinationCountry: cleanCountry,
      ...(cleanPort ? { destinationPort: cleanPort } : {}),
      volume,
      volumeOption,
      company: cleanCompany,
      email: cleanEmail,
      ...(whatsapp ? { whatsapp } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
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
    } else {
      setErrorMessage(result.error || common.enquiry.submitError);
    }
  };

  return (
    <div
      className={styles.dialog}
      id="herbs-spices-enquiry"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-title"
    >
      <button
        className={styles.backdrop}
        type="button"
        aria-label={common.enquiry.closeEnquiry}
        onClick={onClose}
      />
      <div className={styles.panel} ref={panelRef}>
        <header>
          <div>
            <p>{common.enquiry.exportEnquiry}</p>
            <h2 id="enquiry-title">{common.enquiry.selectedMaterials}</h2>
          </div>
          <button ref={closeRef} className={styles.close} type="button" onClick={onClose}>
            {common.actions.close} <span aria-hidden="true">&times;</span>
          </button>
        </header>
        <div className={`${styles.content} ${controlStyles.themeHerbs}`}>
          <ul className={styles.selection} aria-label={common.enquiry.selectedMaterialsLabel}>
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <span>{item.familyName}</span>
                  <strong>{item.name}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={formatMessage(common.enquiry.removeItemFromEnquiry, { name: item.name })}
                >
                  {common.actions.remove}
                </button>
              </li>
            ))}
          </ul>

          {submitted ? (
            <EnquirySuccessPanel
              title={common.enquiry.confirmationTitle}
              message={common.enquiry.submitSuccess}
              actionLabel={common.enquiry.sendAnother}
              onReset={resetForm}
            />
          ) : (
            <>
              <p className={styles.notice}>
                {common.enquiry.directContact}{" "}
                <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a>
              </p>
              <form onSubmit={handleSubmit} noValidate>
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: "1px",
                    height: "1px",
                    opacity: 0,
                    pointerEvents: "none",
                  }}
                />

                <DestinationSelector
                  idPrefix="herbs-drawer-dest"
                  locale={locale}
                  countryLabel={common.enquiry.destinationCountry}
                  countryPlaceholder={common.enquiry.searchCountryPlaceholder}
                  portLabel={common.enquiry.destinationPortOptional}
                  portPlaceholder={common.enquiry.destinationPortPlaceholder}
                  noMatchesHint={common.enquiry.noMatchesCustomHint}
                  country={country}
                  port={port}
                  onCountryChange={(val, dial) => {
                    setCountry(val);
                    if (dial && !whatsappPhone) setDialCode(dial);
                  }}
                  onPortChange={setPort}
                />

                <VolumeSelector
                  label={common.enquiry.volumeLabel}
                  options={volumeOptions}
                  selectedKey={volumeKey}
                  customValue={customVolume}
                  customPlaceholder={common.enquiry.customQuantityPlaceholder}
                  onSelectKey={setVolumeKey}
                  onCustomChange={setCustomVolume}
                />

                <div className={controlStyles.field}>
                  <label className={controlStyles.label} htmlFor="herbs-drawer-company">
                    {common.enquiry.company}
                  </label>
                  <input
                    id="herbs-drawer-company"
                    name="company"
                    autoComplete="organization"
                    required
                    className={controlStyles.input}
                    placeholder={common.enquiry.companyPlaceholder}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </div>

                <div className={controlStyles.field}>
                  <label className={controlStyles.label} htmlFor="herbs-drawer-email">
                    {common.enquiry.email}
                  </label>
                  <input
                    id="herbs-drawer-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className={controlStyles.input}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <WhatsAppField
                  id="herbs-drawer-whatsapp"
                  label={common.enquiry.whatsappOptional}
                  placeholder={common.enquiry.whatsappPlaceholder}
                  locale={locale}
                  dialCode={dialCode}
                  phone={whatsappPhone}
                  onDialCodeChange={setDialCode}
                  onPhoneChange={setWhatsappPhone}
                />

                <AdditionalDetailsField
                  id="herbs-drawer-notes"
                  toggleLabel={common.enquiry.additionalDetailsToggle}
                  hideLabel={common.enquiry.additionalDetailsHide}
                  placeholder={common.enquiry.additionalDetailsPlaceholder}
                  value={notes}
                  onChange={setNotes}
                />

                {errorMessage && (
                  <p className={controlStyles.errorBox} role="alert">
                    {errorMessage}
                  </p>
                )}

                <button className={styles.submit} type="submit" disabled={isSubmitting}>
                  {isSubmitting ? common.actions.sendingEnquiry : common.actions.requestQuote}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
