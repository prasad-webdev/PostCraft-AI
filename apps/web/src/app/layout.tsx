import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/providers/auth-provider';
import { MaintenanceGate } from '@/components/maintenance/maintenance-gate';
import { ToastProvider } from '@/components/ui/toast';

export const metadata: Metadata = {
  title: 'PostCraft AI — AI-Powered Content Crafting',
  description:
    'All-in-one AI-powered LinkedIn content creation platform. Write better posts, design stunning visuals, build carousels, and manage your content workflow.',
  icons: {
    icon: '/brand/postcraft-icon.png',
    apple: '/brand/postcraft-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <ToastProvider>
          <AuthProvider>
            <MaintenanceGate>{children}</MaintenanceGate>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
