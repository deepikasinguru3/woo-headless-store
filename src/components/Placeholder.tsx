const TONES = ["bg-sky-100 text-sky-800", "bg-amber-100 text-amber-800", "bg-emerald-100 text-emerald-800", "bg-rose-100 text-rose-800", "bg-violet-100 text-violet-800"];

/** Shown when a product has no image yet. */
export function Placeholder({ name, large = false }: { name: string; large?: boolean }) {
  const tone = TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % TONES.length];
  return (
    <div className={`flex h-full w-full items-center justify-center ${tone}`}>
      <span className={`${large ? "text-7xl" : "text-3xl"} font-semibold opacity-70`}>
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    </div>
  );
}
