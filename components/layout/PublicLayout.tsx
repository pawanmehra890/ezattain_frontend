'use client';

import { ReactNode, useState, useEffect } from "react";
import Link from "next/link";
import { LogIn, Menu, Moon, Sun, X } from "lucide-react";
import Image from "next/image";
import { useTheme } from "next-themes";

interface PublicLayoutProps {
  children: ReactNode;
}

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function PublicLayout({ children }: PublicLayoutProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center">
              <Image src="/logo.png" alt="ShelterCare Logo" width={120} height={48} className="h-12 w-auto" />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-6">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-muted-foreground hover:text-primary transition-colors font-medium relative group"
                >
                  {link.label}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--purple))] group-hover:w-full transition-all duration-300" />
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              {mounted && (
                <button
                  onClick={() => {
                    setTheme(theme === "dark" ? "light" : "dark");
                    localStorage.setItem('theme-manually-set', 'true');
                  }}
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  aria-label="Toggle theme"
                >
                  {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                </button>
              )}
              <Link href="/login" className="hidden md:flex items-center gap-2 bg-gradient-to-r from-[hsl(var(--coral))] via-[hsl(var(--magenta))] to-[hsl(var(--purple))] hover:opacity-90 transition-all hover:scale-105 shadow-lg text-white font-medium px-4 py-2 rounded-lg text-sm">
                <LogIn className="w-4 h-4" />
                Login
              </Link>

              {/* Mobile Menu Toggle */}
              <button
                onClick={() => setIsOpen(!isOpen)}
                className="md:hidden p-2 rounded-lg hover:bg-muted transition-colors cursor-pointer"
              >
                {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isOpen && (
          <div className="md:hidden bg-background/95 backdrop-blur-md border-t border-border px-4 py-4">
            <nav className="flex flex-col gap-2">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className="text-foreground hover:text-primary transition-colors font-medium py-3 px-4 rounded-xl hover:bg-primary/5"
                >
                  {link.label}
                </Link>
              ))}
              <Link href="/login" onClick={() => setIsOpen(false)}>
                <button className="w-full mt-2 flex items-center justify-center gap-2 bg-gradient-to-r from-[hsl(var(--coral))] via-[hsl(var(--magenta))] to-[hsl(var(--purple))] text-white font-medium py-3 rounded-xl">
                  <LogIn className="w-4 h-4" />
                  Login
                </button>
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="pt-16">{children}</main>

      {/* Footer */}
      <footer className="bg-gradient-to-br from-[hsl(var(--sidebar-background))] via-[hsl(var(--purple))]/90 to-[hsl(var(--magenta))]/80 text-white py-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
            <div>
              <div className="flex items-center mb-4">
                <Image src="/logo.png" alt="ShelterCare Logo" width={120} height={48} className="h-12 w-auto brightness-200" />
              </div>
              <p className="text-white/70 text-sm">
                Comprehensive shelter management to streamline your operations and better serve your community.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm">
                {navLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-white/70 hover:text-white transition-colors cursor-pointer">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-4">Account</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/login" className="text-white/70 hover:text-white transition-colors cursor-pointer">Login</Link>
                </li>
                <li>
                  <Link href="/forgot-password" className="text-white/70 hover:text-white transition-colors cursor-pointer">Forgot Password</Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-4">Legal</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/privacy" className="text-white/70 hover:text-white transition-colors cursor-pointer">Privacy Policy</Link>
                </li>
                <li>
                  <Link href="/terms" className="text-white/70 hover:text-white transition-colors cursor-pointer">Terms of Service</Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-4">Contact</h4>
              <ul className="space-y-2 text-sm text-white/70">
                <li>info@ezattain.com</li>
                <li>+1 323-363-9838</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/20 mt-12 pt-8 flex flex-col md:flex-row items-center justify-between gap-3 text-sm text-white/50">
            <span>© {new Date().getFullYear()} EzAttain. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:text-white/80 transition-colors">Privacy Policy</Link>
              <span>·</span>
              <Link href="/terms" className="hover:text-white/80 transition-colors">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
