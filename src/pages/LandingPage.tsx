import { useNavigate } from 'react-router-dom';
import {
  Video,
  Activity,
  FileText,
  Wifi,
  Bot,
  FilePlus,
  Mail,
  ChevronRight,
} from 'lucide-react';
import { useLocale, SUPPORTED_LOCALES, type LocaleCode } from '@/i18n';

// ─── Design-token helper classes ────────────────────────────────────────────
//
// All color/font values resolve to the CSS custom properties in index.css.
// Do NOT reach for Tailwind's built-in color scale (slate-*, emerald-*) here —
// use the token names below. If you need a new color, add it to @theme first.
//
// bg         → bg-(--color-bg)
// surface    → bg-(--color-surface)
// surface-m  → bg-(--color-surface-muted)
// text-h     → text-(--color-text-primary)
// text-body  → text-(--color-text-body)
// text-muted → text-(--color-text-muted)
// accent     → bg-(--color-accent)  /  text-(--color-accent)
// border     → border-(--color-border)
// font-head  → font-(--font-heading)
// font-body  → font-(--font-body)

export default function LandingPage() {
  const navigate = useNavigate();
  const [t, locale, setLocale] = useLocale();

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-body)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* ── Navigation ─────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-bg) 90%, transparent)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        {/* Logo + wordmark */}
        {/* TODO: Replace SVG with real PHMDS logo when available. Current mark is a
            placeholder leaf-cross motif — not a heartbeat-monitor glyph. */}
        <div className="flex items-center gap-3 shrink-0">
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            <rect x="14" y="2" width="4" height="28" rx="2" fill="var(--color-text-primary)" />
            <rect x="2" y="14" width="28" height="4" rx="2" fill="var(--color-text-primary)" />
            <circle cx="16" cy="16" r="5" fill="var(--color-accent)" />
          </svg>
          <span
            className="text-xl font-semibold tracking-tight"
            style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
          >
            PHMDS
          </span>
        </div>

        {/* Nav links — hidden on small screens */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Primary">
          {[
            { href: '#features', label: t.nav.features },
            { href: '#how-it-works', label: t.nav.howItWorks },
            { href: '#impact', label: t.nav.impact },
          ].map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="text-sm font-medium transition-colors"
              style={{ color: 'var(--color-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Right side: language selector + log in */}
        <div className="flex items-center gap-4">
          {/*
           * Language selector — rendered as plain text segments, not flag icons.
           * TODO: Confirm pilot region language set with team before shipping a
           * translated build. Currently: EN · हिन्दी · ಕನ್ನಡ (Karnataka pilot assumption).
           */}
          <div
            className="hidden md:flex items-center gap-1 text-sm"
            style={{ color: 'var(--color-text-muted)' }}
            role="group"
            aria-label="Language selector"
          >
            {SUPPORTED_LOCALES.map((loc, i) => (
              <span key={loc.code} className="flex items-center gap-1">
                {i > 0 && <span aria-hidden="true" style={{ color: 'var(--color-border)' }}>·</span>}
                <button
                  onClick={() => setLocale(loc.code as LocaleCode)}
                  className="transition-colors hover:underline underline-offset-2"
                  style={{
                    color: locale === loc.code ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                    fontWeight: locale === loc.code ? 600 : 400,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    fontFamily: 'var(--font-body)',
                  }}
                  aria-current={locale === loc.code ? 'true' : undefined}
                >
                  {loc.label}
                </button>
              </span>
            ))}
          </div>

          {/* Log in button */}
          {/* TODO: route to /login once a unified login page is built. Currently /admin. */}
          <button
            id="nav-login-btn"
            onClick={() => navigate('/admin')}
            className="text-sm font-medium transition-all"
            style={{
              color: 'var(--color-text-primary)',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              padding: '6px 16px',
              backgroundColor: 'transparent',
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.backgroundColor = 'var(--color-surface-muted)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            {t.nav.login}
          </button>
        </div>
      </header>

      {/* ── Hero Section ───────────────────────────────────────────────────── */}
      <section
        className="relative px-6 py-20 lg:py-32 max-w-7xl mx-auto flex flex-col lg:flex-row items-center gap-16"
        aria-label="Introduction"
      >
        {/* Copy column */}
        <div className="flex-1 flex flex-col gap-10 max-w-xl">
          <div className="flex flex-col gap-6">
            <h1
              className="text-4xl lg:text-5xl font-semibold leading-tight"
              style={{
                fontFamily: 'var(--font-heading)',
                color: 'var(--color-text-primary)',
                letterSpacing: '-0.01em',
              }}
            >
              {t.hero.headline}
            </h1>

            <p
              className="text-base lg:text-lg leading-relaxed"
              style={{ color: 'var(--color-text-muted)', maxWidth: '38ch' }}
            >
              {t.hero.body}
            </p>
          </div>

          {/* CTA buttons — min-w not fixed w, so they reflow in translated locales */}
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              id="hero-cta-patient"
              onClick={() => navigate('/patient')}
              className="flex items-center justify-center gap-2 min-w-[10rem] transition-all"
              style={{
                backgroundColor: 'var(--color-accent)',
                color: '#FFFFFF',
                borderRadius: '8px',
                padding: '14px 28px',
                fontWeight: 600,
                fontSize: '1rem',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'var(--font-body)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.backgroundColor = 'var(--color-accent)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {t.hero.ctaPatient}
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              id="hero-cta-doctor"
              onClick={() => navigate('/doctor')}
              className="flex items-center justify-center gap-2 min-w-[10rem] transition-all"
              style={{
                backgroundColor: 'transparent',
                color: 'var(--color-text-primary)',
                borderRadius: '8px',
                padding: '14px 28px',
                fontWeight: 600,
                fontSize: '1rem',
                border: '1px solid var(--color-border)',
                cursor: 'pointer',
                fontFamily: 'var(--font-body)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.backgroundColor = 'var(--color-surface-muted)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {t.hero.ctaDoctor}
            </button>
          </div>
        </div>

        {/* Hero visual — IoT device + dual-cam UI illustration */}
        <div className="flex-1 w-full flex justify-center lg:justify-end">
          <img
            src="/images/hero-device.jpg"
            alt="PHMDS IoT vitals device connected to a laptop showing dual camera feeds and live vitals"
            className="w-full max-w-xl rounded-2xl"
            style={{
              border: '1px solid var(--color-border)',
              boxShadow: '0 4px 24px 0 rgba(27,58,52,0.08)',
            }}
          />
        </div>
      </section>

      {/* ── Features Section ───────────────────────────────────────────────── */}
      <section
        id="features"
        className="py-24"
        style={{ backgroundColor: 'var(--color-surface)' }}
      >
        <div className="max-w-5xl mx-auto px-6">
          {/* Section heading — left-aligned, short accent rule, no centered decorative bar */}
          <div className="mb-16">
            <div
              className="w-8 h-0.5 mb-4"
              style={{ backgroundColor: 'var(--color-accent)' }}
              aria-hidden="true"
            />
            <h2
              className="text-3xl font-semibold"
              style={{
                fontFamily: 'var(--font-heading)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t.features.sectionHeading}
            </h2>
          </div>

          {/* ── Tier 1: Technical differentiators — full-row layout, no card chrome ── */}
          <div className="flex flex-col gap-0">
            {/* Dual-Stream WebRTC */}
            <div
              className="flex flex-col md:flex-row items-start gap-10 py-12"
              style={{ borderBottom: '1px solid var(--color-border)' }}
            >
              <div
                className="flex items-center justify-center shrink-0 w-16 h-16 rounded-xl"
                style={{
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                }}
                aria-hidden="true"
              >
                <Video className="w-7 h-7" style={{ color: 'var(--color-text-primary)' }} />
              </div>
              <div className="flex flex-col gap-3">
                <h3
                  className="text-xl font-semibold"
                  style={{
                    fontFamily: 'var(--font-heading)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {t.features.tier1.webrtc.heading}
                </h3>
                <p
                  className="text-base leading-relaxed max-w-prose"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {t.features.tier1.webrtc.description}
                </p>
              </div>
            </div>

            {/* Live Vitals */}
            <div className="flex flex-col md:flex-row items-start gap-10 py-12">
              <div
                className="flex items-center justify-center shrink-0 w-16 h-16 rounded-xl"
                style={{
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                }}
                aria-hidden="true"
              >
                <Activity className="w-7 h-7" style={{ color: 'var(--color-text-primary)' }} />
              </div>
              <div className="flex flex-col gap-3">
                <h3
                  className="text-xl font-semibold"
                  style={{
                    fontFamily: 'var(--font-heading)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {t.features.tier1.vitals.heading}
                </h3>
                <p
                  className="text-base leading-relaxed max-w-prose"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {t.features.tier1.vitals.description}
                </p>
              </div>
            </div>
          </div>

          {/* ── Tier 2: Supporting features — 2-column list, no card chrome ── */}
          <div
            className="mt-4 pt-12 grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-10"
            style={{ borderTop: '1px solid var(--color-border)' }}
          >
            {[
              { icon: <FileText className="w-5 h-5" />, ...t.features.tier2.intake },
              { icon: <Wifi className="w-5 h-5" />, ...t.features.tier2.rural },
              { icon: <Bot className="w-5 h-5" />, ...t.features.tier2.ai },
              { icon: <FilePlus className="w-5 h-5" />, ...t.features.tier2.rx },
            ].map((item, i) => (
              <div key={i} className="flex gap-4">
                <div
                  className="shrink-0 mt-0.5"
                  style={{ color: 'var(--color-text-muted)' }}
                  aria-hidden="true"
                >
                  {item.icon}
                </div>
                <div>
                  <h4
                    className="font-semibold text-sm mb-1"
                    style={{
                      color: 'var(--color-text-primary)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    {item.heading}
                  </h4>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ───────────────────────────────────────────────────── */}
      <section
        id="how-it-works"
        className="py-24"
        style={{ backgroundColor: 'var(--color-bg)' }}
      >
        <div className="max-w-5xl mx-auto px-6">
          <div className="mb-16">
            <div
              className="w-8 h-0.5 mb-4"
              style={{ backgroundColor: 'var(--color-accent)' }}
              aria-hidden="true"
            />
            <h2
              className="text-3xl font-semibold"
              style={{
                fontFamily: 'var(--font-heading)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t.howItWorks.sectionHeading}
            </h2>
          </div>

          <div className="relative flex flex-col md:flex-row justify-between items-start md:items-start gap-8 md:gap-4">
            {/* Connector line between steps */}
            <div
              className="hidden md:block absolute top-5 left-[8%] right-[8%] h-px -z-0"
              style={{ backgroundColor: 'var(--color-border)' }}
              aria-hidden="true"
            />

            {t.howItWorks.steps.map((step) => (
              <div
                key={step.num}
                className="flex flex-row md:flex-col items-start md:items-center md:text-center gap-5 md:gap-4 flex-1 relative z-10"
              >
                {/* Number circle — accent outline on bg, no neon glow */}
                <div
                  className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-semibold text-base"
                  style={{
                    backgroundColor: 'var(--color-bg)',
                    border: '2px solid var(--color-accent)',
                    color: 'var(--color-accent)',
                    fontFamily: 'var(--font-body)',
                  }}
                  aria-label={`Step ${step.num}`}
                >
                  {step.num}
                </div>
                <div className="text-left md:text-center max-w-[12rem]">
                  <h4
                    className="font-semibold text-base mb-2"
                    style={{
                      color: 'var(--color-text-primary)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    {step.title}
                  </h4>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats / Impact ─────────────────────────────────────────────────── */}
      {/*
       * TODO: Confirm these figures are real pilot data before presenting to the
       * review committee. Currently labeled as "Pilot estimates" in the UI.
       * If confirmed, remove the footnote.
       */}
      <section
        id="impact"
        className="py-16"
        style={{ backgroundColor: 'var(--color-surface-muted)' }}
      >
        <div className="max-w-5xl mx-auto px-6">
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {t.stats.items.map((item, i) => (
              <div
                key={i}
                className="py-10 px-6 text-center"
                style={{
                  borderColor: 'var(--color-border)',
                }}
              >
                <div
                  className="text-4xl lg:text-5xl font-bold mb-2 tracking-tight"
                  style={{
                    fontFamily: 'var(--font-heading)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {item.value}
                </div>
                <div
                  className="text-sm font-medium"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          {/* Footnote — visible qualification of pilot status */}
          <p
            className="text-center text-xs mt-6"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {t.stats.footnote}
          </p>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer
        className="py-12 px-6"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          {/* Attribution */}
          <div className="flex flex-col gap-1">
            <span
              className="font-semibold text-base"
              style={{
                color: 'var(--color-text-primary)',
                fontFamily: 'var(--font-heading)',
              }}
            >
              PHMDS
            </span>
            <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {t.footer.attribution}
            </span>
            <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {t.footer.university}
            </span>
          </div>

          {/* Links */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-8">
            {/* Onboarding videos — placeholder until video URLs are ready */}
            <a
              href="#onboarding-videos"
              className="text-sm font-medium flex items-center gap-1.5 transition-colors"
              style={{ color: 'var(--color-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
            >
              {t.footer.onboardingLink}
            </a>
            <a
              href={`mailto:${t.footer.contact}`}
              className="text-sm font-medium flex items-center gap-1.5 transition-colors"
              style={{ color: 'var(--color-text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.footer.contact}
            </a>
          </div>

          {/* Copyright */}
          <div className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {t.footer.copyright}
          </div>
        </div>
      </footer>
    </div>
  );
}
