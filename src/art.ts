export function ocean(n: number) {
  const drops = Array.from({ length: 6 + Math.floor(Math.log2(n + 1)) }, (_, i) => {
    const x = 24 + ((i * 97) % 555),
      y = 40 + ((i * 113) % 425);
    return `<circle class="drop" style="animation-delay:-${i * 0.23}s" cx="${x}" cy="${y}" r="${3 + (i % 6)}" fill="var(--pop)"/>`;
  }).join("");
  return `<svg aria-hidden="true" class="ocean" viewBox="0 0 610 530" fill="none">
 <circle cx="313" cy="260" r="206" fill="var(--pop)"/>
 <g stroke="currentColor" stroke-width="2" transform="rotate(-24 305 272)">
 <ellipse cx="305" cy="272" rx="300" ry="121"/><ellipse cx="305" cy="272" rx="319" ry="140" stroke-dasharray="4 12"/></g>
 ${drops}
 <g class="whale">
 <path fill="#080d23" d="M110 413C149 357 171 267 269 188Q266 118 207 65C256 66 319 85 351 135C447 82 534 75 571 121C640 208 462 287 352 309C260 328 194 370 155 433Q171 489 126 522Q116 468 77 454Q27 455 4 430Q49 408 87 420Z"/>
 <path fill="#fffef5" d="M559 195C514 218 486 233 438 231C372 231 361 280 288 278Q307 304 333 306C264 322 193 360 143 427C217 358 272 335 357 315C466 290 542 252 559 195"/>
 <path fill="#fffef5" d="M404 186C413 151 465 137 489 149C481 174 435 195 404 186Z"/>
 <path fill="#080d23" d="M374 255C311 291 290 364 317 378C344 391 416 333 416 262Z"/>
 <path fill="var(--bg)" d="M283 192Q315 161 348 149Q308 179 304 211Z"/>
 <path stroke="#fffef5" stroke-linecap="round" stroke-width="4" d="M406 120Q488 88 532 110"/>
 <circle cx="507" cy="181" r="3.5" fill="#fffef5"/>
 </g>
 <path d="M86 379Q226 449 498 270" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
 <path fill="currentColor" d="M143 56Q141 95 108 98Q141 100 143 139Q146 100 178 98Q146 95 143 56M523 314Q521 365 481 367Q521 370 523 421Q526 370 565 367Q526 364 523 314"/>
 </svg>`;
}
