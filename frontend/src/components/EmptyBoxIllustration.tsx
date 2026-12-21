interface EmptyBoxIllustrationProps {
  size?: number;
}

/** Original geometric open-box illustration in Pixtron CRM brand colors. */
export default function EmptyBoxIllustration({ size = 84 }: EmptyBoxIllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="42" fill="#E6F1FB" />
      <path
        d="M25 38L48 26L71 38V63L48 75L25 63V38Z"
        fill="#FFFFFF"
        stroke="#003985"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M25 38L48 49L71 38"
        stroke="#003985"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M48 49V75"
        stroke="#003985"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M25 38L16 32L39 20L48 26"
        fill="#FDEBDD"
        stroke="#ED691D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M71 38L80 32L57 20L48 26"
        fill="#FDEBDD"
        stroke="#ED691D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M40 14L42 18" stroke="#ED691D" strokeWidth="2" strokeLinecap="round" />
      <path d="M48 12V17" stroke="#003985" strokeWidth="2" strokeLinecap="round" />
      <path d="M56 14L54 18" stroke="#ED691D" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
