import coinRewardImage from '../assets/coin-reward.png';

interface CoinRewardVisualProps {
  amount?: number | null;
  size?: number;
  alt?: string;
}

export default function CoinRewardVisual({ amount, size = 44, alt = 'Coin reward' }: CoinRewardVisualProps) {
  return (
    <span
      aria-label={typeof amount === 'number' ? `${alt}: +${amount}` : alt}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        verticalAlign: 'middle',
        whiteSpace: 'nowrap'
      }}
    >
      <img
        src={coinRewardImage}
        alt={alt}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          display: 'block',
          filter: 'drop-shadow(0 3px 3px rgba(180, 83, 9, 0.2))'
        }}
      />
      {typeof amount === 'number' && (
        <strong style={{ fontFamily: 'Fredoka, sans-serif', fontSize: Math.max(22, Math.round(size * 0.55)), fontWeight: 800 }}>
          +{amount}
        </strong>
      )}
    </span>
  );
}
