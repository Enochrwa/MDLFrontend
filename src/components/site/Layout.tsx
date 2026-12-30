import { CookiePreferencesLink } from "@/components/site/CookiePreferences";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, Search, X } from "lucide-react";
import { Pattern } from "@/components/brand/Pattern";
import { ResponsiveLogo } from "@/components/site/ResponsiveLogo";
import { NoticeBell } from "@/components/site/NoticeBell";
import { ThemeControl } from "@/components/site/ThemeControl";
import { Button } from "@/components/ui/button";
import { footerContact, socialLinks } from "@/lib/company";
import { nav, navGroups } from "@/lib/content";
import { companyName, registrationLine } from "@/lib/legal";
import { LanguageSwitch } from "@/lib/locale";
import { useLocale, useNavLabel } from "@/lib/locale-context";
import { useSession, useSignOut } from "@/lib/session";

/** `priority` is for the logo in the page header, which is on screen at the first paint; the footer one is not. */
export function Logo({
  onDark = false,
  priority = false,
}: {
  onDark?: boolean;
  priority?: boolean;
}) {
  return (
    <Link
      to="/"
      className="group flex shrink-0 items-center gap-3"
      aria-label="Minds Digital Legacy home"
    >
      {/* The navy "L" disappears on a dark background, so on dark the logo sits on a white plate. */}
      <span
        className={
          onDark
            ? "rounded-lg bg-white px-2.5 py-1.5 shadow-sm"
            : "flex items-center dark:-mx-1 dark:rounded-lg dark:bg-white dark:px-1 dark:py-1"
        }
      >
        <ResponsiveLogo
          logo="wordmark"
          alt="MDL"
          sizes="102px"
          priority={priority}
          className="h-9 w-auto transition-transform duration-300 group-hover:scale-105"
        />
      </span>
      <span
        className={`hidden font-display text-[0.8rem] font-semibold leading-tight tracking-tight sm:block ${onDark ? "text-primary-foreground" : "text-primary"}`}
      >
        Minds Digital
        <br />
        <span className={onDark ? "text-accent" : "text-gold-text"}>Legacy</span>
      </span>
    </Link>
  );
}

function AccountLink({ onClick, inMenu = false }: { onClick?: () => void; inMenu?: boolean }) {
  const session = useSession();
  // While loading (and on the server) show the sign-in link, so markup never depends on the cookie.
  const signedIn = session.status === "authenticated";
  return (
    <Link
      to={signedIn ? "/account" : "/login"}
      onClick={onClick}
      className={
        // In the mobile menu this row must look like its neighbours (same size and weight).
        inMenu
          ? "rounded-md px-3 py-2 font-medium hover:bg-muted"
          : "whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-foreground/80 transition-colors hover:text-primary"
      }
    >
      {signedIn ? "My account" : "Sign in"}
    </Link>
  );
}

/** Shown to signed-in people only; the server and the first paint never include it. */
function LearningLink({ onClick, inMenu = false }: { onClick?: () => void; inMenu?: boolean }) {
  return (
    <Link
      to="/learning"
      onClick={onClick}
      className={
        inMenu
          ? "rounded-md px-3 py-2 font-medium hover:bg-muted"
          : "whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-foreground/80 transition-colors hover:text-primary"
      }
    >
      My learning
    </Link>
  );
}

