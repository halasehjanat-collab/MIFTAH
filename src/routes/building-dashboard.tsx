import { createFileRoute } from "@tanstack/react-router";

import BuildingPortfolio from "@/features/building/BuildingPortfolio";
import "../features/building/building-dashboard.css";

export const Route = createFileRoute("/building-dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "مفتاح | إدارة العمارات والبيوت" },
      {
        name: "description",
        content: "لوحة موحّدة لاستعراض نماذج العمارات والبيوت ثلاثية الأبعاد.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@500;600;700&display=swap",
      },
    ],
  }),
  component: BuildingPortfolio,
});
