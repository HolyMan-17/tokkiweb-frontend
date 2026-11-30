import type { CSSProperties } from 'react';
import christmasTreeImg from '../../assets/christmas_tree.webp';
import helloKittyImg from '../../assets/hello_kitty_christmas.webp';
import snowflakeImg from '../../assets/snowflake.webp';
import wreathImg from '../../assets/wreath.webp';
import './ChristmasHeroSnowfall.css';

interface SnowDotSpec {
  id: string;
  left: string;
  size: string;
  dur: string;
  delay: string;
  sway: string;
  opacity: number;
  desktopOnly?: boolean;
}

interface HeroFlakeSpec {
  id: string;
  left: string;
  size: string;
  dur: string;
  delay: string;
  sway: string;
  spin: string;
  opacity: number;
  desktopOnly?: boolean;
}

const SNOW_DOTS: readonly SnowDotSpec[] = [
  { id: 'd1', left: '3%', size: '6px', dur: '10.2s', delay: '-0.8s', sway: '14px', opacity: 0.85 },
  { id: 'd2', left: '7%', size: '9px', dur: '9.4s', delay: '-4.9s', sway: '-16px', opacity: 0.92 },
  { id: 'd3', left: '11%', size: '5px', dur: '13.4s', delay: '-8.2s', sway: '12px', opacity: 0.72, desktopOnly: true },
  { id: 'd4', left: '15%', size: '8px', dur: '11.0s', delay: '-2.6s', sway: '-18px', opacity: 0.88 },
  { id: 'd5', left: '18%', size: '4px', dur: '14.6s', delay: '-11.4s', sway: '10px', opacity: 0.7, desktopOnly: true },
  { id: 'd6', left: '22%', size: '10px', dur: '8.8s', delay: '-5.7s', sway: '19px', opacity: 0.94 },
  { id: 'd7', left: '25%', size: '6px', dur: '12.2s', delay: '-9.3s', sway: '-14px', opacity: 0.78 },
  { id: 'd8', left: '29%', size: '7px', dur: '10.6s', delay: '-1.5s', sway: '16px', opacity: 0.84, desktopOnly: true },
  { id: 'd9', left: '33%', size: '5px', dur: '13.8s', delay: '-6.8s', sway: '-12px', opacity: 0.74 },
  { id: 'd10', left: '36%', size: '10px', dur: '8.5s', delay: '-3.4s', sway: '20px', opacity: 0.96, desktopOnly: true },
  { id: 'd11', left: '40%', size: '6px', dur: '11.8s', delay: '-7.9s', sway: '-15px', opacity: 0.8 },
  { id: 'd12', left: '44%', size: '8px', dur: '9.8s', delay: '-0.4s', sway: '13px', opacity: 0.86 },
  { id: 'd13', left: '48%', size: '5px', dur: '14.2s', delay: '-10.2s', sway: '-11px', opacity: 0.68, desktopOnly: true },
  { id: 'd14', left: '51%', size: '9px', dur: '9.2s', delay: '-4.2s', sway: '17px', opacity: 0.9 },
  { id: 'd15', left: '55%', size: '6px', dur: '12.6s', delay: '-8.7s', sway: '-16px', opacity: 0.78 },
  { id: 'd16', left: '59%', size: '7px', dur: '10.8s', delay: '-2.1s', sway: '14px', opacity: 0.84, desktopOnly: true },
  { id: 'd17', left: '63%', size: '10px', dur: '8.9s', delay: '-6.1s', sway: '-20px', opacity: 0.95 },
  { id: 'd18', left: '66%', size: '4px', dur: '15.0s', delay: '-12.6s', sway: '10px', opacity: 0.7, desktopOnly: true },
  { id: 'd19', left: '70%', size: '7px', dur: '11.4s', delay: '-3.9s', sway: '15px', opacity: 0.82 },
  { id: 'd20', left: '74%', size: '9px', dur: '9.6s', delay: '-7.4s', sway: '-17px', opacity: 0.9 },
  { id: 'd21', left: '77%', size: '5px', dur: '13.2s', delay: '-1.9s', sway: '12px', opacity: 0.74, desktopOnly: true },
  { id: 'd22', left: '81%', size: '8px', dur: '10.4s', delay: '-5.3s', sway: '-15px', opacity: 0.88 },
  { id: 'd23', left: '85%', size: '6px', dur: '12.0s', delay: '-9.8s', sway: '18px', opacity: 0.8 },
  { id: 'd24', left: '88%', size: '10px', dur: '8.7s', delay: '-3.1s', sway: '-19px', opacity: 0.96, desktopOnly: true },
  { id: 'd25', left: '91%', size: '5px', dur: '14.0s', delay: '-11.1s', sway: '11px', opacity: 0.72 },
  { id: 'd26', left: '94%', size: '8px', dur: '9.9s', delay: '-4.6s', sway: '-14px', opacity: 0.88 },
  { id: 'd27', left: '97%', size: '6px', dur: '11.6s', delay: '-8.0s', sway: '13px', opacity: 0.82, desktopOnly: true },
  { id: 'd28', left: '13%', size: '7px', dur: '10.9s', delay: '-6.5s', sway: '16px', opacity: 0.86 },
];

