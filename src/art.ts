// A stack of sampled wave profiles, shared by the story and offline renderer.
export function waves(phase: number, count = 36) {
  return Array.from({ length: count }, (_, i) => {
    const z = i / (count - 1);
    return Array.from({ length: 101 }, (_, j) => {
      const x = j / 100;
      const swell = Math.exp(-((x - 0.6) ** 2) * 7);
      const y =
        0.51 +
        0.47 * z -
        swell * (0.36 + 0.2 * Math.sin(6 * x + phase + 3 * z)) +
        0.13 * Math.sin(x * 10 + phase - z * 3) +
        0.042 * Math.sin(x * 19 - z * 4 + phase);
      return [x, y] as const;
    });
  });
}
export function ocean(n: number) {
  const lines = waves(Math.log(n + 1));
  return `<svg aria-hidden="true" class="ocean" viewBox="0 0 600 500" fill="none">
 <defs><linearGradient id="sea" x2="1" y2=".3"><stop stop-color="#3488da"/><stop offset=".5" stop-color="#4be2ff"/><stop offset="1" stop-color="#8dffd4"/></linearGradient></defs>
 <g stroke="#40647a" stroke-width=".8" stroke-dasharray="2 7">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 100} 20v460M0 ${i * 70 + 40}h600"/>`).join("")}</g>
 <g stroke="url(#sea)" stroke-width="1.7">${lines.map((line, i) => `<path opacity="${1 - i * 0.015}" d="M${line.map(([x, y]) => `${x * 600},${(70 + y * 350).toFixed(2)}`).join(" ")}"/>`).join("")}</g>
 ${[8, 33, 60, 86].map((x, i) => `<circle class="drop" style="animation-delay:-${i}s" cx="${x * 6}" cy="${70 + lines[i * 7][x][1] * 350}" r="5" fill="#b8ffed"/>`).join("")}
 </svg>`;
}
