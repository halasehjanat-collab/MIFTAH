import { createFileRoute } from '@tanstack/react-router';
import { FavoritesPage } from '@/components/darna-search';
export const Route = createFileRoute('/favorites')({ component: FavoritesPage });
