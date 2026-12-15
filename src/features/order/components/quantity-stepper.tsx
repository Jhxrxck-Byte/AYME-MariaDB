type QuantityStepperProps = {
  label: string;
  quantity: number;
  max?: number;
  onChange: (quantity: number) => void;
  compact?: boolean;
};

export function QuantityStepper({
  label,
  quantity,
  max = 999,
  onChange,
  compact = false,
}: QuantityStepperProps) {
  return (
    <div
      className={`quantity-stepper${compact ? " quantity-stepper-compact" : ""}`}
      role="group"
      aria-label={`Cantidad de ${label}`}
    >
      <button
        type="button"
        aria-label={`Quitar una unidad de ${label}`}
        disabled={quantity === 0}
        onClick={() => onChange(Math.max(0, quantity - 1))}
      >
        −
      </button>
      <output aria-live="polite" aria-atomic="true">
        {quantity}
      </output>
      <button
        type="button"
        aria-label={`Agregar una unidad de ${label}`}
        disabled={quantity >= max}
        onClick={() => onChange(Math.min(max, quantity + 1))}
      >
        +
      </button>
    </div>
  );
}
