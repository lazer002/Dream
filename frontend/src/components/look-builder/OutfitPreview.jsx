import { Fragment } from "react";
import { Plus, X } from "lucide-react";

export default function OutfitPreview({
  products,
  setSelectedProducts,
  setSelectedSizes,
}) {
  if (!products.length) {
    return (
      <div className="ed-mono mt-6 h-24 border border-dashed border-[var(--ed-brown)] flex items-center justify-center text-[11px] ed-muted">
        Select products to build your look
      </div>
    );
  }

  const removeProduct = (productId) => {
    setSelectedProducts((prev) =>
      prev.filter((p) => p._id !== productId)
    );

    setSelectedSizes((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <p className="ed-eyebrow ed-muted">
          [ {products.length} SELECTED ]
        </p>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {products.slice(0, 6).map((product, i) => (
          <Fragment key={product._id}>
            {i > 0 && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white">
                <Plus className="h-3 w-3" />
              </span>
            )}

            <div className="relative shrink-0">
              <div
                className={`h-20 w-16 overflow-hidden bg-[var(--ed-tan)] ${
                  i % 2 ? "ed-cut-br" : "ed-cut-bl"
                }`}
              >
                <img
                  src={product.images?.[0]}
                  alt={product.title}
                  className="ed-tint h-full w-full object-cover"
                />
              </div>

              <button
                onClick={() =>
                  removeProduct(product._id)
                }
                aria-label={`Remove ${product.title}`}
                className="
                  absolute
                  top-1
                  right-1
                  w-5
                  h-5
                  bg-[var(--ed-orange)]
                  text-white
                  flex
                  items-center
                  justify-center
                  hover:bg-[var(--ed-brown)]
                  transition
                "
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </Fragment>
        ))}

        {products.length > 6 && (
          <div
            className="
              ed-mono
              w-16
              h-20
              border
              ed-hair
              flex
              items-center
              justify-center
              text-xs
              font-bold
              shrink-0
              bg-[var(--ed-cream)]
            "
          >
            +{products.length - 6}
          </div>
        )}
      </div>
    </div>
  );
}
