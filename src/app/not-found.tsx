import Link from "next/link";
import { Notice, Shell } from "./(customer)/shell";

export default function NotFound() {
  return (
    <Shell>
      <title>This page isn’t here</title>
      <Notice title="This page isn’t here">
        <p className="lead">The link may be an old one.</p>
        <Link className="enter" href="/">
          Go to CafeOS
        </Link>
      </Notice>
    </Shell>
  );
}
