"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import Modal from "@/components/Modal";
import { todayInKhartoum } from "@/lib/format";
import { applyActionErrors, PrescriptionSchema } from "@/lib/forms";
import { createPrescription } from "../actions";

type FormInput = z.input<typeof PrescriptionSchema>;
type FormOutput = z.output<typeof PrescriptionSchema>;

type Props = {
  patientId: number;
  summaryKey: string;
};

const emptyValues: FormInput = {
  medicine_name: "",
  strength: "",
  units_per_dose: "1",
  times_of_day: [{ time: "08:00" }],
  start_date: "",
  end_date: "",
  total_quantity: "",
  instructions: "",
};

export default function PrescriptionForm({ patientId, summaryKey }: Props) {
  const { mutate } = useSWRConfig();
  const [open, setOpen] = useState(false);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(PrescriptionSchema),
    defaultValues: emptyValues,
  });
  const times = useFieldArray({ control: form.control, name: "times_of_day" });
  const { errors, isSubmitting } = form.formState;

  function openForm() {
    form.reset({ ...emptyValues, start_date: todayInKhartoum() });
    setOpen(true);
  }

  async function onSubmit(values: FormOutput) {
    const result = await createPrescription(patientId, values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    setOpen(false);
    await mutate(summaryKey);
  }

  return (
    <>
      <Button variant="primary" onClick={openForm}>
        وصفة جديدة
      </Button>
      <Modal title="وصفة جديدة" open={open} onClose={() => setOpen(false)} className="max-w-md">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          <Field label="اسم الدواء" error={errors.medicine_name?.message}>
            <Input {...form.register("medicine_name")} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="التركيز" error={errors.strength?.message}>
              <Input dir="ltr" placeholder="500 mg" {...form.register("strength")} />
            </Field>
            <Field label="وحدات في الجرعة" error={errors.units_per_dose?.message}>
              <Input inputMode="numeric" dir="ltr" {...form.register("units_per_dose")} />
            </Field>
          </div>
          <div>
            <span className="block text-sm text-slate-700 font-medium mb-1">أوقات الجرعات</span>
            <div className="space-y-1">
              {times.fields.map((field, index) => (
                <div key={field.id}>
                  <div className="flex gap-2">
                    <Input type="time" aria-label={`الوقت ${index + 1}`} {...form.register(`times_of_day.${index}.time`)} />
                    {times.fields.length > 1 && (
                      <Button variant="dangerSoft" className="h-10" onClick={() => times.remove(index)} aria-label="حذف الوقت">
                        <X size={16} />
                      </Button>
                    )}
                  </div>
                  {errors.times_of_day?.[index]?.time && (
                    <span className="block text-xs text-red-600 mt-1">{errors.times_of_day[index].time.message}</span>
                  )}
                </div>
              ))}
            </div>
            {(errors.times_of_day?.message ?? errors.times_of_day?.root?.message) && (
              <span className="block text-xs text-red-600 mt-1">
                {errors.times_of_day?.message ?? errors.times_of_day?.root?.message}
              </span>
            )}
            {times.fields.length < 6 && (
              <Button variant="ghost" className="mt-1" onClick={() => times.append({ time: "" })}>
                <Plus size={16} />
                إضافة وقت
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="تاريخ البداية" error={errors.start_date?.message}>
              <Input type="date" {...form.register("start_date")} />
            </Field>
            <Field label="تاريخ النهاية" error={errors.end_date?.message}>
              <Input type="date" {...form.register("end_date")} />
            </Field>
          </div>
          <Field label="الكمية الكلية" error={errors.total_quantity?.message}>
            <Input inputMode="numeric" dir="ltr" {...form.register("total_quantity")} />
          </Field>
          <Field label="التعليمات (اختياري)" error={errors.instructions?.message}>
            <Input placeholder="بعد الأكل" {...form.register("instructions")} />
          </Field>
          {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
          <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
            حفظ الوصفة
          </Button>
        </form>
      </Modal>
    </>
  );
}
