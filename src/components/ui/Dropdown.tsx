import { useState, useRef, useEffect } from 'react';

export interface Option {
  value: string;
  label: string;
}

interface DropdownProps {
  label?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
}

export function Dropdown({ label, options, value, onChange, placeholder = "اختر...", error }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(o => o.value === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="space-y-2 w-full text-right" ref={dropdownRef}>
      {label && <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-2">{label}</label>}
      
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full flex items-center justify-between px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 transition-all text-right
            ${error ? 'ring-2 ring-error/50 bg-error-container/10' : ''}
          `}
        >
          <span className={selectedOption ? "text-on-surface font-semibold" : "text-on-surface-variant/50 font-medium"}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <span className={`material-symbols-outlined text-on-surface-variant/50 transition-transform ${isOpen ? 'rotate-180' : ''}`}>
            expand_more
          </span>
        </button>

        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-surface-container-lowest border border-outline-variant/10 rounded-xl editorial-shadow z-20 py-2 max-h-60 overflow-y-auto hidden-scrollbar">
            {options.length === 0 ? (
               <div className="px-4 py-2 text-sm text-on-surface-variant/50 text-center">لا يوجد خيارات</div>
            ) : options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={`w-full text-right px-4 py-2 text-sm transition-colors ${
                  value === option.value 
                    ? 'bg-primary/5 text-primary font-bold' 
                    : 'text-on-surface hover:bg-surface-container-low font-medium'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
      
      {error && <p className="text-[10px] font-bold text-error flex items-center gap-1 px-2"><span className="material-symbols-outlined text-[12px]">error</span> {error}</p>}
    </div>
  );
}
