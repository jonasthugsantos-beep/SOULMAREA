import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, LogOut, Package, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  formatBRL,
  formatCep,
  formatFirestoreDate,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/formatters';
import { lookupCep } from '../services/apiService';
import { fetchUserOrders } from '../services/firestoreService';
import type { Order } from '../types';

export function AccountPage() {
  const {
    user,
    authReady,
    isAdmin,
    privateInfo,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    logout,
    savePrivateInfo,
  } = useAuth();
  const { showToast } = useStore();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [whatsapp, setWhatsapp] = useState('');
  const [cpf, setCpf] = useState('');
  const [cep, setCep] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (privateInfo) {
      setWhatsapp(privateInfo.whatsapp || '');
      setCpf(privateInfo.cpf || '');
      setCep(privateInfo.cep || '');
      setStateUf(privateInfo.state || '');
      setCity(privateInfo.city || '');
      setNeighborhood(privateInfo.neighborhood || '');
      setStreet(privateInfo.street || '');
      setNumber(privateInfo.number || '');
      setComplement(privateInfo.complement || '');
    }
  }, [privateInfo]);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingOrders(true);
    fetchUserOrders(user.uid)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [authReady, user]);

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        if (authPassword.trim().length < 6) {
          throw new Error('A senha precisa ter no mínimo 6 dígitos.');
        }
        await registerWithEmail(authName, authEmail, authPassword);
        showToast('Conta criada com sucesso!', 'success');
      } else {
        await signInWithEmail(authEmail, authPassword);
        showToast('Bem-vinda de volta à SOUL MARÉA.', 'success');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao acessar conta.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await savePrivateInfo({
        email: user?.email || '',
        whatsapp,
        cpf,
        cep,
        state: stateUf,
        city,
        neighborhood,
        street,
        number,
        complement,
      });
      showToast('Dados atualizados com sucesso.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar dados.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCepLookup() {
    const clean = cep.replace(/\D/g, '');
    if (clean.length !== 8) return;
    try {
      const addr = await lookupCep(clean);
      setStreet(addr.street);
      setNeighborhood(addr.neighborhood);
      setCity(addr.city);
      setStateUf(addr.state);
    } catch {
      // ignore
    }
  }

  if (!authReady) {
    return (
      <div className="pt-32 pb-24 text-center text-sm text-[#5C6168] bg-[#FAF8F5] min-h-screen">
        Carregando conta...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="pt-28 pb-24 bg-[#FAF8F5] min-h-screen flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 p-8 sm:p-10 space-y-5 shadow-sm">
          <div className="text-center space-y-2">
            <User className="w-8 h-8 stroke-[1.3] mx-auto text-[#009BA8]" />
            <h1 className="font-display text-3xl">Minha Conta SOUL MARÉA</h1>
            <p className="text-xs text-[#5C6168] leading-relaxed">
              Entre com seu e-mail e senha ou crie um cadastro rápido com senha de 6 dígitos.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFE6DD] rounded-full">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-2 rounded-full text-[11px] tracking-[0.14em] uppercase font-medium transition-colors ${
                authMode === 'login' ? 'bg-[#1F2328] text-white' : 'text-[#5C6168]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-2 rounded-full text-[11px] tracking-[0.14em] uppercase font-medium transition-colors ${
                authMode === 'register' ? 'bg-[#1F2328] text-white' : 'text-[#5C6168]'
              }`}
            >
              Cadastro 6 dígitos
            </button>
          </div>

          {authError && (
            <div className="bg-[#D93879]/10 border border-[#D93879]/30 text-[#D93879] rounded-2xl p-3.5 text-xs leading-relaxed">
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            {authMode === 'register' && (
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-[#009BA8]"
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
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-[#009BA8]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                {authMode === 'register' ? 'Senha de 6 dígitos *' : 'Senha *'}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-2.5 pr-11 text-sm focus:outline-none focus:border-[#009BA8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Mostrar ou ocultar senha"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#5C6168]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-50"
            >
              {authLoading
                ? 'Entrando...'
                : authMode === 'register'
                  ? 'Criar Minha Conta'
                  : 'Entrar com E-mail e Senha'}
            </button>
          </form>

          <div className="pt-2 border-t border-black/10">
            <button
              type="button"
              onClick={() => signInWithGoogle().catch((e) => setAuthError(e instanceof Error ? e.message : 'Erro'))}
              className="btn-luxury w-full py-2.5 border border-black/20 text-[11px] tracking-[0.18em] uppercase hover:border-[#1F2328]"
            >
              Entrar com Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        <div className="pb-10 border-b border-black/10 mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
              Área da Cliente
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-normal">
              Olá, {user.displayName || 'Cliente'}
            </h1>
            <p className="text-sm text-[#5C6168] mt-1">{user.email}</p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link
                to="/admin"
                className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 bg-[#009BA8] text-white text-[11px] tracking-[0.2em] uppercase"
              >
                <Shield className="w-3.5 h-3.5" />
                Painel Administrativo
              </Link>
            )}
            <button
              type="button"
              onClick={() => logout()}
              className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-black/20 text-[11px] tracking-[0.2em] uppercase hover:bg-black/5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Private Delivery Data */}
          <div className="lg:col-span-5 bg-white border border-black/10 p-6 sm:p-8">
            <h2 className="font-display text-2xl mb-6">Dados & Endereço Salvo</h2>
            <form onSubmit={handleSaveAddress} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                  WhatsApp
                </label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    CPF
                  </label>
                  <input
                    type="text"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    CEP
                  </label>
                  <input
                    type="text"
                    value={cep}
                    onChange={(e) => setCep(formatCep(e.target.value))}
                    onBlur={handleCepLookup}
                    className="w-full border border-black/20 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    Cidade
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    UF
                  </label>
                  <input
                    type="text"
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                  Rua / Avenida
                </label>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    Número
                  </label>
                  <input
                    type="text"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                    Bairro
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="btn-luxury w-full py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase hover:bg-[#009BA8]"
              >
                {savingProfile ? 'Salvando...' : 'Salvar Dados'}
              </button>
            </form>
          </div>

          {/* Order History */}
          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-display text-2xl">Histórico de Pedidos</h2>

            {loadingOrders ? (
              <p className="text-sm text-[#5C6168]">Carregando pedidos...</p>
            ) : orders.length === 0 ? (
              <div className="bg-white border border-black/10 p-10 text-center">
                <Package className="w-8 h-8 stroke-[1.3] mx-auto text-[#5C6168] mb-3" />
                <p className="font-display text-2xl mb-1">Nenhum pedido realizado</p>
                <p className="text-sm text-[#5C6168] mb-5">
                  Quando você finalizar uma compra conectada à sua conta, seus pedidos aparecerão aqui.
                </p>
                <Link
                  to="/catalogo"
                  className="btn-luxury inline-block px-6 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase hover:bg-[#009BA8]"
                >
                  Explorar Loja
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div key={ord.id} className="bg-white border border-black/10 p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10">
                      <div>
                        <span className="font-mono text-sm font-semibold">
                          #{ord.orderNumber}
                        </span>
                        <span className="text-xs text-[#5C6168] ml-3">
                          {formatFirestoreDate(ord.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span>{ORDER_STATUS_LABELS[ord.status] || ord.status}</span>
                        <span>·</span>
                        <span className="text-[#009BA8]">
                          {PAYMENT_STATUS_LABELS[ord.paymentStatus] || ord.paymentStatus}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 text-sm text-[#5C6168]">
                      {ord.items.map((item, idx) => (
                        <p key={idx}>
                          {item.quantity}x {item.name} ({item.size} · {item.colorName})
                        </p>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 text-sm">
                      <span className="text-xs text-[#5C6168]">
                        {ord.trackingCode ? `Rastreio: ${ord.trackingCode}` : ''}
                      </span>
                      <span className="font-semibold tabular-nums">
                        Total: {formatBRL(ord.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
