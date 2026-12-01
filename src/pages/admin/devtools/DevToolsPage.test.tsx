import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DevToolsPage from './DevToolsPage';
import {
  fetchSiteSettingsWithMeta,
  updateSiteSettings,
  type SiteSettingsResult,
} from '../../../api/settings';
import { useAdminAuth } from '../../../components/auth/useAdminAuth';
import { getAvailableSurfaces } from '../../../events/registry';
import type { SiteSettings } from '../../../types';

vi.mock('../../../api/settings', () => ({
  fetchSiteSettingsWithMeta: vi.fn(),
  updateSiteSettings: vi.fn(),
}));

vi.mock('../../../components/auth/useAdminAuth', () => ({
  useAdminAuth: vi.fn(),
}));

vi.mock('../../../events/registry', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../events/registry')>();
  return {
    ...actual,
    getAvailableSurfaces: vi.fn(actual.getAvailableSurfaces),
  };
});

const mockFetchSiteSettingsWithMeta = vi.mocked(fetchSiteSettingsWithMeta);
const mockUpdateSiteSettings = vi.mocked(updateSiteSettings);
const mockUseAdminAuth = vi.mocked(useAdminAuth);
const mockGetAvailableSurfaces = vi.mocked(getAvailableSurfaces);

const mockGetAdminToken = vi.fn<() => Promise<string | null>>();

const STANDARD_SETTINGS: SiteSettings = {
  active_event: null,
  event_surfaces: {
    notice: true,
    hero: false,
  },
};

