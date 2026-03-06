import './globals.css';

export const metadata = {
  title: 'HiP-3 Spread Analyzer',
  description: 'Real-time executable spread analysis for Hyperliquid HiP-3 assets'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg-primary text-slate-200 antialiased">
        {children}
      </body>
    </html>
  );
}
