import React, { useState, useEffect, useMemo, useRef } from "react";
import type { QuoteItem } from "@/types/agrica";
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

export interface QuoteDrawerProps {
  readonly isOpen: boolean;
  readonly items: readonly QuoteItem[];
  readonly onClose: () => void;
  readonly onRemoveItem: (key: string) => void;
}

export function QuoteDrawer({
  isOpen,
  items,
  onClose,
  onRemoveItem,
}: QuoteDrawerProps): React.JSX.Element {
  const common = useCommonDictionary();
  const locale = useLocale();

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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const startedAtRef = useRef<number>(0);

  const volumeOptions = useMemo(() => getVolumeOptions(common.enquiry), [common.enquiry]);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      closeButtonRef.current?.focus();
    } else {
      document.body.style.overflow = "";
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
      source: "produce-quote",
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
        subtitle: `${item.world} · ${item.family}`,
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
    <>
      <div
        className={`drawer-backdrop${isOpen ? " is-open" : ""}`}
        id="drawer-backdrop"
        onClick={onClose}
      />
      <aside
        className={`quote-drawer${isOpen ? " is-open" : ""}`}
        id="quote-drawer"
        role="dialog"
        aria-modal="true"
        aria-hidden={!isOpen}
        aria-labelledby="quote-title"
      >
        <div className="quote-head">
          <div>
            <span>{common.enquiry.exportEnquiry}</span>
            <h2 id="quote-title">{common.enquiry.buildQuotationTitle}</h2>
          </div>
          <button
            className="quote-close"
            type="button"
            aria-label={common.enquiry.closeQuotation}
            ref={closeButtonRef}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="quote-items" id="quote-items">
          {items.map((item) => (
            <div className="quote-item" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <span>
                  {item.world} · {item.family}
                </span>
              </div>
              <button
                type="button"
                aria-label={formatMessage(common.enquiry.removeItem, { name: item.name })}
                onClick={() => onRemoveItem(item.id)}
              >
                {common.actions.remove}
              </button>
            </div>
          ))}
        </div>

        <p className="quote-empty" id="quote-empty" hidden={items.length > 0}>
          {common.enquiry.empty}
        </p>

        <div className={controlStyles.themeProduce}>
          {submitted ? (
            <EnquirySuccessPanel
              title={common.enquiry.confirmationTitle}
              message={common.enquiry.submitSuccess}
              actionLabel={common.enquiry.sendAnother}
              onReset={resetForm}
            />
          ) : (
            <>
              <p>
                {common.enquiry.directContact}{" "}
                <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a>
              </p>
              <form className="quote-form" id="quote-form" onSubmit={handleSubmit} noValidate>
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
                  idPrefix="quote-dest"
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
                  <label className={controlStyles.label} htmlFor="quote-company">
                    {common.enquiry.company}
                  </label>
                  <input
                    id="quote-company"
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
                  <label className={controlStyles.label} htmlFor="quote-email">
                    {common.enquiry.workEmail}
                  </label>
                  <input
                    id="quote-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    className={controlStyles.input}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <WhatsAppField
                  id="quote-whatsapp"
                  label={common.enquiry.whatsappOptional}
                  placeholder={common.enquiry.whatsappPlaceholder}
                  locale={locale}
                  dialCode={dialCode}
                  phone={whatsappPhone}
                  onDialCodeChange={setDialCode}
                  onPhoneChange={setWhatsappPhone}
                />

                <AdditionalDetailsField
                  id="quote-notes"
                  toggleLabel={common.enquiry.additionalDetailsToggle}
                  hideLabel={common.enquiry.additionalDetailsHide}
                  placeholder={common.enquiry.additionalDetailsPlaceholder}
                  value={notes}
                  onChange={setNotes}
                />

                {errorMessage && (
                  <p className={controlStyles.errorBox} id="quote-success" role="alert">
                    {errorMessage}
                  </p>
                )}

                <button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? common.actions.sendingEnquiry : common.actions.requestQuote}{" "}
                  <span aria-hidden="true">↗</span>
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
