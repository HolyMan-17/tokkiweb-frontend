import cinnamorollImg from '../../assets/sanrio-cinnamoroll.webp';
import snowmanImg from '../../assets/snowman.webp';
import candyCaneImg from '../../assets/candy-cane.webp';
import snowflakeImg from '../../assets/snowflake.webp';
import SmoothHeroImage from './SmoothHeroImage';
import './ChristmasNotice.css';

interface FlakeSpec {
  id: string;
  left: string;
  delay: string;
  dur: string;
  size: string;
  drift: string;
}

const FLAKES: readonly FlakeSpec[] = [
  { id: 'f1',  left: '5%',  delay: '-0.8s', dur: '6.8s', size: '5px', drift: '14px' },
  { id: 'f2',  left: '13%', delay: '-3.4s', dur: '8.2s', size: '4px', drift: '-10px' },
  { id: 'f3',  left: '21%', delay: '-1.9s', dur: '7.4s', size: '6px', drift: '16px' },
  { id: 'f4',  left: '29%', delay: '-5.1s', dur: '9.0s', size: '5px', drift: '-12px' },
  { id: 'f5',  left: '37%', delay: '-2.6s', dur: '6.4s', size: '7px', drift: '12px' },
  { id: 'f6',  left: '45%', delay: '-6.2s', dur: '8.6s', size: '4px', drift: '-14px' },
  { id: 'f7',  left: '53%', delay: '-1.2s', dur: '7.8s', size: '6px', drift: '18px' },
  { id: 'f8',  left: '61%', delay: '-4.5s', dur: '6.6s', size: '5px', drift: '-11px' },
  { id: 'f9',  left: '69%', delay: '-2.1s', dur: '9.4s', size: '7px', drift: '14px' },
  { id: 'f10', left: '77%', delay: '-5.8s', dur: '7.2s', size: '4px', drift: '-15px' },
  { id: 'f11', left: '84%', delay: '-0.4s', dur: '8.0s', size: '6px', drift: '11px' },
  { id: 'f12', left: '91%', delay: '-3.9s', dur: '6.9s', size: '5px', drift: '-13px' },
  { id: 'f13', left: '41%', delay: '-7.1s', dur: '9.6s', size: '4px', drift: '10px' },
  { id: 'f14', left: '73%', delay: '-4.9s', dur: '8.4s', size: '5px', drift: '-9px' },
];

export function ChristmasNotice() {
  return (
    <div className="xmas-notice" role="note" aria-label="Navidad en Tokki Shop">
      <span className="xmas-notice-snowfall" aria-hidden="true">
        {FLAKES.map((flake) => (
          <span
            key={flake.id}
            className="xmas-flake"
            style={
              {
                left: flake.left,
                '--delay': flake.delay,
                '--dur': flake.dur,
                '--size': flake.size,
                '--drift': flake.drift,
              } as React.CSSProperties
            }
          />
        ))}
      </span>

      <img
        src={snowflakeImg}
        alt=""
        aria-hidden="true"
        className="xmas-notice-flake-icon xmas-notice-flake-icon--big"
        width={256}
        height={256}
        decoding="async"
        fetchPriority="low"
      />
      <img
        src={snowflakeImg}
        alt=""
        aria-hidden="true"
        className="xmas-notice-flake-icon xmas-notice-flake-icon--small"
        width={256}
        height={256}
        decoding="async"
        fetchPriority="low"
      />

      <span className="xmas-notice-badge" aria-hidden="true">
        <span className="xmas-notice-globe">
          <SmoothHeroImage
            src={cinnamorollImg}
            alt=""
            className="xmas-notice-cinnamoroll"
            width={200}
            height={200}
            decoding="async"
            fetchPriority="low"
          />
        </span>
        <span className="xmas-notice-mini">
          <SmoothHeroImage
            src={candyCaneImg}
            alt=""
            className="xmas-notice-cane"
            width={256}
            height={256}
            decoding="async"
            fetchPriority="low"
          />
        </span>
      </span>

      <div className="xmas-notice-content">
        <p className="xmas-notice-title">
          ¡La <span className="xmas-notice-accent">navidad</span> ha llegado a{' '}
          <span className="xmas-notice-brand">Tokki Shop</span>!
        </p>{' '}
        <p className="xmas-notice-sub">
          La temporada perfecta para escoger{' '}
          <span className="xmas-notice-chip">un regalo especial</span> para tu ser
          querido, descubre la variedad de nuestro catálogo
        </p>
      </div>{' '}

      <span className="xmas-notice-tag" aria-hidden="true">
        <SmoothHeroImage
          src={snowmanImg}
          alt=""
          className="xmas-notice-snowman"
          width={500}
          height={500}
          decoding="async"
          fetchPriority="low"
        />
      </span>
    </div>
  );
}

export default ChristmasNotice;
