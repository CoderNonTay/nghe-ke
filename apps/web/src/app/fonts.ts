import { Be_Vietnam_Pro, Literata, Newsreader } from "next/font/google";

export const ltDisplay = Newsreader({
  subsets: ["latin", "vietnamese"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-lt-display",
});

export const ltRead = Literata({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-lt-read",
});

export const ltUi = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-lt-ui",
});
