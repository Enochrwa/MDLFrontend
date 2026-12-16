/**
 * The fonts a page needs for its first paint (docs/25, Sprint 15, P1).
 *
 * Only these two are preloaded: Onest regular (all body text) and Unbounded semibold (every heading). The
 * other two faces are declared in `styles.css` and download only on a page that uses them. Preloading a font a
 * page does not paint wastes the visitor's data, so adding a third entry here needs a reason in the pull request.
 *
 * The `?url` imports give the same hashed address the stylesheet's `url()` produces, so the preload is used
 * rather than fetched twice (a test compares them).
 */
import onestRegular from "@/assets/fonts/onest-latin-400.woff2?url";
import unboundedSemibold from "@/assets/fonts/unbounded-latin-600.woff2?url";

export const FIRST_PAINT_FONTS: readonly string[] = [onestRegular, unboundedSemibold];
