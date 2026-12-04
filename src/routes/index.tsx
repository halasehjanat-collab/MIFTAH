import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '@/components/darna-home';
import { metadata } from '@/lib/darna-data';
export const Route = createFileRoute('/')({ head:()=>metadata('Your next home in Jerusalem','Discover homes and neighborhoods in Jerusalem with MIFTAH.'), component:HomePage });
