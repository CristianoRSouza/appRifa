"use client";

import { useState, useTransition } from "react";
import { cancelOrderAction } from "@/app/actions/player";
import { Alert } from "./ui";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="text-center">
      {error && <div className="mb-2"><Alert tone="bad">{error}</Alert></div>}
      <button
        className="text-sm text-muted underline hover:text-bad"
        disabled={pending}
        onClick={() => {
          if (!confirm("Cancelar a escolha e liberar as casas?")) return;
          start(async () => {
            const r = await cancelOrderAction(orderId);
            if (r?.error) setError(r.error);
          });
        }}
      >
        {pending ? "Cancelando…" : "Cancelar escolha"}
      </button>
    </div>
  );
}
