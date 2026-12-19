import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePageTitle } from '@/hooks/useDeviceFeatures';

export function useCopy() {
  const { language } = useI18n();
  return (en: string, ar: string) => (language === 'ar' ? ar : en);
}
export function Page({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const { t } = useI18n();
  usePageTitle(title, t('app.name'));
  return (
    <div className="stack">
      <div className="between pageTitle">
        <h1>{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const name = useId();
  const { t } = useI18n();
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      aria-labelledby={name}
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const box = e.currentTarget.getBoundingClientRect();
          if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
            onClose();
        }
      }}
    >
      <div className="stack">
        <div className="between">
          <h2 id={name}>{title}</h2>
          <button className="icon" aria-label={t('common.close')} onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="item">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input role="switch" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
export function Choice<T extends string>({
  value,
  options,
  label,
  onChange,
  text,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  text: (value: T) => string;
}) {
  return (
    <label className="item">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {text(item)}
          </option>
        ))}
      </select>
    </label>
  );
}
