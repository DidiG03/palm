import type { GestureId } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export function PoseIcon({ id, className }: { id: GestureId; className?: string }) {
  const common = {
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: cn("size-6", className),
  };

  switch (id) {
    case "thumbs_up":
      return (
        <svg {...common}>
          <path d="M13 15.5V25h6.2a2 2 0 0 0 2-1.7l.9-5.8a2 2 0 0 0-2-2.3H16" />
          <path d="M13 15.5 11.6 9.2a2 2 0 0 1 3.5-1.5L16.4 12" />
        </svg>
      );
    case "thumbs_down":
      return (
        <svg {...common}>
          <path d="M19 16.5V7h-6.2a2 2 0 0 0-2 1.7l-.9 5.8a2 2 0 0 0 2 2.3H16" />
          <path d="M19 16.5 20.4 22.8a2 2 0 0 1-3.5 1.5L15.6 20" />
        </svg>
      );
    case "fist":
      return (
        <svg {...common}>
          <path d="M10 15.5h12.5a3 3 0 0 1 3 3V20a4.5 4.5 0 0 1-4.5 4.5h-7A4 4 0 0 1 10 20.5v-5Z" />
          <path d="M10 15.5v-2.2A2.3 2.3 0 0 1 12.3 11c.9 0 1.6.5 2 1.2" />
        </svg>
      );
    case "open_palm":
      return (
        <svg {...common}>
          <path d="M11 14.5V8.8M15 14V7M19 14.2V8.5M22.2 15.2v-3.4" />
          <path d="M9.2 14.2c0-1.4 1-2.2 2-2.2.8 0 1.5.5 1.8 1.2V20c0 3-2 5-5 5" />
          <path d="M9.2 16.5c2.2 1.2 5.6 2 9.2 2 2.2 0 4.2-.6 5.4-1.6" />
        </svg>
      );
    case "peace":
      return (
        <svg {...common}>
          <path d="M12.5 20.5 14 8" />
          <path d="M19.5 20.5 18 8" />
          <path d="M12.2 20.8c1.2 2.4 6.4 2.4 7.6 0" />
          <path d="M10.5 18.5c-.8.2-1.6.8-1.8 1.6" />
        </svg>
      );
    case "point":
      return (
        <svg {...common}>
          <path d="M15 25V8" />
          <path d="M15 18c-2.2.2-3.8 1.2-4.4 2.4" />
          <path d="M15 16.5c2 .4 3.4 1.4 4 2.6" />
          <path d="M12.2 22.5h6.2" />
        </svg>
      );
    case "ok":
      return (
        <svg {...common}>
          <circle cx="12.5" cy="14" r="3.2" />
          <path d="M15.2 12.2 20 7.5" />
          <path d="M16.2 15.8 22 14" />
          <path d="M15.4 17.4 21.5 19" />
        </svg>
      );
    case "three":
      return (
        <svg {...common}>
          <path d="M11 21.5V9" />
          <path d="M16 22V7.5" />
          <path d="M21 21.5V9.5" />
          <path d="M10 21.8c2.2 2.2 10 2.2 12.2 0" />
        </svg>
      );
    default: {
      const unreachable: never = id;
      return unreachable;
    }
  }
}
