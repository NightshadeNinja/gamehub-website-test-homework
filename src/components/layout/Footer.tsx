'use client';

import Link from 'next/link';
import { Gamepad2, Github, Heart } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t bg-background/50">
      <div className="container flex flex-col items-center justify-between gap-4 py-6 px-4 md:h-16 md:flex-row">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Gamepad2 className="h-4 w-4 text-primary" />
          <span className="font-bold">GameHub</span>
          <span>·</span>
          <span>基於 Next.js 15 + Supabase 建構</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="https://github.com" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors" aria-label="GitHub">
            <Github className="h-4 w-4" />
          </Link>
          <span className="flex items-center gap-1">
            <Heart className="h-4 w-4 text-red-500" />
            用心製作
          </span>
        </div>
      </div>
    </footer>
  );
}