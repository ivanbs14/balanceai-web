"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

const supportMessage = "Olá! Preciso de ajuda com o Balance.";
const supportUrl = `https://wa.me/5585999246230?text=${encodeURIComponent(supportMessage)}`;

type LoginFormProps = {
  apiWakeErrorMessage: string | null;
  errorMessage: string | null;
  isApiReady: boolean;
  isSubmitting: boolean;
  onGoogleLogin: () => void;
  onRetryApiWake: () => void;
  onSubmit: (email: string, password: string) => Promise<void>;
};

function GoogleMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      className="size-6 shrink-0 sm:size-7"
      role="img"
    >
      <path
        fill="#FFC107"
        d="M43.61 20.08H42V20H24v8h11.3C33.65 32.66 29.2 36 24 36c-6.62 0-12-5.38-12-12S17.38 12 24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.34-.14-2.65-.39-3.92Z"
      />
      <path
        fill="#FF3D00"
        d="M6.31 14.69 12.88 19.5C14.66 15.09 18.98 12 24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 16.32 4 9.66 8.34 6.31 14.69Z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.17 0 9.86-1.98 13.41-5.2l-6.19-5.24C29.15 35.15 26.68 36 24 36c-5.18 0-9.62-3.32-11.28-7.95l-6.52 5.02C9.51 39.56 16.22 44 24 44Z"
      />
      <path
        fill="#1976D2"
        d="M43.61 20.08H42V20H24v8h11.3a12.02 12.02 0 0 1-4.09 5.56l.01-.01 6.19 5.24C36.97 39.17 44 34 44 24c0-1.34-.14-2.65-.39-3.92Z"
      />
    </svg>
  );
}

export function LoginForm({
  apiWakeErrorMessage,
  errorMessage,
  isApiReady,
  isSubmitting,
  onGoogleLogin,
  onRetryApiWake,
  onSubmit,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showRegistrationNotice, setShowRegistrationNotice] = useState(false);
  const areLoginActionsDisabled = isSubmitting || !isApiReady;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit(email, password);
  }

  return (
    <main className="relative flex min-h-screen items-start justify-center overflow-hidden px-4 pb-4 pt-8 text-foreground sm:items-center sm:px-6 sm:py-6">
      <div className="relative z-10 w-full max-w-110">
        <header className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <Image
              src="/logoai.svg"
              alt="Balance-ai"
              width={96}
              height={96}
              className="h-24"
              style={{ width: "auto" }}
              priority
            />
          </div>
          <h1 className="text-[40px] font-bold leading-12 tracking-[-0.02em] text-primary">
            Balance-ai
          </h1>
          <p className="mt-1 text-sm leading-5 text-foreground">
            Sua vida financeira como um cuidado a mais.
          </p>
        </header>

        <section className="login-card mx-auto max-w-84 rounded-2xl border p-4 sm:max-w-none sm:px-7 sm:py-5">
          <form className="space-y-3 sm:space-y-4" onSubmit={handleSubmit}>
            {apiWakeErrorMessage ? (
              <div className="space-y-3 border border-destructive/20 bg-danger-soft px-4 py-4 text-danger-foreground">
                <p className="text-sm">{apiWakeErrorMessage}</p>
                <button
                  type="button"
                  onClick={onRetryApiWake}
                  className="inline-flex items-center justify-center border border-current px-3 py-2 text-sm font-semibold transition hover:bg-black/5"
                >
                  Tentar novamente
                </button>
              </div>
            ) : null}

            <div className="space-y-1 sm:space-y-2">
              <label
                className="block font-mono text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-primary"
                htmlFor="email"
              >
                E-mail
              </label>
              <div className="relative rounded-md bg-[#e6efff] text-stone-500 shadow-md transition focus-within:ring-2 focus-within:ring-primary">
                <Mail
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
                  size={18}
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11 w-full sm:h-12 rounded-md border-none bg-transparent pl-12 pr-4 text-base font-medium text-stone-950 outline-none placeholder:text-stone-500"
                  placeholder="seu@email.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-1 sm:space-y-2">
              <label
                className="block font-mono text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-primary"
                htmlFor="password"
              >
                Senha
              </label>

              <div className="relative rounded-md bg-[#e6efff] text-stone-500 shadow-md transition focus-within:ring-2 focus-within:ring-primary">
                <Lock
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
                  size={18}
                />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 w-full sm:h-12 rounded-md border-none bg-transparent pl-12 pr-14 text-base font-medium text-stone-950 outline-none placeholder:text-stone-500"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 transition hover:text-stone-950"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground sm:gap-3 sm:text-base">
              <input
                type="checkbox"
                className="size-5 shrink-0 cursor-pointer accent-primary [color-scheme:light]"
              />
              <span>Lembrar deste dispositivo</span>
            </label>

            {errorMessage ? (
              <p className="border border-destructive/20 bg-danger-soft px-4 py-3 text-sm text-danger-foreground">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={areLoginActionsDisabled}
              className="h-11 w-full sm:h-13 cursor-pointer rounded-md bg-[#ffcd00] px-4 text-base sm:text-xl font-semibold text-white shadow-md transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? "Entrando..." : "Entrar"}
            </button>

            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={areLoginActionsDisabled}
              className="flex h-11 w-full sm:h-13 cursor-pointer items-center justify-center gap-4 rounded-md border border-white/30 bg-white/5 px-4 text-base sm:text-xl font-medium tracking-[-0.02em] text-foreground transition hover:border-primary disabled:cursor-not-allowed disabled:opacity-70"
            >
              <GoogleMark />
              Google
            </button>
          </form>

          <div className="my-3 flex sm:my-5 items-center">
            <div className="h-px flex-1 bg-white/40" />
            <span className="px-4 font-mono text-xs uppercase tracking-[0.2em] text-foreground">
              OU
            </span>
            <div className="h-px flex-1 bg-white/40" />
          </div>

          <footer className="text-center text-foreground">
            <p className="text-sm leading-5">
              Ainda não tem uma conta?{" "}
              <button
                type="button"
                className="cursor-pointer font-bold text-primary transition hover:text-primary-strong"
                aria-controls="registration-notice"
                aria-expanded={showRegistrationNotice}
                onClick={() => setShowRegistrationNotice(true)}
              >
                Criar conta
              </button>
            </p>
            <div id="registration-notice" role="status">
              {showRegistrationNotice && (
                <p className="mt-2 text-sm text-danger-foreground">
                  No momento cadastro apenas pelo Google
                </p>
              )}
            </div>
          </footer>
        </section>

        <p className="mt-5 flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-muted">
          <ShieldCheck size={16} />
          Ambiente seguro e criptografado
        </p>
        <p className="mt-3 text-center text-sm text-muted">
          Precisa redefinir sua senha ou tirar uma dúvida?{" "}
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline underline-offset-2 hover:text-primary-strong"
          >
            Contate o suporte pelo WhatsApp
          </a>
        </p>
      </div>
    </main>
  );
}
