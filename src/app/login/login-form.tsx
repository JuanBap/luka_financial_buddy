"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [registering, setRegistering] = useState(false);

  async function ingresar(formData: FormData) {
    setLoading(true);
    setError("");
    setMessage("");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createBrowserClient(url, key);
    const email = String(formData.get("email"));
    const password = String(formData.get("password"));
    const { data, error: authError } = registering
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    if (registering && !data.session) {
      setMessage("Revisa tu correo para confirmar la cuenta antes de ingresar.");
      setLoading(false);
      return;
    }

    window.location.assign(params.get("next") || "/");
  }

  return (
    <form action={ingresar} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" name="password" type="password" minLength={8} autoComplete={registering ? "new-password" : "current-password"} required />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      {message && <p className="text-sm text-green-600">{message}</p>}
      <Button className="w-full" type="submit" disabled={loading}>
        {loading ? "Procesando…" : registering ? "Crear cuenta" : "Ingresar"}
      </Button>
      <button
        className="w-full text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        type="button"
        onClick={() => { setRegistering((value) => !value); setError(""); setMessage(""); }}
      >
        {registering ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
      </button>
    </form>
  );
}
