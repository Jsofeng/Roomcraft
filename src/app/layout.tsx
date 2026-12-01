import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RoomCraft 3D — AI Room Modeler & Furniture Planner',
  description:
    'Turn room photos into scaled 3D spaces, drop in real-world product links, and get AI interior layout advice.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full overflow-hidden bg-slate-100 text-slate-900">
        {children}
      </body>
    </html>
  );
}
