import { DeveloperSettings } from "@/components/developer-settings";
import { SettingsView } from "@/components/settings-view";
import { hasApiKey, listWebhooks } from "@/lib/queries";

export const metadata = { title: "Réglages" };

export default async function SettingsPage() {
  const [apiKey, webhooks] = await Promise.all([hasApiKey(), listWebhooks()]);
  return (
    <SettingsView>
      <DeveloperSettings hasApiKey={apiKey} webhooks={webhooks} />
    </SettingsView>
  );
}
