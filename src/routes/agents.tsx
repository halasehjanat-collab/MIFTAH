import { createFileRoute } from '@tanstack/react-router';
import { AgentsPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/agents')({ component: AgentsPage });
