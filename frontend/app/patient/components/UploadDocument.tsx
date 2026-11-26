"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, FileCheck } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useSWRConfig } from "swr";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input, Select } from "@/components/Form";
import Modal from "@/components/Modal";
import { ActionResult, applyActionErrors, UploadDocumentSchema } from "@/lib/forms";
import { CHECK_TYPE_LABELS, DOCUMENT_TYPE_LABELS, formatDate, formatResultValue } from "@/lib/format";
import { CheckResult, DocumentType } from "@/lib/schemas";

type Props = {
  action: (formData: FormData) => Promise<ActionResult>;
  keys: string[];
  results?: CheckResult[];
};

type Values = z.input<typeof UploadDocumentSchema>;
type Output = z.output<typeof UploadDocumentSchema>;

const emptyValues = { title: "", document_date: "" };

export default function UploadDocument({ action, keys, results = [] }: Props) {
  const { mutate } = useSWRConfig();
  const [modalOpen, setModalOpen] = useState(false);
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(UploadDocumentSchema),
    defaultValues: emptyValues,
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Output) {
    const formData = new FormData();
    formData.append("file", values.file);
    formData.append("title", values.title);
    formData.append("document_type", values.document_type);
    formData.append("document_date", values.document_date);
    if (values.linked_result !== null) formData.append("linked_result", String(values.linked_result));
    const result = await action(formData);
    applyActionErrors(result, form.setError);
    if (result.ok) {
      setModalOpen(false);
      form.reset(emptyValues);
      await Promise.all(keys.map((key) => mutate(key)));
    }
  }

  return (
    <>
      <Button variant="primary" onClick={() => setModalOpen(true)}>
        إضافة مستند
      </Button>
      <Modal title="إضافة مستند" open={modalOpen} onClose={() => setModalOpen(false)}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          <Controller
            control={form.control}
            name="file"
            render={({ field }) => (
              <label className="flex flex-col items-center border-2 border-dashed rounded-2xl p-3 border-slate-400 bg-slate-100 cursor-pointer">
                {field.value ? <FileCheck size={30} /> : <Camera size={30} />}
                <span className="text-sm font-thmanyah-medium text-secondary">
                  {field.value ? field.value.name : "اختر ملف المستند"}
                </span>
                <span className="text-xs">JPG أو PNG أو PDF حتى 5 ميغابايت</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  className="sr-only"
                  onChange={(event) => field.onChange(event.target.files?.[0])}
                />
                {errors.file && <span className="text-xs text-red-600 mt-1">{errors.file.message}</span>}
              </label>
            )}
          />
          <Field label="العنوان" error={errors.title?.message}>
            <Input {...form.register("title")} />
          </Field>
          <Field label="نوع المستند" error={errors.document_type?.message}>
            <Select {...form.register("document_type")}>
              <option value="">اختر</option>
              {DocumentType.options.map((type) => (
                <option key={type} value={type}>
                  {DOCUMENT_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="تاريخ المستند (اختياري)" error={errors.document_date?.message}>
            <Input type="date" {...form.register("document_date")} />
          </Field>
          {results.length > 0 && (
            <Field label="مرتبط بنتيجة (اختياري)" error={errors.linked_result?.message}>
              <Select {...form.register("linked_result")}>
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
            رفع المستند
          </Button>
        </form>
      </Modal>
    </>
  );
}
