import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReclaim } from '../services/store';

export const ConfirmDialog: React.FC = () => {
  const { confirmDialog, resolveConfirm } = useReclaim();

  return (
    <AnimatePresence>
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => resolveConfirm(false)}
            className="fixed inset-0 bg-[#202433]/35 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#EAEAF0] bg-white p-6 shadow-xl shadow-[#202433]/10"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    confirmDialog.tone === 'danger'
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-[#F1F0FA] text-[#6558D3]'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="confirm-dialog-title"
                    className="font-display text-base font-semibold text-[#202433]"
                  >
                    {confirmDialog.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#777D8C]">
                    {confirmDialog.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-[#777D8C] transition hover:bg-[#F8F8F6] hover:text-[#202433]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="rounded-lg border border-[#EAEAF0] bg-white px-4 py-2 text-sm font-medium text-[#202433] transition hover:bg-[#F8F8F6]"
              >
                {confirmDialog.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition ${
                  confirmDialog.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#6558D3] hover:bg-[#5548C2]'
                }`}
              >
                {confirmDialog.confirmLabel || 'Confirm'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
