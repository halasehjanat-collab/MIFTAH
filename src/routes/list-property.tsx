import { createFileRoute } from '@tanstack/react-router';
import { ListPropertyPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/list-property')({ component: ListPropertyPage });
