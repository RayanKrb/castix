import { MediaView } from "@/components/media-view";
import { listMedia } from "@/lib/queries";

export const metadata = { title: "Médiathèque" };

export default async function MediaPage() {
  return <MediaView media={await listMedia()} />;
}
