"use client";

import { isMunicipalityViewEnabled } from "@waste/api-client";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@waste/ui";
import type { TenantConfig } from "../lib/tenant-config";
import type { CitizenView } from "./citizen-pilot";

type SiteHeaderProps = {
  addressLabel?: string;
  config: TenantConfig;
  tenantKey: string;
  view: CitizenView;
};

const navigation: { href: string; label: string; view: CitizenView }[] = [
  { href: "", label: "Start", view: "home" },
  { href: "/kalender", label: "Kalender", view: "calendar" },
  { href: "/abfall-abc", label: "Abfall-ABC", view: "guide" },
  { href: "/standorte", label: "Standorte", view: "sites" },
  { href: "/services", label: "Services", view: "services" },
];

export function SiteHeader({ addressLabel, config, tenantKey, view }: SiteHeaderProps) {
  const municipalityDisplayName = config.name.replace(/\s*·\s*Pilot\s*$/iu, "");
  const servicesActive = [
    "services",
    "sorting",
    "complaint",
    "bulk",
    "access",
    "containerShop",
  ].includes(view);
  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Zum Hauptinhalt
      </a>
      <div className="header-inner">
        <Link
          aria-label={`${municipalityDisplayName} – Startseite`}
          className="brand-link"
          href={`/${tenantKey}`}
        >
          <Image
            alt={
              config.branding.logoUrl === "/regio-it-logo.png"
                ? "regio iT"
                : `Logo ${config.shortName}`
            }
            className="brand-logo"
            height={59}
            priority
            src={config.branding.logoUrl}
            width={171}
          />
          <span className="brand-copy">
            <strong>Abfall &amp; Recycling</strong>
            <small>{municipalityDisplayName}</small>
          </span>
        </Link>
        <nav className="desktop-nav" aria-label="Hauptnavigation">
          {navigation
            .filter((item) => isMunicipalityViewEnabled(config.enabledFeatures, item.view))
            .map((item) => (
              <Link
                aria-current={
                  view === item.view || (item.view === "services" && servicesActive)
                    ? "page"
                    : undefined
                }
                href={`/${tenantKey}${item.href}`}
                key={item.view}
              >
                {item.label}
              </Link>
            ))}
        </nav>
        <div className="header-context">
          {addressLabel && (
            <Link className="address-label" href={`/${tenantKey}#adresse`}>
              <Icon aria-hidden="true" name="map-pin" />
              <span>
                <small>Abholadresse</small>
                {addressLabel}
              </span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
