const SCOPES = [
  { value: "all", label: "Todas" },
  { value: "main", label: "Série" },
  { value: "episodic", label: "Temporadas e episódios" },
];

export default function ReviewScopeFilter({ value, onChange }) {
  return (
    <div role="group" aria-label="Filtrar reviews" className="mb-6 flex flex-wrap gap-2">
      {SCOPES.map((scope) => (
        <button
          key={scope.value}
          type="button"
          aria-pressed={value === scope.value}
          onClick={() => onChange(scope.value)}
          className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
            value === scope.value
              ? "border-violet-400/40 bg-violet-400/15 text-violet-100"
              : "border-white/[0.07] text-zinc-500 hover:text-white"
          }`}
        >
          {scope.label}
        </button>
      ))}
    </div>
  );
}
