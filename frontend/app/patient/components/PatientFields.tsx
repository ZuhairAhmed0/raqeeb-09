"use client";

import { Controller, useFormContext } from "react-hook-form";
import { z } from "zod";
import { Field, Input, Select } from "@/components/Form";
import TagInput from "@/components/TagInput";
import { ALLERGY_SUGGESTIONS, CHRONIC_CONDITION_SUGGESTIONS } from "@/lib/constants";
import { PatientProfileSchema } from "@/lib/forms";
import { BLOOD_GROUP_LABELS, SEX_LABELS } from "@/lib/format";
import { BloodGroup, Sex } from "@/lib/schemas";

export default function PatientFields() {
  const { register, control, formState } = useFormContext<z.input<typeof PatientProfileSchema>>();
  const { errors } = formState;
  return (
    <>
      <Field label="الاسم الكامل" error={errors.full_name?.message}>
        <Input autoComplete="name" {...register("full_name")} />
      </Field>
      <Field label="الرقم الوطني" error={errors.national_id?.message}>
        <Input inputMode="numeric" {...register("national_id")} />
      </Field>
      <Field label="تاريخ الميلاد" error={errors.date_of_birth?.message}>
        <Input type="date" {...register("date_of_birth")} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="الجنس" error={errors.sex?.message}>
          <Select {...register("sex")}>
            <option value="">اختر</option>
            {Sex.options.map((sex) => (
              <option key={sex} value={sex}>
                {SEX_LABELS[sex]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="فصيلة الدم" error={errors.blood_group?.message}>
          <Select {...register("blood_group")}>
            <option value="">اختر</option>
            {BloodGroup.options.map((group) => (
              <option key={group} value={group}>
                {BLOOD_GROUP_LABELS[group]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="الوزن (كغ)" error={errors.weight_kg?.message}>
          <Input inputMode="decimal" {...register("weight_kg")} />
        </Field>
        <Field label="الطول (سم)" error={errors.height_cm?.message}>
          <Input inputMode="numeric" {...register("height_cm")} />
        </Field>
      </div>
      <Field label="الحساسية" error={errors.allergies?.message}>
        <Controller
          control={control}
          name="allergies"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              suggestions={ALLERGY_SUGGESTIONS}
              placeholder="اكتب ثم اضغط Enter"
            />
          )}
        />
      </Field>
      <Field label="الأمراض المزمنة" error={errors.chronic_conditions?.message}>
        <Controller
          control={control}
          name="chronic_conditions"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              suggestions={CHRONIC_CONDITION_SUGGESTIONS}
              placeholder="اكتب ثم اضغط Enter"
            />
          )}
        />
      </Field>
      <Field label="المدينة (اختياري)" error={errors.city?.message}>
        <Input {...register("city")} />
      </Field>
    </>
  );
}
