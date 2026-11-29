import type { CSSProperties, ReactNode } from "react";

/** Available poses; files live in public/mascot/{pose}.webp + {pose}-scarf.webp (720 px tall). */
export type Pose = "idle" | "wave" | "think" | "search" | "look" | "cheer" | "sad";

const WIDTH: Record<Pose, number> = { idle: 464, wave: 464, think: 447, search: 433, look: 442, cheer: 447, sad: 505 };

/**
 * The UColor bunny. `scarf` recolors the neckerchief: a grayscale shading layer
 * is multiplied by the color, so folds and highlights survive.
 */
export function Mascot({ pose = "idle", scarf, className = "h-40", eager, style }: {
  pose?: Pose;
  scarf?: string;
  className?: string;
  eager?: boolean;
  style?: CSSProperties;
}) {
  const base = `/mascot/${pose}.webp`, shade = `/mascot/${pose}-scarf.webp`;
  const mask = `url(${shade}) center / 100% 100% no-repeat`;
  // Callers may position it absolutely; otherwise it needs `relative` for its stacked layers.
  const pos = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  const loading = eager ? "eager" : "lazy";
  return (
    <div className={`mascot ${pos} shrink-0 ${className}`} style={{ aspectRatio: WIDTH[pose] / 720, ...style }} aria-hidden>
      {/* keyed by pose so each change replays the pop-in; the loop animation is chosen in globals.css */}
      <div key={pose} data-pose={pose} className="mascot-body absolute inset-0 isolate">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={base} alt="" width={WIDTH[pose]} height={720} loading={loading} className="absolute inset-0 h-full w-full" />
        {scarf && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shade} alt="" width={WIDTH[pose]} height={720} loading={loading} className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0 transition-colors duration-300"
              style={{ background: scarf, mixBlendMode: "multiply", WebkitMask: mask, mask }} />
          </>
        )}
      </div>
    </div>
  );
}

/** Mascot with a speech bubble beside it. */
export function MascotSay({ children, pose, scarf, size = "h-28", side = "right", className = "", eager }: {
  children: ReactNode;
  pose?: Pose;
  scarf?: string;
  size?: string;
  side?: "right" | "left";
  className?: string;
  eager?: boolean;
}) {
  return (
    <div className={`flex items-end gap-2 ${side === "left" ? "flex-row-reverse" : ""} ${className}`}>
      <Mascot pose={pose} scarf={scarf} className={size} eager={eager} />
      <div className="mb-6">
        <div className={`relative max-w-xs rounded-2xl bg-white px-4 py-3 text-sm font-medium leading-snug text-neutral-800 shadow-sm ring-1 ring-neutral-200 ${side === "right" ? "rounded-bl-md" : "rounded-br-md"}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
