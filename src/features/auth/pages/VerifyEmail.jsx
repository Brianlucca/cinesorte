import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@shared/context/useAuth';
import AuthHelpModal from '@shared/components/ui/AuthHelpModal';

const PENDING_EMAIL_KEY = 'cinesorte:pendingVerificationEmail';

export default function VerifyEmail() {
  const location = useLocation();
  const { resendVerificationEmail } = useAuth();
  const [email, setEmail] = useState(() => location.state?.email || sessionStorage.getItem(PENDING_EMAIL_KEY) || '');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [resendState, setResendState] = useState({ loading: false, message: '', type: '' });

  const isEmailValid = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), [email]);

  useEffect(() => {
    if (location.state?.email) {
      sessionStorage.setItem(PENDING_EMAIL_KEY, location.state.email);
      setEmail(location.state.email);
    }
  }, [location.state]);

  const handleResend = async (event) => {
    event?.preventDefault();

    if (!isEmailValid) {
      setResendState({ loading: false, message: 'Digite um email válido para reenviar a confirmação.', type: 'error' });
      return;
    }

    setResendState({ loading: true, message: '', type: '' });
    try {
      await resendVerificationEmail(email);
      sessionStorage.setItem(PENDING_EMAIL_KEY, email);
      setResendState({
        loading: false,
        message: 'Se sua conta ainda estiver pendente, enviamos um novo email de confirmação.',
        type: 'success',
      });
    } catch (err) {
      setResendState({
        loading: false,
        message: err.message || 'Não foi possível reenviar agora. Tente novamente em alguns minutos.',
        type: 'error',
      });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111216] px-5 py-12 text-white sm:px-6 sm:py-16">
      <div className="w-full max-w-lg animate-in fade-in slide-in-from-bottom-3 duration-500">
        <Link to="/" className="mx-auto mb-8 flex w-fit items-center gap-3" aria-label="CineSorte — Início">
          <img src="/icons/cinesorte-transparent.png" alt="" className="h-11 w-11 object-contain" />
          <span className="text-xl font-semibold tracking-[-0.04em] text-white">
            Cine<span className="text-violet-400">Sorte</span>
          </span>
        </Link>

        <section>
          <div className="pb-8 pt-2 text-center">
            <div className="relative mx-auto mb-7 grid h-20 w-20 place-items-center rounded-xl border border-white/[0.06] bg-white/[0.018] text-violet-300">
              <Mail size={32} />
              <span className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-lg border border-white/[0.06] bg-[#181a20] text-emerald-300 shadow-lg">
                <CheckCircle2 size={17} />
              </span>
            </div>

            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300">
              Segurança da conta
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.035em] text-white sm:text-4xl">
              Confirme seu email
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-zinc-400">
              Confirme o endereço cadastrado para acessar sua conta. Se precisar, solicite um novo link abaixo.
            </p>
          </div>

          <div className="border-t border-white/[0.06] py-8">
            <form onSubmit={handleResend} className="space-y-4">
              <div className="space-y-2.5 text-left">
                <label htmlFor="verification-email" className="ml-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Email de cadastro
                </label>
                <div className="group relative">
                  <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 transition-colors group-focus-within:text-violet-300" />
                  <input
                    id="verification-email"
                    type="email"
                    autoComplete="email"
                    className="h-12 w-full rounded-xl border border-white/[0.08] bg-[#111216] pl-12 pr-4 text-sm font-medium text-white outline-none transition-colors placeholder:text-zinc-700 focus:border-violet-300/35 focus:bg-black/35 focus:ring-2 focus:ring-violet-400/10"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
              </div>

              {resendState.message && (
                <div
                  role={resendState.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left ${
                    resendState.type === 'success'
                      ? 'border-emerald-300/15 bg-emerald-400/[0.06] text-emerald-200'
                      : 'border-red-400/15 bg-red-500/[0.08] text-red-200'
                  }`}
                >
                  {resendState.type === 'success'
                    ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
                  <p className="text-xs font-medium leading-5">{resendState.message}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={resendState.loading || !isEmailValid}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
              >
                {resendState.loading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                {resendState.loading ? 'Reenviando…' : 'Reenviar email'}
              </button>

              <Link
                to={`/login${location.search}`}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-5 text-sm font-semibold text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                Voltar para o login
                <ArrowRight size={18} />
              </Link>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 border-t border-white/[0.06] pt-6">
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-500 transition-colors hover:text-white"
              >
                <HelpCircle size={16} />
                Preciso de ajuda
              </button>
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
                <ShieldCheck size={13} />
                Acesso protegido
              </span>
            </div>
          </div>
        </section>
      </div>

      <AuthHelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />
    </div>
  );
}
