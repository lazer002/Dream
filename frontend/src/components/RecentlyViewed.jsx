// src/components/RecentlyViewed.jsx

import { useEffect,useRef  } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import { addRecentlyViewed } from "@/store/recentlyViewedSlice";
import ProductRail, { RailCard } from "@/components/pdp/Rail";

const MAX_ITEMS = 8;

export default function RecentlyViewed({
  currentProduct,
  type = "product",
}) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const scrollerRef = useRef(null);

const scrollProducts = (direction) => {
  if (!scrollerRef.current) return;

  scrollerRef.current.scrollBy({
    left: direction === "left" ? -400 : 400,
    behavior: "smooth",
  });
};
const smoothScroll = (direction) => {
  const el = scrollerRef.current;
  if (!el) return;

  const start = el.scrollLeft;
  const distance = direction === "left" ? -350 : 350;
  const duration = 650;

  let startTime = null;

  const easeInOut = (t) =>
    t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const animate = (time) => {
    if (!startTime) startTime = time;

    const progress = Math.min((time - startTime) / duration, 1);
    const eased = easeInOut(progress);

    el.scrollLeft = start + distance * eased;

    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  };

  requestAnimationFrame(animate);
};
  const items = useSelector(
    (state) => state.recentlyViewed.items
  );

  const isBundle = type === "bundle";

  useEffect(() => {
    if (
      !currentProduct?.publicId &&
      !currentProduct?._id
    ) {
      return;
    }

    dispatch(
      addRecentlyViewed({
        _id: currentProduct._id,
        publicId: currentProduct.publicId,
        title: currentProduct.title,
        price: currentProduct.price,
        oldPrice: currentProduct.oldPrice,
        discount: currentProduct.discount || 0,

        type: isBundle
          ? "bundle"
          : "product",

        images: isBundle
          ? Array.isArray(currentProduct.mainImages)
            ? currentProduct.mainImages
            : []
          : Array.isArray(currentProduct.images)
            ? currentProduct.images
            : [],

        mainImages: isBundle
          ? Array.isArray(currentProduct.mainImages)
            ? currentProduct.mainImages
            : []
          : [],

        onSale: currentProduct.onSale || false,

        isOutOfStock:
          currentProduct.isOutOfStock || false,

        isNewProduct:
          currentProduct.isNewProduct || false,

        isNewBundle:
          currentProduct.isNewBundle || false,
      })
    );
  }, [
    currentProduct,
    isBundle,
    dispatch,
  ]);

  const openItem = (item) => {
    if (!item?.publicId) return;

    navigate(
      item.type === "bundle"
        ? `/collections/${item.publicId}`
        : `/product/${item.publicId}`
    );

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  };


  if (!items.length) return null;

  return (
    <ProductRail
      eyebrow="Your journey"
      titleLines={["Recently", "viewed"]}
      scrollerRef={scrollerRef}
      onPrev={() => smoothScroll("left")}
      onNext={() => smoothScroll("right")}
      prevLabel="Scroll recently viewed left"
      nextLabel="Scroll recently viewed right"
    >
      {items.slice(0, MAX_ITEMS).map((item, index) => (
        <RailCard
          key={item.publicId || item._id}
          item={{ ...item, isOutOfStock: item.isOutOfStock }}
          isBundle={item.type === "bundle"}
          index={index}
          onOpen={openItem}
        />
      ))}
    </ProductRail>
  );
}
