import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShoppingBag, UserPlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

export function CustomerAuthModal() {
  const { signInWithEmail, registerWithEmail, signInWithGoogle } = useAuth();
  const { isAuthPromptOpen, setIsAuthPromptOpen, setIsCartOpen, showToast } = useStore();

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function closeAndOpenCart() {
    setIsAuthPromptOpen(false);
    setIsCartOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        if (password.trim().length < 6) {
          throw new Error('Crie uma senha simples de pelo menos 6 dígitos.');
        }
        await registerWithEmail(name, email, password);
        showToast('Cadastro concluído! Peça reconhecida na sua sacola.', 'success');
      } else {
        await signInWithEmail(email, password);
        showToast('Login efetuado! Sua sacola foi reconhecida.', 'success');
      }
      setName('');
      setEmail('');
      setPassword('');
      closeAndOpenCart();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao entrar na conta.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('Conta conectada com sucesso.', 'success');
      closeAndOpenCart();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro no login Google.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {isAuthPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsAuthPromptOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-[#FAF8F5] text-[#1F2328] rounded-3xl border border-black/15 shadow-2xl overflow-hidden"
          >
            <div className="bg-[#1F2328] text-white px-6 py-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#2EC4B6]" />
                <div>
                  <p className="text-[10px] tracking-[0.22em] uppercase text-[#F8BBD0]">
                    Sacola Soul Maréa
                  </p>
                  <p className="font-display text-xl leading-tight">
                    Identifique-se para continuar
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar janela"
                onClick={() => setIsAuthPromptOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 sm:p-7 space-y-5">
              <p className="text-xs text-[#5C6168] leading-relaxed">
                Sua peça já foi reservada na sacola. Faça um cadastro rápido com{' '}
                <strong className="text-[#1F2328]">e-mail e senha de 6 dígitos</strong> ou entre com sua conta para salvar sua sacola e agilizar o pedido.
              </p>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFE6DD] rounded-full">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-full text-[11px] tracking-[0.14em] uppercase font-medium transition-colors ${
                    mode === 'register'
                      ? 'bg-[#1F2328] text-white'
                      : 'text-[#5C6168] hover:text-[#1F2328]'
                  }`}
                >
                  Cadastro Rápido
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-full text-[11px] tracking-[0.14em] uppercase font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-[#1F2328] text-white'
                      : 'text-[#5C6168] hover:text-[#1F2328]'
                  }`}
                >
                  Já tenho conta
                </button>
              </div>

              {errorMsg && (
                <div className="bg-[#D93879]/10 border border-[#D93879]/30 text-[#D93879] rounded-2xl px-4 py-3 text-xs leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                      Seu Nome *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Maria Clara"
                      className="w-full bg-white border border-black/15 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-[#009BA8]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                    E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full bg-white border border-black/15 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-[#009BA8]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] uppercase tracking-wider text-[#5C6168]">
                      {mode === 'register' ? 'Senha de 6 dígitos *' : 'Sua Senha *'}
                    </label>
                    {mode === 'register' && (
                      <span className="text-[10px] text-[#009BA8]">Mínimo 6 dígitos</span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full bg-white border border-black/15 rounded-full px-4 py-2.5 pr-11 text-sm focus:outline-none focus:border-[#009BA8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label="Mostrar ou ocultar senha"
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5C6168] hover:text-[#1F2328]"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-semibold hover:bg-[#009BA8] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {mode === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  <span>
                    {loading
                      ? 'Processando...'
                      : mode === 'register'
                        ? 'Cadastrar e Ir para Sacola'
                        : 'Entrar e Ver Sacola'}
                  </span>
                </button>
              </form>

              <div className="pt-1 flex flex-col gap-2.5 items-center">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogle}
                  className="btn-luxury w-full py-2.5 border border-black/20 bg-white text-[11px] tracking-[0.16em] uppercase hover:border-[#1F2328]"
                >
                  Entrar com Google
                </button>

                <button
                  type="button"
                  onClick={closeAndOpenCart}
                  className="text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
                >
                  Continuar sem cadastro e ver sacola
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
