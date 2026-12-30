import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useGetRelatedProductsQuery } from "@/store/api";
import ProductRail, { RailCard, RailSkeleton } from "@/components/pdp/Rail";

export default function RelatedProducts({
  type = "product",
  publicId,
}) {
  const navigate = useNavigate();
  const scrollerRef = useRef(null);
  const animationRef = useRef(null);

  const isBundle = type === "bundle";

  const {
    data,
    isLoading: loading,
  } = useGetRelatedProductsQuery(
    {
      type,
      publicId,
    },
    {
      skip: !publicId,
    }
  );

  const items =
    data?.products ||
    data?.bundles ||
    data?.items ||
    [];

  const handleNavigate = (item) => {
    if (!item?.publicId) return;

    navigate(
      isBundle
        ? `/collections/${item.publicId}`
        : `/product/${item.publicId}`
    );

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  };

  const smoothScroll = (direction) => {
    const el = scrollerRef.current;

    if (!el) return;

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    const start = el.scrollLeft;
    const maxScroll = el.scrollWidth - el.clientWidth;

    const distance =
      direction === "left"
        ? -350
        : 350;

    const target = Math.max(
      0,
      Math.min(
        start + distance,
        maxScroll
      )
    );

    if (target === start) return;

    const duration = 650;

    let startTime = null;

    const easeInOut = (t) => {
      return t < 0.5
        ? 4 * t * t * t
        : 1 -
            Math.pow(-2 * t + 2, 3) /
              2;
    };

    const animate = (time) => {
      if (startTime === null) {
        startTime = time;
      }

      const progress = Math.min(
        (time - startTime) / duration,
        1
      );

      const eased = easeInOut(progress);

      el.scrollLeft =
        start +
        (target - start) * eased;

      if (progress < 1) {
        animationRef.current =
          requestAnimationFrame(animate);
      } else {
        animationRef.current = null;
      }
    };

    animationRef.current =
      requestAnimationFrame(animate);
  };

  if (loading) {
    return <RailSkeleton />;
  }

  if (!items.length) {
    return null;
  }

  return (
    <ProductRail
      eyebrow="You may also like"
      titleLines={["Related", isBundle ? "Bundles" : "Products"]}
      scrollerRef={scrollerRef}
      scrollerId="related-products-scroll"
      onPrev={() => smoothScroll("left")}
      onNext={() => smoothScroll("right")}
      prevLabel="Previous related products"
      nextLabel="Next related products"
      footerAction={
        <button
          type="button"
          onClick={() => navigate(isBundle ? "/collections" : "/products")}
          className="ed-btn-line mt-6 w-full md:hidden"
        >
          View all
        </button>
      }
    >
      {items.slice(0, 8).map((item, index) => (
        <RailCard
          key={item.publicId || item._id}
          item={item}
          isBundle={isBundle}
          index={index}
          onOpen={handleNavigate}
        />
      ))}
    </ProductRail>
  );
}
