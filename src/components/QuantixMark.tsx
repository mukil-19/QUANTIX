interface QuantixMarkProps {
  className?: string;
}

export function QuantixMark({ className = 'h-6 w-6' }: QuantixMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="7"
        className="fill-sky-700 dark:fill-sky-500"
      />
      <circle
        cx="13.5"
        cy="13.5"
        r="5.25"
        stroke="white"
        strokeWidth="2.2"
      />
      <path
        d="M16.9 16.9L20.5 20.5"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M11.6 13.5H15.4"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
