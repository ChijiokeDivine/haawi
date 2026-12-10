import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";




// Self-hosted variable font (latin subset) so the build never depends on
// fetching fonts.googleapis.com at build time (which fails intermittently on
// Vercel and produces `module-not-found` errors for the generated font CSS).
const manrope = localFont({
  src: "./fonts/Manrope-Variable.woff2",
  variable: "--font-Manrope",
  weight: "200 800",
  display: "swap",
});

// Englebert (Google Fonts, latin subset) is self-hosted for the same reason: no
// build-time dependency on fonts.googleapis.com. Used for headings and the
// site header, while Manrope remains the default body font. Englebert ships a
// single 400 weight, so bolder headings are synthesized by the browser.
const englebert = localFont({
  src: "./fonts/Englebert-Regular.woff2",
  variable: "--font-Englebert",
  weight: "400",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://haawi.xyz";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Haawi - Self-custodial giving funds on QDay Aevum",
    template: "%s | Haawi",
  },
  description:
    "Haawi gives donors a personal onchain fund for giving. Deposit tUSD8, grant to any registered nonprofit, and keep custody of your money the whole time. No platform approval, no custody fee, built on the QDay Aevum testnet.",
  keywords: [
    "Haawi",
    "donor-advised fund",
    "onchain giving",
    "crypto philanthropy",
    "self-custodial",
    "tUSD8",
    "QDay Aevum",
    "nonprofit registry",
    "EIP-712 grants",
    "giving fund",
    "decentralized philanthropy",
    "nonprofit payments",
  ],
  authors: [{ name: "Haawi", url: siteUrl }],
  creator: "Haawi",
  publisher: "Haawi",
  applicationName: "Haawi",
  generator: "Next.js",
  category: "Finance",
  classification: "Finance / Philanthropy / Web3",

  icons: {
    icon: [
      {
        url: "/favicon.svg",
        type: "image/svg+xml",
      },
    ],
    shortcut: ["/favicon.svg"],
  },

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Haawi",
    title: "Haawi - Self-custodial giving funds on QDay Aevum",
    description:
      "Open a personal giving fund, deposit tUSD8, and grant to any registered nonprofit. Your wallet signs every grant, and you keep custody.",
  },

  twitter: {
    card: "summary_large_image",
    title: "Haawi - Self-custodial giving funds on QDay Aevum",
    description:
      "Open a personal giving fund, deposit tUSD8, and grant to any registered nonprofit. Your wallet signs every grant, and you keep custody.",
  },

  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  formatDetection: {
    telephone: false,
    email: false,
    address: false,
    date: false,
    url: false,
  },

};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  

  return (
    <html lang="en" className={`${manrope.variable} ${englebert.variable} h-full antialiased`}>
      <body className={`${manrope.className} min-h-full flex flex-col`}>
        {children}
      </body>
    </html>
    
  );
}