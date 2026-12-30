export default function EmptyState() {
  return (
    <div className="ed-panel py-24 text-center">
      <h3 className="ed-display text-[clamp(28px,3vw,40px)]">
        No Products Found
      </h3>

      <p className="ed-mono ed-muted mt-3 text-[12px]">
        Try another category.
      </p>
    </div>
  );
}
