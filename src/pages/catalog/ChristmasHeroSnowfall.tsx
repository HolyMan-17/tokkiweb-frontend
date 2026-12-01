import { useCallback, useId, useState, type CSSProperties, type ReactNode } from 'react';
import christmasTreeImg from '../../assets/christmas_tree.webp';
import helloKittyImg from '../../assets/hello_kitty_christmas.webp';
import wreathImg from '../../assets/wreath.webp';
import SmoothHeroImage from './SmoothHeroImage';
import './ChristmasHeroSnowfall.css';

interface FallParticleBase {
  id: string;
  left: string;
  fallDur: string;
  fallDelay: string;
  sway: string;
  opacity: number;
  desktopOnly?: boolean;
}

interface BokehSpec extends FallParticleBase {
  size: string;
}

interface StarSpec extends FallParticleBase {
  size: string;
}

interface CrystalSpec extends FallParticleBase {
  size: string;
  spin: string;
}

interface DriftSparkleSpec {
  id: string;
  left: string;
  bottom: string;
  size: string;
  dur: string;
  delay: string;
  desktopOnly?: boolean;
}

const BOKEH_FLAKES: readonly BokehSpec[] = [
  { id: 'b1', left: '4%', size: '12px', fallDur: '11.4s', fallDelay: '-1.2s', sway: '14px', opacity: 0.72 },
  { id: 'b2', left: '12%', size: '7px', fallDur: '13.8s', fallDelay: '-6.5s', sway: '11px', opacity: 0.85 },
  { id: 'b3', left: '19%', size: '15px', fallDur: '10.2s', fallDelay: '-4.1s', sway: '16px', opacity: 0.62, desktopOnly: true },
  { id: 'b4', left: '27%', size: '9px', fallDur: '12.6s', fallDelay: '-8.9s', sway: '13px', opacity: 0.82 },
  { id: 'b5', left: '34%', size: '14px', fallDur: '10.8s', fallDelay: '-2.7s', sway: '15px', opacity: 0.66, desktopOnly: true },
  { id: 'b6', left: '42%', size: '8px', fallDur: '14.4s', fallDelay: '-9.4s', sway: '10px', opacity: 0.78 },
  { id: 'b7', left: '51%', size: '11px', fallDur: '11.8s', fallDelay: '-5.0s', sway: '14px', opacity: 0.74 },
  { id: 'b8', left: '59%', size: '16px', fallDur: '9.8s', fallDelay: '-7.6s', sway: '17px', opacity: 0.58, desktopOnly: true },
  { id: 'b9', left: '67%', size: '8px', fallDur: '13.2s', fallDelay: '-3.3s', sway: '12px', opacity: 0.84 },
  { id: 'b10', left: '74%', size: '13px', fallDur: '11.0s', fallDelay: '-10.1s', sway: '15px', opacity: 0.68 },
  { id: 'b11', left: '82%', size: '7px', fallDur: '14.0s', fallDelay: '-4.8s', sway: '11px', opacity: 0.86, desktopOnly: true },
  { id: 'b12', left: '88%', size: '14px', fallDur: '10.6s', fallDelay: '-1.7s', sway: '16px', opacity: 0.64 },
  { id: 'b13', left: '94%', size: '9px', fallDur: '12.4s', fallDelay: '-7.2s', sway: '13px', opacity: 0.8, desktopOnly: true },
  { id: 'b14', left: '46%', size: '10px', fallDur: '12.9s', fallDelay: '-11.5s', sway: '12px', opacity: 0.76 },
];

