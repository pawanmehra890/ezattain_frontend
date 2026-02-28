'use client';

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  ClipboardList,
  FileText,
  Users,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Sparkles,
} from "lucide-react";

const screens = [
  {
    id: 1,
    title: "Analytics Dashboard",
    description: "Real-time insights with beautiful charts showing occupancy rates, bed availability, and client statistics at a glance.",
    image: "/app-dashboard.jpg",
    icon: BarChart3,
    color: "from-[hsl(var(--coral))] to-[hsl(var(--magenta))]",
    features: ["Live Occupancy Charts", "Trend Analysis", "KPI Tracking"],
  },
  {
    id: 2,
    title: "Work Orders Management",
    description: "Streamline maintenance requests with priority tracking, assignment management, and status updates.",
    image: "/app-workorders.jpg",
    icon: ClipboardList,
    color: "from-[hsl(var(--orange))] to-[hsl(var(--coral))]",
    features: ["Priority Levels", "Staff Assignment", "Progress Tracking"],
  },
  {
    id: 3,
    title: "Advanced Reports",
    description: "Generate comprehensive reports with detailed analytics, export options, and customizable date ranges.",
    image: "/app-reports.jpg",
    icon: FileText,
    color: "from-[hsl(var(--purple))] to-[hsl(var(--violet))]",
    features: ["Custom Date Ranges", "Export to PDF/Excel", "Visual Analytics"],
  },
  {
    id: 4,
    title: "Client Data Management",
    description: "Efficiently manage client records with powerful search, filters, and detailed profile views.",
    image: "/app-clients.jpg",
    icon: Users,
    color: "from-[hsl(var(--magenta))] to-[hsl(var(--purple))]",
    features: ["Advanced Search", "Profile Management", "Status Tracking"],
  },
];

export function AppPreview() {
  const [activeScreen, setActiveScreen] = useState(0);

  const nextScreen = () => setActiveScreen((prev) => (prev + 1) % screens.length);
  const prevScreen = () => setActiveScreen((prev) => (prev - 1 + screens.length) % screens.length);

  const current = screens[activeScreen];
  const Icon = current.icon;

  return (
    <section className="py-24 bg-gradient-to-b from-background via-muted/30 to-background overflow-hidden">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="inline-flex items-center gap-2 px-5 py-2 bg-primary/10 text-primary rounded-full text-sm font-semibold mb-4 border border-primary/20">
            <Monitor className="w-4 h-4" />
            Platform Preview
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Powerful Tools at Your{" "}
            <span className="bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent">
              Fingertips
            </span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Explore our intuitive interface designed to make shelter management effortless and efficient.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Screen Preview */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-border bg-card">
              <div className="bg-muted/80 px-4 py-3 flex items-center gap-2 border-b border-border">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive/60" />
                  <div className="w-3 h-3 rounded-full bg-warning/60" />
                  <div className="w-3 h-3 rounded-full bg-success/60" />
                </div>
                <div className="flex-1 mx-4">
                  <div className="bg-background/60 rounded-lg px-4 py-1.5 text-xs text-muted-foreground flex items-center gap-2">
                    <Sparkles className="w-3 h-3" />
                    sheltercare.app/{current.title.toLowerCase().replace(/\s+/g, "-")}
                  </div>
                </div>
              </div>
              <div className="relative aspect-video overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={activeScreen}
                    src={current.image}
                    alt={current.title}
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.4 }}
                    className="w-full h-full object-cover"
                  />
                </AnimatePresence>
                <div className={`absolute inset-0 bg-gradient-to-tr ${current.color} opacity-10`} />
              </div>
            </div>

            <div className="absolute -left-4 top-1/2 -translate-y-1/2 z-10">
              <button
                onClick={prevScreen}
                className="w-10 h-10 rounded-full shadow-lg bg-card border border-border hover:scale-110 transition-transform flex items-center justify-center"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
            <div className="absolute -right-4 top-1/2 -translate-y-1/2 z-10">
              <button
                onClick={nextScreen}
                className="w-10 h-10 rounded-full shadow-lg bg-card border border-border hover:scale-110 transition-transform flex items-center justify-center"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>

          {/* Screen Info */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="space-y-6"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeScreen}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${current.color} mb-6 shadow-lg`}>
                  <Icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-4">{current.title}</h3>
                <p className="text-muted-foreground text-lg mb-6">{current.description}</p>
                <div className="flex flex-wrap gap-3 mb-8">
                  {current.features.map((feature, idx) => (
                    <motion.span
                      key={feature}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.1 }}
                      className={`px-4 py-2 rounded-full text-sm font-medium bg-gradient-to-r ${current.color} text-white shadow-md`}
                    >
                      {feature}
                    </motion.span>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap gap-3">
              {screens.map((screen, index) => {
                const SIcon = screen.icon;
                return (
                  <button
                    key={screen.id}
                    onClick={() => setActiveScreen(index)}
                    className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 transition-all ${
                      index === activeScreen
                        ? `border-transparent bg-gradient-to-r ${screen.color} text-white shadow-lg scale-105`
                        : "border-border bg-card hover:border-primary/30 hover:bg-accent/50"
                    }`}
                  >
                    <SIcon className="w-5 h-5" />
                    <span className="text-sm font-medium hidden sm:inline">{screen.title}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6"
        >
          {[
            { label: "Dashboard Views", value: "12+", icon: "📊" },
            { label: "Report Types", value: "8+", icon: "📋" },
            { label: "Data Exports", value: "PDF/Excel", icon: "📤" },
            { label: "Real-time Updates", value: "Live", icon: "⚡" },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 * idx }}
              className="text-center p-4 md:p-6 bg-card rounded-2xl border border-border hover:border-primary/20 hover:shadow-lg transition-all"
            >
              <span className="text-2xl mb-2 block">{stat.icon}</span>
              <div className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent mb-1">
                {stat.value}
              </div>
              <div className="text-sm text-muted-foreground">{stat.label}</div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
