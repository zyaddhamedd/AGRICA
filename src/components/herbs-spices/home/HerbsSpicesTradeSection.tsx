"use client";

import React, { useEffect, useRef, useState } from "react";
import { useHerbsSpicesDictionary, useCommonDictionary, useLocale } from "@/i18n/locale-context";
import { HERBS_SPICES_HOMEPAGE } from "@/data/herbs-spices/homepage";
import { submitEnquiry } from "@/lib/submit-enquiry";
import styles from "./HerbsSpicesTradeSection.module.css";

export function HerbsSpicesTradeSection(): React.JSX.Element {
  const { trade, families, forms } = useHerbsSpicesDictionary().homepage;
  const common = useCommonDictionary();
  const locale = useLocale();
  const staticTrade = HERBS_SPICES_HOMEPAGE.trade;
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const fd = new FormData(form);
    const categoryId = String(fd.get("category") ?? "").trim();
    const formatId = String(fd.get("format") ?? "").trim();
    const volume = String(fd.get("volume") ?? "").trim();
    const destination = String(fd.get("destination") ?? "").trim();
    const company = String(fd.get("company") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const honeypot = String(fd.get("website") ?? "");

    if (!categoryId || !formatId || !volume || !destination || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSubmitted(false);
      setErrorMessage(common.enquiry.validationError);
      return;
    }

    const categoryLabel = families.find((f) => f.id === categoryId)?.name ?? categoryId;
    const formatLabel = forms.find((f) => f.id === formatId)?.name ?? formatId;

    setIsSubmitting(true);
    setSubmitted(false);
    setErrorMessage("");

    const result = await submitEnquiry({
      source: "herbs-home",
      locale,
      category: categoryLabel,
      format: formatLabel,
      volume,
      destination,
      company,
      email,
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

  return (
    <section className={styles.section} id="start-a-trade" aria-label="06 / COMMERCIAL ENQUIRY">
      <div className={styles.inner}>
        {/* Chapter Label */}
        <div className={styles.chapterHeader}>
          <span className={styles.chapterLabel}>
            06 / COMMERCIAL ENQUIRY
          </span>
        </div>

        {/* Centered Luxury Trade Card */}
        <div className={styles.cardContainer}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardHeading}>{trade.title}</h3>
            <p className={styles.cardSubheading}>{trade.description}</p>
          </div>

          <p className={styles.statusText}>{common.enquiry.directContact} <a href="mailto:info@agriculturecairo.com">{common.actions.contact}</a></p>

          <form className={styles.form} onSubmit={handleSubmit}>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", opacity: 0, pointerEvents: "none" }}
            />
            <div className={styles.fieldGrid}>
              <label className={styles.label}>
                <span className={styles.labelText}>{trade.categoryLabel || staticTrade.categoryLabel}</span>
                <select name="category" defaultValue="" required className={styles.select}>
                  <option value="" disabled>{trade.selectPrompt || staticTrade.selectPrompt}</option>
                  {families.map((item) => (
                    <option value={item.id} key={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <label className={styles.label}>
                <span className={styles.labelText}>{trade.formatLabel || staticTrade.formatLabel}</span>
                <select name="format" defaultValue="" required className={styles.select}>
                  <option value="" disabled>{trade.selectPrompt || staticTrade.selectPrompt}</option>
                  {forms.map((item) => (
                    <option value={item.id} key={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <label className={styles.label}>
                <span className={styles.labelText}>{trade.volumeLabel || staticTrade.volumeLabel}</span>
                <input
                  name="volume"
                  type="text"
                  placeholder="e.g. 5 Tons / 20ft FCL"
                  autoComplete="off"
                  required
                  className={styles.input}
                />
              </label>

              <label className={styles.label}>
                <span className={styles.labelText}>{trade.destinationLabel || staticTrade.destinationLabel}</span>
                <input
                  name="destination"
                  type="text"
                  placeholder="e.g. Hamburg / Rotterdam"
                  autoComplete="country-name"
                  required
                  className={styles.input}
                />
              </label>

              <label className={styles.label}>
                <span className={styles.labelText}>{trade.companyLabel || staticTrade.companyLabel}</span>
                <input
                  name="company"
                  type="text"
                  placeholder="Your Company Name"
                  autoComplete="organization"
                  required
                  className={styles.input}
                />
              </label>

              <label className={styles.label}>
                <span className={styles.labelText}>{trade.emailLabel || staticTrade.emailLabel}</span>
                <input
                  name="email"
                  type="email"
                  placeholder="buyer@company.com"
                  autoComplete="email"
                  required
                  className={styles.input}
                />
              </label>
            </div>

            <div className={styles.formFooter}>
              <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                <span>{isSubmitting ? common.actions.sendingEnquiry : common.actions.sendEnquiry}</span>
                <span className={styles.submitArrow} aria-hidden="true">→</span>
              </button>

              {submitted && (
                <div className={styles.statusBox} role="status" aria-live="polite">
                  <span className={styles.statusIcon} aria-hidden="true">✓</span>
                  <p className={styles.statusText}>
                    {common.enquiry.submitSuccess}
                  </p>
                </div>
              )}

              {errorMessage && (
                <div className={styles.statusBox} role="alert" aria-live="assertive" style={{ borderColor: "#9b2c2c" }}>
                  <p className={styles.statusText} style={{ color: "#9b2c2c" }}>
                    {errorMessage}
                  </p>
                </div>
              )}
            </div>
          </form>

          {staticTrade.reassuranceText && (
            <div className={styles.reassuranceWrapper}>
              <span className={styles.reassuranceDot} aria-hidden="true" />
              <p className={styles.reassuranceText}>
                {staticTrade.reassuranceText}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
