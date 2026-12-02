import { AccountTeam } from "@/components/account-team";
import { DeveloperSettings } from "@/components/developer-settings";
import { SettingsView } from "@/components/settings-view";
import { RANK, listInvites, listUsers, requireUser } from "@/lib/auth";
import { hasApiKey, listWebhooks } from "@/lib/queries";

export const metadata = { title: "Réglages" };

export default async function SettingsPage() {
  const me = await requireUser();
  const admin = RANK[me.role] >= RANK.ADMIN;
  const [users, invites, apiKey, webhooks] = await Promise.all([
    listUsers(),
    admin ? listInvites() : [],
    hasApiKey(),
    listWebhooks(),
  ]);
  return (
    <SettingsView top={<AccountTeam users={users} invites={invites} />}>
      {admin && <DeveloperSettings hasApiKey={apiKey} webhooks={webhooks} />}
    </SettingsView>
  );
}
