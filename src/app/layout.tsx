import type {Metadata} from 'next';
import './globals.css';
import { ProductLanguageProvider } from '@/components/product-language';
import { Toaster } from "@/components/ui/toaster";
import { PublicTelemetry } from '@/components/public-telemetry';
import { publicProductApproved } from '@/lib/public-product';

export const metadata: Metadata = {
  title: 'Motivationsboost | KI-Bewerbungsplattform',
  robots: { index: false, follow: false },
  description: 'KI-Karrierebegleiter in Entwicklung: Kompetenzen prüfen, Bewerbungsunterlagen individuell gestalten und Interviews vorbereiten. Entwicklung im Umfeld von TH Analytica.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const production = process.env.VERCEL_ENV === 'production' && publicProductApproved();
  return (
    <html lang="de" className="h-full">
      <body className="font-sans antialiased h-full">
        <ProductLanguageProvider canonicalLanding={publicProductApproved()}>
          {children}
          {production && <PublicTelemetry analytics={process.env.MOTIVATIONS_WEB_ANALYTICS_ENABLED === 'true'}
            speed={process.env.MOTIVATIONS_SPEED_INSIGHTS_ENABLED === 'true'} />}
        </ProductLanguageProvider>
        <Toaster />
      </body>
    </html>
  );
}
