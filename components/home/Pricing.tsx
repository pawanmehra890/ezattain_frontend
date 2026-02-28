'use client';

import { motion } from "framer-motion";
import { Check, Star, Zap, Building2 } from "lucide-react";
import Link from "next/link";

const plans = [
  {
    name: "Starter",
    icon: Zap,
    price: 49,
    description: "Perfect for small shelters getting started",
    features: ["Up to 50 beds", "Basic client tracking", "Check-in/Check-out", "Email support", "Basic reports"],
    cta: "Start Free Trial",
    ctaHref: "/login",
    popular: false,
  },
  {
    name: "Professional",
    icon: Star,
    price: 99,
    description: "For growing shelters with advanced needs",
    features: ["Up to 200 beds", "Advanced client management", "Meal planning & tracking", "Work order management", "Priority support", "Advanced analytics", "Custom reports"],
    cta: "Start Free Trial",
    ctaHref: "/login",
    popular: true,
  },
  {
    name: "Enterprise",
    icon: Building2,
    price: null,
    description: "For large organizations with multiple locations",
    features: ["Unlimited beds", "Multi-location support", "API access", "Dedicated account manager", "24/7 phone support", "Custom integrations", "On-site training", "SLA guarantee"],
    cta: "Contact Sales",
    ctaHref: "/home#contact",
    popular: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="py-24 bg-background relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ y: [0, -20, 0], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-20 left-10 w-72 h-72 bg-gradient-to-br from-[hsl(var(--coral))]/20 to-transparent rounded-full blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 20, 0], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-20 right-10 w-96 h-96 bg-gradient-to-br from-[hsl(var(--purple))]/20 to-transparent rounded-full blur-3xl"
        />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="inline-block px-5 py-2 bg-primary/10 text-primary rounded-full text-sm font-semibold mb-4 border border-primary/20">
            💰 Pricing
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Simple, Transparent{" "}
            <span className="bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent">
              Pricing
            </span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Choose the plan that fits your shelter&apos;s needs. All plans include a 14-day free trial.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.15, duration: 0.6 }}
              whileHover={{ y: -8, scale: 1.02 }}
              className="relative"
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
                  <span className="bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white px-4 py-1 rounded-full text-sm font-semibold shadow-lg">
                    Most Popular
                  </span>
                </div>
              )}
              <div
                className={`h-full flex flex-col rounded-2xl border transition-all duration-300 ${
                  plan.popular
                    ? "border-2 border-primary shadow-2xl shadow-primary/20 bg-gradient-to-b from-card to-primary/5"
                    : "border border-border hover:border-primary/30 hover:shadow-xl bg-card"
                }`}
              >
                <div className="p-6 text-center border-b border-border">
                  <div
                    className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
                      plan.popular
                        ? "bg-gradient-to-br from-[hsl(var(--coral))] to-[hsl(var(--magenta))]"
                        : "bg-gradient-to-br from-muted to-muted/50"
                    }`}
                  >
                    <plan.icon className={`w-7 h-7 ${plan.popular ? "text-white" : "text-foreground"}`} />
                  </div>
                  <h3 className="text-2xl font-bold mb-1">{plan.name}</h3>
                  <p className="text-muted-foreground text-sm">{plan.description}</p>
                  <div className="mt-4">
                    {plan.price !== null ? (
                      <div className="flex items-baseline justify-center gap-1">
                        <span className="text-4xl md:text-5xl font-bold text-foreground">${plan.price}</span>
                        <span className="text-muted-foreground">/month</span>
                      </div>
                    ) : (
                      <div className="text-3xl md:text-4xl font-bold text-foreground">Custom</div>
                    )}
                  </div>
                </div>

                <div className="p-6 flex-1">
                  <ul className="space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                            plan.popular ? "bg-gradient-to-br from-[hsl(var(--coral))] to-[hsl(var(--magenta))]" : "bg-primary/20"
                          }`}
                        >
                          <Check className={`w-3 h-3 ${plan.popular ? "text-white" : "text-primary"}`} />
                        </div>
                        <span className="text-muted-foreground text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 pt-0">
                  <Link href={plan.ctaHref}>
                    <button
                      className={`w-full py-3 rounded-xl font-semibold transition-all ${
                        plan.popular
                          ? "bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white shadow-lg hover:opacity-90"
                          : "border-2 border-border hover:border-primary bg-transparent hover:bg-primary/5"
                      }`}
                    >
                      {plan.cta}
                    </button>
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.6 }}
          className="text-center text-muted-foreground mt-12"
        >
          All plans include SSL security, automatic backups, and 99.9% uptime guarantee.
        </motion.p>
      </div>
    </section>
  );
}
