import { createFileRoute } from '@tanstack/react-router';
import { SearchPage } from '@/components/darna-search';
import type { Filters } from '@/lib/darna-data';

export const Route = createFileRoute('/search')({
  validateSearch: (search: Record<string, unknown>): Partial<Filters> & { view?: string } => ({
    operation: typeof search['operation'] === 'string' ? search['operation'] : 'all',
    neighborhood: typeof search['neighborhood'] === 'string' ? search['neighborhood'] : 'all',
    type: typeof search['type'] === 'string' ? search['type'] : 'all',
    max: Number(search['max']) || 0,
    min: Number(search['min']) || 0,
    rooms: Number(search['rooms']) || 0,
    ...(typeof search['view'] === 'string' ? { view: search['view'] } : {}),
  }),
  component: SearchRoute,
});

function SearchRoute() {
  const search = Route.useSearch();
  return <SearchPage initial={search} />;
}
