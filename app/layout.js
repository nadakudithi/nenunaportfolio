import "./globals.css";

// Satoshi (Indian Type Foundry, free for commercial use), served by Fontshare.
const SATOSHI = "https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap";
// Jersey 15 (Sarah Cadigan-Fried, OFL): the game's lettering.
const JERSEY = "https://fonts.googleapis.com/css2?family=Jersey+15&display=swap";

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
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={SATOSHI} />
        <link rel="stylesheet" href={JERSEY} />
      </head>
      <body>{children}</body>
    </html>
  );
}
