import { motion } from 'framer-motion';

export function SectionSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading section">
      <div className="glass-panel rounded-[24px] p-6 sm:p-8">
        <div className="skeleton-glass h-5 w-36 rounded-full" />
        <div className="skeleton-glass mt-4 h-8 w-2/3 rounded-xl" />
        <div className="skeleton-glass mt-3 h-4 w-full max-w-xl rounded-lg" />
        <div className="mt-6 flex gap-3">
          <div className="skeleton-glass h-10 w-36 rounded-full" />
          <div className="skeleton-glass h-10 w-32 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="glass-panel rounded-[22px] p-5">
            <div className="skeleton-glass h-3.5 w-24 rounded" />
            <div className="skeleton-glass mt-3 h-8 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StreamingIndicator({ label = 'EduSimplify AI is composing a response…' }: { label?: string }) {
  return (
    <div
      role="status"
      className="glass-subtle flex items-center gap-3 rounded-2xl px-4 py-3 text-xs text-ink"
    >
      <div className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((dot) => (
          <motion.span
            key={dot}
            className="size-1.5 rounded-full bg-ibm"
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -2.5, 0] }}
            transition={{
              duration: 1.05,
              repeat: Infinity,
              delay: dot * 0.16,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>
      <span className="font-medium text-ink-muted">{label}</span>
    </div>
  );
}

interface SegmentedGlassControlProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  layoutGroupId: string;
  ariaLabel: string;
  className?: string;
}

export function SegmentedGlassControl<T extends string>({
  options,
  value,
  onChange,
  layoutGroupId,
  ariaLabel,
  className = '',
}: SegmentedGlassControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`glass-subtle relative flex items-center rounded-full p-1 ${className}`}
      style={{ boxShadow: 'var(--glass-recess)' }}
    >
      {options.map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt)}
            className={`focus-ring relative flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              active ? 'text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutGroupId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 -z-10 rounded-full"
                style={{
                  backgroundColor: 'var(--glass-selected)',
                  boxShadow: 'var(--glass-rim), 0 2px 8px rgba(18, 34, 45, 0.12)',
                }}
              />
            )}
            {opt}
          </button>
        );
      })}
    </div>
  );
}
