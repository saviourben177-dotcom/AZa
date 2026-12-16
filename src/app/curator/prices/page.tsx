"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { minorToDisplay, PRODUCT_CATEGORY_LABELS } from "@/lib/types";
import PriceForm from "@/components/curator/price-form";
import DeletePriceButton from "@/components/curator/delete-price-button";

export default function CuratorPricesPage() {
  const [prices, setPrices] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      try {
        const { data } = await supabase.from("prices").select("*").order("category").order("product_name");
        setPrices(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <p className="text-[13px] text-ink/50">Loading…</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-3 font-display text-[16px] font-bold text-ink">
        Add or update a price
      </h2>
      <PriceForm />

      <h2 className="mb-2.5 mt-6 font-display text-[16px] font-bold text-ink">
        Current prices
      </h2>
      <div className="space-y-2">
        {(prices ?? []).map((price) => (
          <div
            key={price.id}
            className="flex items-center justify-between rounded-card border border-line bg-surface px-3.5 py-2.5"
          >
            <div>
              <p className="text-[13.5px] font-semibold text-ink">
                {price.product_name}
              </p>
              <p className="text-[11px] text-ink/45">
                {PRODUCT_CATEGORY_LABELS[price.category as keyof typeof PRODUCT_CATEGORY_LABELS]}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <p className="tabular text-[14px] font-bold text-ink">
                {minorToDisplay(price.price_kobo, price.currency)}
              </p>
              <DeletePriceButton id={price.id} />
            </div>
          </div>
        ))}
        {(prices ?? []).length === 0 && (
          <p className="text-[13px] text-ink/50">No prices yet.</p>
        )}
      </div>
    </div>
  );
}
