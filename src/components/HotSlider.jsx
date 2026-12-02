import { useEffect, useState } from 'react';
import BoardVisual from './BoardVisual.jsx';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;
const typeLabel = { static: 'Static', digital: 'Digital / LED', mobile: 'Mobile', banner: 'Banner' };

function HotSlider({ boards, onOpen }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = boards.length;

  useEffect(() => {
    if (paused || count <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(t);
  }, [paused, count]);

  if (!count) return null;
  const b = boards[index];

  return (
    <section
      className="hot-slider"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Hot billboard spaces"
    >
      {boards.map((board, i) => (
        <div
          key={board.id}
          className={`hot-slide ${i === index ? 'hot-slide-active' : ''}`}
          onClick={() => onOpen(board)}
          role="button" tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onOpen(board)}
          aria-hidden={i !== index}
        >
          <BoardVisual board={board} large />
        </div>
      ))}

      <div className="hot-overlay">
        <div className="hot-content">
          <span className="hot-kicker">HOT BILLBOARD SPACE</span>
          <h2 className="hot-title">{b.company}</h2>
          <p className="hot-meta">
            {b.area}, {b.city} · {typeLabel[b.type]} · {b.size}
          </p>
          <p className="hot-price">
            {fmt(b.price)} <small>{b.period}</small>
            <span className="hot-impressions">≈ {b.impressions.toLocaleString('en-GH')} weekly impressions</span>
          </p>
          <button className="btn btn-gold" onClick={(e) => { e.stopPropagation(); onOpen(b); }}>
            View this space →
          </button>
        </div>

        <button className="hot-arrow hot-prev" onClick={(e) => { e.stopPropagation(); setIndex((index - 1 + count) % count); }} aria-label="Previous slide">‹</button>
        <button className="hot-arrow hot-next" onClick={(e) => { e.stopPropagation(); setIndex((index + 1) % count); }} aria-label="Next slide">›</button>

        <div className="hot-dots">
          {boards.map((board, i) => (
            <button
              key={board.id}
              className={`hot-dot ${i === index ? 'hot-dot-active' : ''}`}
              onClick={(e) => { e.stopPropagation(); setIndex(i); }}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default HotSlider;
