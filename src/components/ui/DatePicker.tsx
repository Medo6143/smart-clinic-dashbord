import React from 'react';

interface DatePickerProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ label, error, helperText, className = '', ...props }, ref) => {
    return (
      <div className="space-y-2 w-full text-right">
        {label && (
          <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-2">
            {label}
            {props.required && <span className="text-error mr-1">*</span>}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            type={props.type || "date"}
            className={`
              w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm 
              focus:ring-2 focus:ring-primary/20 transition-all outline-none text-on-surface font-semibold
              ${error ? 'ring-2 ring-error/50 bg-error-container/10' : ''}
              ${props.disabled ? 'opacity-50 cursor-not-allowed' : ''}
              ${className}
            `}
            {...props}
          />
        </div>
        {(error || helperText) && (
          <p className={`text-[10px] font-bold px-2 flex items-center gap-1 ${error ? 'text-error' : 'text-on-surface-variant'}`}>
            {error && <span className="material-symbols-outlined text-[12px]">error</span>}
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);

DatePicker.displayName = 'DatePicker';
