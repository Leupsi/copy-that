import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight } from "lucide-react";

export interface LogEntry {
  time: string;
  message: string;
  type: "ok" | "err" | "info" | "warn" | "skip";
}

interface LogPanelProps {
  entries: LogEntry[];
}

const typeColor: Record<string, string> = {
  ok: "text-success",
  err: "text-destructive",
  info: "text-info",
  warn: "text-warning",
  skip: "text-muted-foreground",
};

export function LogPanel({ entries }: LogPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ChevronRight
          className={`w-4 h-4 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
        />
        <span className="font-medium">Protokoll</span>
        {entries.length > 0 && (
          <span className="text-xs bg-muted rounded-full px-2 py-0.5">{entries.length}</span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="glass-card rounded-2xl mt-3 p-4 max-h-[200px] overflow-y-auto">
              {entries.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Noch keine Einträge.</p>
              ) : (
                <div className="space-y-1 font-mono text-xs">
                  {entries.map((entry, i) => (
                    <div key={i} className="flex gap-3">
                      <span className="text-muted-foreground/60 shrink-0">[{entry.time}]</span>
                      <span className={typeColor[entry.type] ?? "text-foreground"}>
                        {entry.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
