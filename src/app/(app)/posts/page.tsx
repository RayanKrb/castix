import { PostsView } from "@/components/posts-view";
import { listPosts } from "@/lib/queries";

export const metadata = { title: "Publications" };

export default async function PostsPage() {
  return <PostsView posts={await listPosts()} />;
}
