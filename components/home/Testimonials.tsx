'use client';

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";

const testimonials = [
  {
    id: 1,
    name: "Sarah Johnson",
    role: "Shelter Director",
    organization: "Hope Haven Shelter",
    content:
      "ShelterCare has completely transformed how we manage our facility. The bed tracking and client management features have saved us countless hours every week.",
    image: "/testimonial-sarah.jpg",
    initials: "SJ",
    rating: 5,
  },
  {
    id: 2,
    name: "Michael Chen",
    role: "Operations Manager",
    organization: "City Central Shelter",
    content:
      "The reporting features are incredible. We can now provide detailed occupancy reports to our stakeholders in minutes instead of hours.",
    image: "/testimonial-michael.jpg",
    initials: "MC",
    rating: 5,
  },
  {
    id: 3,
    name: "Emily Rodriguez",
    role: "Case Manager",
    organization: "New Beginnings Center",
    content:
      "The client tracking system helps us provide better, more personalized care. We can access client history instantly and coordinate services more effectively.",
    image: "/testimonial-emily.jpg",
    initials: "ER",
    rating: 5,
  },
  {
    id: 4,
    name: "David Thompson",
    role: "Executive Director",
    organization: "Community Care Network",
    content:
      "Implementing ShelterCare across our network of shelters has improved coordination and resource sharing. It's been a game-changer for our organization.",
    image: "/testimonial-david.jpg",
    initials: "DT",
    rating: 5,
  },
];

export function Testimonials() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentIndex((prev) => (prev + 1) % testimonials.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const next = () => {
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % testimonials.length);
  };

  const prev = () => {
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + testimonials.length) % testimonials.length);
  };

  const variants = {
    enter: (dir: number) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir < 0 ? 300 : -300, opacity: 0 }),
  };

  const current = testimonials[currentIndex];

  return (
    <section className="py-24 bg-secondary/30 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
          className="absolute -top-40 -right-40 w-80 h-80 border border-primary/10 rounded-full"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-40 -left-40 w-60 h-60 border border-[hsl(var(--purple))]/10 rounded-full"
        />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="inline-block px-5 py-2 bg-[hsl(var(--purple))]/10 text-[hsl(var(--purple))] rounded-full text-sm font-semibold mb-4 border border-[hsl(var(--purple))]/20">
            💬 Testimonials
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Trusted by{" "}
            <span className="bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent">
              Shelter Professionals
            </span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            See what shelter directors and staff have to say about their experience with ShelterCare.
          </p>
        </motion.div>

        <div className="relative max-w-4xl mx-auto">
          <div className="overflow-hidden">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={currentIndex}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ x: { type: "spring", stiffness: 300, damping: 30 }, opacity: { duration: 0.2 } }}
                className="bg-card rounded-3xl p-8 md:p-12 shadow-xl border border-border relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-[hsl(var(--coral))]/10 via-[hsl(var(--magenta))]/10 to-[hsl(var(--purple))]/10 rounded-bl-full" />
                <div className="flex gap-1 mb-6">
                  {[...Array(current.rating)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 fill-warning text-warning" />
                  ))}
                </div>
                <Quote className="w-12 h-12 text-primary/20 mb-4" />
                <p className="text-xl md:text-2xl text-card-foreground leading-relaxed mb-8 relative z-10">
                  &ldquo;{current.content}&rdquo;
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-4 border-primary/20 ring-4 ring-primary/5 flex-shrink-0">
                    <img src={current.image} alt={current.name} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="font-bold text-card-foreground text-lg">{current.name}</h4>
                    <p className="text-muted-foreground">
                      {current.role} at{" "}
                      <span className="text-primary font-medium">{current.organization}</span>
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-center gap-4 mt-8">
            <button
              onClick={prev}
              className="w-10 h-10 rounded-full border-2 border-border hover:border-primary hover:bg-primary/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex gap-2">
              {testimonials.map((_, index) => (
                <button
                  key={index}
                  onClick={() => { setDirection(index > currentIndex ? 1 : -1); setCurrentIndex(index); }}
                  className={`h-2.5 rounded-full transition-all duration-300 ${
                    index === currentIndex
                      ? "w-10 bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--purple))]"
                      : "w-2.5 bg-primary/30 hover:bg-primary/50"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={next}
              className="w-10 h-10 rounded-full border-2 border-border hover:border-primary hover:bg-primary/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
