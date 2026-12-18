import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import { BackToTop, Loader } from './components/Common';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderReceivedPage from './pages/OrderReceivedPage';
import MyAccountPage from './pages/MyAccountPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import ContentPage from './pages/ContentPage';
import NotFoundPage from './pages/NotFoundPage';

// The admin area is loaded only when an admin opens it.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminOrders })));
const AdminOrderDetail = lazy(() => import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminOrderDetail })));
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'));
const AdminProductEdit = lazy(() => import('./pages/admin/AdminProductEdit'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'));
const AdminPages = lazy(() => import('./pages/admin/AdminPages'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));

const POLICY_PAGES = ['privacy-policy', 'terms-conditions', 'shipping-policy', 'refund-and-cancellation-policy'];

/** Scroll to the top on every page change (but not on query-only changes such as sorting). */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const SiteLayout = () => (
  <>
    <a href="#main" className="skip-link">
      Skip to content
    </a>
    <Header />
    <main id="main" className="site-main">
      <Outlet />
    </main>
    <Footer />
    <BackToTop />
  </>
);

/** /privacy-policy, /terms-conditions, … → CMS page; anything else → 404. */
const PolicyOr404 = () => {
  const { slug = '' } = useParams();
  return POLICY_PAGES.includes(slug) ? <ContentPage slug={slug} /> : <NotFoundPage />;
};

const App = () => (
  <>
    <ScrollToTop />
    <Suspense fallback={<div className="page-pad"><Loader /></div>}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="shop-cakes" element={<ShopPage />} />
          <Route path="shop" element={<Navigate to="/shop-cakes" replace />} />
          <Route path="product-category/:slug" element={<ShopPage />} />
          <Route path="product/:slug" element={<ProductPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="checkout/order-received/:id" element={<OrderReceivedPage />} />
          <Route path="my-account/*" element={<MyAccountPage />} />
          <Route path="about-us" element={<AboutPage />} />
          <Route path="contact-us" element={<ContactPage />} />
          <Route path=":slug" element={<PolicyOr404 />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetail />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/new" element={<AdminProductEdit />} />
          <Route path="products/:id" element={<AdminProductEdit />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="pages" element={<AdminPages />} />
          <Route path="pages/:slug" element={<AdminPages />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </Suspense>
  </>
);

export default App;