const CHRISTMAS_SETTINGS: SiteSettings = {
  active_event: 'christmas',
  event_surfaces: {
    notice: true,
    hero: false,
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <DevToolsPage />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  const actualRegistry = await vi.importActual<typeof import('../../../events/registry')>(
    '../../../events/registry',
  );
  mockFetchSiteSettingsWithMeta.mockReset();
  mockUpdateSiteSettings.mockReset();
  mockUseAdminAuth.mockReset();
  mockGetAdminToken.mockReset();
  mockGetAvailableSurfaces.mockReset();
  mockGetAvailableSurfaces.mockImplementation(actualRegistry.getAvailableSurfaces);

  mockGetAdminToken.mockResolvedValue('tech-jwt-token');
  mockUseAdminAuth.mockReturnValue({
    configured: true,
    isLoaded: true,
    isSignedIn: true,
    role: 'tech',
    getAdminToken: mockGetAdminToken,
  });

  mockFetchSiteSettingsWithMeta.mockResolvedValue({
    settings: STANDARD_SETTINGS,
    source: 'api',
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DevToolsPage — Eventos de Temporada', () => {
  it('carga la configuración en vivo sin caché, muestra Estándar activo, lista Navidad con chip de superficie y enlace a la tienda', async () => {
    renderPage();

    const standardButton = await screen.findByRole('button', { name: /estándar/i });
    const christmasButton = screen.getByRole('button', { name: /navidad/i });

    expect(mockFetchSiteSettingsWithMeta).toHaveBeenCalledTimes(1);
    expect(mockFetchSiteSettingsWithMeta).toHaveBeenCalledWith({ useCache: false });

    expect(standardButton).toHaveAttribute('aria-pressed', 'true');
    expect(standardButton).toHaveTextContent('Activo');
    expect(standardButton).toHaveTextContent(
      'Tienda habitual con el aviso de Envíos nacionales.',
    );

    expect(christmasButton).toHaveAttribute('aria-pressed', 'false');
    expect(christmasButton).toHaveTextContent('Inactivo');
    expect(christmasButton).toHaveTextContent('Aviso en carrusel');
    expect(christmasButton).toHaveTextContent('Banner de bienvenida');

    const storeLink = screen.getByRole('link', { name: /ver tienda/i });
    expect(storeLink).toHaveAttribute('href', '/');

    // Mantiene las secciones existentes de DevToolsPage
    expect(screen.getByRole('heading', { name: 'Estado de la App' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Herramientas' })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('activa Navidad al hacer clic, deshabilita controles mientras guarda, marca Navidad activo y muestra confirmación', async () => {
    let resolveUpdate!: (
      value: Awaited<ReturnType<typeof updateSiteSettings>>,
    ) => void;
    mockUpdateSiteSettings.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        }),
    );

    const user = userEvent.setup();
    renderPage();

    const standardButton = await screen.findByRole('button', { name: /estándar/i });
    const christmasButton = screen.getByRole('button', { name: /navidad/i });

    await user.click(christmasButton);

    expect(mockUpdateSiteSettings).toHaveBeenCalledTimes(1);
    const [patch, auth] = mockUpdateSiteSettings.mock.calls[0];
    expect(patch).toEqual({
      active_event: 'christmas',
    });
    expect(await auth?.getToken?.()).toBe('tech-jwt-token');

    // Mientras la petición está pendiente, los controles están deshabilitados
    expect(christmasButton).toBeDisabled();
    expect(standardButton).toBeDisabled();
    expect(christmasButton).toHaveAttribute('aria-pressed', 'true');

    resolveUpdate({
      ok: true,
      data: CHRISTMAS_SETTINGS,
      source: 'api',
      status: 200,
    });

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent(/navidad/i);
    expect(christmasButton).not.toBeDisabled();
    expect(standardButton).not.toBeDisabled();
    expect(christmasButton).toHaveAttribute('aria-pressed', 'true');
    expect(standardButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('vuelve al modo Estándar enviando { active_event: null } y lo marca como activo', async () => {
    mockFetchSiteSettingsWithMeta.mockResolvedValue({
      settings: CHRISTMAS_SETTINGS,
      source: 'api',
    });
    mockUpdateSiteSettings.mockResolvedValue({
      ok: true,
      data: STANDARD_SETTINGS,
      source: 'api',
      status: 200,
    });

    const user = userEvent.setup();
    renderPage();

    const standardButton = await screen.findByRole('button', { name: /estándar/i });
    const christmasButton = screen.getByRole('button', { name: /navidad/i });
    expect(christmasButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(standardButton);

    expect(mockUpdateSiteSettings).toHaveBeenCalledTimes(1);
    const [patch, auth] = mockUpdateSiteSettings.mock.calls[0];
    expect(patch).toEqual({ active_event: null });
    expect(await auth?.getToken?.()).toBe('tech-jwt-token');

    await waitFor(() => {
      expect(standardButton).toHaveAttribute('aria-pressed', 'true');
      expect(christmasButton).toHaveAttribute('aria-pressed', 'false');
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/estándar/i);
  });

  it('revierte al evento anterior y muestra un role="alert" cuando updateSiteSettings falla', async () => {
    mockUpdateSiteSettings.mockResolvedValue({
      ok: false,
      message: 'Solo tech lead',
      status: 403,
    });

    const user = userEvent.setup();
    renderPage();

    const standardButton = await screen.findByRole('button', { name: /estándar/i });
    const christmasButton = screen.getByRole('button', { name: /navidad/i });

    await user.click(christmasButton);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Solo tech lead');

    expect(standardButton).toHaveAttribute('aria-pressed', 'true');
    expect(christmasButton).toHaveAttribute('aria-pressed', 'false');
    expect(standardButton).not.toBeDisabled();
    expect(christmasButton).not.toBeDisabled();
  });

  it('muestra el aviso de modo local cuando source === "local-fallback"', async () => {
    const localResult: SiteSettingsResult = {
      settings: STANDARD_SETTINGS,
      source: 'local-fallback',
    };
    mockFetchSiteSettingsWithMeta.mockResolvedValue(localResult);

    renderPage();

    expect(
      await screen.findByText(
        'Modo local: /api/settings aún no responde; los cambios se guardan solo en este navegador.',
      ),
    ).toBeInTheDocument();
  });

  it('muestra el aviso de valores predeterminados cuando source === "default"', async () => {
    const defaultResult: SiteSettingsResult = {
      settings: STANDARD_SETTINGS,
      source: 'default',
    };
    mockFetchSiteSettingsWithMeta.mockResolvedValue(defaultResult);

    renderPage();

    expect(
      await screen.findByText(
        'No se pudo cargar la configuración actual del servidor; mostrando valores predeterminados.',
      ),
    ).toBeInTheDocument();
  });

  it('renderiza interruptores de superficie cuando el evento activo tiene más de una superficie', async () => {
    mockGetAvailableSurfaces.mockReturnValue(['notice', 'hero']);
    mockFetchSiteSettingsWithMeta.mockResolvedValue({
      settings: CHRISTMAS_SETTINGS,
      source: 'api',
    });
    mockUpdateSiteSettings.mockResolvedValue({
      ok: true,
      data: {
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      },
      source: 'api',
      status: 200,
    });

    const user = userEvent.setup();
    renderPage();

    const noticeSwitch = await screen.findByRole('switch', {
      name: /aviso en carrusel/i,
    });
    const heroSwitch = screen.getByRole('switch', {
      name: /banner de bienvenida/i,
    });

    expect(noticeSwitch).toHaveAttribute('aria-checked', 'true');
    expect(heroSwitch).toHaveAttribute('aria-checked', 'false');

    await user.click(heroSwitch);

    expect(mockUpdateSiteSettings).toHaveBeenCalledTimes(1);
    expect(mockUpdateSiteSettings.mock.calls[0][0]).toEqual({
      event_surfaces: { notice: true, hero: true },
    });

    await waitFor(() => {
      expect(heroSwitch).toHaveAttribute('aria-checked', 'true');
    });
  });

  it('oculta automáticamente el toast de confirmación después de 4000ms', async () => {
    vi.useFakeTimers();
    mockUpdateSiteSettings.mockResolvedValue({
      ok: true,
      data: CHRISTMAS_SETTINGS,
      source: 'api',
      status: 200,
    });

    renderPage();

    await act(async () => {
      await Promise.resolve();
    });

    const christmasButton = screen.getByRole('button', { name: /navidad/i });
    await act(async () => {
      fireEvent.click(christmasButton);
      await Promise.resolve();
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Evento "Navidad" activado en la tienda',
    );

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
