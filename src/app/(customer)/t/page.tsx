import type { Metadata } from "next";
import { Notice } from "../shell";

export const metadata: Metadata = {
  title: "We can’t find this table",
  robots: { index: false },
};

/** Where a code that belongs to no table ends up. */
export default function Page() {
  return (
    <Notice title="We can’t find this table">
      <p className="lead">
        The code may be an old one. Scan the code on your table again, or ask someone at
        the counter.
      </p>
    </Notice>
  );
}
