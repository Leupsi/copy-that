import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";

const FILTERS = [
  { key: "all", label: "Alle Medien", desc: "Fotos, Videos und Audio" },
  { key: "photos", label: "Nur Fotos", desc: "JPG, PNG, RAW, etc." },
  { key: "videos", label: "Nur Videos", desc: "MP4, MOV, MKV, etc." },
  { key: "audio", label: "Nur Audio", desc: "MP3, WAV, FLAC, etc." },
];

interface FileFilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
}

export function FileFilterDropdown({ value, onChange }: FileFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selected = FILTERS.find((f) => f.key === value);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="glass-surface rounded-xl px-4 py-[9px] text-sm font-medium text-foreground flex items-center gap-2 hover:border-primary/30 transition-colors h-[42px]"
      >
        {selected?.label ?? value}
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 mt-2 z-50 w-[260px] rounded-2xl overflow-hidden border border-border/40 bg-[hsl(230,30%,12%)] shadow-xl shadow-black/40"
          >
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                onClick={() => { onChange(filter.key); setOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-accent/40 transition-colors text-left"
              >
                <div className="w-5 h-5 flex items-center justify-center shrink-0">
                  {value === filter.key && <Check className="w-4 h-4 text-primary" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{filter.label}</p>
                  <p className="text-xs text-muted-foreground">{filter.desc}</p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
