import { COIN_IMAGE_URL } from '../game/config';

interface CoinIconProps {
  size?: number;
  className?: string;
}

export function DlicomCoinIcon({ size = 24, className = '' }: CoinIconProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#d4af37] bg-[#0d1014] shadow-[0_0_8px_rgba(212,175,55,0.28)] ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={COIN_IMAGE_URL}
        alt="Dlicom Coin"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
      />
    </span>
  );
}

interface CoinBadgeProps {
  amount: number;
  size?: 'sm' | 'md';
  label?: string;
}

export function CoinBadge({ amount, size = 'md', label }: CoinBadgeProps) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border border-[#d4af37]/45 bg-[#101318]/94 font-display font-bold text-zinc-100 shadow-lg ${
        size === 'sm' ? 'px-2.5 py-1.5 text-sm' : 'px-3.5 py-2 text-base'
      }`}
    >
      <DlicomCoinIcon size={size === 'sm' ? 20 : 26} />
      <div className="flex flex-col leading-none">
        {label && (
          <span className="text-[10px] font-sans font-medium tracking-wide text-zinc-400">
            {label}
          </span>
        )}
        <span className="tabular-nums text-[#e8c666]">{amount.toLocaleString()}</span>
      </div>
    </div>
  );
}
