import { createFileRoute } from '@tanstack/react-router';
import { DashboardPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/dashboard')({ component: DashboardPage });
