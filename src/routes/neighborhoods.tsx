import { createFileRoute } from '@tanstack/react-router';
import { NeighborhoodsPage } from '@/components/darna-details';
export const Route = createFileRoute('/neighborhoods')({ component: NeighborhoodsPage });
