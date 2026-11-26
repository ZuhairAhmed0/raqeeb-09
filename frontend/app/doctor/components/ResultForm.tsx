"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input, Select } from "@/components/Form";
import Modal from "@/components/Modal";
import { DEFAULT_UNITS } from "@/lib/constants";
import { CHECK_TYPE_LABELS, formatDate, formatResultValue, nowInKhartoumLocal } from "@/lib/format";
import { applyActionErrors, ResultSchema } from "@/lib/forms";
import { CheckResult, CheckType } from "@/lib/schemas";
import { addResult } from "../actions";

type FormInput = z.input<typeof ResultSchema>;
type FormOutput = z.output<typeof ResultSchema>;

type Props = {
  patientId: number;
  summaryKey: string;
  results: CheckResult[];
};

const emptyValues: FormInput = {
  check_type: "blood_pressure",
  value: "",
  value_secondary: "",
  unit: DEFAULT_UNITS.blood_pressure,
  measured_at: "",
  notes: "",
  corrects: "",
};

export default function ResultForm({ patientId, summaryKey, results }: Props) {
  const { mutate } = useSWRConfig();
  const [open, setOpen] = useState(false);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(ResultSchema),
    defaultValues: emptyValues,
  });
  const { errors, isSubmitting } = form.formState;
  const isBloodPressure = useWatch({ control: form.control, name: "check_type" }) === "blood_pressure";

  function openForm() {
    form.reset({ ...emptyValues, measured_at: nowInKhartoumLocal() });
    setOpen(true);
  }

  const typeField = form.register("check_type", {
    onChange: (event) => {
      const type = event.target.value as z.infer<typeof CheckType>;
      form.setValue("unit", DEFAULT_UNITS[type]);
      if (type !== "blood_pressure") form.setValue("value_secondary", "");
    },
  });

  async function onSubmit(values: FormOutput) {
    const result = await addResult(patientId, values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    setOpen(false);
    await mutate(summaryKey);
  }

  return (
    <>
      <Button variant="primary" onClick={openForm}>
        نتيجة فحص
      </Button>
      <Modal title="نتيجة فحص جديدة" open={open} onClose={() => setOpen(false)} className="max-w-md">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          <Field label="نوع الفحص" error={errors.check_type?.message}>
            <Select {...typeField}>
              {CheckType.options.map((type) => (
                <option key={type} value={type}>
                  {CHECK_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={isBloodPressure ? "الانقباضي" : "القيمة"} error={errors.value?.message}>
              <Input inputMode="decimal" dir="ltr" {...form.register("value")} />
            </Field>
            {isBloodPressure && (
              <Field label="الانبساطي" error={errors.value_secondary?.message}>
                <Input inputMode="decimal" dir="ltr" {...form.register("value_secondary")} />
              </Field>
            )}
            <Field label="الوحدة" error={errors.unit?.message}>
              <Input dir="ltr" readOnly={isBloodPressure} {...form.register("unit")} />
            </Field>
          </div>
          <Field label="وقت القياس" error={errors.measured_at?.message}>
            <Input type="datetime-local" {...form.register("measured_at")} />
          </Field>
          <Field label="ملاحظات (اختياري)" error={errors.notes?.message}>
            <Input {...form.register("notes")} />
          </Field>
          {results.length > 0 && (
            <Field label="تصحيح لنتيجة سابقة (اختياري)" error={errors.corrects?.message}>
              <Select {...form.register("corrects")}>
                <option value="">لا</option>
                {results.map((result) => (
                  <option key={result.id} value={result.id}>
                    {CHECK_TYPE_LABELS[result.check_type]} {formatResultValue(result)}، {formatDate(result.measured_at)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
          <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
            حفظ النتيجة
          </Button>
        </form>
      </Modal>
    </>
  );
}
