import { Check, Pencil, Search, Trash2, Users, X } from 'lucide-react';
import { useState } from 'react';
import type { Player } from '../types/tournament';

interface ManagePlayersModalProps {
  players: Player[];
  gradeOrder: string[];
  defaultGrade: string;
  onEditPlayer: (updated: Player) => void;
  onDeletePlayer: (player: Player) => void;
  onClose: () => void;
}

export function ManagePlayersModal({
  players,
  gradeOrder,
  defaultGrade,
  onEditPlayer,
  onDeletePlayer,
  onClose,
}: ManagePlayersModalProps) {
  const [query, setQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>(
    gradeOrder.includes(defaultGrade) ? defaultGrade : 'all'
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editClass, setEditClass] = useState('');
  const [editNo, setEditNo] = useState('');

  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR');
  const filtered = players.filter((p) => {
    if (selectedGrade !== 'all' && p.grade !== selectedGrade) return false;
    if (!normalizedQuery) return true;
    return (
      p.fullName.toLocaleLowerCase('tr-TR').includes(normalizedQuery) ||
      p.className.toLocaleLowerCase('tr-TR').includes(normalizedQuery) ||
      p.schoolNo.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
    );
  });

  const startEdit = (p: Player) => {
    setEditingId(p.id);
    setEditName(p.fullName);
    setEditClass(p.className);
    setEditNo(p.schoolNo);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = (original: Player) => {
    const cleanName = editName.trim().replace(/\s+/g, ' ');
    const cleanClass = editClass.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, '');
    const cleanNo = editNo.trim();
    if (!cleanName) return;

    const gradeMatch = cleanClass.match(/^(\d+)/);
    const nextGrade = gradeMatch ? gradeMatch[1] : original.grade;

    const parts = cleanName.split(' ');
    const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
    const firstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : cleanName;

    onEditPlayer({
      ...original,
      fullName: cleanName.toLocaleUpperCase('tr-TR'),
      firstName: firstName.toLocaleUpperCase('tr-TR'),
      lastName: lastName.toLocaleUpperCase('tr-TR'),
      className: cleanClass || original.className,
      grade: nextGrade,
      schoolNo: cleanNo,
    });
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Öğrenci Düzenle / Sil
              </h2>
              <p className="text-xs text-slate-500">
                Katılmaktan vazgeçen öğrencileri çıkarın veya bilgilerini güncelleyin ({players.length} öğrenci).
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

        {/* Search & Grade Filter */}
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/70 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="manage-players-search"
              name="managePlayersSearch"
              type="text"
              aria-label="Öğrenci adı, şube veya okul no ara"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Öğrenci adı, şube veya okul no ara..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedGrade('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                selectedGrade === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Tümü ({players.length})
            </button>
            {gradeOrder.map((g) => {
              const count = players.filter((p) => p.grade === g).length;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGrade(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    selectedGrade === g
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {g}. Sınıf ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Players List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Aramanıza uygun öğrenci bulunamadı.
            </div>
          ) : (
            filtered.map((p) => {
              const isEditing = editingId === p.id;
              return (
                <div
                  key={p.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <input
                        id={`edit-player-class-${p.id}`}
                        name="editClass"
                        type="text"
                        aria-label="Sınıf / Şube"
                        value={editClass}
                        onChange={(e) => setEditClass(e.target.value)}
                        placeholder="5A"
                        className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        id={`edit-player-name-${p.id}`}
                        name="editName"
                        type="text"
                        aria-label="Ad Soyad"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Ad Soyad"
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        id={`edit-player-no-${p.id}`}
                        name="editNo"
                        type="text"
                        aria-label="Okul No"
                        value={editNo}
                        onChange={(e) => setEditNo(e.target.value)}
                        placeholder="No"
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(p)}
                          title="Kaydet"
                          aria-label="Değişiklikleri kaydet"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          title="İptal"
                          aria-label="Düzenlemeyi iptal et"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 flex items-center gap-2.5">
                        <span className="shrink-0 inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-extrabold">
                          {p.className}
                        </span>
                        <span className="truncate text-xs sm:text-sm font-semibold text-slate-800">
                          {p.fullName}
                        </span>
                        {p.schoolNo && (
                          <span className="shrink-0 font-mono-num text-[11px] text-slate-400">
                            #{p.schoolNo}
                          </span>
                        )}
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          title="Öğrenciyi Düzenle"
                          aria-label={`${p.fullName} bilgilerini düzenle`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `"${p.className} - ${p.fullName}" turnuvadan çıkarılsın mı?`
                              )
                            ) {
                              onDeletePlayer(p);
                            }
                          }}
                          title="Öğrenciyi Turnuvadan Sil"
                          aria-label={`${p.fullName} öğrencisini sil`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>{filtered.length} öğrenci listeleniyor</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
