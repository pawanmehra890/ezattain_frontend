'use client';

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import Link from "next/link";

interface Slide {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  image?: string;
  video?: string;
}

const slides: Slide[] = [
  {
    id: 1,
    title: "Compassionate Shelter Management",
    subtitle: "Empowering communities",
    description:
      "Modern tools to manage beds, track clients, and coordinate resources efficiently.",
    video: "/hero-video.mp4",
  },
  {
    id: 2,
    title: "Streamlined Operations",
    subtitle: "Focus on what matters",
    description:
      "Automated check-ins, meal tracking, and real-time occupancy monitoring.",
    image: "/hero-operations-2.jpg",
  },
  {
    id: 3,
    title: "Community Impact",
    subtitle: "Making a difference",
    description:
      "Join hundreds of shelters already using ShelterCare to transform lives.",
    image: "/hero-community-3.jpg",
  },
];

export function HeroSlider() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(nextSlide, 7000);
    return () => clearInterval(timer);
  }, [isPaused, nextSlide]);

  const currentSlideData = slides[currentSlide];

  return (
    <div
      className="relative h-[85vh] min-h-[600px] overflow-hidden bg-background"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <AnimatePresence mode="sync">
        <motion.div
          key={currentSlide}
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="absolute inset-0"
        >
          {currentSlideData.video ? (
            <video
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            >
              <source src={currentSlideData.video} type="video/mp4" />
            </video>
          ) : (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${currentSlideData.image})` }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-primary/90 via-[hsl(var(--magenta))/80] to-[hsl(var(--purple))/70]" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/50 via-transparent to-transparent" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 container mx-auto px-4 h-full flex items-center">
        <div className="max-w-2xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="text-white"
            >
              <span className="inline-block px-4 py-2 bg-white/15 backdrop-blur-sm rounded-full text-sm font-medium mb-6 border border-white/20">
                {slides[currentSlide].subtitle}
              </span>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-6">
                {slides[currentSlide].title}
              </h1>

              <p className="text-lg md:text-xl text-white/90 mb-8 max-w-lg">
                {slides[currentSlide].description}
              </p>

              <div className="flex flex-wrap gap-4">
                <Link href="/login">
                  <button className="inline-flex items-center gap-2 bg-white text-primary hover:bg-white/90 font-semibold px-8 py-3 rounded-lg shadow-lg transition-transform hover:scale-105 text-base">
                    Get Started
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </Link>
                <Link href="/home#features">
                  <button className="inline-flex items-center gap-2 border-2 border-white text-white hover:bg-white/10 font-semibold px-8 py-3 rounded-lg text-base transition-colors cursor-pointer">
                    Learn More
                  </button>
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex items-center gap-6">
        <button
          onClick={prevSlide}
          className="text-white hover:bg-white/20 rounded-full h-10 w-10 flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentSlide(index)}
              className={`h-2 rounded-full transition-all duration-300 ${
                index === currentSlide
                  ? "w-8 bg-white"
                  : "w-2 bg-white/40 hover:bg-white/60"
              }`}
            />
          ))}
        </div>

        <button
          onClick={nextSlide}
          className="text-white hover:bg-white/20 rounded-full h-10 w-10 flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div className="absolute bottom-8 right-8 z-20 text-white/70 text-sm font-medium">
        {String(currentSlide + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
      </div>
    </div>
  );
}
