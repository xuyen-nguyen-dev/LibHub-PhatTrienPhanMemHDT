import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  /** Shows a quick-clear (X) button while the field has content. */
  clearable?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      hint,
      leftIcon,
      rightElement,
      clearable = false,
      id,
      onChange,
      value,
      defaultValue,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    const [hasValue, setHasValue] = React.useState(
      () => String(value ?? defaultValue ?? '').length > 0
    );

    React.useEffect(() => {
      if (value !== undefined) setHasValue(String(value).length > 0);
    }, [value]);

    const setRefs = (node: HTMLInputElement | null) => {
      innerRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    };

    const clear = () => {
      const el = innerRef.current;
      if (!el) return;
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(el, '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
    };

    const showClear =
      clearable && hasValue && !props.disabled && !props.readOnly && !rightElement;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[12.5px] font-medium text-[var(--sys-label-secondary)] px-1"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3.5 z-10 text-[var(--sys-label)] opacity-100 [&_svg]:stroke-[2.5] [&_svg]:opacity-100 flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={setRefs}
            id={inputId}
            value={value}
            defaultValue={defaultValue}
            onChange={(e) => {
              setHasValue(e.target.value.length > 0);
              onChange?.(e);
            }}
            className={cn(
              'w-full h-8.5 rounded-full bg-white/65 dark:bg-white/8 border border-white/60 dark:border-white/14 backdrop-blur-md',
              'px-4 text-[13.5px] text-[var(--sys-label)] placeholder:text-[var(--sys-label-tertiary)]',
              'transition-all duration-200 focus:outline-none focus:bg-white/95 dark:focus:bg-white/14',
              'focus:border-[var(--sys-blue)] focus:ring-3 focus:ring-[var(--sys-blue)]/18',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              leftIcon && 'pl-10',
              (rightElement || showClear) && 'pr-10',
              error && 'border-[var(--sys-red)] focus:border-[var(--sys-red)] focus:ring-[var(--sys-red)]/18',
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-2.5 z-10 flex items-center">{rightElement}</div>
          )}
          {showClear && (
            <button
              type="button"
              onClick={clear}
              aria-label="Xóa nội dung"
              title="Xóa nội dung"
              className="absolute right-2.5 z-10 h-6 w-6 rounded-full flex items-center justify-center text-[var(--sys-label-tertiary)] hover:text-[var(--sys-label)] hover:bg-[var(--sys-fill-secondary)] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {error && <p className="text-[12px] text-[var(--sys-red)] px-1">{error}</p>}
        {!error && hint && <p className="text-[12px] text-[var(--sys-label-tertiary)] px-1">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
