import bunnyLayingImg from '../../assets/bunny-laying.gif';
import beatingHeartImg from '../../assets/beating_heart.webp';
import sparklesImg from '../../assets/sparkles.webp';
import './EmptyCatalogSign.css';

export function EmptyCatalogSign() {
  return (
    <section
      className="empty-catalog-wrap"
      role="status"
      aria-label="Sin productos disponibles"
    >
      <div className="empty-catalog-stack animate-scaleIn">
        <div className="empty-catalog-perch" aria-hidden="true">
          <span className="empty-catalog-halo" />
          <img
            src={bunnyLayingImg}
            alt=""
            className="empty-catalog-bunny"
            width={500}
            height={500}
            decoding="async"
          />
          <span className="empty-catalog-zzz empty-catalog-zzz--one">z</span>
          <span className="empty-catalog-zzz empty-catalog-zzz--two">z</span>
          <span className="empty-catalog-zzz empty-catalog-zzz--three">Z</span>
        </div>

        <div className="empty-catalog-sign">
          <img
            src={sparklesImg}
            alt=""
            className="empty-catalog-sparkle empty-catalog-sparkle--tl"
            width={188}
            height={200}
            decoding="async"
            aria-hidden="true"
          />
          <img
            src={sparklesImg}
            alt=""
            className="empty-catalog-sparkle empty-catalog-sparkle--br"
            width={188}
            height={200}
            decoding="async"
            aria-hidden="true"
          />

          <span className="empty-catalog-pill">¡Volvemos muy pronto!</span>

          <p className="empty-catalog-message">
            No tenemos productos para mostrar ahora mismo, pero estamos trabajando en traerles{' '}
            <span className="empty-catalog-highlight">más sorpresas</span>.{' '}
            <img
              src={beatingHeartImg}
              alt=""
              className="empty-catalog-heart"
              width={189}
              height={179}
              decoding="async"
              aria-hidden="true"
            />
          </p>

          <p className="empty-catalog-submessage">
            Por favor, contáctanos por nuestras redes o visita nuestra tienda para realizar tus compras.
          </p>
        </div>
      </div>
    </section>
  );
}

export default EmptyCatalogSign;
