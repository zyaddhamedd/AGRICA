"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./TradeSection.css";
import controlStyles from "@/components/enquiry/EnquiryControls.module.css";
import {
  AdditionalDetailsField,
  DestinationSelector,
  EnquirySuccessPanel,
  ProductMultiSelect,
  VolumeSelector,
  WhatsAppField,
  type VolumeOptionKey,
} from "@/components/enquiry/EnquiryControls";
import {
  useHomeDictionary,
  useLocale,
  useCommonDictionary,
  useProductsDictionary,
} from "@/i18n/locale-context";
import { submitEnquiry } from "@/lib/submit-enquiry";
import { formatWhatsApp, getVolumeOptions, resolveVolumeText } from "@/lib/enquiry-volume";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export function TradeSection(): React.JSX.Element {
  const common = useCommonDictionary();
  const dictionary = useHomeDictionary().trade;
  const productsDict = useProductsDictionary().products;
  const locale = useLocale();

  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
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

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const startedAtRef = useRef<number>(0);

  const productOptions = useMemo(
    () =>
      Object.entries(productsDict).map(([id, item]) => ({
        id,
        name: item.name,
        aliases: item.aliases,
      })),
    [productsDict]
  );

  const volumeOptions = useMemo(() => getVolumeOptions(common.enquiry), [common.enquiry]);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      const reveals = headingRef.current?.querySelectorAll(".trade-reveal");
      if (reveals && reveals.length > 0) {
        gsap.fromTo(
          reveals,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            stagger: 0.1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top 75%",
              toggleActions: "play none none reverse",
            },
          }
        );
      }

      if (formRef.current) {
        gsap.fromTo(
          formRef.current,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top 70%",
              toggleActions: "play none none reverse",
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const resetForm = () => {
    setSelectedProducts([]);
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

    const cleanCountry = country.trim();
    const cleanPort = port.trim();
    const cleanCompany = company.trim();
    const cleanEmail = email.trim();
    const { volume, volumeOption } = resolveVolumeText(common.enquiry, volumeKey, customVolume);

    if (
      selectedProducts.length === 0 ||
      !cleanCountry ||
      !volume ||
      !cleanCompany ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      setErrorMessage(common.enquiry.validationError);
      return;
    }

    const destination = cleanPort ? `${cleanCountry} — ${cleanPort}` : cleanCountry;
    const whatsapp = formatWhatsApp(dialCode, whatsappPhone);

    setIsSubmitting(true);
    setErrorMessage("");

    const result = await submitEnquiry({
      source: "produce-home",
      locale,
      product: selectedProducts.join(", "),
      products: selectedProducts,
      destination,
      destinationCountry: cleanCountry,
      ...(cleanPort ? { destinationPort: cleanPort } : {}),
      volume,
      volumeOption,
      company: cleanCompany,
      email: cleanEmail,
      ...(whatsapp ? { whatsapp } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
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
    <section className="trade-section" id="trade" ref={sectionRef} aria-labelledby="trade-title">
      <div className="trade-container">
        <div className="trade-heading" ref={headingRef}>
          <div className="trade-kicker trade-reveal">
            <span className="trade-kicker-dot" aria-hidden="true" />
            <span className="trade-eyebrow">{dictionary.eyebrow}</span>
          </div>

          <h2 id="trade-title" className="trade-title trade-reveal">
            {dictionary.heading}
            <br />
            <em className="trade-title-italic">
              {locale === "en" ? "needs to arrive." : dictionary.emphasis}
            </em>
          </h2>

          <p className="trade-subline trade-reveal">{dictionary.description}</p>
        </div>

        <div className={controlStyles.themeProduce}>
          {submitted ? (
            <EnquirySuccessPanel
              title={common.enquiry.confirmationTitle}
              message={common.enquiry.submitSuccess}
              actionLabel={common.enquiry.sendAnother}
              onReset={resetForm}
            />
          ) : (
            <form
              className="trade-form"
              ref={formRef}
              onSubmit={handleSubmit}
              noValidate
              style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
            >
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

              <ProductMultiSelect
                id="trade-products"
                label={common.enquiry.productsLabel}
                placeholder={common.enquiry.searchProductsPlaceholder}
                otherLabel={common.enquiry.otherNotSure}
                emptyLabel={common.enquiry.noProductsFound}
                options={productOptions}
                selected={selectedProducts}
                onChange={setSelectedProducts}
              />

              <DestinationSelector
                idPrefix="trade-dest"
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

              <div className={controlStyles.destinationGrid}>
                <div className={controlStyles.field}>
                  <label htmlFor="trade-company" className={controlStyles.label}>
                    {dictionary.company}
                  </label>
                  <input
                    id="trade-company"
                    type="text"
                    name="company"
                    autoComplete="organization"
                    required
                    className={controlStyles.input}
                    placeholder={dictionary.companyPlaceholder}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </div>

                <div className={controlStyles.field}>
                  <label htmlFor="trade-email" className={controlStyles.label}>
                    {dictionary.email}
                  </label>
                  <input
                    id="trade-email"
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
              </div>

              <WhatsAppField
                id="trade-whatsapp"
                label={common.enquiry.whatsappOptional}
                placeholder={common.enquiry.whatsappPlaceholder}
                locale={locale}
                dialCode={dialCode}
                phone={whatsappPhone}
                onDialCodeChange={setDialCode}
                onPhoneChange={setWhatsappPhone}
              />

              <AdditionalDetailsField
                id="trade-notes"
                toggleLabel={common.enquiry.additionalDetailsToggle}
                hideLabel={common.enquiry.additionalDetailsHide}
                placeholder={common.enquiry.additionalDetailsPlaceholder}
                value={notes}
                onChange={setNotes}
              />

              <p style={{ margin: 0, fontSize: "0.86rem", color: "rgba(0, 32, 80, 0.72)" }}>
                {common.enquiry.directContact}{" "}
                <a href="mailto:info@agriculturecairo.com" style={{ color: "inherit" }}>
                  {common.actions.contact}
                </a>
              </p>

              {errorMessage && (
                <p className={controlStyles.errorBox} role="alert" aria-live="assertive">
                  {errorMessage}
                </p>
              )}

              <div className="trade-submit-wrapper">
                <button type="submit" disabled={isSubmitting} className="trade-submit-btn">
                  <span>
                    {isSubmitting ? common.actions.sendingEnquiry : common.actions.requestQuote}
                  </span>
                  <svg
                    className="trade-submit-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export default TradeSection;
