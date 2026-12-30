export default function CategoryTabs({
  categories,
  activeCategory,
  setActiveCategory,
}) {
  return (
    <div className="sticky top-0 z-30 bg-[var(--ed-cream)] py-6">
      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {categories.map((category) => {
          const value =
            category._id === "all"
              ? "all"
              : category._id;

          return (
            <button
              key={value}
              onClick={() =>
                setActiveCategory(value)
              }
              className={`
                ed-mono
                px-6 py-3
                border
                text-[11px]
                font-bold
                uppercase
                whitespace-nowrap
                transition-colors
                duration-300

                ${
                  activeCategory === value
                    ? "bg-[var(--ed-orange)] text-white border-[var(--ed-orange)]"
                    : "ed-hair hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                }
              `}
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