const FAR_CRYSTALS: readonly HeroFlakeSpec[] = [
  { id: 'fc1', left: '4%', size: '18px', dur: '14.2s', delay: '-2.1s', sway: '12px', spin: '100deg', opacity: 0.66 },
  { id: 'fc2', left: '16%', size: '21px', dur: '12.6s', delay: '-6.8s', sway: '-14px', spin: '-115deg', opacity: 0.74 },
  { id: 'fc3', left: '29%', size: '19px', dur: '15.0s', delay: '-9.4s', sway: '11px', spin: '95deg', opacity: 0.68, desktopOnly: true },
  { id: 'fc4', left: '41%', size: '20px', dur: '13.4s', delay: '-4.2s', sway: '-13px', spin: '-105deg', opacity: 0.7 },
  { id: 'fc5', left: '59%', size: '18px', dur: '15.5s', delay: '-11.2s', sway: '10px', spin: '90deg', opacity: 0.65, desktopOnly: true },
  { id: 'fc6', left: '72%', size: '22px', dur: '12.0s', delay: '-3.5s', sway: '-15px', spin: '-120deg', opacity: 0.78 },
  { id: 'fc7', left: '84%', size: '19px', dur: '14.6s', delay: '-7.9s', sway: '13px', spin: '110deg', opacity: 0.7, desktopOnly: true },
  { id: 'fc8', left: '94%', size: '21px', dur: '13.0s', delay: '-1.8s', sway: '-12px', spin: '-100deg', opacity: 0.75 },
];

const NEAR_CRYSTALS: readonly HeroFlakeSpec[] = [
  { id: 'nc1', left: '7%', size: '28px', dur: '9.2s', delay: '-1.4s', sway: '16px', spin: '135deg', opacity: 0.9 },
  { id: 'nc2', left: '19%', size: '25px', dur: '10.6s', delay: '-5.8s', sway: '-15px', spin: '-125deg', opacity: 0.86 },
  { id: 'nc3', left: '28%', size: '30px', dur: '8.8s', delay: '-3.1s', sway: '18px', spin: '140deg', opacity: 0.92, desktopOnly: true },
  { id: 'nc4', left: '36%', size: '24px', dur: '11.4s', delay: '-7.6s', sway: '-14px', spin: '-115deg', opacity: 0.84 },
  { id: 'nc5', left: '47%', size: '26px', dur: '10.2s', delay: '-9.0s', sway: '13px', spin: '120deg', opacity: 0.85, desktopOnly: true },
  { id: 'nc6', left: '63%', size: '27px', dur: '9.8s', delay: '-4.3s', sway: '-16px', spin: '-130deg', opacity: 0.88, desktopOnly: true },
  { id: 'nc7', left: '73%', size: '31px', dur: '8.6s', delay: '-2.0s', sway: '19px', spin: '145deg', opacity: 0.94 },
  { id: 'nc8', left: '82%', size: '25px', dur: '11.0s', delay: '-6.5s', sway: '-15px', spin: '-120deg', opacity: 0.86 },
  { id: 'nc9', left: '89%', size: '34px', dur: '8.2s', delay: '-0.9s', sway: '20px', spin: '150deg', opacity: 0.96, desktopOnly: true },
  { id: 'nc10', left: '93%', size: '29px', dur: '9.4s', delay: '-5.1s', sway: '-17px', spin: '-135deg', opacity: 0.92 },
];

