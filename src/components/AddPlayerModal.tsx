import { UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { Player } from '../types/tournament';

interface AddPlayerModalProps {
  defaultGrade: string;
  onAdd: (player: Player) => void;
  onClose: () => void;
}

export function AddPlayerModal({ defaultGrade, onAdd, onClose }: AddPlayerModalProps) {
  const [fullName, setFullName] = useState('');
  const [className, setClassName] = useState(
    /^\d+$/.test(defaultGrade) ? `${defaultGrade}A` : '5A'
  );
  const [schoolNo, setSchoolNo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    const cleanClass = className.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, '');
    const cleanNo = schoolNo.trim();

    if (!cleanName) {
      setError('Lütfen öğrencinin ad ve soyadını girin.');
      return;
    }

    const gradeMatch = cleanClass.match(/^(\d+)/);
    const grade = gradeMatch ? gradeMatch[1] : /^\d+$/.test(defaultGrade) ? defaultGrade : '5';

    const parts = cleanName.split(' ');
    const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
    const firstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : cleanName;

    const newPlayer: Player = {
      id: `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      className: cleanClass || `${grade}A`,
      grade,
      schoolNo: cleanNo,
      firstName: firstName.toLocaleUpperCase('tr-TR'),
      lastName: lastName.toLocaleUpperCase('tr-TR'),
      fullName: cleanName.toLocaleUpperCase('tr-TR'),
    };

    onAdd(newPlayer);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Öğrenci Ekle
              </h2>
              <p className="text-xs text-slate-500">
                Eklenen öğrenci mevcut turnuvaya ve veritabanına kaydedilir.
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
              htmlFor="add-player-name"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Ad Soyad
            </label>
            <input
              id="add-player-name"
              name="fullName"
              type="text"
              required
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Örn: Ali Yılmaz"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-player-class"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Sınıf / Şube
              </label>
              <input
                id="add-player-class"
                name="className"
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Örn: 5A"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="add-player-no"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Okul No
              </label>
              <input
                id="add-player-no"
                name="schoolNo"
                type="text"
                value={schoolNo}
                onChange={(e) => setSchoolNo(e.target.value)}
                placeholder="Örn: 245"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Ekle ve Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
