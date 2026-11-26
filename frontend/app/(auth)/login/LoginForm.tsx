"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Button from "@/components/Button";
import { Field, Input } from "@/components/Form";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/constants";
import { applyActionErrors, LoginSchema } from "@/lib/forms";
import { login } from "../actions";

type Values = z.infer<typeof LoginSchema>;

export default function LoginForm() {
  const form = useForm<Values>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { identifier: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: Values) {
    const result = await login(values);
    applyActionErrors(result, form.setError);
  }

  function loginAs(phone: string) {
    form.reset({ identifier: phone, password: DEMO_PASSWORD });
    form.handleSubmit(onSubmit)();
  }

  return (
    <>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <Field label="رقم الهاتف أو الرقم الوطني" className="mb-2" error={errors.identifier?.message}>
          <Input inputMode="numeric" autoComplete="username" {...form.register("identifier")} />
        </Field>
        <Field label="كلمة المرور" className="mb-4" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...form.register("password")} />
        </Field>
        {errors.root && <p className="text-xs text-red-600 mb-2">{errors.root.message}</p>}
        <Button type="submit" className="w-full" variant="primary" size="large" loading={isSubmitting}>
          تسجيل الدخول
        </Button>
      </form>
      <section className="mt-4">
        <h2 className="text-sm font-semibold text-secondary mb-1">حسابات تجريبية</h2>
        <p className="text-xs text-slate-500 mb-2">
          اضغط على أي حساب للدخول مباشرة. كلمة المرور لكل الحسابات <span dir="ltr">{DEMO_PASSWORD}</span>
        </p>
        <ul className="flex flex-col gap-1.5">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.phone}>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => loginAs(account.phone)}
                className="w-full flex items-center justify-between gap-2 rounded-2xl border border-primary-50 px-3 py-2 text-start duration-150 enabled:hover:bg-primary-50 disabled:opacity-50"
              >
                <span>
                  <span className="block text-sm text-secondary">{account.name}</span>
                  <span className="block text-xs text-slate-500">{account.role}</span>
                </span>
                <span dir="ltr" className="text-xs text-primary-100">
                  {account.phone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
