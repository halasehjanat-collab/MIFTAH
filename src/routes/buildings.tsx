import { createFileRoute } from '@tanstack/react-router';
import { BuildingsPage } from '@/components/darna-details';
export const Route = createFileRoute('/buildings')({ component: BuildingsPage });
