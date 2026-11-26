"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import Modal from "@/components/Modal";
import { applyActionErrors, StopPrescriptionSchema } from "@/lib/forms";
import { Prescription } from "@/lib/schemas";
import { stopPrescription } from "../actions";

type Values = z.infer<typeof StopPrescriptionSchema>;

type Props = {
  prescription: Prescription;
  summaryKey: string;
};

export default function StopPrescription({ prescription, summaryKey }: Props) {
  const { mutate } = useSWRConfig();
  const [open, setOpen] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(StopPrescriptionSchema),
    defaultValues: { reason: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Values) {
    const result = await stopPrescription(prescription.id, values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    setOpen(false);
    form.reset();
    await mutate(summaryKey);
  }

  return (
    <>
      <Button variant="dangerSoft" onClick={() => setOpen(true)}>
        إيقاف
      </Button>
      <Modal title={`إيقاف ${prescription.medicine_name}`} open={open} onClose={() => setOpen(false)}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          <Field label="سبب الإيقاف" error={errors.reason?.message}>
            <Input {...form.register("reason")} />
          </Field>
          {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
          <Button type="submit" variant="danger" className="w-full" loading={isSubmitting}>
            إيقاف الوصفة
          </Button>
        </form>
      </Modal>
    </>
  );
}
