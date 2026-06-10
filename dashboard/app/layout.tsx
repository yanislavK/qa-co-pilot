import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'QA Pilot',
  description: 'AI-powered test case generator for QA engineers',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <nav className="border-b border-[#1e1e2e] px-6 py-4 flex items-center gap-3">
          <span className="bg-violet-600 text-white text-xs font-bold px-2 py-1 rounded">QA</span>
          <span className="font-semibold text-[#f0f0ff]">Pilot</span>
        </nav>
        <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
