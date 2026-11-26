"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { ComponentPropsWithRef } from "react";
import { twMerge } from "tailwind-merge";
import Overlay from "./Overlay";

type Props = ComponentPropsWithRef<"div"> & {
  open: boolean;
  title: string;
  onClose: () => void;
};

export default function Modal({
  open,
  title,
  onClose,
  className,
  children,
}: Props) {
  return (
    <>
      <Overlay visible={open} onClick={onClose} />
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={twMerge(
              "fixed left-1/2 top-1/2 -translate-1/2 z-20 bg-white w-[calc(100%-32px)] max-w-85 max-h-[calc(100dvh-32px)] overflow-y-auto p-3 rounded-2xl",
              className,
            )}
            initial={{ opacity: 0, top: "52%" }}
            animate={{ opacity: 1, top: "50%" }}
            exit={{ opacity: 0, top: "48%" }}
            transition={{ duration: 0.15 }}
          >
            <div className="flex items-center gap-2 mb-3">
              <button
                className="size-7 grid place-items-center bg-slate-200 rounded-full"
                onClick={onClose}
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
              <h3 className="font-medium text-black">{title}</h3>
            </div>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
