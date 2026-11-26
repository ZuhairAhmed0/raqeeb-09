import { AnimatePresence, motion } from "framer-motion";

type Props = {
  visible: boolean;
  onClick?: () => void;
  z?: number;
};

export default function Overlay({ visible, onClick, z = 5 }: Props) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="h-dvh w-dvw bg-black/50 fixed inset-0"
          style={{ zIndex: z }}
          onClick={() => onClick?.()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        />
      )}
    </AnimatePresence>
  );
}