const STAR_FLAKES: readonly StarSpec[] = [
  { id: 's1', left: '8%', size: '11px', fallDur: '12.2s', fallDelay: '-2.4s', sway: '13px', opacity: 0.88 },
  { id: 's2', left: '22%', size: '9px', fallDur: '14.6s', fallDelay: '-7.9s', sway: '10px', opacity: 0.82 },
  { id: 's3', left: '31%', size: '13px', fallDur: '11.2s', fallDelay: '-5.1s', sway: '15px', opacity: 0.9, desktopOnly: true },
  { id: 's4', left: '44%', size: '10px', fallDur: '13.4s', fallDelay: '-10.3s', sway: '12px', opacity: 0.84 },
  { id: 's5', left: '56%', size: '12px', fallDur: '11.8s', fallDelay: '-1.5s', sway: '14px', opacity: 0.86, desktopOnly: true },
  { id: 's6', left: '64%', size: '9px', fallDur: '14.2s', fallDelay: '-6.7s', sway: '11px', opacity: 0.8 },
  { id: 's7', left: '77%', size: '13px', fallDur: '11.5s', fallDelay: '-8.8s', sway: '15px', opacity: 0.9 },
  { id: 's8', left: '86%', size: '10px', fallDur: '13.0s', fallDelay: '-3.9s', sway: '12px', opacity: 0.85, desktopOnly: true },
  { id: 's9', left: '92%', size: '11px', fallDur: '12.5s', fallDelay: '-9.6s', sway: '13px', opacity: 0.84 },
  { id: 's10', left: '16%', size: '10px', fallDur: '13.7s', fallDelay: '-11.2s', sway: '11px', opacity: 0.82, desktopOnly: true },
];

const CRYSTAL_FLAKES: readonly CrystalSpec[] = [
  { id: 'c1', left: '7%', size: '24px', fallDur: '10.6s', fallDelay: '-1.9s', sway: '16px', spin: '120deg', opacity: 0.88 },
  { id: 'c2', left: '18%', size: '18px', fallDur: '13.2s', fallDelay: '-6.4s', sway: '12px', spin: '-105deg', opacity: 0.72 },
  { id: 'c3', left: '29%', size: '26px', fallDur: '9.9s', fallDelay: '-4.2s', sway: '18px', spin: '135deg', opacity: 0.9, desktopOnly: true },
  { id: 'c4', left: '39%', size: '19px', fallDur: '12.8s', fallDelay: '-9.1s', sway: '13px', spin: '-115deg', opacity: 0.74 },
  { id: 'c5', left: '61%', size: '21px', fallDur: '11.8s', fallDelay: '-3.1s', sway: '14px', spin: '110deg', opacity: 0.78, desktopOnly: true },
  { id: 'c6', left: '71%', size: '27px', fallDur: '10.2s', fallDelay: '-7.8s', sway: '17px', spin: '-140deg', opacity: 0.92 },
  { id: 'c7', left: '81%', size: '17px', fallDur: '13.6s', fallDelay: '-5.3s', sway: '11px', spin: '95deg', opacity: 0.7, desktopOnly: true },
  { id: 'c8', left: '89%', size: '28px', fallDur: '9.6s', fallDelay: '-2.5s', sway: '18px', spin: '145deg', opacity: 0.92 },
  { id: 'c9', left: '95%', size: '20px', fallDur: '12.1s', fallDelay: '-8.4s', sway: '13px', spin: '-120deg', opacity: 0.76, desktopOnly: true },
];

const DRIFT_SPARKLES: readonly DriftSparkleSpec[] = [
  { id: 'ds1', left: '6%', bottom: '12px', size: '10px', dur: '3.2s', delay: '-0.4s' },
  { id: 'ds2', left: '22%', bottom: '8px', size: '8px', dur: '2.8s', delay: '-1.6s', desktopOnly: true },
  { id: 'ds3', left: '41%', bottom: '5px', size: '9px', dur: '3.5s', delay: '-2.1s' },
  { id: 'ds4', left: '58%', bottom: '6px', size: '7px', dur: '2.9s', delay: '-0.9s', desktopOnly: true },
  { id: 'ds5', left: '79%', bottom: '9px', size: '8px', dur: '3.1s', delay: '-1.3s', desktopOnly: true },
  { id: 'ds6', left: '93%', bottom: '13px', size: '10px', dur: '3.4s', delay: '-2.5s' },
];

