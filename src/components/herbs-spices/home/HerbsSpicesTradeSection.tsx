"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useHerbsSpicesDictionary, useCommonDictionary, useLocale } from "@/i18n/locale-context";
import { HERBS_SPICES_HOMEPAGE } from "@/data/herbs-spices/homepage";
import { submitEnquiry } from "@/lib/submit-enquiry";
import { formatWhatsApp, getVolumeOptions, resolveVolumeText } from "@/lib/enquiry-volume";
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
import styles from "./HerbsSpicesTradeSection.module.css";

export function HerbsSpicesTradeSection(): React.JSX.Element {
  const herbsDict = useHerbsSpicesDictionary();
  const { trade, families, forms } = herbsDict.homepage;
  const common = useCommonDictionary();
  const locale = useLocale();
  const staticTrade = HERBS_SPICES_HOMEPAGE.trade;

  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [formatId, setFormatId] = useState("");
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
  const startedAtRef = useRef<number>(0);

  const productOptions = useMemo(
    () =>
      Object.entries(herbsDict.products).map(([id, item]) => ({
        id,
        name: item.name,
        aliases: item.aliases,
      })),
    [herbsDict.products]
  );

  const volumeOptions = useMemo(() => getVolumeOptions(common.enquiry), [common.enquiry]);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const resetForm = () => {
    setSelectedProducts([]);
    setCategoryId("");
    setFormatId("");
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

    const cleanCountry = country.trim();
    const cleanPort = port.trim();
    const cleanCompany = company.trim();
    const cleanEmail = email.trim();
    const { volume, volumeOption } = resolveVolumeText(common.enquiry, volumeKey, customVolume);

    if (
      !categoryId ||
      !formatId ||
      !cleanCountry ||
      !volume ||
      !cleanCompany ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      setErrorMessage(common.enquiry.validationError);
      return;
    }

    const categoryLabel = families.find((f) => f.id === categoryId)?.name ?? categoryId;
    const formatLabel = forms.find((f) => f.id === formatId)?.name ?? formatId;
    const destination = cleanPort ? `${cleanCountry} — ${cleanPort}` : cleanCountry;
    const whatsapp = formatWhatsApp(dialCode, whatsappPhone);

    setIsSubmitting(true);
    setErrorMessage("");

    const result = await submitEnquiry({
      source: "herbs-home",
      locale,
      ...(selectedProducts.length > 0
        ? { product: selectedProducts.join(", "), products: selectedProducts }
        : {}),
      category: categoryLabel,
      format: formatLabel,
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
    <section className={styles.section} id="start-a-trade" aria-label="06 / COMMERCIAL ENQUIRY">
      <div className={styles.inner}>
        <div className={styles.chapterHeader}>
          <span className={styles.chapterLabel}>06 / COMMERCIAL ENQUIRY</span>
        </div>

        <div className={`${styles.cardContainer} ${controlStyles.themeHerbs}`}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardHeading}>{trade.title}</h3>
            <p className={styles.cardSubheading}>{trade.description}</p>
          </div>

          {submitted ? (
            <EnquirySuccessPanel
              title={common.enquiry.confirmationTitle}
              message={common.enquiry.submitSuccess}
              actionLabel={common.enquiry.sendAnother}
              onReset={resetForm}
            />
          ) : (
            <>
              <p className={styles.statusText}>
                {common.enquiry.directContact}{" "}
                <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a>
              </p>

              <form className={styles.form} onSubmit={handleSubmit} noValidate>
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

                <div className={styles.fieldGrid}>
                  <label className={styles.label}>
                    <span className={styles.labelText}>
                      {trade.categoryLabel || staticTrade.categoryLabel}
                    </span>
                    <select
                      name="category"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      required
                      className={styles.select}
                    >
                      <option value="" disabled>
                        {trade.selectPrompt || staticTrade.selectPrompt}
                      </option>
                      {families.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={styles.label}>
                    <span className={styles.labelText}>
                      {trade.formatLabel || staticTrade.formatLabel}
                    </span>
                    <select
                      name="format"
                      value={formatId}
                      onChange={(e) => setFormatId(e.target.value)}
                      required
                      className={styles.select}
                    >
                      <option value="" disabled>
                        {trade.selectPrompt || staticTrade.selectPrompt}
                      </option>
                      {forms.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <ProductMultiSelect
                  id="herbs-trade-products"
                  label={common.enquiry.productsLabel}
                  placeholder={common.enquiry.searchProductsPlaceholder}
                  otherLabel={common.enquiry.otherNotSure}
                  emptyLabel={common.enquiry.noProductsFound}
                  options={productOptions}
                  selected={selectedProducts}
                  onChange={setSelectedProducts}
                />

                <DestinationSelector
                  idPrefix="herbs-dest"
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

                <div className={styles.fieldGrid}>
                  <label className={styles.label}>
                    <span className={styles.labelText}>
                      {trade.companyLabel || staticTrade.companyLabel}
                    </span>
                    <input
                      name="company"
                      type="text"
                      placeholder={common.enquiry.companyPlaceholder}
                      autoComplete="organization"
                      required
                      className={styles.input}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                    />
                  </label>

                  <label className={styles.label}>
                    <span className={styles.labelText}>
                      {trade.emailLabel || staticTrade.emailLabel}
                    </span>
                    <input
                      name="email"
                      type="email"
                      placeholder="buyer@company.com"
                      autoComplete="email"
                      required
                      className={styles.input}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                </div>

                <WhatsAppField
                  id="herbs-whatsapp"
                  label={common.enquiry.whatsappOptional}
                  placeholder={common.enquiry.whatsappPlaceholder}
                  locale={locale}
                  dialCode={dialCode}
                  phone={whatsappPhone}
                  onDialCodeChange={setDialCode}
                  onPhoneChange={setWhatsappPhone}
                />

                <AdditionalDetailsField
                  id="herbs-notes"
                  toggleLabel={common.enquiry.additionalDetailsToggle}
                  hideLabel={common.enquiry.additionalDetailsHide}
                  placeholder={common.enquiry.additionalDetailsPlaceholder}
                  value={notes}
                  onChange={setNotes}
                />

                <div className={styles.formFooter}>
                  <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                    <span>
                      {isSubmitting ? common.actions.sendingEnquiry : common.actions.requestQuote}
                    </span>
                    <span className={styles.submitArrow} aria-hidden="true">
                      →
                    </span>
                  </button>

                  {errorMessage && (
                    <p className={controlStyles.errorBox} role="alert" aria-live="assertive">
                      {errorMessage}
                    </p>
                  )}
                </div>
              </form>
            </>
          )}

          {staticTrade.reassuranceText && (
            <div className={styles.reassuranceWrapper}>
              <span className={styles.reassuranceDot} aria-hidden="true" />
              <p className={styles.reassuranceText}>{staticTrade.reassuranceText}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
