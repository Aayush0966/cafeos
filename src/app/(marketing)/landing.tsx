"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { initialOrder, type Order } from "./demo";
import Scenes from "./scenes";
import Panel from "./panel";
import { mountTour } from "./tour";

export default function Landing({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const tour = useRef<ReturnType<typeof mountTour> | null>(null);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState("");
  const [order, setOrder] = useState(initialOrder);
  const [stage, setStage] = useState({ status: 0, paid: false });
  useEffect(() => {
    const controller = mountTour(root.current!, (status, paid) =>
      setStage({ status, paid }),
    );
    tour.current = controller;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(false);
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      controller.dispose();
      tour.current = null;
    };
  }, []);
  useEffect(() => tour.current?.refresh(), [order]);
  function update(patch: Partial<Order>) {
    setOrder((previous) => ({ ...previous, ...patch }));
  }
  function open(name: string) {
    setMenu(false);
    setPanel(name);
  }
  function go(chapter: number) {
    open("");
    tour.current?.go(chapter);
  }
  return (
    <div className="cafe-landing" ref={root}>
      <svg
        width="0"
        height="0"
        style={{ position: "absolute", width: 0, height: 0 }}
        aria-hidden="true"
      >
        <defs>
          <symbol id="arrow" viewBox="0 0 24 24">
            <path d="M4 12h16m-6-6 6 6-6 6" />
          </symbol>
        </defs>
      </svg>
      <div id="track">
        <main className="hero">
          <header>
            <a
              className="logo"
              href="#"
              onClick={(event) => {
                event.preventDefault();
                go(0);
              }}
              aria-label="CafeOS home"
            >
              <svg viewBox="0 0 32 28">
                <path d="M2 16q5 4 8-6t9-3q3 6 8 2M5 21q6 4 9-3t6 0q3 8 7-1l3-5" />
              </svg>
              CafeOS
            </a>
            <nav id="links" className={menu ? "open" : ""}>
              <button onClick={() => open("Product")}>Product</button>
              <button onClick={() => open("Solutions")}>
                Solutions{" "}
                <svg viewBox="0 0 12 12">
                  <path d="m2 4 4 4 4-4" />
                </svg>
              </button>
              <button onClick={() => open("Pricing")}>Pricing</button>
              <button onClick={() => open("Customers")}>Customers</button>
              <button onClick={() => open("Resources")}>Resources</button>
            </nav>
            <button className="pill" onClick={() => open("Get Started")}>
              Get Started{" "}
              <svg>
                <use href="#arrow" />
              </svg>
            </button>
            <button
              className="mobile"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
              aria-controls="links"
            >
              <svg viewBox="0 0 24 24">
                <path d="M2 8h20M2 16h20" />
              </svg>
            </button>
          </header>
          {children}
          <section className="copy">
            <div className="label">Café &amp; Restaurant OS</div>
            <h1>
              <span>A smarter way</span>{" "}
              <span>
                to run your <em>café.</em>
              </span>
            </h1>
            <p>
              From table orders to the kitchen, payments to inventory —<br />{" "}
              CafeOS brings your entire café in sync.
            </p>
            <div className="actions">
              <button className="pill" onClick={() => go(1)}>
                Explore Demo{" "}
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
            </div>
          </section>
          <div className="features" aria-label="CafeOS features">
            <button onClick={() => go(1)}>
              <svg viewBox="0 0 24 24">
                <path d="M2 2h7v7H2zM15 2h7v7h-7zM2 15h7v7H2zM5 5h1v1H5zM18 5h1v1h-1zM5 18h1v1H5zM12 2v4m0 4v5h4v-3h5m-9 6v4h4v-4h3v3h3v-5M2 12h4m2 0h2" />
              </svg>
              QR Table Ordering
            </button>
            <button onClick={() => go(2)}>
              <svg viewBox="0 0 24 24">
                <path d="M5 14a4.6 4.6 0 1 1 3-8 4.4 4.4 0 0 1 8 0 4.6 4.6 0 1 1 3 8v7H5zM5 17h14" />
              </svg>
              Kitchen Display
            </button>
            <button onClick={() => go(3)}>
              <svg viewBox="0 0 24 24">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <path d="M2 9h20M6 16h4m5-1h3" />
              </svg>
              POS &amp; Payments
            </button>
            <button onClick={() => go(4)}>
              <svg viewBox="0 0 24 24">
                <path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5" />
              </svg>
              Inventory
            </button>
            <button onClick={() => go(5)}>
              <svg viewBox="0 0 24 24">
                <rect x="3" y="12" width="4" height="10" rx="1" />
                <rect x="10" y="3" width="4" height="19" rx="1" />
                <rect x="17" y="8" width="4" height="14" rx="1" />
              </svg>
              Analytics
            </button>
          </div>
          <Scenes
            order={order}
            update={update}
            go={go}
            open={open}
            stage={stage}
          />
        </main>
      </div>
      <section id="kiln" aria-labelledby="kiln-title" tabIndex={-1}>
        <div className="cafe-wrap">
          <figure>
            <Image
              unoptimized
              src="/landing/kiln.webp"
              alt="Morning light over the pastry counter, a barista making coffee and two guests by the window."
              width="1254"
              height="1254"
              loading="lazy"
            />
            <figcaption>
              <span>Kiln Coffee House</span>
              <span>Jhamsikhel, Nepal</span>
            </figcaption>
          </figure>
          <div className="cafe-intro">
            <div className="label">The demo café</div>
            <h2 id="kiln-title">
              Inside{" "}
              <em>
                Kiln
                <br /> Coffee House.
              </em>
            </h2>
            <p>
              At the window, two friends share an almond croissant. Behind the
              bar, someone’s steaming oat milk. See how the same order looks to
              three people in our fictional café.
            </p>
            <div className="cafe-links">
              <button onClick={() => go(1)}>
                <span>Guest</span>
                <b>Order at Table 04</b>
                <svg aria-hidden="true">
                  <use href="#arrow" />
                </svg>
              </button>
              <button onClick={() => go(2)}>
                <span>Barista</span>
                <b>Check the kitchen ticket</b>
                <svg aria-hidden="true">
                  <use href="#arrow" />
                </svg>
              </button>
              <button onClick={() => go(5)}>
                <span>Owner</span>
                <b>Review the day’s sales</b>
                <svg aria-hidden="true">
                  <use href="#arrow" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>
      <footer>
        <div>
          <strong>CafeOS</strong>
          <small>Café &amp; Restaurant OS　 /　 Product preview</small>
        </div>
        <button onClick={() => open("Product")}>Product</button>
        <button onClick={() => open("Solutions")}>Solutions</button>
        <button onClick={() => open("Resources")}>Resources</button>
        <button onClick={() => go(0)}>Back to top ↑</button>
      </footer>

      {panel && (
        <Panel
          name={panel}
          open={open}
          go={go}
          order={order}
          update={update}
          reset={() => {
            setOrder(initialOrder);
            go(0);
          }}
        />
      )}
    </div>
  );
}