const SNOW_CRYSTAL_PATH =
  'M10.9 10.09 L11.15 7.1 L9.1 5.2 L9.9 4.3 L11.15 5.7 L11.15 3.8 L12 1.4 L12.85 3.8 L12.85 5.7 L14.1 4.3 L14.9 5.2 L12.85 7.1 L13.1 10.09 L15.82 8.81 L16.44 6.09 L17.62 6.33 L17.03 8.11 L18.68 7.16 L21.18 6.7 L19.53 8.64 L17.88 9.59 L19.72 9.97 L19.34 11.11 L16.67 10.29 L14.2 12 L16.67 13.71 L19.34 12.89 L19.72 14.03 L17.88 14.41 L19.53 15.36 L21.18 17.3 L18.68 16.84 L17.03 15.89 L17.62 17.67 L16.44 17.91 L15.82 15.19 L13.1 13.91 L12.85 16.9 L14.9 18.8 L14.1 19.7 L12.85 18.3 L12.85 20.2 L12 22.6 L11.15 20.2 L11.15 18.3 L9.9 19.7 L9.1 18.8 L11.15 16.9 L10.9 13.91 L8.18 15.19 L7.56 17.91 L6.38 17.67 L6.97 15.89 L5.32 16.84 L2.82 17.3 L4.47 15.36 L6.12 14.41 L4.28 14.03 L4.66 12.89 L7.33 13.71 L9.8 12 L7.33 10.29 L4.66 11.11 L4.28 9.97 L6.12 9.59 L4.47 8.64 L2.82 6.7 L5.32 7.16 L6.97 8.11 L6.38 6.33 L7.56 6.09 L8.18 8.81 Z M12 10.8 L13.04 11.4 L13.04 12.6 L12 13.2 L10.96 12.6 L10.96 11.4 Z';

function SnowStarSvg({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1.5 L14.6 9.4 L22.5 12 L14.6 14.6 L12 22.5 L9.4 14.6 L1.5 12 L9.4 9.4 Z" />
    </svg>
  );
}

function SnowCrystalSvg({
  className,
  style,
}: {
  className: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path fillRule="evenodd" d={SNOW_CRYSTAL_PATH} />
    </svg>
  );
}

function FallTrack({
  spec,
  children,
}: {
  spec: FallParticleBase;
  children: ReactNode;
}) {
  return (
    <span
      className={
        spec.desktopOnly ? 'xmas-fall-track xmas-fall-track--desktop' : 'xmas-fall-track'
      }
      style={
        {
          left: spec.left,
          '--fall-dur': spec.fallDur,
          '--fall-delay': spec.fallDelay,
          '--flake-opacity': spec.opacity,
          '--sway': spec.sway,
        } as CSSProperties
      }
    >
      {children}
    </span>
  );
}

function CornerOrnament({
  side,
  imgClassName,
  src,
  width,
  height,
}: {
  side: 'left' | 'right';
  imgClassName: string;
  src: string;
  width: number;
  height: number;
}) {
  const [loaded, setLoaded] = useState(false);
  const handleReady = useCallback(() => setLoaded(true), []);

  return (
    <div
      className={`xmas-hero-corner xmas-hero-corner--${side}`}
      data-loaded={loaded ? 'true' : 'false'}
      aria-hidden="true"
    >
      <SmoothHeroImage
        src={src}
        alt=""
        className={imgClassName}
        width={width}
        height={height}
        decoding="async"
        onReady={handleReady}
      />
    </div>
  );
}

