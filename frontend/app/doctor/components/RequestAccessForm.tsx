"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import { applyActionErrors, RequestAccessSchema } from "@/lib/forms";
import { requestAccess } from "../actions";

type FormInput = z.input<typeof RequestAccessSchema>;
type FormOutput = z.output<typeof RequestAccessSchema>;

export default function RequestAccessForm() {
  const [reply, setReply] = useState("");
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(RequestAccessSchema),
    defaultValues: { identifier: "", days: "30" },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: FormOutput) {
    setReply("");
    const result = await requestAccess(values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    form.reset();
    setReply(result.message ?? "");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
      <Field
        label="الرقم الوطني أو رقم الهاتف"
        error={errors.identifier?.message}
        hint="اطلب من المريض أحد الرقمين"
      >
        <Input inputMode="numeric" dir="ltr" {...form.register("identifier")} />
      </Field>
      <Field label="مدة الوصول بالأيام" error={errors.days?.message} hint="من 1 إلى 90 يوما">
        <Input inputMode="numeric" dir="ltr" {...form.register("days")} />
      </Field>
      {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
      {reply && !isDirty && <p className="text-sm text-primary-100 bg-accent rounded-lg p-2">{reply}</p>}
      <Button type="submit" variant="primary" loading={isSubmitting}>
        إرسال الطلب
      </Button>
    </form>
  );
}
