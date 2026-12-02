import { LogoLoader } from "@/components/ui";

/** Affiché pendant le chargement d'une page de l'app. */
export default function Loading() {
  return (
    <div className="grid min-h-[70dvh] place-items-center">
      <LogoLoader size={56} />
    </div>
  );
}
