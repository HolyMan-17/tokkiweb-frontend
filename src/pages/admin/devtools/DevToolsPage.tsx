import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchSiteSettingsWithMeta,
  updateSiteSettings,
  type SiteSettingsSource,
} from '../../../api/settings';
import { useAdminAuth } from '../../../components/auth/useAdminAuth';
import {
  SEASONAL_EVENT_LIST,
  getAvailableSurfaces,
  getSeasonalEvent,
} from '../../../events/registry';
import type { EventSurfaceKey, SeasonalEventDefinition } from '../../../events/types';
import { ROUTES } from '../../../lib/routes';
import type { EventSurfaces, SiteSettings, SiteSettingsPatch } from '../../../types';
import './DevToolsPage.css';

const SURFACE_LABELS: Readonly<Record<EventSurfaceKey, string>> = {
  notice: 'Aviso en carrusel',
  hero: 'Banner de bienvenida',
};

const INITIAL_SITE_SETTINGS: SiteSettings = {
  active_event: null,
  event_surfaces: {
    notice: true,
    hero: false,
  },
};

const TOAST_DURATION_MS = 4000;
const STANDARD_EVENT_DESCRIPTION =
  'Tienda habitual con el aviso de Envíos nacionales.';
const LOCAL_FALLBACK_NOTICE =
  'Modo local: /api/settings aún no responde; los cambios se guardan solo en este navegador.';
const DEFAULT_FALLBACK_NOTICE =
  'No se pudo cargar la configuración actual del servidor; mostrando valores predeterminados.';
const DEFAULT_SAVE_ERROR =
  'No se pudo guardar la configuración. Inténtalo de nuevo.';

interface ToastState {
  kind: 'success' | 'error';
  message: string;
}

function applyOptimisticPatch(
  current: SiteSettings,
  patch: SiteSettingsPatch,
): SiteSettings {
  return {
    active_event:
      patch.active_event !== undefined
        ? patch.active_event
        : current.active_event,
    event_surfaces: patch.event_surfaces
      ? {
          ...current.event_surfaces,
          ...patch.event_surfaces,
        }
      : current.event_surfaces,
  };
}

function buildSelectEventPatch(
  event: SeasonalEventDefinition,
  currentSurfaces: EventSurfaces,
): SiteSettingsPatch {
  const available = getAvailableSurfaces(event);
  if (available.length === 1) {
    return {
      active_event: event.id,
      event_surfaces: {
        ...currentSurfaces,
        [available[0]]: true,
      },
    };
  }
  return { active_event: event.id };
}

function isEventAlreadySelected(
  settings: SiteSettings,
  event: SeasonalEventDefinition,
): boolean {
  if (settings.active_event !== event.id) return false;
  const available = getAvailableSurfaces(event);
  if (available.length === 1) {
    return settings.event_surfaces[available[0]];
  }
  return true;
}

interface SeasonalEventOptionCardProps {
  badge: string;
  title: string;
  description: string;
  isActive: boolean;
  disabled: boolean;
  surfaces: readonly EventSurfaceKey[];
  onSelect: () => void;
}

