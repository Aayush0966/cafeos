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
      {/* Stills of the 3D cup and pour (cup.ts), shown until it is running. */}
      <div className="still">
        <Image
          unoptimized
          className="still-cup"
          src="/landing/cup.webp"
          width={1450}
          height={525}
          preload
          alt=""
        />
        <Image
          unoptimized
          className="still-pour"
          src="/landing/pour.webp"
          width={80}
          height={560}
          preload
          alt=""
        />
      </div>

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
