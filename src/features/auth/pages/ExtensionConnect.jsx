import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Puzzle,
  ShieldCheck,
} from "lucide-react";
import { createExtensionPairingCode } from "@shared/api/api";
import { useAuth } from "@shared/context/useAuth";

export default function ExtensionConnect() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [state, setState] = useState({ loading: false, done: false, error: "" });
  const extensionId = params.get("extensionId") || "";
  const configuredExtensionId = String(import.meta.env.VITE_EXTENSION_ID || "").trim();
  const extensionConfigured = /^[a-p]{32}$/.test(configuredExtensionId);
  const validExtensionId = extensionConfigured && extensionId === configuredExtensionId;
  const identityError = !extensionConfigured
    ? "A conexão oficial ainda não foi configurada."
    : !validExtensionId
      ? "Esta página não foi aberta pela extensão oficial do CineSorte."
      : "";

  async function authorize() {
    if (!validExtensionId || !window.chrome?.runtime?.sendMessage) {
      setState({ loading: false, done: false, error: identityError || "Extensão não identificada. Abra esta tela pelo botão da extensão." });
      return;
    }
    setState({ loading: true, done: false, error: "" });
    try {
      const { code } = await createExtensionPairingCode();
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
      const response = await new Promise((resolve, reject) => {
        window.chrome.runtime.sendMessage(extensionId, { type: "CINESORTE_AUTHORIZE", code, apiBaseUrl }, (result) => {
          const error = window.chrome.runtime.lastError;
          if (error) reject(new Error(error.message)); else resolve(result);
        });
      });
      if (!response?.ok) throw new Error(response?.message || "A extensão não confirmou a conexão.");
      setState({ loading: false, done: true, error: "" });
      window.setTimeout(() => window.close(), 1400);
    } catch (error) {
      setState({ loading: false, done: false, error: error.message || "Não foi possível conectar." });
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#111216] px-5 py-12 text-white sm:px-6 sm:py-16">
      <div className="w-full max-w-lg animate-in fade-in slide-in-from-bottom-3 duration-500">
        <Link to="/" className="mx-auto mb-8 flex w-fit items-center gap-3" aria-label="CineSorte — Início">
          <img
            src="/icons/cinesorte-transparent.png"
            alt=""
            className="h-11 w-11 object-contain"
          />
          <span className="text-xl font-semibold tracking-[-0.04em] text-white">
            Cine<span className="text-violet-400">Sorte</span>
          </span>
        </Link>

        <section>
          <div className="pb-8 pt-2 text-center">
            <div className="relative mx-auto mb-7 grid h-20 w-20 place-items-center rounded-xl border border-white/[0.06] bg-white/[0.018] text-violet-300">
              {state.done ? <CheckCircle2 size={34} className="text-emerald-300" /> : <Puzzle size={32} />}
              <span className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-lg border border-white/[0.06] bg-[#181a20] text-emerald-300 shadow-lg">
                <ShieldCheck size={17} />
              </span>
            </div>

            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300">
              Integração segura
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.035em] text-white sm:text-4xl">
              {state.done ? "Extensão conectada" : "Conectar extensão"}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-zinc-400">
              {state.done
                ? "Tudo certo. Seu progresso já pode ser sincronizado com o CineSorte."
                : <>Autorize este navegador a enviar seu progresso para a conta <strong className="font-semibold text-zinc-200">@{user?.username}</strong>.</>}
            </p>
          </div>

          <div className="space-y-4 border-t border-white/[0.06] py-8">
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.018] p-4 text-left">
              <ShieldCheck className="mt-0.5 shrink-0 text-emerald-300" size={18} />
              <div>
                <p className="text-sm font-semibold text-zinc-200">Sua conta continua protegida</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">
                  A extensão não recebe sua senha nem seu cookie. Ela usa uma autorização própria, que pode ser revogada nas configurações.
                </p>
              </div>
            </div>

            {identityError && (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-300/15 bg-amber-400/[0.06] p-4 text-left">
                <AlertCircle className="mt-0.5 shrink-0 text-amber-300" size={18} />
                <p className="text-xs font-medium leading-5 text-amber-100">{identityError}</p>
              </div>
            )}

            {state.error && (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-400/15 bg-red-500/[0.08] p-4 text-left">
                <AlertCircle className="mt-0.5 shrink-0 text-red-300" size={18} />
                <p className="text-xs font-medium leading-5 text-red-200">{state.error}</p>
              </div>
            )}

            {state.done ? (
              <div role="status" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-400/[0.08] px-5 text-sm font-semibold text-emerald-200">
                <CheckCircle2 size={18} />
                Conexão autorizada
              </div>
            ) : (
              <button
                type="button"
                onClick={authorize}
                disabled={state.loading || !validExtensionId}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
              >
                {state.loading ? <Loader2 size={18} className="animate-spin" /> : <Puzzle size={18} />}
                {state.loading ? "Conectando…" : "Autorizar este navegador"}
              </button>
            )}

            <p className="flex items-center justify-center gap-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              <ShieldCheck size={13} />
              Acesso protegido e revogável
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
