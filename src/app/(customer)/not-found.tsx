import Link from "next/link";
import { Notice } from "./shell";

export default function NotFound() {
  return (
    <Notice title="This page isn’t here">
      <p className="lead">The link may be an old one.</p>
      <Link className="enter" href="/">
        Go to CafeOS
      </Link>
    </Notice>
  );
}
