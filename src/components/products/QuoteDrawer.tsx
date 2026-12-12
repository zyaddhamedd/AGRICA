import React, { useState, useEffect, useRef } from "react";
import type { QuoteItem } from "@/types/agrica";
import { useCommonDictionary, useLocale } from "@/i18n/locale-context";
import { formatMessage } from "@/i18n/format";
import { submitEnquiry } from "@/lib/submit-enquiry";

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
  const [formData, setFormData] = useState({
    destination: "",
    volume: "",
    company: "",
    email: "",
  });
  const [honeypot, setHoneypot] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isError, setIsError] = useState<boolean>(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const startedAtRef = useRef<number>(0);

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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!items.length) {
      setIsError(true);
      setStatusMessage(common.enquiry.addProductFirst);
      return;
    }

    const destination = formData.destination.trim();
    const volume = formData.volume.trim();
    const company = formData.company.trim();
    const email = formData.email.trim();
    if (!destination || !volume || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setIsError(true);
      setStatusMessage(common.enquiry.validationError);
      return;
    }

    setIsSubmitting(true);
    setIsError(false);
    setStatusMessage("");

    const result = await submitEnquiry({
      source: "produce-quote",
      locale,
      destination,
      volume,
      company,
      email,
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
      setIsError(false);
      setStatusMessage(common.enquiry.submitSuccess);
      setFormData({ destination: "", volume: "", company: "", email: "" });
      startedAtRef.current = Date.now();
    } else {
      setIsError(true);
      setStatusMessage(result.error || common.enquiry.submitError);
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

        <p>{common.enquiry.directContact} <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a></p>
        <form className="quote-form" id="quote-form" onSubmit={handleSubmit}>
          <input
            type="text"
            name="website"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", opacity: 0, pointerEvents: "none" }}
          />
          <label>
            {common.enquiry.destinationMarket}
            <input
              name="destination"
              required
              placeholder={common.enquiry.destinationPlaceholder}
              value={formData.destination}
              onChange={handleChange}
            />
          </label>
          <label>
            {common.enquiry.estimatedVolume}
            <input
              name="volume"
              required
              placeholder={common.enquiry.volumePlaceholder}
              value={formData.volume}
              onChange={handleChange}
            />
          </label>
          <label>
            {common.enquiry.company}
            <input
              name="company"
              required
              placeholder={common.enquiry.companyPlaceholder}
              value={formData.company}
              onChange={handleChange}
            />
          </label>
          <label>
            {common.enquiry.workEmail}
            <input
              type="email"
              name="email"
              required
              placeholder="name@company.com"
              value={formData.email}
              onChange={handleChange}
            />
          </label>
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? common.actions.sendingEnquiry : common.actions.sendEnquiry} <span aria-hidden="true">↗</span>
          </button>
        </form>

        <p
          className="quote-success"
          id="quote-success"
          role={isError ? "alert" : "status"}
          style={isError ? { color: "#9b2c2c" } : undefined}
        >
          {statusMessage}
        </p>
      </aside>
    </>
  );
}
