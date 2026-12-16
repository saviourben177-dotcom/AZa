"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/aza/app-shell";
import { PageHeader } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { prices as mockPrices } from "@/lib/aza-data";
import { minorToDisplay } from "@/lib/types";
import { cn } from "@/lib/utils";

type DbPrice = {
  id: string;
  product_name: string;
  category: string;
  unit: string | null;
  price_kobo: number;
  currency: string;
};

export default function PricesPage() {
  const [dbPrices, setDbPrices] = useState<DbPrice[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      try {
        const { data } = await supabase
          .from("prices")
          .select("*")
          .order("category")
          .order("product_name");

        setDbPrices(data ?? null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <AppShell>
        <PageHeader title="Market prices" sub="Updated weekly · Lagos averages" />
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      </AppShell>
    );
  }

  const hasDb = dbPrices && dbPrices.length > 0;

  return (
    <AppShell>
      <PageHeader title="Market prices" sub="Updated weekly · Lagos averages" />
      {hasDb ? (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card shadow-[var(--shadow-card)]">
          {dbPrices.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-4 p-4">
              <span>
                <span className="block font-bold">{p.product_name}</span>
                <span className="text-sm text-muted-foreground">
                  {p.category}
                  {p.unit ? ` · per ${p.unit}` : ""}
                </span>
              </span>
              <span className="tabular font-display font-extrabold text-foreground">
                {minorToDisplay(p.price_kobo, p.currency)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card shadow-[var(--shadow-card)]">
          {mockPrices.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 p-4">
              <span>
                <span className="block font-bold">{p.product}</span>
                <span className="text-sm text-muted-foreground">{p.category}</span>
              </span>
              <span className="tabular font-display font-extrabold">
                ₦{p.price.toLocaleString()}
              </span>
              <span
                className={cn(
                  "tabular w-14 text-right text-sm font-bold",
                  p.change > 0
                    ? "text-urgent"
                    : p.change < 0
                      ? "text-primary-strong"
                      : "text-muted-foreground",
                )}
              >
                {p.change > 0 ? "+" : ""}
                {p.change}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
