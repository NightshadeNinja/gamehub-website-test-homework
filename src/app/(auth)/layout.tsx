import Link from 'next/link';
import { Gamepad2 } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2 font-bold text-2xl text-primary">
        <Gamepad2 className="h-8 w-8" />
        <span>GameHub</span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        © 2024 GameHub. 基於 Next.js 15 + Supabase 建構
      </p>
    </div>
  );
}