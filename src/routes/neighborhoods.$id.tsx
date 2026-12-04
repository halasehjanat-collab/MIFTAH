import { createFileRoute } from '@tanstack/react-router';
import { NeighborhoodDetails } from '@/components/darna-details';
export const Route = createFileRoute('/neighborhoods/$id')({ component: () => <NeighborhoodDetails id={Route.useParams().id} /> });
