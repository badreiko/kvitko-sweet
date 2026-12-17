import { isHomePreview } from '@/lib/homePreview';
import { useSiteTheme } from '@/context/SiteThemeContext';
import '@/seasonPreview.css';
import { ReactNode, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Header from "./Header";
import Footer from "./Footer";
import CookieBanner from "./CookieBanner";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const location = useLocation();
  const { presentation } = useSiteTheme();

  // Только страницы магазина. Портал мобильного меню наследует цвета от html.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (presentation && presentation.style !== 'base') root.dataset.previewStyle = presentation.style;
    root.toggleAttribute('data-preview-optimized', !!presentation?.optimized);
    return () => {
      delete root.dataset.previewStyle;
      root.removeAttribute('data-preview-optimized');
    };
  }, [presentation]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex-1 overflow-x-clip"
        >
          {children}
        </motion.main>
      </AnimatePresence>
      <Footer />
      {!isHomePreview() && <CookieBanner />}
    </div>
  );
};

export default Layout;
