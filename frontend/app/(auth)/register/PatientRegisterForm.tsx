"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import { applyActionErrors, PatientRegisterSchema } from "@/lib/forms";
import PatientFields from "@/app/patient/components/PatientFields";
import { registerPatient } from "../actions";

type Values = z.input<typeof PatientRegisterSchema>;
type Output = z.output<typeof PatientRegisterSchema>;

export default function PatientRegisterForm() {
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(PatientRegisterSchema),
    defaultValues: {
      phone: "",
      password: "",
      full_name: "",
      national_id: "",
      date_of_birth: "",
      weight_kg: "",
      height_cm: "",
      allergies: [],
      chronic_conditions: [],
      city: "",
    },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Output) {
    const result = await registerPatient(values);
    applyActionErrors(result, form.setError);
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
        <Field label="رقم الهاتف" error={errors.phone?.message}>
          <Input inputMode="tel" autoComplete="tel" {...form.register("phone")} />
        </Field>
        <Field label="كلمة المرور" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <PatientFields />
        {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
        <Button type="submit" className="w-full" variant="primary" size="large" loading={isSubmitting}>
          إنشاء الحساب
        </Button>
      </form>
    </FormProvider>
  );
}
