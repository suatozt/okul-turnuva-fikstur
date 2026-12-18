import { CheckCircle2, KeyRound, UserCog, X } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

interface AdminAccountModalProps {
  currentEmail: string;
  onClose: () => void;
  onUpdated: (nextEmail: string) => void;
}

function extractUsername(email: string): string {
  return email.endsWith('@turnuva.local')
    ? email.slice(0, -'@turnuva.local'.length)
    : email;
}

export function AdminAccountModal({
  currentEmail,
  onClose,
  onUpdated,
}: AdminAccountModalProps) {
  const initialUsername = extractUsername(currentEmail);
  const [username, setUsername] = useState(initialUsername);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase bağlantısı yapılandırılmamış.');
      return;
    }

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setError('Kullanıcı adı boş bırakılamaz.');
      return;
    }

    const nextEmail = trimmedUser.includes('@')
      ? trimmedUser.toLowerCase()
      : `${trimmedUser.toLowerCase()}@turnuva.local`;

    const emailChanged = nextEmail !== currentEmail.toLowerCase();
    const passwordChanged = newPassword.length > 0;

    if (!emailChanged && !passwordChanged) {
      setError('Değişiklik yapmadınız.');
      return;
    }

    if (passwordChanged) {
      if (newPassword.length < 6) {
        setError('Yeni şifre en az 6 karakter olmalıdır.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Girilen şifreler birbiriyle eşleşmiyor.');
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload: { email?: string; password?: string } = {};
      if (emailChanged) payload.email = nextEmail;
      if (passwordChanged) payload.password = newPassword;

      const { data, error: updateError } = await supabase.auth.updateUser(payload);
      if (updateError) {
        throw new Error(updateError.message);
      }

      const updatedEmail = data.user?.email || nextEmail;
      onUpdated(updatedEmail);
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg('Yönetici kullanıcı bilgileri güncellendi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilgiler güncellenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Yönetici İşlemleri
              </h2>
              <p className="text-xs text-slate-500">
                Yönetici kullanıcı adını ve şifresini güncelleyin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-account-username"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Kullanıcı Adı
            </label>
            <input
              id="admin-account-username"
              name="adminUsername"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="smd"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="pt-1 border-t border-slate-100 space-y-3">
            <div>
              <label
                htmlFor="admin-account-password"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Yeni Şifre (İsteğe Bağlı)
              </label>
              <input
                id="admin-account-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Değiştirmek istemiyorsanız boş bırakın (en az 6 karakter)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {newPassword.length > 0 && (
              <div>
                <label
                  htmlFor="admin-account-password-confirm"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Yeni Şifre (Tekrar)
                </label>
                <input
                  id="admin-account-password-confirm"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Yeni şifreyi tekrar girin"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Kapat
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {submitting ? 'Güncelleniyor...' : 'Güncelle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
