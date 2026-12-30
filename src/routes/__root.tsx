import { referralApi } from "@/lib/referrals";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { AccountLanguage, LocaleProvider, TranslationNotice } from "@/lib/locale";
import { THEME_SCRIPT } from "@/lib/theme";
import { useEffect } from "react";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { FIRST_PAINT_FONTS } from "@/lib/fonts";
import { SiteHeader, SiteFooter } from "@/components/site/Layout";
import { Toaster } from "@/components/ui/sonner";
import { OfflineSync } from "@/components/offline/OfflineSync";
import { FeedbackWidget } from "@/components/site/FeedbackWidget";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * The page is shown before React has attached to it. A form submitted in that gap is sent by the browser itself, as
 * a GET, which writes what the person typed (email and password included) into the address bar, history and logs.
 * This runs before anything else and cancels such submits; the page marks itself ready once React is in control.
 */
const HOLD_SUBMITS_UNTIL_READY = `document.addEventListener("submit",function(e){if(!window.__mdlReady)e.preventDefault()},true)`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Minds Digital Legacy (MDL)" },
      {
        name: "description",
        content:
          "Technology solutions, digital training, internships and corporate programs in Rwanda.",
      },
      { name: "author", content: "Minds Digital Legacy" },
      { name: "theme-color", content: "#14213d" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      // The two faces every page paints first: body text and headings. The others load only when used.
      // Fonts are fetched in anonymous CORS mode even from the same origin, so the preload needs `crossOrigin`.
      ...FIRST_PAINT_FONTS.map((href) => ({
        rel: "preload",
        href,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      })),
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [{ children: THEME_SCRIPT }, { children: HOLD_SUBMITS_UNTIL_READY }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // The theme script sets a class on <html> before React starts; that difference is expected.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    (window as unknown as { __mdlReady?: boolean }).__mdlReady = true;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider>
        <AccountLanguage />
        <TranslationNotice />
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <AnnouncementBanner />
        <SiteHeader />
        <main className="min-h-[60vh]">
          <Outlet />
        </main>
        <SiteFooter />
        <FeedbackWidget />
        <Toaster />
        <OfflineSync />
      </LocaleProvider>
    </QueryClientProvider>
  );
}

/** Staff-controlled notice (maintenance, new intake). Plain text only, so nothing it contains is ever interpreted as markup. */
function AnnouncementBanner() {
  const site = useQuery({
    queryKey: ["site"],
    enabled: typeof window !== "undefined",
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const r = await referralApi.site();
      return r.ok ? r.data : null;
    },
  });
  const message = site.data?.announcement;
  if (!message) return null;
  return (
    <div role="status" className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
      {message}
    </div>
  );
}
