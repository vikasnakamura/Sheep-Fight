export function PastoralBackdrop() {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#38bdf8] via-[#7dd3fc] to-[#bbf7d0]"
      aria-hidden="true"
    >
      {/* Sunlit Warm Glow */}
      <div className="absolute -top-20 right-[10%] w-64 h-64 rounded-full bg-[#fef08a]/55 blur-2xl" />

      {/* Fluffy Daytime Clouds */}
      <svg
        className="absolute top-6 left-[6%] w-40 h-20 text-white/75"
        viewBox="0 0 160 80"
        fill="currentColor"
      >
        <circle cx="48" cy="46" r="22" />
        <circle cx="78" cy="34" r="28" />
        <circle cx="110" cy="46" r="22" />
        <rect x="46" y="46" width="66" height="22" rx="11" />
      </svg>

      <svg
        className="absolute top-14 right-[14%] w-52 h-24 text-white/65 hidden sm:block"
        viewBox="0 0 160 80"
        fill="currentColor"
      >
        <circle cx="48" cy="46" r="22" />
        <circle cx="78" cy="34" r="28" />
        <circle cx="110" cy="46" r="22" />
        <rect x="46" y="46" width="66" height="22" rx="11" />
      </svg>

      {/* Layered Rolling Green Meadow Hills */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[48vh]"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
      >
        <path
          d="M0,190 C280,90 540,250 860,150 C1120,70 1300,170 1440,120 L1440,420 L0,420 Z"
          fill="#4ade80"
        />
        <path
          d="M0,250 C340,180 680,310 1040,210 C1240,155 1360,220 1440,195 L1440,420 L0,420 Z"
          fill="#22c55e"
        />
        <path
          d="M0,315 C420,275 880,355 1440,290 L1440,420 L0,420 Z"
          fill="#15803d"
        />
      </svg>
    </div>
  );
}
