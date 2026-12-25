'use client';

import { Flame, ArrowDownWideNarrow, Plus, Trash2 } from 'lucide-react';
import { GoleadorRow } from '@/lib/standingsStore';

interface AdminGoleadoresTabProps {
  goleadores: GoleadorRow[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onSort: () => void;
  onAdd: () => void;
  onUpdate: (id: string, field: keyof GoleadorRow, value: any) => void;
  onDelete: (id: string) => void;
}

const CATEGORIES = [
  'Todas',
  'Primera',
  'Reserva',
  'Tercera División',
  'Cuarta División',
  'Quinta División',
];

export default function AdminGoleadoresTab({
  goleadores,
  selectedCategory,
  onSelectCategory,
  onSort,
  onAdd,
  onUpdate,
  onDelete,
}: AdminGoleadoresTabProps) {

  const filteredGoleadores = goleadores
    .filter((g) => {
      if (selectedCategory === 'Todas') return true;
      const filterCat = selectedCategory.toLowerCase();
      const gCat = g.category.toLowerCase();
      if (filterCat === 'primera') {
        return gCat.includes('primera') || gCat.includes('mayor');
      }
      return gCat.includes(filterCat);
    })
    .sort((a, b) => {
      const diff = (Number(b.goals) || 0) - (Number(a.goals) || 0);
      if (diff !== 0) return diff;
      return (a.name || '').localeCompare(b.name || '');
    });

  return (
    <div className="bg-[#12131a] border border-zinc-800/90 rounded-3xl p-6 shadow-xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-red-500" />
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              Goleadores de Blanco y Negro ({goleadores.length} Registrados)
            </h3>
          </div>
          <p className="text-[10px] text-zinc-400 mt-0.5">
            Artilleros oficiales agrupados por división. Sin registro de partidos jugados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-[#181922] border border-zinc-800">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition ${
                  selectedCategory === cat
                    ? 'bg-red-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {cat.replace(' División', '')}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onSort}
            className="flex items-center gap-1 px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/80 border border-amber-800/70 text-amber-300 rounded-xl text-xs font-bold transition shadow-sm"
            title="Ordenar goleadores de mayor a menor cantidad de goles"
          >
            <ArrowDownWideNarrow className="w-3.5 h-3.5 text-amber-400" />
            <span>Ordenar por Goles</span>
          </button>

          <button
            type="button"
            onClick={onAdd}
            className="flex items-center gap-1 px-3 py-1.5 bg-red-950/60 hover:bg-red-900/80 border border-red-800/70 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-red-400" />
            <span>Añadir Goleador</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="text-zinc-500 text-[10px] uppercase font-bold border-b border-zinc-800">
              <th className="py-2 px-2 w-10 text-center">#</th>
              <th className="py-2 px-3 min-w-[200px]">Jugador de Blanco y Negro</th>
              <th className="py-2 px-3 w-48">División / Categoría</th>
              <th className="py-2 px-3 text-center w-28 text-white font-black bg-zinc-800/30">Goles</th>
              <th className="py-2 px-2 text-center w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/40">
            {filteredGoleadores.map((g, idx) => (
              <tr key={g.id} className="hover:bg-zinc-800/30">
                <td className="py-2.5 px-2 text-center font-bold text-zinc-500">{idx + 1}</td>
                <td className="py-2.5 px-3">
                  <input
                    type="text"
                    value={g.name}
                    onChange={(e) => onUpdate(g.id, 'name', e.target.value)}
                    className="w-full bg-[#12131a] border border-zinc-800 rounded px-2.5 py-1 text-xs text-white font-bold focus:outline-none"
                  />
                </td>
                <td className="py-2.5 px-3">
                  <select
                    value={g.category === 'Fútbol Mayor' ? 'Primera' : g.category}
                    onChange={(e) => onUpdate(g.id, 'category', e.target.value)}
                    className="w-full bg-[#12131a] border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                  >
                    <option value="Primera">Primera</option>
                    <option value="Reserva">Reserva</option>
                    <option value="Tercera División">Tercera División</option>
                    <option value="Cuarta División">Cuarta División</option>
                    <option value="Quinta División">Quinta División</option>
                  </select>
                </td>
                <td className="py-2.5 px-3 text-center">
                  <input
                    type="number"
                    value={g.goals}
                    onChange={(e) => onUpdate(g.id, 'goals', Number(e.target.value))}
                    className="w-16 text-center bg-[#12131a] border border-zinc-800 rounded px-1 py-1 text-xs font-black text-red-400 focus:outline-none"
                  />
                </td>
                <td className="py-2.5 px-2 text-center">
                  <button
                    type="button"
                    onClick={() => onDelete(g.id)}
                    className="text-zinc-600 hover:text-red-400 transition"
                    title="Eliminar artillero"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
