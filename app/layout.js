import "./globals.css";

// Satoshi (Indian Type Foundry, free for commercial use), served by Fontshare.
const SATOSHI = "https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap";

export const metadata = {
  title: "Sri Harsha — Product Designer",
  description: "Product designer who can't resist a good change."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href={SATOSHI} />
      </head>
      <body>{children}</body>
    </html>
  );
}
