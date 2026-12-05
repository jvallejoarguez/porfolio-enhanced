import { Link } from 'react-router-dom';
import { Split } from '../components/Motion/Motion';
import Page from '../components/Page/Page';

export default function NotFoundPage() {
  return (
    <Page>
      <div className="wrap missing">
        <header className="case__head">
          <p className="eyebrow" data-reveal>
            404
          </p>
          <h1 className="display case__title" data-split>
            <Split>Page not found</Split>
          </h1>
          <p className="muted" data-reveal>
            There’s nothing at this address.
          </p>
        </header>
        <p data-reveal>
          <Link className="button" to="/" viewTransition>
            Go to the home page
          </Link>
        </p>
      </div>
    </Page>
  );
}
