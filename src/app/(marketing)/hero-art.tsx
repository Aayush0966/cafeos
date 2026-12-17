import Image from "next/image";

export default function HeroArt() {
  return (
    <div className="art" aria-hidden="true">
      <Image
        unoptimized
        className="machine"
        src="/landing/machine.webp"
        width={1672}
        height={941}
        preload
        alt=""
      />
      <svg
        className="stillCup"
        aria-hidden="true"
        viewBox="0 0 1672 941"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="ivory">
            <stop stopColor="#ffedd5" />
            <stop offset=".14" stopColor="#ffeccf" />
            <stop offset=".36" stopColor="#e8cba5" />
            <stop offset=".69" stopColor="#ad8862" />
            <stop offset=".89" stopColor="#d6b78e" />
            <stop offset="1" stopColor="#ffeacc" />
          </linearGradient>
          <linearGradient id="rim" x2="0" y2="1">
            <stop stopColor="#fff4db" />
            <stop offset=".14" stopColor="#fbe5ca" stopOpacity=".3" />
            <stop offset=".85" stopColor="#714e31" stopOpacity=".22" />
            <stop offset="1" stopColor="#38210b" stopOpacity=".6" />
          </linearGradient>
          <radialGradient id="base">
            <stop stopColor="#130c05" />
            <stop offset="1" stopColor="#100905" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pour">
            <stop stopColor="#110704" />
            <stop offset=".36" stopColor="#773716" />
            <stop offset=".68" stopColor="#290e05" />
            <stop offset="1" stopColor="#160804" />
          </linearGradient>
        </defs>
        <ellipse cx="918" cy="746" rx="293" ry="44" fill="url(#base)" />
        <ellipse
          cx="915"
          cy="729"
          rx="229"
          ry="32"
          fill="url(#ivory)"
          stroke="#ffe6c5"
          strokeWidth="3"
        />
        <ellipse cx="915" cy="739" rx="168" ry="22" fill="url(#base)" />
        <path
          d="M1031 612C1127 584 1122 684 1012 695"
          stroke="url(#ivory)"
          strokeWidth="23"
        />
        <path
          d="M786 588C784 659 815 690 841 725L847 745Q916 756 984 745L990 725C1016 690 1047 659 1044 588Z"
          id="bodycup"
          fill="url(#ivory)"
        />
        <use
          href="#bodycup"
          fill="url(#rim)"
          style={{ mixBlendMode: "multiply" }}
        />
        <ellipse cx="915" cy="588" rx="129" ry="14" fill="#fbe7c9" />
        <ellipse cx="915" cy="589" rx="121" ry="11" fill="#673117" />
        <ellipse cx="915" cy="592" rx="115" ry="8" fill="#120805" />
        <path
          d="M995 363 Q999 417 969 591L979 591Q1005 408 1033 363Z"
          fill="url(#pour)"
        />
      </svg>

      <div className="rail">
        <div className="rail-head">
          <span>Kitchen · Live</span>
          <span>Kiln Coffee House · 07:42</span>
        </div>
        <div className="ticket on">
          <b>04</b>
          <strong>Cappuccino ×1</strong>
          <span className="age">01:20</span>
          <small>Oat milk · Croissant</small>
          <span className="status">Preparing</span>
          <i />
        </div>
        <div className="ticket">
          <b>07</b>
          <strong>Avocado toast ×1</strong>
          <span className="age">00:12</span>
          <small>Kitchen</small>
          <span className="status">New</span>
        </div>
        <div className="ticket">
          <b>02</b>
          <strong>Iced latte ×2</strong>
          <span className="age">03:04</span>
          <small>Bar</small>
          <span className="status ready">Ready</span>
        </div>
      </div>
    </div>
  );
}
