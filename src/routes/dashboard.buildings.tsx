import { createFileRoute } from '@tanstack/react-router';
import { DarnaManagementDashboard } from '@/components/darna-management';

export const Route = createFileRoute('/dashboard/buildings')({ component: DarnaManagementDashboard });
