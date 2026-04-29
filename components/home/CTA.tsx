'use client';

import { motion } from "framer-motion";
import { ArrowRight, Sparkles, CheckCircle } from "lucide-react";
import Link from "next/link";

const benefits = ["Free 30-day trial", "No credit card required", "24/7 support", "Easy setup"];

export function CTA() {
  return (
    <section className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative rounded-3xl overflow-hidden"
        >
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url(/hero-community-3.jpg)" }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--sidebar-background))]/95 via-[hsl(var(--purple))]/90 to-[hsl(var(--magenta))]/85" />

          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <motion.div
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
              className="absolute -top-20 -right-20 w-80 h-80 border-2 border-white/10 rounded-full"
            />
            <motion.div
              animate={{ rotate: [360, 0] }}
              transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
              className="absolute -bottom-20 -left-20 w-60 h-60 border-2 border-white/10 rounded-full"
            />
          </div>

          <div className="relative z-10 py-16 px-8 md:py-24 md:px-16 text-center">
            <motion.div
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              transition={{ type: "spring", delay: 0.2 }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/20 backdrop-blur-md rounded-full text-white mb-6 border border-white/30"
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-semibold">Start your free trial today</span>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-6 max-w-3xl mx-auto"
            >
              Ready to Transform Your Shelter Operations?
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="text-lg text-white/80 mb-8 max-w-2xl mx-auto"
            >
              Join hundreds of shelters already using ShelterCare to streamline their operations and better serve their communities.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.45 }}
              className="flex flex-wrap justify-center gap-4 mb-10"
            >
              {benefits.map((benefit, index) => (
                <div key={index} className="flex items-center gap-2 text-white/90">
                  <CheckCircle className="w-5 h-5 text-success" />
                  <span className="text-sm font-medium">{benefit}</span>
                </div>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
              className="flex flex-wrap gap-4 justify-center"
            >
              <Link href="/login">
                <button className="inline-flex items-center gap-2 bg-gradient-to-r from-[hsl(var(--coral))] via-[hsl(var(--magenta))] to-[hsl(var(--purple))] hover:opacity-90 transition-all hover:scale-105 shadow-2xl shadow-[hsl(var(--magenta))]/30 text-white font-bold px-10 py-4 text-lg rounded-xl">
                  Get Started Free
                  <ArrowRight className="w-5 h-5" />
                </button>
              </Link>
              <Link href="/#faq">
                <button className="inline-flex items-center gap-2 border-2 border-white/40 text-white hover:bg-white/15 hover:border-white/60 font-semibold px-10 py-4 text-lg rounded-xl backdrop-blur-sm transition-all cursor-pointer">
                  Learn More
                </button>
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
