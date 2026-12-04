import { createFileRoute } from '@tanstack/react-router';
import { PropertyDetails } from '@/components/darna-details';
export const Route = createFileRoute('/properties/$id')({ component: () => <PropertyDetails id={Route.useParams().id} /> });
