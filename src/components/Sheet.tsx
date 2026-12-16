"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { messages, type Locale } from "@/i18n/locales";
export function Sheet({
  title,
  lang,
  close,
  busy,
  error,
  children,
}: {
  title: string;
  lang: Locale;
  close: () => void;
  busy: boolean;
  error: string;
  children: ReactNode;
}) {
  const t = messages[lang];
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value && !busy) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          className="sheet"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            const field = document.querySelector<HTMLElement>(
              ".sheet input,.sheet textarea,.sheet #cancel-child",
            );
            if (field) {
              e.preventDefault();
              field.focus();
            }
          }}
        >
          <Dialog.Title>{title}</Dialog.Title>
          {error === "failed" && <p role="alert">{t.failed}</p>}
          {children}
          <Dialog.Close
            className="dismiss"
            aria-label={t.me.close}
            disabled={busy}
          >
            <X size={18} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Notice({ text, reset }: { text: string; reset: () => void }) {
  useEffect(() => {
    const handle = setTimeout(reset, 3000);
    return () => clearTimeout(handle);
  }, [text, reset]);
  return (
    <p className="notice" role="status">
      {text}
    </p>
  );
}
