import { Link } from 'react-router-dom';
import { usePageTitle } from '../utils/usePageTitle';

const NotFoundPage = () => {
  usePageTitle('Page not found');
  return (
    <div className="container page-pad not-found">
      <span className="not-found-code">404</span>
      <h1 className="page-heading">Page not found</h1>
      <p>The page you are looking for doesn’t exist. It may have been moved, or removed altogether.</p>
      <Link to="/" className="btn">
        Back to home
      </Link>
    </div>
  );
};

export default NotFoundPage;
