import { createFileRoute } from '@tanstack/react-router';
import { BuildingDetails } from '@/components/darna-details';
export const Route = createFileRoute('/buildings/$id')({ component: () => <BuildingDetails id={Route.useParams().id} /> });