/** Last row of the mobile menu for a signed-in person. Says so if the server could not be reached. */
function SignOutButton({ onDone }: { onDone: () => void }) {
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const problem = useRef<HTMLParagraphElement>(null);

  // On a short screen the message sits below the visible part of the scrolling menu; bring it into view.
  useEffect(() => {
    if (failed) problem.current?.scrollIntoView?.({ block: "nearest" });
  }, [failed]);

  const click = async () => {
    setBusy(true);
    setFailed(false);
    const ok = await signOut();
    setBusy(false);
    if (ok) onDone();
    else setFailed(true);
  };

  return (
    <div className="mt-1 border-t border-border/70 pt-1">
      <button
        type="button"
        onClick={() => void click()}
        disabled={busy}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-medium hover:bg-muted disabled:opacity-60"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {failed && (
        <p ref={problem} role="alert" className="px-3 pb-1 text-sm text-destructive">
          We could not sign you out. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

/** A button that shows a short list of pages. Plain links, so Tab moves through them as anywhere else. */
function NavGroup({ group: [id, english, items] }: { group: (typeof navGroups)[number] }) {
  const label = useNavLabel();
  const panel = useId();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setOpen(false), [path]);
  const here = items.some(([to]) => path === to || path.startsWith(`${to}/`));
  return (
    <div
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        e.currentTarget.querySelector("button")?.focus();
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={(e) => {
          e.currentTarget.focus(); // Safari does not, and closing relies on focus leaving.
          setOpen(!open);
        }}
        className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm hover:text-primary ${here ? "font-semibold text-primary underline decoration-accent decoration-2 underline-offset-[10px]" : "font-medium text-foreground/75"}`}
      >
        {label(id, english)}
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
      <ul
        id={panel}
        hidden={!open}
        // Keeps focus on the button while a link is pressed, so the list does not close under the pointer.
        onMouseDown={(e) => e.preventDefault()}
        className="absolute left-0 top-full mt-1 min-w-48 rounded-lg border border-border bg-background p-1 shadow-lg"
      >
        {items.map(([to, name]) => (
          <li key={to}>
            <Link
              to={to}
              onClick={() => setOpen(false)}
              className="block whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"
              activeProps={{ className: "text-primary font-semibold" }}
            >
              {label(to, name)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteHeader() {
  const label = useNavLabel();
  const [open, setOpen] = useState(false);
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the menu and puts the focus back on its button, as people using a keyboard expect.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="container-mdl flex h-16 items-center justify-between gap-4">
        <Logo priority />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {navGroups.map((g) => (
            <NavGroup key={g[0]} group={g} />
          ))}
        </nav>
        <div className="hidden items-center gap-1 lg:flex xl:gap-2">
          <Link to="/search" aria-label="Search the site" className="rounded-lg p-2 hover:bg-muted">
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>
          <LanguageSwitch />
          <ThemeControl compact />
          {session.status === "authenticated" && (
            <>
              <LearningLink />
              <NoticeBell />
            </>
          )}
          <AccountLink />
          <Button asChild variant="gold">
            <Link to="/contact">{label("/contact", "Contact us")}</Link>
          </Button>
        </div>
        {session.status === "authenticated" && (
          <span className="ml-auto lg:hidden">
            <NoticeBell onClick={() => setOpen(false)} />
          </span>
        )}
        <button
          ref={toggleRef}
          type="button"
          className="-mr-2 p-2 lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls={menuId}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        // The header is sticky, so a menu taller than the screen could not be scrolled. Cap it and let it scroll.
        <nav
          id={menuId}
          aria-label="Menu"
          className="container-mdl flex max-h-[calc(100dvh-4rem)] flex-col gap-1 overflow-y-auto overscroll-contain pb-4 lg:hidden"
        >
          <Link
            to="/search"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-md px-3 py-2 font-medium hover:bg-muted"
          >
            <Search className="h-4 w-4" aria-hidden="true" /> Search
          </Link>
          {navGroups.map(([id, english, items]) => (
            <div key={id}>
              <p
                id={`${menuId}${id}`}
                className="px-3 pt-2 text-xs font-semibold text-muted-foreground"
              >
                {label(id, english)}
              </p>
              <ul aria-labelledby={`${menuId}${id}`}>
                {items.map(([to, name]) => (
                  <li key={to}>
                    <Link
                      to={to}
                      onClick={() => setOpen(false)}
                      className="block rounded-md px-3 py-2 font-medium hover:bg-muted"
                    >
                      {label(to, name)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link
            to="/contact"
            onClick={() => setOpen(false)}
            className="rounded-md px-3 py-2 font-medium hover:bg-muted"
          >
            {label("/contact", "Contact")}
          </Link>
          {session.status === "authenticated" && (
            <LearningLink inMenu onClick={() => setOpen(false)} />
          )}
          <ThemeControl />
          <LanguageSwitch className="px-3 py-2" />
          <AccountLink inMenu onClick={() => setOpen(false)} />
          {session.status === "authenticated" && <SignOutButton onDone={() => setOpen(false)} />}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const label = useNavLabel();
  return (
    <footer className="brand-surface print:hidden bg-primary text-primary-foreground">
      <div className="zigzag-edge rotate-180 text-primary" aria-hidden="true" />
      <div className="container-mdl grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo onDark />
          <p className="mt-5 max-w-sm text-primary-foreground/70">
            Empowering Digital Skills, Simplifying Your Daily Work.
          </p>
        </div>
        <div>
          <p className="font-display text-sm font-semibold text-accent">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm text-primary-foreground/80">
            {nav.slice(0, 4).map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="hover:text-accent">
                  {label(n.to, n.label)}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/guides" className="hover:text-accent">
                Guides
              </Link>
            </li>
            <li>
              <Link to="/impact" className="hover:text-accent">
                Impact
              </Link>
            </li>
            <li>
              <Link to="/members" className="hover:text-accent">
                Members
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-display text-sm font-semibold text-accent">Get involved</p>
          <ul className="mt-4 space-y-2.5 text-sm text-primary-foreground/80">
            {nav.slice(4).map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="hover:text-accent">
                  {label(n.to, n.label)}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/partners" className="hover:text-accent">
                Partner with us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-accent">
                Contact
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-primary-foreground/10 py-5 text-center text-xs text-primary-foreground/60">
        © {new Date().getFullYear()} {companyName()}.{" "}
        {registrationLine() ? `${registrationLine()}. ` : ""}
        {footerContact()}.{" "}
        {socialLinks().map((p) => (
          <a
            key={p.url}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer me"
            className="mr-2 underline hover:text-accent"
          >
            {p.label}
          </a>
        ))}
        <Link to="/privacy" className="underline hover:text-accent">
          Privacy notice
        </Link>
        {" · "}
        <Link to="/terms" className="underline hover:text-accent">
          Terms of Service
        </Link>
        {" · "}
        <Link to="/support" className="underline hover:text-accent">
          Help
        </Link>
        {" · "}
        <a href="/docs/index.html" className="underline hover:text-accent">
          Documentation
        </a>
        {" · "}
        <Link to="/status" className="underline hover:text-accent">
          Status
        </Link>
        {" · "}
        <CookiePreferencesLink className="underline hover:text-accent" />
      </div>
    </footer>
  );
}

export function PageHero({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <section className="brand-surface relative overflow-hidden bg-primary text-primary-foreground">
      <div
        className="absolute inset-y-0 right-0 hidden w-1/2 md:block"
        style={{
          maskImage: "linear-gradient(to right, transparent, black 70%)",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 70%)",
        }}
        aria-hidden="true"
      >
        <Pattern interactive cell={44} progress={0.22} />
      </div>
      <div className="container-mdl relative py-16 md:py-24">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="animate-rise mt-4 max-w-3xl text-4xl md:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg text-primary-foreground/75">{text}</p>
      </div>
    </section>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="mb-10 max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-3xl text-primary md:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-muted-foreground">{text}</p>}
    </div>
  );
}
