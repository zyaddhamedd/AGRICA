"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { getCountryOptions } from "@/lib/countries";
import { formatMessage } from "@/i18n/format";
import styles from "./EnquiryControls.module.css";

export type VolumeOptionKey = "less-than-1" | "1-5" | "6-plus" | "discuss" | "custom";

export interface ProductOption {
  readonly id: string;
  readonly name: string;
  readonly aliases?: readonly string[];
}

interface ProductMultiSelectProps {
  readonly id: string;
  readonly label: string;
  readonly placeholder: string;
  readonly otherLabel: string;
  readonly emptyLabel: string;
  readonly options: readonly ProductOption[];
  readonly selected: readonly string[];
  readonly onChange: (next: string[]) => void;
}

export function ProductMultiSelect({
  id,
  label,
  placeholder,
  otherLabel,
  emptyLabel,
  options,
  selected,
  onChange,
}: ProductMultiSelectProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const allOptions = useMemo(
    () => [...options, { id: "__other__", name: otherLabel, aliases: [otherLabel] }],
    [options, otherLabel]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions;
    return allOptions.filter((item) => {
      if (item.name.toLowerCase().includes(q)) return true;
      return item.aliases?.some((alias) => alias.toLowerCase().includes(q)) ?? false;
    });
  }, [allOptions, query]);

  const toggleProduct = (name: string) => {
    if (selected.includes(name)) {
      onChange(selected.filter((entry) => entry !== name));
    } else {
      onChange([...selected, name]);
    }
  };

  return (
    <div className={styles.field} ref={rootRef}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>

      {selected.length > 0 && (
        <div className={styles.chips}>
          {selected.map((name) => (
            <span className={styles.chip} key={name}>
              <span>{name}</span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Remove ${name}`}
                onClick={() => toggleProduct(name)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className={styles.controlWrap}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          className={styles.input}
          placeholder={placeholder}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
            } else if (e.key === "Enter" && open && filtered.length > 0) {
              e.preventDefault();
              toggleProduct(filtered[0].name);
            }
          }}
        />

        {open && (
          <ul
            id={`${id}-listbox`}
            role="listbox"
            aria-multiselectable="true"
            className={styles.dropdown}
          >
            {filtered.length === 0 ? (
              <li className={styles.emptyOption}>{emptyLabel}</li>
            ) : (
              filtered.map((item) => {
                const isSelected = selected.includes(item.name);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={styles.option}
                      onClick={() => {
                        toggleProduct(item.name);
                        setQuery("");
                      }}
                    >
                      <span>{item.name}</span>
                      {isSelected && (
                        <span className={styles.optionCheck} aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

interface DestinationSelectorProps {
  readonly idPrefix: string;
  readonly locale: string;
  readonly countryLabel: string;
  readonly countryPlaceholder: string;
  readonly portLabel: string;
  readonly portPlaceholder: string;
  readonly noMatchesHint: string;
  readonly country: string;
  readonly port: string;
  readonly onCountryChange: (value: string, dialCode?: string) => void;
  readonly onPortChange: (value: string) => void;
}

export function DestinationSelector({
  idPrefix,
  locale,
  countryLabel,
  countryPlaceholder,
  portLabel,
  portPlaceholder,
  noMatchesHint,
  country,
  port,
  onCountryChange,
  onPortChange,
}: DestinationSelectorProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const countries = useMemo(() => getCountryOptions(locale), [locale]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const filtered = useMemo(() => {
    const q = country.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q
    );
  }, [countries, country]);

  return (
    <div className={styles.destinationGrid}>
      <div className={styles.field} ref={rootRef}>
        <label className={styles.label} htmlFor={`${idPrefix}-country`}>
          {countryLabel}
        </label>
        <div className={styles.controlWrap}>
          <input
            id={`${idPrefix}-country`}
            name="destinationCountry"
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${idPrefix}-country-list`}
            aria-autocomplete="list"
            autoComplete="country-name"
            required
            className={styles.input}
            placeholder={countryPlaceholder}
            value={country}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onCountryChange(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
              } else if (e.key === "Enter" && open && filtered.length > 0) {
                e.preventDefault();
                onCountryChange(filtered[0].name, filtered[0].dial);
                setOpen(false);
              }
            }}
          />
          {open && (
            <ul id={`${idPrefix}-country-list`} role="listbox" className={styles.dropdown}>
              {filtered.length === 0 ? (
                <li className={styles.emptyOption}>
                  {formatMessage(noMatchesHint, { value: country.trim() || "…" })}
                </li>
              ) : (
                filtered.map((item) => {
                  const isSelected = item.name.toLowerCase() === country.trim().toLowerCase();
                  return (
                    <li key={item.code}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={styles.option}
                        onClick={() => {
                          onCountryChange(item.name, item.dial);
                          setOpen(false);
                        }}
                      >
                        <span>{item.name}</span>
                        {isSelected && (
                          <span className={styles.optionCheck} aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${idPrefix}-port`}>
          {portLabel}
        </label>
        <input
          id={`${idPrefix}-port`}
          name="destinationPort"
          type="text"
          className={styles.input}
          placeholder={portPlaceholder}
          value={port}
          onChange={(e) => onPortChange(e.target.value)}
        />
      </div>
    </div>
  );
}

interface VolumeSelectorProps {
  readonly label: string;
  readonly options: ReadonlyArray<{ readonly key: VolumeOptionKey; readonly label: string }>;
  readonly selectedKey: VolumeOptionKey | "";
  readonly customValue: string;
  readonly customPlaceholder: string;
  readonly onSelectKey: (key: VolumeOptionKey) => void;
  readonly onCustomChange: (value: string) => void;
}

export function VolumeSelector({
  label,
  options,
  selectedKey,
  customValue,
  customPlaceholder,
  onSelectKey,
  onCustomChange,
}: VolumeSelectorProps): React.JSX.Element {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <div className={styles.volumeGrid} role="radiogroup" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            role="radio"
            aria-checked={selectedKey === opt.key}
            className={styles.volumeBtn}
            onClick={() => onSelectKey(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {selectedKey === "custom" && (
        <input
          name="volumeCustom"
          type="text"
          required
          className={styles.input}
          placeholder={customPlaceholder}
          value={customValue}
          onChange={(e) => onCustomChange(e.target.value)}
        />
      )}
    </div>
  );
}

interface WhatsAppFieldProps {
  readonly id: string;
  readonly label: string;
  readonly placeholder: string;
  readonly locale: string;
  readonly dialCode: string;
  readonly phone: string;
  readonly onDialCodeChange: (value: string) => void;
  readonly onPhoneChange: (value: string) => void;
}

export function WhatsAppField({
  id,
  label,
  placeholder,
  locale,
  dialCode,
  phone,
  onDialCodeChange,
  onPhoneChange,
}: WhatsAppFieldProps): React.JSX.Element {
  const countries = useMemo(() => getCountryOptions(locale), [locale]);
  const uniqueDials = useMemo(() => {
    const seen = new Set<string>();
    return countries.filter((c) => {
      if (seen.has(c.dial)) return false;
      seen.add(c.dial);
      return true;
    });
  }, [countries]);

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.whatsappRow}>
        <select
          aria-label="Country code"
          className={styles.select}
          value={dialCode}
          onChange={(e) => onDialCodeChange(e.target.value)}
        >
          {uniqueDials.map((c) => (
            <option key={`${c.code}-${c.dial}`} value={c.dial}>
              {c.code} {c.dial}
            </option>
          ))}
        </select>
        <input
          id={id}
          name="whatsapp"
          type="tel"
          autoComplete="tel-national"
          className={styles.input}
          placeholder={placeholder}
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
        />
      </div>
    </div>
  );
}

interface AdditionalDetailsFieldProps {
  readonly id: string;
  readonly toggleLabel: string;
  readonly hideLabel: string;
  readonly placeholder: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

export function AdditionalDetailsField({
  id,
  toggleLabel,
  hideLabel,
  placeholder,
  value,
  onChange,
}: AdditionalDetailsFieldProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={styles.field}>
      <button
        type="button"
        className={styles.detailsToggle}
        aria-expanded={expanded}
        aria-controls={`${id}-panel`}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        <span>{expanded ? hideLabel : toggleLabel}</span>
      </button>
      {expanded && (
        <div id={`${id}-panel`} className={styles.detailsBody}>
          <textarea
            id={id}
            name="notes"
            className={styles.textarea}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}

interface EnquirySuccessPanelProps {
  readonly title: string;
  readonly message: string;
  readonly actionLabel: string;
  readonly onReset: () => void;
}

export function EnquirySuccessPanel({
  title,
  message,
  actionLabel,
  onReset,
}: EnquirySuccessPanelProps): React.JSX.Element {
  return (
    <div className={styles.successCard} role="status" aria-live="polite">
      <span className={styles.successBadge} aria-hidden="true">
        ✓
      </span>
      <h3 className={styles.successTitle}>{title}</h3>
      <p className={styles.successText}>{message}</p>
      <button type="button" className={styles.successBtn} onClick={onReset}>
        {actionLabel}
      </button>
    </div>
  );
}
