import { createFileRoute } from '@tanstack/react-router';
import { AgentPublicProfilePage } from '@/components/darna-public-profile';

function AgentPublicProfileRoute() {
  const { id } = Route.useParams();
  return <AgentPublicProfilePage id={id}/>;
}

export const Route = createFileRoute('/agents/$id')({ component: AgentPublicProfileRoute });
