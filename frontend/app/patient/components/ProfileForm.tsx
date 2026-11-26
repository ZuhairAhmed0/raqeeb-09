"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { applyActionErrors, PatientProfileSchema } from "@/lib/forms";
import { PatientProfile } from "@/lib/schemas";
import { updateProfile } from "../actions";
import PatientFields from "./PatientFields";

type Props = {
  profile: PatientProfile;
};

type Values = z.input<typeof PatientProfileSchema>;
type Output = z.output<typeof PatientProfileSchema>;

export default function ProfileForm({ profile }: Props) {
  const { mutate } = useSWRConfig();
  const [saved, setSaved] = useState("");
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(PatientProfileSchema),
    defaultValues: {
      full_name: profile.full_name,
      national_id: profile.national_id,
      date_of_birth: profile.date_of_birth,
      sex: profile.sex,
      blood_group: profile.blood_group,
      weight_kg: String(profile.weight_kg),
      height_cm: String(profile.height_cm),
      allergies: profile.allergies,
      chronic_conditions: profile.chronic_conditions,
      city: profile.city,
    },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Output) {
    setSaved("");
    const result = await updateProfile(values);
    applyActionErrors(result, form.setError);
    if (result.ok) {
      await mutate("me/profile/");
      setSaved(result.message ?? "");
    }
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
        <PatientFields />
        {errors.root && <p className="text-xs text-red-600">{errors.root.message}</p>}
        {saved && <p className="text-xs text-primary-100">{saved}</p>}
        <Button type="submit" className="w-full" variant="primary" loading={isSubmitting}>
          حفظ التعديلات
        </Button>
      </form>
    </FormProvider>
  );
}
