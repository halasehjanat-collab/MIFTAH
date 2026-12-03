import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '@/components/darna-home';
import { metadata } from '@/lib/darna-data';
export const Route = createFileRoute('/')({ head:()=>metadata('بيتك القادم في القدس','اعثر على بيتك المناسب في القدس. اكتشف العقارات والأحياء مع دارنا.'), component:HomePage });
