import { ChannelsView } from "@/components/channels-view";
import { listConfigured } from "@/lib/apps";

export const metadata = { title: "Canaux" };

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const { connected, error } = await searchParams;
  return <ChannelsView configured={await listConfigured()} flash={{ connected, error }} />;
}
