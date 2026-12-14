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

      <svg className="trail" viewBox="0 0 1672 941" preserveAspectRatio="none">
        <defs>
          <linearGradient id="gold" x1="0" y1="1" x2="1" y2="0">
            <stop stopColor="#fff8e3" />
            <stop offset=".69" stopColor="#ffe4bb" />
            <stop offset="1" stopColor="#ffca97" stopOpacity="0" />
          </linearGradient>
          <path
            id="thread"
            pathLength="1"
            d="M969 637C983 533 1025 514 1116 501S1450 485 1549 423Q1680 344 1627 238"
          />
        </defs>
        <use
          className="trace"
          href="#thread"
          stroke="url(#gold)"
          strokeWidth="10"
          opacity=".24"
          style={{ filter: "blur(6px)" }}
        />
        <use
          className="trace"
          href="#thread"
          stroke="url(#gold)"
          strokeWidth="3.1"
        />
      </svg>
      <div className="order">
        <Image
          unoptimized
          src="/landing/cappuccino.webp"
          width={414}
          height={416}
          alt=""
        />
        <div>
          <small>Table 04</small>
          <b>
            Cappuccino <span>×1</span>
          </b>
        </div>
        <div className="state">Preparing</div>
      </div>
      <div className="order second">
        <svg className="food" viewBox="0 0 60 60">
          <g transform="rotate(-36 30 30)">
            <rect x="5" y="14" width="50" height="33" rx="9" fill="#b77335" />
            <rect x="7" y="15" width="46" height="29" rx="8" fill="#ffdf9d" />
            <path d="M13 31q4-16 18-10t15 15q-14 11-33-5" fill="#90a448" />
            <path
              d="M20 23l-2 9m9-10-4 14m12-11-5 14m11-10-4 10"
              stroke="#e0dd86"
              strokeWidth="3"
            />
            <circle cx="26" cy="28" r="4" fill="#b54928" />
          </g>
        </svg>
        <div>
          <small>Table 07</small>
          <b>
            Avocado Toast <span>×1</span>
          </b>
        </div>
        <div className="state">In Kitchen</div>
      </div>
      <div className="order third">
        <Image
          unoptimized
          alt=""
          src="/landing/latte.webp"
          width={414}
          height={416}
        />
        <div>
          <small>Table 02</small>
          <b>
            Iced Latte <span>×2</span>
          </b>
        </div>
        <div className="state">✓ Ready</div>
      </div>
    </div>
  );
}
