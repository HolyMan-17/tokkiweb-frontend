import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import BrowseFilters from './BrowseFilters';

describe('BrowseFilters', () => {
  it('renderiza el selector de orden sin botones de filtro de stock', () => {
    render(
      <BrowseFilters
        sort="recent"
        onSortChange={vi.fn()}
      />,
    );

    const filters = document.querySelector('.category-filters');
    expect(filters).not.toBeNull();
    expect(filters?.querySelector('.filters-left')).toBeNull();
    expect(filters?.querySelectorAll('button.category-stock-pill')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'En stock ✓' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Todos' })).not.toBeInTheDocument();
    expect(filters?.querySelector('.category-result-count')).toBeNull();

    const select = screen.getByRole('combobox', { name: 'Ordenar productos' });
    expect(select).toHaveClass('sort-select');
    expect(filters?.querySelector('select.sort-select')).toBe(select);
  });

  it('renderiza resultCount dentro de .category-filters cuando se proporciona', () => {
    render(
      <BrowseFilters
        sort="recent"
        onSortChange={vi.fn()}
        resultCount="12 productos"
      />,
    );

    const filters = document.querySelector('.category-filters');
    const count = filters?.querySelector('p.category-result-count');
    expect(count).not.toBeNull();
    expect(count).toHaveTextContent('12 productos');
  });

  it('expone las opciones de orden con sus valores y etiquetas', () => {
    render(
      <BrowseFilters
        sort="recent"
        onSortChange={vi.fn()}
      />,
    );

    const options = screen.getAllByRole('option');
    expect(options.map(o => o.textContent)).toEqual([
      'Más recientes',
      'Más antiguos',
      'Precio: menor a mayor',
      'Precio: mayor a menor',
      'Nombre A–Z',
    ]);
    expect(options.map(o => (o as HTMLOptionElement).value)).toEqual([
      'recent',
      'oldest',
      'price-asc',
      'price-desc',
      'name',
    ]);
  });

  it('notifica el cambio de orden a la página', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();

    render(
      <BrowseFilters
        sort="recent"
        onSortChange={onSortChange}
      />,
    );

    const select = screen.getByRole('combobox', { name: 'Ordenar productos' });
    expect(select).toHaveValue('recent');

    await user.selectOptions(select, 'price-asc');
    expect(onSortChange).toHaveBeenCalledWith('price-asc');
  });
});
