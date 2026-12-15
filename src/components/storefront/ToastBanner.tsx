import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../../context/StoreContext';

export function ToastBanner() {
  const { toast } = useStore();

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 text-xs tracking-[0.06em] shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-[#D93879] text-white border-[#D93879]'
              : toast.tone === 'success'
              ? 'bg-[#1F2328] text-white border-[#1F2328]'
              : 'bg-white text-[#1F2328] border-black/15'
          }`}
        >
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
