"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import { applyActionErrors, DoctorRegisterSchema } from "@/lib/forms";
import { registerDoctor } from "./actions";

type Values = z.infer<typeof DoctorRegisterSchema>;

export default function DoctorRegisterForm() {
  const form = useForm<Values>({
    resolver: zodResolver(DoctorRegisterSchema),
    defaultValues: { phone: "", password: "", full_name: "", specialty: "", hospital: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Values) {
    const result = await registerDoctor(values);
    applyActionErrors(result, form.setError);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
      <Field label="الاسم الكامل" error={errors.full_name?.message}>
        <Input autoComplete="name" {...form.register("full_name")} />
      </Field>
      <Field label="التخصص" error={errors.specialty?.message}>
        <Input {...form.register("specialty")} />
      </Field>
      <Field label="المستشفى" error={errors.hospital?.message}>
        <Input {...form.register("hospital")} />
      </Field>
      <Field label="رقم الهاتف" error={errors.phone?.message}>
        <Input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" {...form.register("phone")} />
      </Field>
      <Field label="كلمة المرور" className="mb-4" error={errors.password?.message} hint="8 أحرف على الأقل">
        <Input type="password" autoComplete="new-password" {...form.register("password")} />
      </Field>
      {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
      <Button type="submit" className="w-full" variant="primary" size="large" loading={isSubmitting}>
        إنشاء حساب طبيب
      </Button>
    </form>
  );
}
