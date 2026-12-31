import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { useWxo, type ToastTone } from '../../context/WxoContext';

const TONE_STYLES: Record<ToastTone, { icon: typeof Info; accent: string }> = {
  success: { icon: CheckCircle2, accent: 'text-ok' },
  info: { icon: Info, accent: 'text-ibm' },
  warning: { icon: AlertTriangle, accent: 'text-warn' },
  error: { icon: AlertTriangle, accent: 'text-danger' },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useWxo();

  return (
    <div
      className="pointer-events-none fixed top-[78px] left-1/2 z-50 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:px-0"
      aria-live="polite"
      aria-relevant="additions"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const { icon: Icon, accent } = TONE_STYLES[toast.tone];
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              role="status"
              className="glass-float pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3"
            >
              <Icon className={`mt-0.5 size-4 shrink-0 ${accent}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="focus-ring cursor-pointer rounded-full p-0.5 text-ink-muted transition-colors hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
