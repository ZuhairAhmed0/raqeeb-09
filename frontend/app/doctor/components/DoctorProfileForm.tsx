"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import { applyActionErrors, DoctorProfileSchema } from "@/lib/forms";
import { DoctorProfile } from "@/lib/schemas";
import { updateProfile } from "../actions";

type Values = z.infer<typeof DoctorProfileSchema>;

type Props = {
  profile: DoctorProfile;
};

export default function DoctorProfileForm({ profile }: Props) {
  const { mutate } = useSWRConfig();
  const [saved, setSaved] = useState("");
  const form = useForm<Values>({
    resolver: zodResolver(DoctorProfileSchema),
    defaultValues: { full_name: profile.full_name, specialty: profile.specialty, hospital: profile.hospital },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: Values) {
    setSaved("");
    const result = await updateProfile(values);
    if (!result.ok) return applyActionErrors(result, form.setError);
    await mutate("me/profile/");
    form.reset(values);
    setSaved(result.message ?? "");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
      <Field label="الاسم الكامل" error={errors.full_name?.message}>
        <Input {...form.register("full_name")} />
      </Field>
      <Field label="التخصص" error={errors.specialty?.message}>
        <Input {...form.register("specialty")} />
      </Field>
      <Field label="المستشفى" error={errors.hospital?.message}>
        <Input {...form.register("hospital")} />
      </Field>
      {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
      {saved && !isDirty && <p className="text-xs text-primary-100">{saved}</p>}
      <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
        حفظ التغييرات
      </Button>
    </form>
  );
}
