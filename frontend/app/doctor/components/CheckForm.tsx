"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input, Select } from "@/components/Form";
import Modal from "@/components/Modal";
import { CHECK_TYPE_LABELS, todayInKhartoum } from "@/lib/format";
import { applyActionErrors, CheckSchema } from "@/lib/forms";
import { CheckType } from "@/lib/schemas";
import { scheduleCheck } from "../actions";

type FormInput = z.input<typeof CheckSchema>;
type FormOutput = z.output<typeof CheckSchema>;

type Props = {
  patientId: number;
  summaryKey: string;
};

const emptyValues: FormInput = {
  check_type: "hba1c",
  due_date: "",
  repeat: "once",
  repeat_every_days: "90",
};

export default function CheckForm({ patientId, summaryKey }: Props) {
  const { mutate } = useSWRConfig();
  const [open, setOpen] = useState(false);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(CheckSchema),
    defaultValues: emptyValues,
  });
  const { errors, isSubmitting } = form.formState;
  const repeats = useWatch({ control: form.control, name: "repeat" }) === "repeat";

  function openForm() {
    form.reset({ ...emptyValues, due_date: todayInKhartoum() });
    setOpen(true);
  }

  async function onSubmit(values: FormOutput) {
    const result = await scheduleCheck(patientId, values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    setOpen(false);
    await mutate(summaryKey);
  }

  return (
    <>
      <Button variant="primary" onClick={openForm}>
        موعد فحص
      </Button>
      <Modal title="موعد فحص جديد" open={open} onClose={() => setOpen(false)}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          <Field label="نوع الفحص" error={errors.check_type?.message}>
            <Select {...form.register("check_type")}>
              {CheckType.options.map((type) => (
                <option key={type} value={type}>
                  {CHECK_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="الموعد" error={errors.due_date?.message}>
            <Input type="date" {...form.register("due_date")} />
          </Field>
          <fieldset className="flex gap-4 text-sm">
            <label className="flex items-center gap-1">
              <input type="radio" value="once" {...form.register("repeat")} />
              مرة واحدة
            </label>
            <label className="flex items-center gap-1">
              <input type="radio" value="repeat" {...form.register("repeat")} />
              يتكرر
            </label>
          </fieldset>
          {repeats && (
            <Field label="يتكرر كل (أيام)" error={errors.repeat_every_days?.message}>
              <Input inputMode="numeric" dir="ltr" {...form.register("repeat_every_days")} />
            </Field>
          )}
          {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
          <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
            حفظ الموعد
          </Button>
        </form>
      </Modal>
    </>
  );
}
