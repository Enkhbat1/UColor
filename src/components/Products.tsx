"use client";
import { useEffect, useMemo, useState } from "react";
import { loadProducts } from "@/lib/account";
import { Product, recommend, VERDICT_LABEL } from "@/lib/match";
import type { SeasonId } from "@/lib/palettes";
import { colorName } from "@/lib/color";

const TABS: { id: Product["category"]; label: string }[] = [
  { id: "clothing", label: "Хувцас" },
  { id: "makeup", label: "Гоо сайхан" },
  { id: "accessory", label: "Дагалдах" },
];

/** Products whose color is within ΔE2000 ≤ 11 of the user's palette, closest first. */
export default function Products({ seasonId, onTry }: { seasonId: SeasonId; onTry: (hex: string) => void }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [tab, setTab] = useState<Product["category"]>("clothing");

  useEffect(() => { loadProducts().then(setProducts); }, []);
  const recs = useMemo(() => (products ? recommend(products, seasonId) : []), [products, seasonId]);
  const shown = recs.filter((r) => r.p.category === tab).slice(0, 8);
  const isSample = products?.every((p) => p.brand === "Жишээ");

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Танд тохирох бүтээгдэхүүн</h3>
          <p className="text-sm text-neutral-500">
            Таны палитртай өнгөний зөрүү (ΔE2000)-ээр шүүсэн{isSample && " · жишээ каталог"}
          </p>
        </div>
        <div role="tablist" className="flex rounded-full bg-neutral-100 p-1 text-sm">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 font-medium ${tab === t.id ? "bg-white shadow-sm" : "text-neutral-600"}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!products ? (
        <p className="mt-4 text-sm text-neutral-500">Ачаалж байна…</p>
      ) : shown.length === 0 ? (
        <p className="mt-4 text-sm text-neutral-500">Энэ ангилалд тохирох бүтээгдэхүүн одоогоор алга.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shown.map(({ p, m }) => (
            <li key={p.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200">
              <button onClick={() => onTry(p.hex)} className="block w-full text-left" aria-label={`${p.name} өнгийг зураг дээр турших`}>
                <div className="relative h-24" style={{ background: p.hex }}>
                  <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                    {VERDICT_LABEL[m.verdict]}
                  </span>
                </div>
                <div className="p-3">
                  <p className="text-xs text-neutral-500">{p.kind} · {p.brand}</p>
                  <p className="font-medium leading-tight">{p.name}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {colorName(p.hex)} · <span className="font-mono">{p.hex}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500">
                    <span className="inline-block h-3 w-3 rounded-full ring-1 ring-black/10" style={{ background: m.nearest }} />
                    ΔE {m.dGood.toFixed(1)}
                  </p>
                </div>
              </button>
              {p.url && (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="block border-t px-3 py-2 text-xs font-medium text-[var(--brand)]">
                  Дэлгүүрт үзэх →
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