/** Strawberry Candy-Cane Christmas hero surface: frosted sheen, S-curve kawaii snowfall, 3-layer sculpted snowbank grounding the tree & Hello Kitty, and flush heart wreath. */
export function ChristmasHeroSnowfall() {
  const idPrefix = useId();
  const backGradId = `${idPrefix}-xmas-drift-back-grad`;
  const midGradId = `${idPrefix}-xmas-drift-mid-grad`;

  return (
    <>
      <div className="xmas-hero-ribbon" aria-hidden="true" />
      <div className="xmas-hero-frost" aria-hidden="true" />

      <div className="xmas-snow-layer" aria-hidden="true">
        {BOKEH_FLAKES.map((orb) => (
          <FallTrack key={orb.id} spec={orb}>
            <span
              className="xmas-bokeh-orb"
              style={{ '--orb-size': orb.size } as CSSProperties}
            />
          </FallTrack>
        ))}

        {STAR_FLAKES.map((star) => (
          <FallTrack key={star.id} spec={star}>
            <span
              className="xmas-star-wrap"
              style={{ '--star-size': star.size } as CSSProperties}
            >
              <SnowStarSvg className="xmas-star-svg" />
            </span>
          </FallTrack>
        ))}

        {CRYSTAL_FLAKES.map((crystal) => (
          <FallTrack key={crystal.id} spec={crystal}>
            <SnowCrystalSvg
              className="hero-snowflake"
              style={
                {
                  '--flake-size': crystal.size,
                  '--flake-spin': crystal.spin,
                } as CSSProperties
              }
            />
          </FallTrack>
        ))}
      </div>

      <div className="xmas-hero-drift" aria-hidden="true">
        <svg
          className="xmas-hero-drift-svg"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          focusable="false"
        >
          <defs>
            <linearGradient id={backGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--xmas-ice-frost)" />
              <stop offset="100%" stopColor="var(--xmas-ice-soft)" />
            </linearGradient>
            <linearGradient id={midGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--xmas-snow)" />
              <stop offset="100%" stopColor="var(--xmas-ice-soft)" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#${backGradId})`}
            d="M0,34 C120,16 250,24 380,54 C540,90 900,90 1060,52 C1190,22 1320,14 1440,30 L1440,120 L0,120 Z"
          />
          <path
            className="xmas-hero-drift-back-rim"
            d="M0,34 C120,16 250,24 380,54 C540,90 900,90 1060,52 C1190,22 1320,14 1440,30"
            vectorEffect="non-scaling-stroke"
          />
          <path
            fill={`url(#${midGradId})`}
            d="M0,54 C115,40 245,44 370,74 C520,104 920,104 1070,72 C1195,42 1325,38 1440,50 L1440,120 L0,120 Z"
          />
          <path
            className="xmas-hero-drift-rim"
            d="M0,54 C115,40 245,44 370,74 C520,104 920,104 1070,72 C1195,42 1325,38 1440,50"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="xmas-hero-wreath-wrap" aria-hidden="true">
        <SmoothHeroImage
          src={wreathImg}
          alt=""
          className="xmas-hero-wreath"
          width={500}
          height={423}
          decoding="async"
        />
      </div>

      <CornerOrnament
        side="left"
        imgClassName="xmas-hero-tree"
        src={christmasTreeImg}
        width={440}
        height={448}
      />

      <CornerOrnament
        side="right"
        imgClassName="xmas-hero-kitty"
        src={helloKittyImg}
        width={300}
        height={360}
      />

      <div className="xmas-hero-drift-lip" aria-hidden="true">
        <svg
          className="xmas-hero-drift-svg"
          viewBox="0 0 1440 56"
          preserveAspectRatio="none"
          focusable="false"
        >
          <path
            className="xmas-hero-drift-lip-fill"
            d="M0,14 C110,10 215,18 320,32 C500,48 940,48 1120,32 C1225,18 1330,10 1440,14 L1440,56 L0,56 Z"
          />
          <path
            className="xmas-hero-drift-lip-rim"
            d="M0,14 C110,10 215,18 320,32 C500,48 940,48 1120,32 C1225,18 1330,10 1440,14"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {DRIFT_SPARKLES.map((glint) => (
          <span
            key={glint.id}
            className={
              glint.desktopOnly
                ? 'xmas-drift-sparkle xmas-drift-sparkle--desktop'
                : 'xmas-drift-sparkle'
            }
            style={
              {
                left: glint.left,
                bottom: glint.bottom,
                width: glint.size,
                height: glint.size,
                '--glint-dur': glint.dur,
                '--glint-delay': glint.delay,
              } as CSSProperties
            }
          >
            <SnowStarSvg className="xmas-drift-sparkle-svg" />
          </span>
        ))}
      </div>
    </>
  );
}

export default ChristmasHeroSnowfall;
