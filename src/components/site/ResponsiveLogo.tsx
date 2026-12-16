/**
 * The two logos, sent at the size they are drawn (docs/25, Sprint 15, P2).
 *
 * `srcset` offers AVIF, then WebP, then the original PNG. The browser takes the first format it understands and
 * the smaller of the two widths that still covers the screen, so a phone no longer downloads a 640 px image to
 * paint one 100 px wide. `width` and `height` are the PNG's own, which lets the browser reserve the space before the
 * file arrives (no layout shift); CSS still sets the drawn size.
 *
 * `priority` is for a logo that is on screen at the first paint (the header): it is fetched at once and ahead of
 * other images. Every other use is `lazy`, so one in a hidden or distant part of the page is not fetched until it
 * is needed. The files are made by `scripts/make-brand-images.py`.
 *
 * The brand imports end in `?no-inline`: Vite turns any asset under 4 KB into a base64 string inside the
 * JavaScript, and the smallest AVIF is just under that. Inlined, it would be downloaded by every visitor whether
 * the browser used it or not, and its commas would break the `srcset` list. `check-bundle-size.mjs` fails the
 * build if an image or font is ever inlined.
 */
import { LOGOS, type LogoName } from "./logos";

const srcSet = (files: readonly [string, number][]) =>
  files.map(([url, width]) => `${url} ${String(width)}w`).join(", ");

export function ResponsiveLogo({
  logo,
  alt,
  sizes,
  className,
  priority = false,
}: {
  logo: LogoName;
  alt: string;
  /** How wide the logo is drawn, for example "102px". Tells the browser which file to fetch. */
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  const files = LOGOS[logo];
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(files.avif)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(files.webp)} sizes={sizes} />
      <img
        src={files.png}
        alt={alt}
        width={files.width}
        height={files.height}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        {...(priority ? { fetchPriority: "high" as const } : {})}
        {...(className === undefined ? {} : { className })}
      />
    </picture>
  );
}
