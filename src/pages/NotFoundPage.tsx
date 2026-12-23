import { Link } from 'react-router-dom';
import Page from '../components/Page/Page';

export default function NotFoundPage() {
  return (
    <Page>
      <section className="contact" data-stop="contact">
        <div className="card">
          <div className="text">
            <h1>Page not found</h1>
            <p className="links">
              <Link to="/">Go to the home page</Link>
            </p>
          </div>
        </div>
      </section>
    </Page>
  );
}
