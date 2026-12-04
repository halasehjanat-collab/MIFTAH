import { createFileRoute } from '@tanstack/react-router';
import { AgentDashboardPage } from '@/components/darna-accounts';

export const Route = createFileRoute('/agent-dashboard')({ component: AgentDashboardPage });
