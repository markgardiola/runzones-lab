import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import ScrollToTop from './ScrollToTop';

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Skip to content</a>
      <ScrollToTop />
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* The placeholder is a full screen tall so the footer stays below the fold while a page loads. A short
            placeholder lets the footer sit mid-screen and then jump when the page arrives (a large layout shift). */}
        <Suspense fallback={<div role="status" className="container-page min-h-screen py-24 text-muted">Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
