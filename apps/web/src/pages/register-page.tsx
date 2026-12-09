import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { authErrorMessage, useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

const schema = z
  .object({
    name: z.string().min(2, "Enter your full name"),
    email: z.string().email(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    asTenant: z.boolean(),
    asManager: z.boolean(),
    managerMessage: z.string().optional(),
  })
  .refine((value) => value.asTenant || value.asManager, {
    message: "Choose tenant, manager, or both",
    path: ["asTenant"],
  })
  .refine((value) => !value.asManager || (value.managerMessage?.trim().length ?? 0) >= 10, {
    message: "Manager applications need a short message (10+ characters)",
    path: ["managerMessage"],
  });

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      asTenant: true,
      asManager: false,
      managerMessage: "",
    },
  });

  const asManager = watch("asManager");

  async function onSubmit(values: FormValues) {
    setError(null);
    setSuccess(null);
    try {
      const user = await registerAccount({
        ...values,
        managerMessage: values.asManager ? values.managerMessage?.trim() : undefined,
      });
      if (user) {
        setSuccess("Account ready. Opening your workspace...");
        window.setTimeout(() => navigate("/app/tenant"), 800);
        return;
      }
      setSuccess(
        "Manager application received. An administrator must approve it before you can open a workspace.",
      );
      window.setTimeout(() => navigate("/sign-in"), 1800);
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">Create an account</h1>
      <p className="mt-2 text-sm text-ink/65">
        Tenant accounts can sign in immediately. Manager applications need admin approval first.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-8 space-y-4 rounded-2xl border border-ink/10 bg-white/80 p-6 shadow-sm"
      >
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" className="mt-2" autoComplete="name" {...register("name")} />
          {errors.name ? <p className="mt-1 text-xs text-red-700">{errors.name.message}</p> : null}
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" className="mt-2" autoComplete="email" {...register("email")} />
          {errors.email ? <p className="mt-1 text-xs text-red-700">{errors.email.message}</p> : null}
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
          {errors.password ? (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          ) : null}
        </div>
        <div className="space-y-2 rounded-xl bg-ink/5 p-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" {...register("asTenant")} />
            Register as tenant
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" {...register("asManager")} />
            Apply as manager
          </label>
          {errors.asTenant ? (
            <p className="text-xs text-red-700">{errors.asTenant.message}</p>
          ) : null}
        </div>
        {asManager ? (
          <div>
            <Label htmlFor="managerMessage">Manager application message</Label>
            <textarea
              id="managerMessage"
              className="mt-2 min-h-24 w-full rounded-md border border-ink/15 bg-white px-3 py-2 text-sm"
              {...register("managerMessage")}
            />
            {errors.managerMessage ? (
              <p className="mt-1 text-xs text-red-700">{errors.managerMessage.message}</p>
            ) : null}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {success ? (
          <p role="status" className="text-sm text-teal-900">
            {success}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Submitting..." : "Register"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink/60">
        Already registered?{" "}
        <Link to="/sign-in" className="font-medium text-teal-800 hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
