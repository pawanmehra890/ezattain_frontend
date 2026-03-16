'use client';

import { motion } from "framer-motion";
import {
  BedDouble,
  Users,
  Utensils,
  ClipboardList,
  BarChart3,
  Shield,
  Clock,
  Bell,
} from "lucide-react";

const features = [
  {
    icon: BedDouble,
    title: "Bed Management",
    description: "Track bed availability, occupancy rates, and room assignments in real-time.",
    color: "from-[hsl(var(--coral))] to-[hsl(var(--magenta))]",
    image: "/feature-beds.jpg",
  },
  {
    icon: Users,
    title: "Client Tracking",
    description: "Maintain comprehensive records of all clients with easy check-in/check-out.",
    color: "from-success to-emerald-500",
    image: "/feature-clients.jpg",
  },
  {
    icon: Utensils,
    title: "Meal Management",
    description: "Plan meals, track dietary requirements, and generate meal reports.",
    color: "from-[hsl(var(--orange))] to-[hsl(var(--coral))]",
    image: "/feature-meals.jpg",
  },
  {
    icon: ClipboardList,
    title: "Work Orders",
    description: "Create, assign, and track maintenance requests and facility issues.",
    color: "from-[hsl(var(--purple))] to-[hsl(var(--violet))]",
  },
  {
    icon: BarChart3,
    title: "Advanced Reports",
    description: "Generate detailed occupancy, client, and operational reports.",
    color: "from-chart-5 to-cyan-400",
  },
  {
    icon: Shield,
    title: "Secure Access",
    description: "Role-based permissions ensure data security and proper access control.",
    color: "from-[hsl(var(--magenta))] to-[hsl(var(--purple))]",
  },
  {
    icon: Clock,
    title: "Real-time Updates",
    description: "Stay informed with live updates on shelter status and activities.",
    color: "from-warning to-[hsl(var(--orange))]",
  },
  {
    icon: Bell,
    title: "Notifications",
    description: "Receive alerts for important events, capacity warnings, and more.",
    color: "from-[hsl(var(--violet))] to-[hsl(var(--purple))]",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function Features() {
  return (
    <section id="features" className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <span className="inline-block px-5 py-2 bg-primary/10 text-primary rounded-full text-sm font-semibold mb-4 border border-primary/20">
            ✨ Features
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Everything You Need to{" "}
            <span className="bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent">
              Manage Your Shelter
            </span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Comprehensive tools designed specifically for shelter operations, helping you focus on what matters most.
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {features.map((feature, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -8, scale: 1.02 }}
              className="group relative bg-card rounded-2xl shadow-sm border border-border hover:shadow-2xl hover:border-primary/20 transition-all duration-300 overflow-hidden"
            >
              {feature.image && (
                <div className="h-40 overflow-hidden relative">
                  <img
                    src={feature.image}
                    alt={feature.title}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 h-40 bg-gradient-to-t from-card via-card/60 to-transparent" />
                </div>
              )}
              <div className={`p-6 ${feature.image ? "-mt-8 relative" : ""}`}>
                <div
                  className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 shadow-lg`}
                >
                  <feature.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-card-foreground mb-2 group-hover:text-primary transition-colors cursor-pointer">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
