interface RulerProps {
  widthPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  unit: 'cm' | 'in';
  dir: 'rtl' | 'ltr';
}

export function Ruler({widthPx, marginLeftPx, marginRightPx, unit}: RulerProps) {
  const stepPx = unit === 'cm' ? 37.795 : 96;
  const totalUnits = Math.floor(widthPx / stepPx);
  const ticks: Array<{pct: number; label?: string; major?: boolean}> = [];

  for (let i = 0; i <= totalUnits; i++) {
    const x = i * stepPx;
    if (x <= widthPx) {
      const showLabel = i > 0 && x >= 18 && x <= widthPx - 18;
      ticks.push({pct: (x / widthPx) * 100, label: showLabel ? String(i) : undefined, major: true});
    }
    const mid = x + stepPx / 2;
    if (mid < widthPx - 2) {
      ticks.push({pct: (mid / widthPx) * 100, major: false});
    }
  }

  const leftPct = Math.max(0, Math.min(45, (marginLeftPx / Math.max(1, widthPx)) * 100));
  const rightPct = Math.max(0, Math.min(45, (marginRightPx / Math.max(1, widthPx)) * 100));

  return (
    <div
      className="relative h-6 w-full box-border bg-[var(--qalam-surface-subtle)] border border-[var(--qalam-border)] rounded-t overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Active printable margin zone */}
      <div
        className="absolute top-0 bottom-0 bg-[var(--qalam-surface)]"
        style={{
          left: `${leftPct}%`,
          right: `${rightPct}%`,
        }}
      />
      {/* Left/Right margin edge markers */}
      <div
        className="absolute top-0 bottom-0 w-px bg-[#185ABD]/50 dark:bg-[#4A8FE7]/60"
        style={{left: `${leftPct}%`}}
      />
      <div
        className="absolute top-0 bottom-0 w-px bg-[#185ABD]/50 dark:bg-[#4A8FE7]/60"
        style={{right: `${rightPct}%`}}
      />
      {/* Ruler tick marks */}
      {ticks.map((tk, idx) => (
        <div
          key={idx}
          className="absolute bottom-0 flex flex-col items-center pointer-events-none"
          style={{left: `${tk.pct}%`, transform: 'translateX(-50%)'}}
        >
          {tk.label && (
            <span className="text-[9px] text-[var(--qalam-muted)] leading-none mb-0.5 tabular-nums">
              {tk.label}
            </span>
          )}
          <div
            className={`w-px bg-[var(--qalam-muted)]/60 ${tk.major ? 'h-2' : 'h-1'}`}
          />
        </div>
      ))}
    </div>
  );
}
