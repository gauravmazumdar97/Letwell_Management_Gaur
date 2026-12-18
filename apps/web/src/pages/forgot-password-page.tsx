import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

const schema = z
  .object({
    email: z.string().email(),
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: "Passwords must match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    setMessage(null);
    try {
      const result = await api<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          email: values.email,
          newPassword: values.newPassword,
        }),
      });
      setMessage(result.message);
      window.setTimeout(() => navigate("/sign-in"), 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset password");
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">Reset password</h1>
      <p className="mt-2 text-sm text-ink/65">
        Static demo mode stores accounts in this browser. Enter your email and a new password.
      </p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" className="mt-1" {...register("email")} />
          {errors.email ? <p className="mt-1 text-xs text-red-700">{errors.email.message}</p> : null}
        </div>
        <div>
          <Label htmlFor="newPassword">New password</Label>
          <PasswordInput id="newPassword" className="mt-1" {...register("newPassword")} />
          {errors.newPassword ? (
            <p className="mt-1 text-xs text-red-700">{errors.newPassword.message}</p>
          ) : null}
        </div>
        <div>
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <PasswordInput id="confirmPassword" className="mt-1" {...register("confirmPassword")} />
          {errors.confirmPassword ? (
            <p className="mt-1 text-xs text-red-700">{errors.confirmPassword.message}</p>
          ) : null}
        </div>
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-teal-900" role="status">
            {message}
          </p>
        ) : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Saving..." : "Update password"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink/60">
        Remembered it?{" "}
        <Link to="/sign-in" className="text-teal-800 hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