function SeasonalEventOptionCard({
  badge,
  title,
  description,
  isActive,
  disabled,
  surfaces,
  onSelect,
}: SeasonalEventOptionCardProps) {
  return (
    <button
      type="button"
      className={
        isActive ? 'devtools-event-option is-active' : 'devtools-event-option'
      }
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onSelect}
    >
      <span className="devtools-event-top">
        <span className="devtools-event-title-group">
          <span className="devtools-event-badge" aria-hidden="true">
            {badge}
          </span>
          <span className="devtools-event-title">{title}</span>
        </span>
        <span
          className={
            isActive
              ? 'badge badge-approved devtools-event-status'
              : 'badge devtools-event-status devtools-event-status--inactive'
          }
        >
          {isActive ? 'Activo' : 'Inactivo'}
        </span>
      </span>

      <span className="devtools-event-desc">{description}</span>

      {surfaces.length > 0 && (
        <span className="devtools-event-chips">
          {surfaces.map((surface) => (
            <span key={surface} className="devtools-surface-chip">
              {SURFACE_LABELS[surface]}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

interface EventSurfaceTogglesProps {
  eventLabel: string;
  surfaces: readonly EventSurfaceKey[];
  eventSurfaces: EventSurfaces;
  disabled: boolean;
  onToggle: (surface: EventSurfaceKey) => void;
}

function EventSurfaceToggles({
  eventLabel,
  surfaces,
  eventSurfaces,
  disabled,
  onToggle,
}: EventSurfaceTogglesProps) {
  return (
    <div className="devtools-surfaces-panel">
      <h3 className="devtools-surfaces-heading">
        Superficies visibles — {eventLabel}
      </h3>
      <div className="devtools-surfaces-list">
        {surfaces.map((surface) => {
          const isEnabled = eventSurfaces[surface];
          return (
            <button
              key={surface}
              type="button"
              role="switch"
              aria-checked={isEnabled}
              disabled={disabled}
              className="devtools-surface-switch"
              onClick={() => onToggle(surface)}
            >
              <span className="devtools-surface-switch-label">
                {SURFACE_LABELS[surface]}
              </span>
              <span
                className={
                  isEnabled
                    ? 'devtools-switch-track is-on'
                    : 'devtools-switch-track'
                }
                aria-hidden="true"
              >
                <span className="devtools-switch-thumb" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DevToolsPage() {
  const { getAdminToken } = useAdminAuth();
  const auth = useMemo(
    () => (getAdminToken ? { getToken: getAdminToken } : undefined),
    [getAdminToken],
  );

  const mountedRef = useRef(true);
  const isSavingRef = useRef(false);

  const [settings, setSettings] = useState<SiteSettings>(INITIAL_SITE_SETTINGS);
  const [source, setSource] = useState<SiteSettingsSource>('api');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    async function loadSettings() {
      try {
        const result = await fetchSiteSettingsWithMeta({ useCache: false });
        if (cancelled) return;
        setSettings(result.settings);
        setSource(result.source);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timerId = window.setTimeout(() => {
      setToast(null);
    }, TOAST_DURATION_MS);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [toast]);

  const persistPatch = useCallback(
    async (patch: SiteSettingsPatch, successMessage: string) => {
      if (isSavingRef.current) return;
      isSavingRef.current = true;
      const previous = settings;
      setSettings(applyOptimisticPatch(previous, patch));
      setIsSaving(true);

      try {
        const res = await updateSiteSettings(patch, auth);
        if (!mountedRef.current) return;

        if (res.ok) {
          setSettings(res.data);
          if (res.source) {
            setSource(res.source);
          }
          setToast({ kind: 'success', message: successMessage });
        } else {
          setSettings(previous);
          setToast({
            kind: 'error',
            message: res.message || DEFAULT_SAVE_ERROR,
          });
        }
      } catch {
        if (!mountedRef.current) return;
        setSettings(previous);
        setToast({ kind: 'error', message: DEFAULT_SAVE_ERROR });
      } finally {
        isSavingRef.current = false;
        if (mountedRef.current) {
          setIsSaving(false);
        }
      }
    },
    [auth, settings],
  );

  const handleSelectStandard = useCallback(() => {
    if (isSavingRef.current || settings.active_event === null) return;
    void persistPatch({ active_event: null }, 'Modo estándar activado');
  }, [persistPatch, settings.active_event]);

  const handleSelectEvent = useCallback(
    (event: SeasonalEventDefinition) => {
      if (isSavingRef.current || isEventAlreadySelected(settings, event)) return;
      const patch = buildSelectEventPatch(event, settings.event_surfaces);
      void persistPatch(
        patch,
        `Evento "${event.label}" activado en la tienda`,
      );
    },
    [persistPatch, settings],
  );

  const handleToggleSurface = useCallback(
    (surface: EventSurfaceKey) => {
      if (isSavingRef.current) return;
      const nextEnabled = !settings.event_surfaces[surface];
      const patch: SiteSettingsPatch = {
        event_surfaces: {
          ...settings.event_surfaces,
          [surface]: nextEnabled,
        },
      };
      void persistPatch(
        patch,
        `${SURFACE_LABELS[surface]} ${nextEnabled ? 'activado' : 'desactivado'}`,
      );
    },
    [persistPatch, settings.event_surfaces],
  );

  const activeEvent = getSeasonalEvent(settings.active_event);
  const activeEventSurfaces = activeEvent
    ? getAvailableSurfaces(activeEvent)
    : [];

  return (
    <div className="page devtools-page">
      <header className="page-header">
        <h1 className="page-title">Herramientas de Desarrollo 🛠️</h1>
        <p className="page-subtitle">Solo disponible para el tech lead</p>
      </header>

      <section className="card devtools-card devtools-events-card">
        <div className="devtools-events-header">
          <div className="devtools-events-heading-group">
            <h2 className="section-title">Eventos de Temporada ✨</h2>
            <p className="devtools-events-subtitle">
              Activa o desactiva el tema estacional visible para los clientes.
            </p>
          </div>
          <Link to={ROUTES.home} className="btn btn-outline devtools-store-link">
            Ver tienda →
          </Link>
        </div>

        {!isLoading && source === 'local-fallback' && (
          <div className="devtools-fallback-banner">
            <span className="devtools-fallback-dot" aria-hidden="true" />
            <span>{LOCAL_FALLBACK_NOTICE}</span>
          </div>
        )}

        {!isLoading && source === 'default' && (
          <div className="devtools-fallback-banner">
            <span className="devtools-fallback-dot" aria-hidden="true" />
            <span>{DEFAULT_FALLBACK_NOTICE}</span>
          </div>
        )}

        {isLoading ? (
          <div className="devtools-events-loading" aria-busy="true">
            <div className="skeleton devtools-event-skeleton" />
            <div className="skeleton devtools-event-skeleton" />
          </div>
        ) : (
          <>
            <div className="devtools-events-grid animate-fadeIn">
              <SeasonalEventOptionCard
                badge="🌸"
                title="Estándar (Sin evento)"
                description={STANDARD_EVENT_DESCRIPTION}
                isActive={settings.active_event === null}
                disabled={isSaving}
                surfaces={[]}
                onSelect={handleSelectStandard}
              />

              {SEASONAL_EVENT_LIST.map((event) => (
                <SeasonalEventOptionCard
                  key={event.id}
                  badge={event.badge}
                  title={event.label}
                  description={event.description}
                  isActive={settings.active_event === event.id}
                  disabled={isSaving}
                  surfaces={getAvailableSurfaces(event)}
                  onSelect={() => handleSelectEvent(event)}
                />
              ))}
            </div>

            {activeEvent && activeEventSurfaces.length > 1 && (
              <EventSurfaceToggles
                eventLabel={activeEvent.label}
                surfaces={activeEventSurfaces}
                eventSurfaces={settings.event_surfaces}
                disabled={isSaving}
                onToggle={handleToggleSurface}
              />
            )}
          </>
        )}
      </section>

      <section className="card devtools-card">
        <h2 className="section-title">Estado de la App</h2>
        <dl className="devtools-list">
          <div className="devtools-row">
            <dt>Entorno</dt>
            <dd>{import.meta.env.MODE}</dd>
          </div>
          <div className="devtools-row">
            <dt>Base URL API</dt>
            <dd>{import.meta.env.VITE_API_URL || '/api'}</dd>
          </div>
          <div className="devtools-row">
            <dt>Clerk configurado</dt>
            <dd>{import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ? 'Sí' : 'No'}</dd>
          </div>
        </dl>
      </section>

      <section className="card devtools-card">
        <h2 className="section-title">Herramientas</h2>
        <div className="devtools-grid">
          <button
            type="button"
            className="btn btn-outline devtools-btn"
            onClick={() => window.location.reload()}
          >
            Recargar app
          </button>
          <button
            type="button"
            className="btn btn-outline devtools-btn"
            onClick={() => console.clear()}
          >
            Limpiar consola
          </button>
        </div>
      </section>

      {toast && (
        <div
          className={`devtools-toast devtools-toast--${toast.kind}`}
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="devtools-toast-dot" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default DevToolsPage;
