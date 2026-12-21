import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Target, TrendingUp, IndianRupee, Trophy } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type KpiKey = "total" | "active" | "pipeline" | "won";

export interface OpportunityKpiCardsProps {
  totalOpportunities?: number;
  activeDeals?: number;
  weightedPipeline?: number; // in rupees, e.g. 180000
  wonThisYear?: number; // in rupees, e.g. 640000
  onCardClick?: (key: KpiKey) => void;
}

interface CardConfig {
  key: KpiKey;
  label: string;
  value: number;
  isCurrency: boolean;
  icon: ReactNode;
  bg: string;
  fg: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Indian style: ₹0, ₹850, ₹12.5K, ₹1.8L, ₹3.5Cr
export function formatINR(n: number): string {
  const v = Math.max(0, n);
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `₹${Math.round(v)}`;
}

// Count-up animation (0 -> target)
function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let raf = 0;
    let start: number | null = null;

    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}

/* ------------------------------------------------------------------ */
/* Single card                                                         */
/* ------------------------------------------------------------------ */

function KpiCard({
  card,
  onClick,
}: {
  card: CardConfig;
  onClick?: (key: KpiKey) => void;
}) {
  const animated = useCountUp(card.value);
  const [hover, setHover] = useState(false);

  const display = card.isCurrency
    ? formatINR(animated)
    : String(Math.round(animated));

  const cardStyle: CSSProperties = {
    position: "relative",
    overflow: "hidden",
    background: card.bg,
    borderRadius: 14,
    padding: "16px 18px",
    cursor: onClick ? "pointer" : "default",
    border: "none",
    textAlign: "left",
    width: "100%",
    minHeight: 92,
    transform: hover ? "translateY(-3px)" : "translateY(0)",
    transition: "transform 0.18s ease, box-shadow 0.18s ease",
    boxShadow: hover ? "0 6px 16px rgba(0,0,0,0.08)" : "0 1px 2px rgba(0,0,0,0.04)",
    fontFamily: "inherit",
  };

  const bgIconStyle: CSSProperties = {
    position: "absolute",
    right: -8,
    bottom: -12,
    color: card.fg,
    opacity: 0.14,
    pointerEvents: "none",
  };

  return (
    <button
      type="button"
      style={cardStyle}
      onClick={() => onClick?.(card.key)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label={`${card.label}: ${display}`}
    >
      <span style={bgIconStyle} aria-hidden="true">
        {card.icon}
      </span>

      <div
        style={{
          fontSize: 28,
          fontWeight: 700,
          lineHeight: 1.1,
          color: card.fg,
          letterSpacing: "-0.5px",
        }}
      >
        {display}
      </div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 500,
          marginTop: 4,
          color: card.fg,
        }}
      >
        {card.label}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function OpportunityKpiCards({
  totalOpportunities = 24,
  activeDeals = 9,
  weightedPipeline = 180000,
  wonThisYear = 640000,
  onCardClick,
}: OpportunityKpiCardsProps) {
  const iconSize = 72;

  const cards: CardConfig[] = [
    {
      key: "total",
      label: "Total Opportunities",
      value: totalOpportunities,
      isCurrency: false,
      icon: <Target size={iconSize} strokeWidth={1.6} />,
      bg: "#E6F1FB",
      fg: "#0C447C",
    },
    {
      key: "active",
      label: "Active Deals",
      value: activeDeals,
      isCurrency: false,
      icon: <TrendingUp size={iconSize} strokeWidth={1.6} />,
      bg: "#FDEBDD",
      fg: "#9A3F10",
    },
    {
      key: "pipeline",
      label: "Weighted Pipeline",
      value: weightedPipeline,
      isCurrency: true,
      icon: <IndianRupee size={iconSize} strokeWidth={1.6} />,
      bg: "#FAEEDA",
      fg: "#633806",
    },
    {
      key: "won",
      label: "Won This Year",
      value: wonThisYear,
      isCurrency: true,
      icon: <Trophy size={iconSize} strokeWidth={1.6} />,
      bg: "#E1F5EE",
      fg: "#085041",
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: 16,
        width: "100%",
      }}
    >
      {cards.map((card) => (
        <KpiCard key={card.key} card={card} onClick={onCardClick} />
      ))}
    </div>
  );
}
