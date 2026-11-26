"use client";

import { ComponentProps, ReactNode, useState } from "react";
import { useSWRConfig } from "swr";
import { twMerge } from "tailwind-merge";
import { ActionResult } from "@/lib/forms";
import Button from "./Button";
import Modal from "./Modal";

type Props = {
  action: () => Promise<ActionResult>;
  keys?: string[];
  confirm?: string;
  onDone?: () => void;
  variant?: ComponentProps<typeof Button>["variant"];
  className?: string;
  children: ReactNode;
};

export default function ActionButton({ action, keys = [], confirm, onDone, variant, className, children }: Props) {
  const { mutate } = useSWRConfig();
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setPending(true);
    setMessage("");
    try {
      const result = await action();
      if (result.ok) {
        setConfirmOpen(false);
        await Promise.all(keys.map((key) => mutate(key)));
        onDone?.();
      } else {
        setMessage(result.message ?? "تعذر تنفيذ العملية");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={twMerge("flex flex-col", className)}>
      <Button
        variant={variant}
        loading={pending && !confirmOpen}
        onClick={confirm ? () => setConfirmOpen(true) : run}
      >
        {children}
      </Button>
      {message && !confirmOpen && <p className="text-xs text-red-600 mt-1">{message}</p>}
      {confirm && (
        <Modal title={confirm} open={confirmOpen} onClose={() => setConfirmOpen(false)}>
          {message && <p className="text-xs text-red-600 mb-2">{message}</p>}
          <div className="flex gap-2">
            <Button variant={variant} className="flex-1" loading={pending} onClick={run}>
              {children}
            </Button>
            <Button className="flex-1" onClick={() => setConfirmOpen(false)}>
              إلغاء
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
