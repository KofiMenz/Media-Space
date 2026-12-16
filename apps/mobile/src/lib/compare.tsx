import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Board } from './types';

const MAX_COMPARE = 3;

interface CompareContextValue {
  selected: Board[];
  isSelected: (id: string | number) => boolean;
  toggle: (board: Board) => boolean; // returns true if added
  remove: (id: string | number) => void;
  clear: () => void;
  full: boolean;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<Board[]>([]);

  const isSelected = useCallback(
    (id: string | number) => selected.some((b) => String(b.id) === String(id)),
    [selected],
  );

  const toggle = useCallback((board: Board) => {
    if (selected.some((b) => String(b.id) === String(board.id))) {
      setSelected((s) => s.filter((b) => String(b.id) !== String(board.id)));
      return false;
    }
    if (selected.length >= MAX_COMPARE) return false;
    setSelected((s) => [...s, board]);
    return true;
  }, [selected]);

  const remove = useCallback((id: string | number) => {
    setSelected((s) => s.filter((b) => String(b.id) !== String(id)));
  }, []);

  const clear = useCallback(() => setSelected([]), []);

  const value = useMemo(
    () => ({ selected, isSelected, toggle, remove, clear, full: selected.length >= MAX_COMPARE }),
    [selected, isSelected, toggle, remove, clear],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}
