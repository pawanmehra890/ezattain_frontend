import { PublicLayout } from "@/components/layout/PublicLayout";
import Link from "next/link";

export const metadata = {
  title: "Terms of Service | EzAttain",
  description: "Terms of Service for EzAttain",
};

const sections = [
  {
    title: "1. Use of Services",
    intro: "You agree to use our services only for lawful purposes.",
    subIntro: "You may not:",
    items: [
      "Violate laws or regulations",
      "Attempt unauthorized access",
      "Distribute harmful software",
      "Interfere with service operations",
    ],
  },
  {
    title: "2. Accounts",
    text: "You are responsible for maintaining account confidentiality.",
  },
  {
    title: "3. Subscription / Payments",
    intro: "If applicable:",
    items: [
      "Fees are billed according to your selected plan",
      "Payments are non-refundable unless stated otherwise",
    ],
  },
  {
    title: "4. Intellectual Property",
    text: "All content; software, branding, and logos are property of EzAttain.",
  },
  {
    title: "5. Data Responsibility",
    text: "Clients are responsible for ensuring they have legal rights to upload and manage their data.",
  },
  {
    title: "6. Service Availability",
    text: "We strive for uptime but do not guarantee uninterrupted service.",
  },
  {
    title: "7. Limitation of Liability",
    text: "EzAttain is not liable for indirect, incidental, or consequential damages.",
  },
  {
    title: "8. Termination",
    text: "We may suspend or terminate access for violations.",
  },
  {
    title: "9. Governing Law",
    text: "These terms are governed by the laws of the State of New York.",
  },
];

export default function TermsPage() {
  return (
    <PublicLayout>
      <div className="min-h-screen bg-background py-20">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Header */}
          <div className="mb-12 text-center">
            <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-gradient-to-r from-[hsl(var(--coral))]/10 to-[hsl(var(--purple))]/10 text-[hsl(var(--magenta))] border border-[hsl(var(--magenta))]/20 mb-4">
              Legal
            </span>
            <h1 className="text-4xl font-bold text-foreground mb-3">Terms &amp; Conditions</h1>
            <p className="text-muted-foreground text-sm">Effective Date: 03/18/2026</p>
          </div>

          {/* Intro */}
          <div className="mb-8 p-5 rounded-2xl bg-muted/40 border border-border text-sm text-muted-foreground leading-relaxed">
            Welcome to EzAttain. By accessing or using our website and services, you agree to these Terms.
          </div>

          {/* Sections */}
          <div className="space-y-10">
            {sections.map((section) => (
              <div key={section.title}>
                <h2 className="text-xl font-semibold text-foreground mb-3 pb-2 border-b border-border">
                  {section.title}
                </h2>

                {"text" in section && section.text && (
                  <p className="text-muted-foreground text-sm leading-relaxed">{section.text}</p>
                )}

                {"intro" in section && section.intro && (
                  <p className="text-muted-foreground text-sm mb-3 font-medium">{section.intro}</p>
                )}
                {"subIntro" in section && section.subIntro && (
                  <p className="text-muted-foreground text-sm mb-3 mt-1">{section.subIntro}</p>
                )}
                {"items" in section && section.items && (
                  <ul className="space-y-1.5">
                    {section.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--purple))] flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            {/* Contact Section */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-3 pb-2 border-b border-border">
                10. Contact
              </h2>
              <div className="p-5 rounded-2xl bg-gradient-to-r from-[hsl(var(--coral))]/5 to-[hsl(var(--purple))]/5 border border-[hsl(var(--magenta))]/15 space-y-1 text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">EzAttain</p>
                <a href="mailto:info@ezattain.com" className="text-[hsl(var(--magenta))] hover:underline">
                  info@ezattain.com
                </a>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-12 pt-8 border-t border-border text-center text-xs text-muted-foreground space-x-4">
            <Link href="/privacy" className="hover:text-[hsl(var(--magenta))] transition-colors">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link href="/" className="hover:text-[hsl(var(--magenta))] transition-colors">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
