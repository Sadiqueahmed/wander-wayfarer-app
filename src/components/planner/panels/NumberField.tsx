import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { parseNumberField } from '@/lib/planner/numberField';

interface Props {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  /** Allow a decimal point (fuel price, mileage). */
  decimals?: boolean;
  placeholder?: string;
  /** May be left empty: 0 shows as an empty box, and clearing it sets 0 (R1.32). */
  optional?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * A number box that behaves: it can be cleared and retyped (no stuck "0"),
 * the scroll wheel doesn't change it, and phones get a number keypad.
 * An empty or invalid entry goes back to the last good value on blur.
 */
export default function NumberField({ value, onChange, min, decimals, placeholder, optional, className, ...rest }: Props) {
  const show = (n: number) => (optional && n === 0 ? '' : String(n));
  const [text, setText] = useState(show(value));

  // Follow outside changes (a loaded trip), but not our own echo.
  useEffect(() => {
    setText((cur) => {
      if (optional && cur.trim() === '' && value === 0) return cur;
      return parseNumberField(cur, { min, decimals }) === value ? cur : show(value);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, min, decimals, optional]);

  return (
    <Input
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      value={text}
      placeholder={placeholder}
      className={className}
      aria-label={rest['aria-label']}
      onChange={(e) => {
        setText(e.target.value);
        if (optional && e.target.value.trim() === '') return onChange(0);
        const n = parseNumberField(e.target.value, { min, decimals });
        if (n != null) onChange(n);
      }}
      onBlur={() => {
        if (optional && text.trim() === '') return;
        if (parseNumberField(text, { min, decimals }) == null) setText(show(value));
      }}
    />
  );
}
