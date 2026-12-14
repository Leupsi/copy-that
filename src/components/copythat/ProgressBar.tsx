import { motion } from "framer-motion";

interface ProgressBarProps {
  progress: number;
  status: string;
  speed?: string;
  variant?: "scan" | "copy";
}

export function ProgressBar({ progress, status, speed, variant = "copy" }: ProgressBarProps) {
  const colorClass = variant === "scan" ? "bg-primary" : "bg-success";
  const glowClass = variant === "scan" ? "glow-primary" : "glow-success";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{status}</span>
        {speed && <span className="text-xs text-muted-foreground font-medium">{speed}</span>}
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${colorClass} ${glowClass}`}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
      <div className="text-right">
        <span className="text-xs text-muted-foreground font-medium">{progress}%</span>
      </div>
    </div>
  );
}
