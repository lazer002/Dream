import OutfitPreview from "./OutfitPreview";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function LookSummary({
  products,
  subtotal,
  discount,
  total,
  selectedSizes,
  setSelectedSizes,
  setSelectedProducts,
  onAddToCart,
}) {
  return (
    <aside className="sticky top-24 h-fit bg-[var(--ed-brown)] text-[var(--ed-cream)] p-7">

      <h2 className="ed-display text-[26px]">
        Your Look
      </h2>

      <OutfitPreview
  products={products}
  onRemove={(id) =>
    setSelectedProducts?.((prev) =>
      prev.filter(
        (item) => item._id !== id
      )
    )
  }
/>

      <div className="mt-8 space-y-5">

        {products.map((product,i) => (
      <div
  key={product._id}
  className="
    flex
    items-center
    gap-3
    border-b
    border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)]
    pb-3
  "
>
  <img
    src={product.images?.[0]}
    alt=""
    className="
      w-12
      h-12
      object-cover
    "
  />

  <div className="flex-1">
    <p className="ed-display text-[15px]">
      {product.title}
    </p>

    <p className="ed-mono text-[11px] opacity-70">
      Size: {selectedSizes[product._id]}
    </p>
  </div>

  <p className="ed-mono text-[13px] font-bold">
    ₹{product.price}
  </p>
</div>
        ))}
      </div>

      <div className="ed-mono mt-8 space-y-2 text-[12px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>₹{subtotal}</span>
        </div>

        <div className="flex justify-between text-[var(--ed-orange)]">
          <span>Bundle Saving</span>
          <span>
            -₹{discount.toFixed(0)}
          </span>
        </div>

        <div className="ed-display flex justify-between text-[28px]">
          <span>Total</span>
          <span>
            ₹{total.toFixed(0)}
          </span>
        </div>
      </div>

      <button
        disabled={!products.length}
        onClick={onAddToCart}
        className="ed-btn mt-8 w-full"
      >
        ADD LOOK TO CART
      </button>
    </aside>
  );
}
