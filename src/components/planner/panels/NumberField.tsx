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
  className?: string;
  'aria-label'?: string;
}

/**
 * A number box that behaves: it can be cleared and retyped (no stuck "0"),
 * the scroll wheel doesn't change it, and phones get a number keypad.
 * An empty or invalid entry goes back to the last good value on blur.
 */
export default function NumberField({ value, onChange, min, decimals, placeholder, className, ...rest }: Props) {
  const [text, setText] = useState(String(value));

  // Follow outside changes (a loaded trip), but not our own echo.
  useEffect(() => {
    setText((cur) => (parseNumberField(cur, { min, decimals }) === value ? cur : String(value)));
  }, [value, min, decimals]);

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
        const n = parseNumberField(e.target.value, { min, decimals });
        if (n != null) onChange(n);
      }}
      onBlur={() => {
        if (parseNumberField(text, { min, decimals }) == null) setText(String(value));
      }}
    />
  );
}
