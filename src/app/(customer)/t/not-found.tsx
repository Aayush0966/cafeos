import { Stone } from "./[token]/parts";

export default function NotFound() {
  return (
    <div className="visit" data-screen="welcome">
      <div className="stage" aria-hidden="true">
        <Stone />
      </div>
      <main className="middle middle-notice">
        <h1>We can’t find this table</h1>
        <p className="lead">
          The code may be an old one. Scan the code on your table again, or ask
          someone at the counter.
        </p>
      </main>
    </div>
  );
}
