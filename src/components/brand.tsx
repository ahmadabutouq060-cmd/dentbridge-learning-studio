import { Link } from "@tanstack/react-router";
import logo from "@/assets/dentbridge-logo.png.asset.json";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <rect width="40" height="40" rx="11" fill="var(--primary)" />
      <path
        d="M8 17c3.5-6 8-9 12-9s8.500 3 12 9"
        fill="none"
        stroke="var(--hero)"
        strokeWidth="2.200"
        strokeLinecap="round"
      />
      <path
        d="M20 15c-2.200 0-4.300-1.600-6.300-.800-3.200 1.300-2.200 5.200-1.400 8 .700 2.500.800 7 2.600 8 1.400.800 1.900-5.600 5.100-5.600s3.700 6.400 5.100 5.600c1.800-1 1.900-5.500 2.600-8 .800-2.800 1.800-6.700-1.400-8-2-.800-4.100.800-6.300.800Z"
        fill="var(--primary-foreground)"
      />
    </svg>
  );
}

export function Brand({ to = "/" as "/" | "/dashboard" }: { to?: "/" | "/dashboard" }) {
  return (
    <Link to={to} className="brand" aria-label="DENTBRIDGE">
      <img src={logo.url} alt="" width={186} height={114} className="brand-logo" />
      <span className="brand-wording">
        DENTBRIDGE
        <span className="brand-light">Learn · Practice · Diagnose · Improve</span>
      </span>
    </Link>
  );
}
