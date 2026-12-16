/** The logo files and their sizes. `ResponsiveLogo.tsx` draws them; a test checks them. See that file for why the imports end in `?no-inline`. */
import fullPng from "@/assets/mdl-logo-full.png";
import wordmarkPng from "@/assets/mdl-wordmark.png";
import full270Avif from "@/assets/brand/mdl-logo-full-270.avif?no-inline";
import full270Webp from "@/assets/brand/mdl-logo-full-270.webp?no-inline";
import full540Avif from "@/assets/brand/mdl-logo-full-540.avif?no-inline";
import full540Webp from "@/assets/brand/mdl-logo-full-540.webp?no-inline";
import wordmark204Avif from "@/assets/brand/mdl-wordmark-204.avif?no-inline";
import wordmark204Webp from "@/assets/brand/mdl-wordmark-204.webp?no-inline";
import wordmark408Avif from "@/assets/brand/mdl-wordmark-408.avif?no-inline";
import wordmark408Webp from "@/assets/brand/mdl-wordmark-408.webp?no-inline";

export type LogoName = "wordmark" | "full";

interface LogoFiles {
  png: string;
  width: number;
  height: number;
  avif: readonly [string, number][];
  webp: readonly [string, number][];
}

/** Exported so a test can check every file is present and that the widths agree with the files' names. */
export const LOGOS: Record<LogoName, LogoFiles> = {
  wordmark: {
    png: wordmarkPng,
    width: 640,
    height: 227,
    avif: [
      [wordmark204Avif, 204],
      [wordmark408Avif, 408],
    ],
    webp: [
      [wordmark204Webp, 204],
      [wordmark408Webp, 408],
    ],
  },
  full: {
    png: fullPng,
    width: 900,
    height: 377,
    avif: [
      [full270Avif, 270],
      [full540Avif, 540],
    ],
    webp: [
      [full270Webp, 270],
      [full540Webp, 540],
    ],
  },
};
