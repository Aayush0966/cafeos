const LABELS = [
  "An empty cup",
  "A cup with espresso in it",
  "Milk being poured into the cup",
  "A finished cup with a heart on top",
  "A finished cup with a heart on top",
];

/** A cup from above that fills as the kitchen works. */
export function Cup({ stage }: { stage: number }) {
  return (
    <svg className="cup" viewBox="0 0 390 372" role="img" aria-label={LABELS[stage]} data-stage={stage}>
      <defs>
        <radialGradient id="saucer" cx=".36" cy=".3" r=".85">
          <stop offset="0" stopColor="#fbf3e4" />
          <stop offset=".6" stopColor="#e6d6bd" />
          <stop offset="1" stopColor="#a98d6d" />
        </radialGradient>
        <radialGradient id="well">
          <stop offset=".7" stopColor="#8d7355" stopOpacity=".75" />
          <stop offset="1" stopColor="#8d7355" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wall" x2="1" y2="1">
          <stop offset="0" stopColor="#a58a69" />
          <stop offset="1" stopColor="#f4e8d3" />
        </linearGradient>
        <linearGradient id="handle" x2="0" y2="1">
          <stop offset="0" stopColor="#fbf3e4" />
          <stop offset=".55" stopColor="#efe1ca" />
          <stop offset="1" stopColor="#b89c79" />
        </linearGradient>
        <radialGradient id="crema" cx=".45" cy=".42" r=".62">
          <stop offset="0" stopColor="#b9834f" />
          <stop offset=".72" stopColor="#96592f" />
          <stop offset="1" stopColor="#6a3a1c" />
        </radialGradient>
        <radialGradient id="shadow">
          <stop offset=".72" stopOpacity=".6" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fold" gradientUnits="userSpaceOnUse" x1="195" y1="150" x2="195" y2="240">
          <stop offset="0" stopColor="#a96f3e" stopOpacity=".8" />
          <stop offset=".55" stopColor="#b98350" stopOpacity=".5" />
          <stop offset="1" stopColor="#b98350" stopOpacity=".1" />
        </linearGradient>
      </defs>
      <circle cx="212" cy="214" r="184" fill="url(#shadow)" />
      <circle cx="195" cy="192" r="152" fill="url(#saucer)" />
      <circle cx="195" cy="192" r="146" fill="none" stroke="#fff9ee" strokeOpacity=".5" strokeWidth="1.5" />
      <circle cx="204" cy="203" r="126" fill="url(#well)" />
      <g transform="rotate(-42 195 192)">
        <path
          d="M286 186C304 192 318 194 338 193a13 13 0 0 1 0 22C318 215 304 214 286 220Z"
          fill="#6d5438"
          opacity=".35"
        />
        <path
          d="M286 172C300 180 316 182 338 181a11 11 0 0 1 0 22C316 202 300 204 286 212Z"
          fill="url(#handle)"
        />
      </g>
      <circle cx="195" cy="192" r="101" fill="#fbf3e4" />
      <circle cx="195" cy="192" r="94" fill="url(#wall)" />
      <circle cx="198" cy="196" r="66" fill="#fff8ea" opacity=".28" />
      <circle className="espresso" cx="195" cy="192" r="86" fill="#25100a" />
      <circle className="crema" cx="195" cy="192" r="86" fill="url(#crema)" />
      <g className="heart">
        <path
          d="M195 252C170 230 137 208 137 176C137 153 153 141 170 141C183 141 191 149 195 159C199 149 207 141 220 141C237 141 253 153 253 176C253 208 220 230 195 252Z"
          fill="#fbf1df"
        />
        <g fill="none" stroke="url(#fold)" strokeWidth="2.2" strokeLinecap="round">
          <path d="M195 240C174 220 147 202 147 177C147 160 159 151 170.5 151C182 151 191 159 195 171C199 159 208 151 219.5 151C231 151 243 160 243 177C243 202 216 220 195 240" />
          <path d="M195 228C178 211 156 197 156 177C156 165 163 160 171 160C182 160 190 169 195 183C200 169 208 160 219 160C227 160 234 165 234 177C234 197 212 211 195 228" />
          <path d="M195 216C182 202 165 192 165 178C165 171 168 168.5 172.5 168.5C182 168.5 190 179 195 195C200 179 208 168.5 217.5 168.5C222 168.5 225 171 225 178C225 192 208 202 195 216" />
        </g>
      </g>
    </svg>
  );
}
