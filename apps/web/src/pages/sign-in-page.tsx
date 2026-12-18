import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { authErrorMessage, useAuth } from "@/auth/auth-context";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/auth/demo-credentials";
import type { AuthUser, Role } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof schema>;

function dashboardPath(roles: Role[]): string {
  if (roles.includes("ADMIN")) return "/app/admin";
  if (roles.includes("MANAGER")) return "/app/manager";
  return "/app/tenant";
}

function statusPath(user: AuthUser): string | null {
  if (user.status === "PENDING") return "/account/pending";
  if (user.status === "REJECTED") return "/account/rejected";
  if (user.status === "SUSPENDED") return "/account/suspended";
  return null;
}

export function SignInPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      const user = await login(values.email, values.password);
      const blocked = statusPath(user);
      if (blocked) {
        navigate(blocked);
        return;
      }
      navigate(dashboardPath(user.roles));
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <h1 className="font-serif text-4xl text-ink">Sign in</h1>
      <p className="mt-2 text-sm text-ink/65">
        Demo accounts use password <span className="font-medium text-ink">{DEMO_PASSWORD}</span>. Data
        stays in this browser.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-8 space-y-4 rounded-2xl border border-ink/10 bg-white/80 p-6 shadow-sm"
      >
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" className="mt-2" autoComplete="email" {...register("email")} />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="current-password" {...register("password")} />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <button
            key={account.email}
            type="button"
            className="rounded-full border border-ink/15 bg-white px-3 py-1 text-xs text-ink/80 hover:border-teal-700 hover:text-teal-900"
            onClick={() => {
              setValue("email", account.email);
              setValue("password", account.password);
            }}
          >
            Fill {account.label}
          </button>
        ))}
      </div>

      <p className="mt-6 text-sm text-ink/60">
        New here?{" "}
        <Link to="/register" className="font-medium text-teal-800 hover:underline">
          Register
        </Link>
        {" · "}
        <Link to="/forgot-password" className="font-medium text-teal-800 hover:underline">
          Forgot password
        </Link>
      </p>
    </main>
  );
}
