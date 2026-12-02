import { StatsView } from "@/components/stats-view";
import { listPosts } from "@/lib/queries";

export const metadata = { title: "Statistiques" };

export default async function StatsPage() {
  return <StatsView posts={await listPosts()} />;
}
