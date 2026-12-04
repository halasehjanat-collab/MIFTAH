import { createFileRoute } from '@tanstack/react-router';
import { ShortStaysPage } from '@/components/darna-stays';

export const Route = createFileRoute('/stays')({ component: ShortStaysPage });
