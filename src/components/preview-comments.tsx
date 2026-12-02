"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addPreviewComment } from "@/lib/actions";
import type { CommentDTO } from "@/lib/types";
import { Button, LocalTime } from "./ui";

const FIELD =
  "rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm outline-none transition placeholder:text-faint focus:border-faint";

export function PreviewComments({ token, comments }: { token: string; comments: CommentDTO[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [author, setAuthor] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await addPreviewComment(token, author, content);
    setBusy(false);
    if (!result.ok) return setMessage({ text: result.error, bad: true });
    setContent("");
    setMessage({ text: "Merci, ton commentaire est envoyé.", bad: false });
    startTransition(() => router.refresh());
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">
        Commentaires{comments.length > 0 ? ` (${comments.length})` : ""}
      </h2>

      {comments.length > 0 && (
        <ul className="flex flex-col gap-2">
          {comments.map((c) => (
            <li key={c.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
              <p className="flex items-baseline gap-2 text-sm font-semibold">
                {c.author}
                <LocalTime iso={c.createdAt} className="text-xs font-normal text-sub" />
              </p>
              <p className="whitespace-pre-wrap break-words pt-1 text-sm leading-relaxed">{c.content}</p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="flex flex-col gap-2">
        <input
          required
          value={author}
          maxLength={60}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="Ton nom"
          aria-label="Ton nom"
          className={FIELD}
        />
        <textarea
          required
          value={content}
          maxLength={2000}
          rows={3}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Un retour sur ce post ?"
          aria-label="Ton commentaire"
          className={`${FIELD} resize-none`}
        />
        <div className="flex items-center justify-between gap-3">
          <p role="status" className={message?.bad ? "text-sm text-bad" : "text-sm text-ok"}>
            {message?.text}
          </p>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Envoyer
          </Button>
        </div>
      </form>
    </section>
  );
}
