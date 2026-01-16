import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  iconColor?: string;
  gradient?: string;
}

export function StatCard({
  title,
  value,
  change,
  changeType = "neutral",
  icon: Icon,
  iconColor = "bg-primary/10 text-primary",
  gradient,
}: StatCardProps) {
  const getChangeColor = () => {
    if (gradient) return "text-white/90";
    if (changeType === "positive") return "text-success";
    if (changeType === "negative") return "text-destructive";
    return "text-muted-foreground";
  };

  return (
    <div 
      className={`rounded-xl p-6 shadow-sm border animate-fade-in transition-all hover:shadow-md hover:-translate-y-0.5 ${
        gradient ? `${gradient} border-transparent text-white` : "bg-card border-border"
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className={`text-sm font-medium ${
            gradient ? "text-white/80" : "text-muted-foreground"
          }`}>
            {title}
          </p>
          <p className={`text-3xl font-bold mt-2 ${
            gradient ? "text-white" : "text-card-foreground"
          }`}>
            {value}
          </p>
          {change && (
            <p className={`text-sm mt-2 font-medium ${getChangeColor()}`}>
              {change}
            </p>
          )}
        </div>
        <div className={`p-3 rounded-lg ${
          gradient ? "bg-white/20" : iconColor
        }`}>
          <Icon className={`w-6 h-6 ${gradient ? "text-white" : ""}`} />
        </div>
      </div>
    </div>
  );
}
