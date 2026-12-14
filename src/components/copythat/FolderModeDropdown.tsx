import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";

const FOLDER_MODES = [
  {
    key: "date_day",
    name: "Nach Aufnahmedatum",
    example: "2025-06-09 / IMG_0042.jpg",
    desc: "Jeder Tag bekommt einen eigenen Ordner. Ideal für Kameras und SD-Karten.",
  },
  {
    key: "type_date",
    name: "Typ + Datum",
    example: "Fotos / 2025-06-09 / IMG_0042.jpg",
    desc: "Erst nach Medientyp, dann nach Tag sortiert.",
  },
  {
    key: "flat",
    name: "Alles in einem Ordner",
    example: "IMG_0042.jpg (kein Unterordner)",
    desc: "Alle Dateien landen direkt im Zielordner.",
  },
  {
    key: "mirror",
    name: "Originalstruktur beibehalten",
    example: "DCIM / 100SONY / IMG_0042.jpg",
    desc: "Der Ordnerbaum der Quelle wird 1:1 kopiert.",
  },
];

interface FolderModeDropdownProps {
  value: string;
  onChange: (value: string) => void;
}

export function FolderModeDropdown({ value, onChange }: FolderModeDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selected = FOLDER_MODES.find((m) => m.key === value);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="glass-surface rounded-xl px-4 py-[9px] text-sm font-medium text-foreground flex items-center gap-2 hover:border-primary/30 transition-colors h-[42px]"
      >
        {selected?.name ?? value}
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 mt-2 z-50 w-[380px] rounded-2xl overflow-hidden border border-border/40 bg-[hsl(230,30%,12%)] shadow-xl shadow-black/40"
          >
            <div className="px-4 py-3 border-b border-border/30">
              <p className="text-xs text-muted-foreground font-medium">
                Wie soll der Zielordner aufgebaut sein?
              </p>
            </div>
            {FOLDER_MODES.map((mode) => (
              <button
                key={mode.key}
                onClick={() => { onChange(mode.key); setOpen(false); }}
                className="w-full flex items-start gap-3 px-4 py-3 hover:bg-accent/40 transition-colors text-left"
              >
                <div className="w-5 h-5 mt-0.5 flex items-center justify-center shrink-0">
                  {value === mode.key && <Check className="w-4 h-4 text-primary" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{mode.name}</p>
                  <p className="text-xs font-mono text-primary/80 mt-0.5">{mode.example}</p>
                  <p className="text-xs text-muted-foreground mt-1">{mode.desc}</p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
