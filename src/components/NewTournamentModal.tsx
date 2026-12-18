import { Plus, Upload, X } from 'lucide-react';
import { useState } from 'react';

interface NewTournamentModalProps {
  defaultSchoolName: string;
  onCreate: (options: { title: string; schoolName: string; file: File | null }) => Promise<void>;
  onClose: () => void;
}

export function NewTournamentModal({
  defaultSchoolName,
  onCreate,
  onClose,
}: NewTournamentModalProps) {
  const [title, setTitle] = useState('');
  const [schoolName, setSchoolName] = useState(defaultSchoolName);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        title: title.trim(),
        schoolName: schoolName.trim(),
        file,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Turnuva oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Yeni Turnuva Oluştur
              </h2>
              <p className="text-xs text-slate-500">
                Mevcut turnuva korunur, yeni bir online turnuva kaydı açılır.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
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

          <div>
            <label
              htmlFor="new-tournament-title"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Turnuva Adı
            </label>
            <input
              id="new-tournament-title"
              name="tournamentTitle"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Masa Tenisi Turnuvası 2026"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="new-tournament-school"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Okul / Kurum Adı
            </label>
            <input
              id="new-tournament-school"
              name="schoolName"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="Örn: Atatürk Ortaokulu"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="new-tournament-excel"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Katılımcı Excel Dosyası (İsteğe Bağlı)
            </label>
            <label
              htmlFor="new-tournament-excel"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">
                {file ? file.name : 'Boş bırakılırsa varsayılan okul listesi kullanılır'}
              </span>
              <input
                id="new-tournament-excel"
                name="excelFile"
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {submitting ? 'Oluşturuluyor...' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
