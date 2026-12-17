"use client";
import {
  motion,
  animate,
  useDragControls,
  useMotionValue,
  useTransform,
} from "motion/react";
import { spring, useMovement } from "./movement";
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
  origin,
}: {
  origin?: string;
  title: string;
  lang: Locale;
  close: () => void;
  busy: boolean;
  error: string;
  children: ReactNode;
}) {
  const t = messages[lang],
    enabled = useMovement();
  const y = useMotionValue(0),
    controls = useDragControls();
  const shade = useTransform(y, [0, 300], [1, 0.1]);
  const small = enabled && matchMedia("(max-width:650px)").matches;
  const initial =
    enabled && !origin ? { opacity: 0, y: small ? 75 : 12 } : false;
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value && !busy) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay asChild>
          <motion.div
            className="veil"
            style={{ opacity: enabled ? shade : 1 }}
          />
        </Dialog.Overlay>
        <Dialog.Content
          asChild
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
          <motion.div
            className="sheet"
            layoutId={enabled ? origin : undefined}
            layoutRoot
            initial={initial}
            animate={{ opacity: 1, y: 0 }}
            transition={enabled ? spring : { duration: 0 }}
            drag={small && !busy ? "y" : false}
            dragListener={false}
            dragControls={controls}
            dragElastic={0}
            dragMomentum={false}
            dragConstraints={{ top: 0 }}
            style={{ y }}
            onDragEnd={(_, info) => {
              if (
                !busy &&
                small &&
                (info.offset.y > 100 ||
                  (info.offset.y > 22 && info.velocity.y > 550))
              ) {
                animate(y, window.innerHeight, {
                  ...spring,
                  duration: 0.2,
                  onComplete: close,
                });
              } else animate(y, 0, spring);
            }}
          >
            {small && (
              <div
                className="grip"
                aria-hidden
                onPointerDown={(e) => controls.start(e)}
              />
            )}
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
          </motion.div>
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
