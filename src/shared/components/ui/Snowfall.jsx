const FLAKES = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37) % 100,
  size: 2 + (index % 3),
  duration: 11 + (index % 7) * 2,
  delay: -((index * 5) % 23),
  drift: ((index % 5) - 2) * 18,
  opacity: 0.35 + (index % 4) * 0.12,
}));

export default function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          className="snowflake"
          style={{
            left: `${flake.left}%`,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            "--snow-drift": `${flake.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
