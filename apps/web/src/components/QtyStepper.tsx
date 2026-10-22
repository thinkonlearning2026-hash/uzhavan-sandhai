export function QtyStepper({
  qty,
  onChange,
  size = 'md',
}: {
  qty: number;
  onChange: (next: number) => void;
  size?: 'sm' | 'md';
}) {
  const h = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div
      className={`${h} min-w-[88px] bg-primary text-white rounded-full flex items-center justify-between px-2.5 shadow-sm select-none`}
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        className="font-black text-lg leading-none active:scale-75 transition-transform w-5"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onChange(qty - 1);
        }}
      >
        −
      </button>
      <span className="text-sm font-bold tabular-nums">{qty}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        className="font-black text-lg leading-none active:scale-75 transition-transform w-5"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onChange(qty + 1);
        }}
      >
        +
      </button>
    </div>
  );
}
