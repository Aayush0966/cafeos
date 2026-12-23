import type { Metadata } from "next";
import { Notice } from "../../shell";

export const metadata: Metadata = {
  title: "Too many scans at once",
  robots: { index: false },
};

/** Where a scan ends up when far too many have come from one place. */
export default function Page() {
  return (
    <Notice title="Too many scans at once">
      <p className="lead">
        Wait a few minutes and scan the code on your table again, or order at the counter.
      </p>
    </Notice>
  );
}
