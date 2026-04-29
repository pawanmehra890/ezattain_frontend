import { PublicLayout } from "@/components/layout/PublicLayout";
import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | EzAttain",
  description: "Privacy Policy for EzAttain",
};

const sections = [
  {
    title: "1. Information We Collect",
    content: null,
    subsections: [
      {
        title: "Personal Information",
        items: ["Name", "Email address", "Phone number", "Organization/company name", "Billing information"],
      },
      {
        title: "Usage Information",
        items: ["IP address", "Browser type", "Device type", "Pages visited", "Session duration"],
      },
      {
        title: "Sensitive / Client Data",
        intro: "If using our shelter management or attendance platform, we may process:",
        items: [
          "Resident or participant records",
          "Attendance reports",
          "Case notes",
          "Uploaded files or documents",
        ],
      },
    ],
  },
  {
    title: "2. How We Use Information",
    intro: "We use collected information to:",
    items: [
      "Provide and maintain our services",
      "Improve our platform",
      "Process transactions",
      "Communicate updates and support",
      "Meet legal and compliance obligations",
    ],
  },
  {
    title: "3. Data Sharing",
    intro: "We do not sell your data.",
    subIntro: "We may share data with:",
    items: [
      "Cloud hosting providers",
      "Payment processors",
      "Analytics providers",
      "Government agencies when required by law",
    ],
  },
  {
    title: "4. Data Security",
    intro: "We implement industry-standard security measures including:",
    items: [
      "Encryption in transit and at rest",
      "Secure authentication",
      "Access controls",
      "Monitoring and audit logs",
    ],
  },
  {
    title: "5. Cookies",
    text: "We may use cookies and tracking technologies for analytics and performance.",
  },
  {
    title: "6. Your Rights",
    intro: "You may request to:",
    items: ["Access your data", "Correct your data", "Delete your data", "Export your data"],
  },
  {
    title: "7. Children's Privacy",
    text: "Our services are not intended for children under 13.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <div className="min-h-screen bg-background py-20">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Header */}
          <div className="mb-12 text-center">
            <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-gradient-to-r from-[hsl(var(--coral))]/10 to-[hsl(var(--purple))]/10 text-[hsl(var(--magenta))] border border-[hsl(var(--magenta))]/20 mb-4">
              Legal
            </span>
            <h1 className="text-4xl font-bold text-foreground mb-3">Privacy Policy</h1>
            <p className="text-muted-foreground text-sm">Effective Date: 03/18/2026</p>
          </div>

          {/* Intro */}
          <div className="mb-8 p-5 rounded-2xl bg-muted/40 border border-border text-sm text-muted-foreground leading-relaxed">
            Welcome to EzAttain (&ldquo;Company,&rdquo; &ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;). We respect your privacy and are committed to protecting it through this Privacy Policy.
          </div>

          {/* Sections */}
          <div className="space-y-10">
            {sections.map((section) => (
              <div key={section.title} className="group">
                <h2 className="text-xl font-semibold text-foreground mb-3 pb-2 border-b border-border">
                  {section.title}
                </h2>

                {"subsections" in section && section.subsections && (
                  <div className="space-y-5 mt-4">
                    {section.subsections.map((sub) => (
                      <div key={sub.title}>
                        <h3 className="text-sm font-semibold text-[hsl(var(--magenta))] uppercase tracking-wide mb-2">
                          {sub.title}
                        </h3>
                        {"intro" in sub && sub.intro && (
                          <p className="text-muted-foreground text-sm mb-2">{sub.intro}</p>
                        )}
                        <ul className="space-y-1.5">
                          {sub.items.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--purple))] flex-shrink-0" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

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
                8. Contact Us
              </h2>
              <div className="p-5 rounded-2xl bg-gradient-to-r from-[hsl(var(--coral))]/5 to-[hsl(var(--purple))]/5 border border-[hsl(var(--magenta))]/15 space-y-1 text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">EzAttain</p>
                <p>Melville, NY 11747</p>
                <a href="mailto:info@ezattain.com" className="text-[hsl(var(--magenta))] hover:underline">
                  info@ezattain.com
                </a>
                <p>+1 323-363-9838</p>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-12 pt-8 border-t border-border text-center text-xs text-muted-foreground space-x-4">
            <Link href="/terms" className="hover:text-[hsl(var(--magenta))] transition-colors">
              Terms of Service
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
