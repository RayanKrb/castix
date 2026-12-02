import { AppProvider } from "@/components/app-context";
import { Sidebar } from "@/components/sidebar";
import { requireUser } from "@/lib/auth";
import { listChannels, listCustomers, listSets, listSignatures, listTags } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  const [channels, signatures, sets, tags, customers] = await Promise.all([
    listChannels(),
    listSignatures(),
    listSets(),
    listTags(),
    listCustomers(),
  ]);
  return (
    <AppProvider me={me} channels={channels} signatures={signatures} sets={sets} tags={tags} customers={customers}>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 pb-16 pt-5 md:px-8 md:pt-8">{children}</main>
      </div>
    </AppProvider>
  );
}
