'use client';

import { motion } from "framer-motion";
import { useState } from "react";

const faqs = [
  {
    question: "What is ShelterCare and how does it work?",
    answer: "ShelterCare is a comprehensive shelter management platform designed to streamline operations for homeless shelters and transitional housing facilities. It provides tools for bed management, client intake, meal tracking, work orders, and reporting—all in one intuitive dashboard.",
  },
  {
    question: "How long does it take to set up ShelterCare?",
    answer: "Most organizations are up and running within 24-48 hours. Our onboarding team will help you import existing data, configure your shelter layout, and train your staff. We also provide ongoing support to ensure a smooth transition.",
  },
  {
    question: "Can I manage multiple shelter locations?",
    answer: "Yes! ShelterCare supports multi-location management from a single dashboard. You can view occupancy, manage staff, and generate reports across all your facilities while maintaining separate records for each location.",
  },
  {
    question: "Is my data secure and compliant?",
    answer: "Absolutely. We use bank-level encryption, regular security audits, and comply with HIPAA and other relevant regulations. Your client data is stored securely with automatic backups and role-based access controls.",
  },
  {
    question: "What kind of support do you offer?",
    answer: "All plans include email support with responses within 24 hours. Professional and Enterprise plans include priority phone support, dedicated account managers, and 24/7 emergency assistance for critical issues.",
  },
  {
    question: "Can I try ShelterCare before committing?",
    answer: "Yes! We offer a 14-day free trial with full access to all features. No credit card required. You can also request a personalized demo where our team walks you through the platform tailored to your needs.",
  },
  {
    question: "How does billing work?",
    answer: "We offer flexible monthly and annual billing options. Annual plans include a 20% discount. You can upgrade, downgrade, or cancel your plan at any time.",
  },
  {
    question: "Do you offer discounts for non-profit organizations?",
    answer: "Yes, we offer special pricing for registered 501(c)(3) non-profit organizations. Contact our sales team with your documentation to learn about available discounts.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-20 lg:py-32 bg-secondary/30">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="inline-block px-4 py-2 bg-primary/10 text-primary rounded-full text-sm font-medium mb-4">
            FAQ
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-6">
            Frequently Asked Questions
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Everything you need to know about ShelterCare.
          </p>
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-4">
          {faqs.map((faq, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.05 }}
              className="bg-card border border-border rounded-xl px-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <button
                className="w-full text-left py-5 flex items-center justify-between gap-4"
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
              >
                <span className="font-semibold text-foreground">{faq.question}</span>
                <span className="text-primary text-xl flex-shrink-0">
                  {openIndex === index ? "−" : "+"}
                </span>
              </button>
              {openIndex === index && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="pb-5 text-muted-foreground"
                >
                  {faq.answer}
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