function HeroFlakeLayer({
  className,
  flakes,
}: {
  className: string;
  flakes: readonly HeroFlakeSpec[];
}) {
  return (
    <div className={className} aria-hidden="true">
      {flakes.map((flake) => (
        <img
          key={flake.id}
          src={snowflakeImg}
          alt=""
          className={
            flake.desktopOnly
              ? 'hero-snowflake hero-snowflake--desktop'
              : 'hero-snowflake'
          }
          width={256}
          height={256}
          decoding="async"
          fetchPriority="low"
          style={
            {
              left: flake.left,
              '--flake-size': flake.size,
              '--flake-dur': flake.dur,
              '--flake-delay': flake.delay,
              '--flake-sway': flake.sway,
              '--flake-spin': flake.spin,
              '--flake-opacity': flake.opacity,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Strawberry Candy-Cane Christmas hero surface: pink-to-blush gradient, candy-cane ribbon, background snow dots + pearly pixel flakes, hung wreath, and grounded lower corners. */
export function ChristmasHeroSnowfall() {
  return (
    <>
      <div className="xmas-hero-ribbon" aria-hidden="true" />
      <div className="xmas-hero-frost" aria-hidden="true" />

      <div className="xmas-snow-dots" aria-hidden="true">
        {SNOW_DOTS.map((dot) => (
          <span
            key={dot.id}
            className={
              dot.desktopOnly ? 'xmas-snow-dot xmas-snow-dot--desktop' : 'xmas-snow-dot'
            }
            style={
              {
                left: dot.left,
                '--dot-size': dot.size,
                '--dot-dur': dot.dur,
                '--dot-delay': dot.delay,
                '--dot-sway': dot.sway,
                '--dot-opacity': dot.opacity,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <HeroFlakeLayer className="hero-snowfall hero-snowfall--far" flakes={FAR_CRYSTALS} />
      <HeroFlakeLayer className="hero-snowfall hero-snowfall--near" flakes={NEAR_CRYSTALS} />

      <div className="xmas-hero-drift" aria-hidden="true">
        <svg
          className="xmas-hero-drift-svg"
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          focusable="false"
        >
          <path
            className="xmas-hero-drift-back"
            d="M0,44 C180,14 360,54 580,34 C810,12 1040,52 1260,26 C1345,16 1405,22 1440,30 L1440,72 L0,72 Z"
          />
          <path
            className="xmas-hero-drift-front"
            d="M0,52 C210,24 410,60 660,38 C890,18 1120,58 1320,34 C1375,28 1415,32 1440,38 L1440,72 L0,72 Z"
          />
          <path
            className="xmas-hero-drift-rim"
            d="M0,52 C210,24 410,60 660,38 C890,18 1120,58 1320,34 C1375,28 1415,32 1440,38"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="xmas-hero-wreath-wrap" aria-hidden="true">
        <img
          src={wreathImg}
          alt=""
          className="xmas-hero-wreath"
          width={500}
          height={423}
          decoding="async"
          fetchPriority="low"
        />
      </div>

      <div className="xmas-hero-corner xmas-hero-corner--left" aria-hidden="true">
        <img
          src={christmasTreeImg}
          alt=""
          className="xmas-hero-tree"
          width={350}
          height={550}
          decoding="async"
          fetchPriority="low"
        />
      </div>

      <div className="xmas-hero-corner xmas-hero-corner--right" aria-hidden="true">
        <img
          src={helloKittyImg}
          alt=""
          className="xmas-hero-kitty"
          width={100}
          height={120}
          decoding="async"
          fetchPriority="low"
        />
      </div>
    </>
  );
}

export default ChristmasHeroSnowfall;
