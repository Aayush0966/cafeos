"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Chapters from "./chapters";
import Panel, { LINKS } from "./panel";
import { CHAPTERS, MENU_PATH, ORDER, type Way } from "./sample";
import Sets from "./sets";
import Still from "./still";
import { mountTour } from "./tour";

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const tour = useRef<ReturnType<typeof mountTour> | null>(null);
  const [still, setStill] = useState<number | null>(0);
  const [panel, setPanel] = useState("");
  const [way, setWay] = useState<Way>("By plate");
  const [mine, setMine] = useState(["cappuccino", "almond-croissant"]);
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const controller = mountTour(root.current!, setStill);
    tour.current = controller;
    return () => {
      controller.dispose();
      tour.current = null;
    };
  }, []);

  function go(chapter: number) {
    setPanel("");
    tour.current?.go(chapter);
  }
  /** Tapping a plate always pays by plate, starting again from the one tapped. */
  function pay(id: string) {
    setWay("By plate");
    setMine(
      way !== "By plate"
        ? [id]
        : mine.includes(id)
          ? mine.filter((other) => other !== id)
          : [...mine, id],
    );
  }

  return (
    <div className="landing" ref={root}>
      <main className="track">
        <div className="view">
          <div className="dim" />
          <div className="tabletop" />
          <div className="fit">
            <div className="landing-stage">
              <Sets
                paid={way === "By plate" ? mine : ORDER.map(({ id }) => id)}
                pay={pay}
                hour={hour}
                pickHour={setHour}
              />
            </div>
          </div>
          <div className="world" aria-hidden="true" />
          <div className="fit">
            <div className="landing-stage">
              {still !== null && <Still chapter={still} />}
              <header className="bar" data-covered={!!panel}>
                <Logo go={go} />
                <nav aria-label="Main" className="wide-only">
                  {LINKS.map((name) => (
                    <button key={name} onClick={() => setPanel(name)}>
                      {name}
                    </button>
                  ))}
                </nav>
                <Link className="begin wide-only" href={MENU_PATH}>
                  See the menu
                </Link>
                <button
                  className="more tall-only"
                  onClick={() => setPanel("Menu")}
                >
                  Menu
                </button>
              </header>
              <Chapters
                go={go}
                play={() => tour.current?.play()}
                way={way}
                setWay={setWay}
                mine={mine}
                hour={hour}
              />
              <div
                className="dots wide-only"
                role="group"
                aria-label="Chapters"
              >
                {CHAPTERS.map((name, i) => (
                  <button key={name} aria-label={name} onClick={() => go(i)}>
                    <i />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
      <footer>
        <div className="edge" />
        <div className="end-links">
          <Logo go={go} />
          {["Product", "Solutions", "Resources"].map((name) => (
            <button key={name} onClick={() => setPanel(name)}>
              {name}
            </button>
          ))}
          <Link href="/demo">Try demo</Link>
          <Link href="/book">Book setup</Link>
          <Link href="/staff">Staff sign in</Link>
          <button onClick={() => go(0)}>Back to top</button>
          <p className="soft">
            Café and restaurant OS. The café and the figures on this page are
            examples.
          </p>
        </div>
      </footer>
      {panel && <Panel name={panel} open={setPanel} go={go} />}
    </div>
  );
}

function Logo({ go }: { go: (chapter: number) => void }) {
  return (
    <button
      className="logo"
      aria-label="CafeOS, back to the top"
      onClick={() => go(0)}
    >
      <svg viewBox="0 0 32 28" aria-hidden="true">
        <path d="M2 16q5 4 8-6t9-3q3 6 8 2M5 21q6 4 9-3t6 0q3 8 7-1l3-5" />
      </svg>
      CafeOS
    </button>
  );
}
