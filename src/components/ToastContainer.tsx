import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReclaim } from '../services/store';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useReclaim();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const variant = toast.variant || 'info';
          const Icon =
            variant === 'success'
              ? CheckCircle2
              : variant === 'error' || variant === 'warning'
              ? AlertCircle
              : Info;
          const iconColor =
            variant === 'success'
              ? 'text-[#259B72]'
              : variant === 'error'
              ? 'text-rose-600'
              : variant === 'warning'
              ? 'text-[#E5A34B]'
              : 'text-[#6558D3]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#EAEAF0] bg-white p-3.5 shadow-lg shadow-[#202433]/8"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#202433]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#777D8C]">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-[#777D8C] transition hover:bg-[#F8F8F6] hover:text-[#202433]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
