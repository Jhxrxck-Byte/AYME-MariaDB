"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { withBasePath } from "@/lib/base-path";

type AuthMode = "login" | "initialize";

export function AdminAuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch(
        withBasePath(mode === "login" ? "/api/auth/login" : "/api/auth/initialize"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "login"
              ? { email, password }
              : { name, email, password, setupToken },
          ),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        user?: { role?: string };
      };
      if (!response.ok) {
        throw new Error(result.error || "No se pudo completar la solicitud.");
      }

      const destinations: Record<string, string> = {
        administrator: "/admin",
        attendant: "/admin/caja",
        kitchen: "/admin/cocina",
      };
      router.replace(
        mode === "login"
          ? (destinations[result.user?.role ?? ""] ?? "/admin/login")
          : "/admin",
      );
      router.refresh();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "No se pudo completar la solicitud.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="adm-auth-page">
      <section className="adm-auth-card">
        <Link className="adm-auth-brand" href="/">
          <Image
            src={withBasePath("/images/logo/ayme-logo.png")}
            alt="AYME Broaster"
            width={76}
            height={76}
            priority
          />
        </Link>
        <span className="adm-eyebrow">AYME BROASTER · SISTEMA OPERATIVO</span>
        <h1>
          {mode === "login" ? "Iniciar sesión" : "Crear administrador"}
        </h1>
        <p>
          {mode === "login"
            ? "Ingresa a tu espacio de trabajo."
            : "Disponible únicamente mientras no exista ninguna cuenta registrada en MariaDB."}
        </p>

        <form className="adm-auth-form" onSubmit={submit}>
          {mode === "initialize" ? (
            <label className="adm-field">
              <span>Nombre completo</span>
              <input
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          ) : null}

          <label className="adm-field">
            <span>Correo electrónico</span>
            <input
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="adm-field">
            <span>Contraseña</span>
            <input
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={mode === "login" ? 1 : 12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {mode === "initialize" ? (
              <small>Usa entre 12 y 128 caracteres.</small>
            ) : null}
          </label>

          {mode === "initialize" ? (
            <label className="adm-field">
              <span>Token inicial de configuración</span>
              <input
                type="password"
                autoComplete="off"
                required
                minLength={32}
                maxLength={300}
                value={setupToken}
                onChange={(event) => setSetupToken(event.target.value)}
              />
              <small>
                Definido en INITIAL_ADMIN_SETUP_TOKEN (.env.local o cPanel).
              </small>
            </label>
          ) : null}

          {error ? (
            <p className="adm-auth-error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            className="adm-button adm-button-primary adm-auth-submit"
            disabled={pending}
          >
            {pending
              ? "Procesando…"
              : mode === "login"
                ? "Ingresar"
                : "Crear administrador"}
          </button>
        </form>

        <div className="adm-auth-foot">
          {mode === "login" ? (
            <Link href="/admin/initialize">Configuración inicial</Link>
          ) : (
            <Link href="/admin/login">Volver a iniciar sesión</Link>
          )}
          <Link href="/">Ir al sitio público</Link>
        </div>
      </section>
    </main>
  );
}
