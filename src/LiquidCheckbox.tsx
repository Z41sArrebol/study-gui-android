import { Check } from 'lucide-react';

type Props = {
  checked: boolean;
  label: string;
  onChange: () => void;
};

export default function LiquidCheckbox({ checked, label, onChange }: Props) {
  return (
    <label className={`liquid-check ${checked ? 'is-checked' : ''}`}>
      <input type="checkbox" checked={checked} aria-label={label} onChange={onChange} />
      <span className="liquid-check-cap" aria-hidden="true">
        <span className="liquid-check-box">
          {checked && <Check size={10} strokeWidth={3} />}
        </span>
      </span>
    </label>
  );
}
