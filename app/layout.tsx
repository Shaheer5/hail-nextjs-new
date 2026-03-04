import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'أمانة منطقة حائل — البرامج التحولية',
  description: 'محفظة برامج أمانة منطقة حائل — البرامج التحولية 2026–2030',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="overflow-hidden w-screen h-screen bg-[#050d12]">
        {children}
      </body>
    </html>
  );
}
