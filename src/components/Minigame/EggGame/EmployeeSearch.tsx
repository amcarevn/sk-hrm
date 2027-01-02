import React, { useEffect, useRef, useState } from 'react';
import { employeesAPI } from '../../../utils/api/hrm.api';

/** Ô tìm nhân viên (tên / mã) cho Admin / HCNS — gọi /api-hrm/employees/?search=. */

export interface PickedEmployee { id: number; employee_code: string; full_name: string }

const EmployeeSearch: React.FC<{ onPick: (e: PickedEmployee) => void; placeholder?: string }> = ({ onPick, placeholder }) => {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<PickedEmployee[]>([]);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setItems([]);
      return undefined;
    }
    const mine = ++seq.current;
    const t = window.setTimeout(() => {
      employeesAPI.list({ search: term, page_size: 10 })
        .then((res) => {
          if (mine !== seq.current) return;
          setItems(res.results.map((e: any) => ({ id: e.id, employee_code: e.employee_id, full_name: e.full_name })));
          setOpen(true);
        })
        .catch(() => mine === seq.current && setItems([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q]);

  return (
    <div className="relative">
      <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => items.length && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)} placeholder={placeholder || 'Tìm theo tên hoặc mã nhân viên...'}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
      {open && items.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-gray-100 bg-white shadow-lg">
          {items.map((e) => (
            <li key={e.id}>
              <button type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { onPick(e); setQ(''); setItems([]); setOpen(false); }}
                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">
                <span className="font-semibold text-gray-900">{e.full_name}</span> <span className="text-gray-500">({e.employee_code})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default EmployeeSearch;
