import type { Metadata } from "next";
import { notFound } from "next/navigation";
import React from "react";
import { SiteFooter } from "@/components/common/SiteFooter";
import { SiteHeader } from "@/components/common/SiteHeader";
import { CertificationWall } from "@/components/certifications/CertificationWall";
import { CERTIFICATIONS_COPY } from "@/data/certifications";
import { isLocale, type Locale } from "@/i18n/config";
import { pageMetadata } from "@/seo/metadata";

export async function generateMetadata({ params }: { params: Promise<{ lang: Locale }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return pageMetadata(lang, "/certifications", CERTIFICATIONS_COPY[lang].meta);
}

export default async function CertificationsPage({ params }: { params: Promise<{ lang: Locale }> }): Promise<React.JSX.Element> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <>
      <SiteHeader variant="internal" />
      <main id="main-content">
        <CertificationWall copy={CERTIFICATIONS_COPY[lang]} />
      </main>
      <SiteFooter />
    </>
  );
}
