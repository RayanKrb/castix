import { Calendar } from "@/components/calendar";
import { listPosts } from "@/lib/queries";

export const metadata = { title: "Calendrier" };

export default async function CalendarPage() {
  return <Calendar posts={await listPosts()} />;
}
