// Deterministic stylized "photo" for each board — an SVG scene generated
// from the board's id + hue so every listing has a distinct visual.
function BoardVisual({ board, large = false }) {
  if (board.image) {
    return (
      <img
        src={board.image}
        alt={`${board.company} billboard in ${board.area}, ${board.city}`}
        className={`board-photo ${large ? 'board-photo-lg' : ''}`}
        loading="lazy"
      />
    );
  }
  const hue = board.hue ?? 200;
  const seed = board.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const w = large ? 1200 : 640;
  const h = large ? 675 : 360;

  // Pseudo-random skyline buildings
  const buildings = [];
  let x = 0;
  let i = 0;
  while (x < w) {
    const bw = 50 + ((seed * (i + 3)) % 90);
    const bh = 120 + ((seed * (i + 7)) % 260);
    buildings.push({ x, w: bw, h: bh });
    x += bw + 14;
    i++;
  }

  const typeLabel = { static: 'STATIC', digital: 'DIGITAL', mobile: 'MOBILE', banner: 'BANNER' }[board.type] || 'BOARD';
  const brand = board.company.split(' ')[0].toUpperCase();

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`board-visual ${large ? 'board-visual-lg' : ''}`} role="img" aria-label={`${board.company} billboard`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`sky-${board.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={`hsl(${hue}, 45%, 78%)`} />
          <stop offset="60%" stopColor={`hsl(${hue + 20}, 40%, 62%)`} />
          <stop offset="100%" stopColor={`hsl(${hue + 30}, 45%, 48%)`} />
        </linearGradient>
        <linearGradient id={`face-${board.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={`hsl(${hue}, 65%, ${board.type === 'digital' ? 30 : 22}%)`} />
          <stop offset="100%" stopColor={`hsl(${(hue + 40) % 360}, 60%, ${board.type === 'digital' ? 18 : 14}%)`} />
        </linearGradient>
      </defs>

      {/* sky */}
      <rect width={w} height={h} fill={`url(#sky-${board.id})`} />
      {/* sun */}
      <circle cx={w * 0.82} cy={h * 0.16} r={h * 0.09} fill={`hsl(${(hue + 50) % 360}, 85%, 72%)`} opacity="0.9" />
      {/* skyline */}
      {buildings.map((bld, idx) => (
        <rect key={idx} x={bld.x} y={h - bld.h - h * 0.08} width={bld.w} height={bld.h}
          fill={`hsl(${hue}, 20%, ${34 + (idx % 3) * 7}%)`} />
      ))}
      {/* ground */}
      <rect y={h * 0.9} width={w} height={h * 0.1} fill={`hsl(${hue}, 25%, 22%)`} />

      {/* billboard structure */}
      <g>
        {board.type === 'mobile' ? (
          <>
            <rect x={w * 0.38} y={h * 0.18} width={w * 0.24} height={h * 0.42} rx="4" fill={`url(#face-${board.id})`} stroke="#111" strokeWidth="3" />
            <rect x={w * 0.16} y={h * 0.62} width={w * 0.68} height={h * 0.2} rx="6" fill={`hsl(${hue}, 15%, 18%)`} />
            <circle cx={w * 0.24} cy={h * 0.74} r={h * 0.035} fill="#1a1a1a" />
            <circle cx={w * 0.76} cy={h * 0.74} r={h * 0.035} fill="#1a1a1a" />
            <rect x={w * 0.4} y={h * 0.3} width={w * 0.16} height={h * 0.1} rx="3" fill={`hsl(${hue}, 80%, 60%)`} />
          </>
        ) : (
          <>
            {/* poles */}
            <rect x={w * 0.44} y={h * 0.18} width={w * 0.025} height={h * 0.55} fill="#2b2b2b" />
            <rect x={w * 0.7} y={h * 0.18} width={w * 0.025} height={h * 0.55} fill="#2b2b2b" />
            {/* face */}
            <rect x={w * 0.2} y={h * 0.08} width={w * 0.6} height={h * 0.26} rx="4" fill={`url(#face-${board.id})`} stroke="#0d0d0d" strokeWidth="4" />
            {/* LED pixels for digital */}
            {board.type === 'digital' &&
              Array.from({ length: 40 }).map((_, px) => (
                <rect key={px} x={w * 0.23 + (px % 8) * w * 0.065} y={h * 0.11 + Math.floor(px / 8) * h * 0.05}
                  width={w * 0.055} height={h * 0.035} fill={`hsl(${(hue + px * 9) % 360}, 85%, ${45 + (px % 3) * 15}%)`} opacity="0.95" />
              ))}
            {/* ad content */}
            {board.type !== 'digital' && (
              <>
                <rect x={w * 0.26} y={h * 0.13} width={w * 0.24} height={h * 0.16} rx="4" fill={`hsl(${(hue + 180) % 360}, 70%, 55%)`} />
                <rect x={w * 0.53} y={h * 0.14} width={w * 0.2} height={h * 0.06} rx="3" fill="#ffffff" opacity="0.85" />
                <rect x={w * 0.53} y={h * 0.23} width={w * 0.14} height={h * 0.05} rx="3" fill="#ffffff" opacity="0.5" />
              </>
            )}
            {board.type === 'banner' && (
              <rect x={w * 0.2} y={h * 0.08} width={w * 0.6} height={h * 0.05} fill={`hsl(${hue}, 60%, 80%)`} opacity="0.7" />
            )}
          </>
        )}
      </g>

      {/* type badge */}
      <g transform={`translate(${w * 0.03}, ${h * 0.05})`}>
        <rect width={typeLabel.length * 11 + 20} height="30" rx="6" fill="#111111" opacity="0.75" />
        <text x="10" y="21" fill="#ffffff" fontSize="15" fontWeight="700" fontFamily="system-ui, sans-serif" letterSpacing="2">
          {typeLabel}
        </text>
      </g>
      {/* brand watermark */}
      <text x={w * 0.97} y={h * 0.94} textAnchor="end" fill="#ffffff" fontSize={h * 0.035} fontWeight="800"
        fontFamily="system-ui, sans-serif" letterSpacing="3" opacity="0.55">
        {brand}
      </text>
    </svg>
  );
}

export default BoardVisual;
