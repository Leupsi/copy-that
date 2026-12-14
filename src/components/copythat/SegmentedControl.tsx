import { motion, LayoutGroup } from "framer-motion";
import { useId } from "react";

interface Option {
  label: string;
  value: string;
}

interface SegmentedControlProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}

export function SegmentedControl({ options, value, onChange }: SegmentedControlProps) {
  const id = useId();

  return (
    <LayoutGroup id={id}>
      <div className="inline-flex rounded-xl glass-surface p-1 gap-0.5 h-[42px] items-center">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className="relative px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-200 z-10"
          >
            {value === opt.value && (
              <motion.div
                layoutId="active"
                className="absolute inset-0 rounded-lg bg-primary glow-primary"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span
              className={`relative z-10 ${
                value === opt.value ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {opt.label}
            </span>
          </button>
        ))}
      </div>
    </LayoutGroup>
  );
}
