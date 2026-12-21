import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { CalendarDays, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type FollowUpKey = "today" | "upcoming" | "overdue" | "completed";

export interface FollowUpSummaryCardsProps {
  today?: number;
  upcoming?: number;
  overdue?: number;
  completed?: number;

  // Optional one-line detail under each label (e.g. "Next: Amit at 4:30 PM")
  todayNote?: string;
  upcomingNote?: string;
  overdueNote?: string;
  completedNote?: string;

  // Highlights the card that is currently used as a list filter
  activeKey?: FollowUpKey | null;
  onCardClick?: (key: FollowUpKey) => void;
}

interface CardConfig {
  key: FollowUpKey;
  label: string;
  value: number;
  note?: string;
  icon: ReactNode;
  bg: string;
  fg: string;
}

/* ------------------------------------------------------------------ */
/* Count-up animation (0 -> target)                                    */
/* ------------------------------------------------------------------ */

function useCountUp(target: number, duration = 600): number {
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

function SummaryCard({
  card,
  active,
  onClick,
}: {
  card: CardConfig;
  active: boolean;
  onClick?: (key: FollowUpKey) => void;
}) {
  const animated = useCountUp(card.value);
  const [hover, setHover] = useState(false);

  const cardStyle: CSSProperties = {
    position: "relative",
    overflow: "hidden",
    background: card.bg,
    borderRadius: 14,
    padding: "16px 18px",
    cursor: onClick ? "pointer" : "default",
    border: active ? `2px solid ${card.fg}` : "2px solid transparent",
    textAlign: "left",
    width: "100%",
    minHeight: 96,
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
      aria-pressed={active}
      aria-label={`${card.label}: ${Math.round(card.value)}`}
    >
      <span style={bgIconStyle} aria-hidden="true">
        {card.icon}
      </span>

      <div
        style={{
          fontSize: 30,
          fontWeight: 700,
          lineHeight: 1.1,
          color: card.fg,
          letterSpacing: "-0.5px",
        }}
      >
        {Math.round(animated)}
      </div>

      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          marginTop: 4,
          color: card.fg,
        }}
      >
        {card.label}
      </div>

      {card.note ? (
        <div
          style={{
            fontSize: 12,
            marginTop: 4,
            color: card.fg,
            opacity: 0.8,
            maxWidth: "75%",
            lineHeight: 1.3,
          }}
        >
          {card.note}
        </div>
      ) : null}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function FollowUpSummaryCards({
  today = 1,
  upcoming = 2,
  overdue = 1,
  completed = 1,
  todayNote,
  upcomingNote,
  overdueNote,
  completedNote,
  activeKey = null,
  onCardClick,
}: FollowUpSummaryCardsProps) {
  const iconSize = 76;

  const cards: CardConfig[] = [
    {
      key: "today",
      label: "Today",
      value: today,
      note: todayNote,
      icon: <CalendarDays size={iconSize} strokeWidth={1.6} />,
      bg: "#E6F1FB",
      fg: "#0C447C",
    },
    {
      key: "upcoming",
      label: "Upcoming",
      value: upcoming,
      note: upcomingNote,
      icon: <Clock size={iconSize} strokeWidth={1.6} />,
      bg: "#EEEDFE",
      fg: "#3C3489",
    },
    {
      key: "overdue",
      label: "Overdue",
      value: overdue,
      note: overdueNote,
      icon: <AlertTriangle size={iconSize} strokeWidth={1.6} />,
      bg: "#FDEBDD",
      fg: "#9A3F10",
    },
    {
      key: "completed",
      label: "Completed",
      value: completed,
      note: completedNote,
      icon: <CheckCircle2 size={iconSize} strokeWidth={1.6} />,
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
        <SummaryCard
          key={card.key}
          card={card}
          active={activeKey === card.key}
          onClick={onCardClick}
        />
      ))}
    </div>
  );
}
