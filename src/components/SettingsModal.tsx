import { Settings, X } from 'lucide-react';
import { useState } from 'react';
import type { FinalePairingMode, TournamentSettings } from '../types/tournament';

interface SettingsModalProps {
  settings: TournamentSettings;
  onSave: (next: TournamentSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onSave, onClose }: SettingsModalProps) {
  const [form, setForm] = useState<TournamentSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Turnuva Ayarları
              </h2>
              <p className="text-xs text-slate-500">
                Başlık, okul adı ve kura kurallarını özelleştirin.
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
          <div>
            <label htmlFor="settings-title" className="block text-xs font-bold text-slate-700 mb-1">
              Turnuva Adı
            </label>
            <input
              id="settings-title"
              name="title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Örn: Okul İçi Satranç Turnuvası"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Farklı turnuvalar için burayı değiştirebilirsiniz (Masa Tenisi, Mangala, vb.).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="settings-school" className="block text-xs font-bold text-slate-700 mb-1">
                Okul / Kurum Adı
              </label>
              <input
                id="settings-school"
                name="schoolName"
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                placeholder="Örn: Atatürk Ortaokulu"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-date" className="block text-xs font-bold text-slate-700 mb-1">
                Tarih / Dönem
              </label>
              <input
                id="settings-date"
                name="dateText"
                type="text"
                value={form.dateText}
                onChange={(e) => setForm({ ...form, dateText: e.target.value })}
                placeholder="Örn: Aralık 2026"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="settings-finale-pairing" className="block text-xs font-bold text-slate-700 mb-1">
              Büyük Final Yarı Final Eşleşmesi
            </label>
            <select
              id="settings-finale-pairing"
              name="finalePairing"
              value={form.finalePairing}
              onChange={(e) =>
                setForm({ ...form, finalePairing: e.target.value as FinalePairingMode })
              }
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="5v6_7v8">5. Sınıf vs 6. Sınıf  |  7. Sınıf vs 8. Sınıf</option>
              <option value="5v7_6v8">5. Sınıf vs 7. Sınıf  |  6. Sınıf vs 8. Sınıf</option>
              <option value="5v8_6v7">5. Sınıf vs 8. Sınıf  |  6. Sınıf vs 7. Sınıf</option>
              <option value="random">Rastgele Kura</option>
            </select>
          </div>

          <div className="space-y-2.5 pt-1">
            <label htmlFor="settings-avoid-same-class" className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                id="settings-avoid-same-class"
                name="avoidSameClassRound1"
                type="checkbox"
                checked={form.avoidSameClassRound1}
                onChange={(e) =>
                  setForm({ ...form, avoidSameClassRound1: e.target.checked })
                }
                className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <div className="text-xs font-bold text-slate-800">
                  İlk turda aynı şubeden öğrencileri ayır
                </div>
                <div className="text-[11px] text-slate-500">
                  Mümkün olduğunca aynı sınıftan (ör. 5A vs 5A) öğrencilerin 1. turda eşleşmesini önler.
                </div>
              </div>
            </label>

            <label htmlFor="settings-include-third" className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                id="settings-include-third"
                name="includeThirdPlace"
                type="checkbox"
                checked={form.includeThirdPlace}
                onChange={(e) =>
                  setForm({ ...form, includeThirdPlace: e.target.checked })
                }
                className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Büyük Finalde 3.lük Maçı Olsun
                </div>
                <div className="text-[11px] text-slate-500">
                  Yarı finalde kaybeden sınıf birincileri 3.lük için karşılaşır.
                </div>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-xs"
            >
              Ayarları Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
