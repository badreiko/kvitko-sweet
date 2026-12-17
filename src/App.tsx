import { lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { BlogProvider } from "./context/BlogContext";
import { FulfillmentProvider } from './context/FulfillmentContext';
import { SiteThemeProvider } from "./context/SiteThemeContext";
import SmoothScroll from "./components/SmoothScroll";
import ErrorBoundary from "./components/ErrorBoundary";
import { StickyMobileCTA } from "./components/StickyMobileCTA";
import { MaintenanceGate } from "./components/MaintenanceGate";
import Home from "./pages/Home";
import ProtectedRoute from "./components/ProtectedRoute";

const Catalog = lazy(() => import("@/pages/Catalog"));
const BlogPage = lazy(() => import("./pages/Blog"));
const BlogDetail = lazy(() => import("./pages/BlogDetail"));
const Contact = lazy(() => import("./pages/Contact"));
const ErrorPage = lazy(() => import("./pages/ErrorPage"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Cart = lazy(() => import("./pages/Cart"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Delivery = lazy(() => import("./pages/Delivery"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Cookies = lazy(() => import("./pages/Cookies"));

// Тяжёлые публичные страницы — lazy.
const CustomBouquet = lazy(() => import("./pages/CustomBouquet"));
const Account = lazy(() => import("./pages/Account"));
const Checkout = lazy(() => import("./pages/Checkout"));

// Вся админка — отдельным чанком, не попадает в bundle публики.
const AdminIndex = lazy(() => import("./components/admin/AdminIndex"));
const Products = lazy(() => import("./components/admin/Products"));
const ProductForm = lazy(() => import("./components/admin/ProductForm"));
const Orders = lazy(() => import("./components/admin/Orders"));
const Users = lazy(() => import("./components/admin/Users"));
const Settings = lazy(() => import("./components/admin/Settings"));
const Reports = lazy(() => import("./components/admin/Reports"));
const SlugMigration = lazy(() => import("@/components/admin/SlugMigration"));
const Categories = lazy(() => import("./components/admin/Categories"));
const Flowers = lazy(() => import("./components/admin/Flowers"));
const Blog = lazy(() => import("./components/admin/Blog"));
const BlogPosts = lazy(() => import("./components/admin/BlogPosts"));
const BlogTags = lazy(() => import("./components/admin/BlogTags"));
const BlogComments = lazy(() => import("./components/admin/BlogComments"));
const BlogAnalytics = lazy(() => import("./components/admin/BlogAnalytics"));
const Testimonials = lazy(() => import("./components/admin/Testimonials"));
const DeliverySettings = lazy(() => import("./components/admin/DeliverySettings"));
const Stores = lazy(() => import("./components/admin/Stores"));

// Создаем клиент для React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 минут
      retry: 1,
    },
  },
});

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );
}

const router = (
  <BrowserRouter
    future={{
      v7_startTransition: true,
      v7_relativeSplatPath: true
    }}
  >
    <MaintenanceGate>
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/catalog/:category" element={<Catalog />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:id" element={<BlogDetail />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/custom-bouquet" element={<CustomBouquet />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/delivery" element={<Delivery />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/cookies" element={<Cookies />} />
        <Route path="/account" element={
          <ProtectedRoute>
            <Account />
          </ProtectedRoute>
        } />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/admin" element={<ProtectedRoute adminOnly><AdminIndex /></ProtectedRoute>} />
        <Route path="/admin/products" element={<ProtectedRoute adminOnly><Products /></ProtectedRoute>} />
        <Route path="/admin/products/new" element={<ProtectedRoute adminOnly><ProductForm /></ProtectedRoute>} />
        <Route path="/admin/products/edit/:id" element={<ProtectedRoute adminOnly><ProductForm /></ProtectedRoute>} />
        <Route path="/admin/categories" element={<ProtectedRoute adminOnly><Categories /></ProtectedRoute>} />
        <Route path="/admin/flowers" element={<ProtectedRoute adminOnly><Flowers /></ProtectedRoute>} />
        {/* Старый раздел писал в коллекцию bouquetFlowers, которую конструктор
            не читает. Единый источник для /custom-bouquet — /admin/flowers. */}
        <Route path="/admin/bouquet-flowers" element={<Navigate to="/admin/flowers" replace />} />
        <Route path="/admin/orders" element={<ProtectedRoute adminOnly><Orders /></ProtectedRoute>} />
        <Route path="/admin/users" element={<ProtectedRoute adminOnly><Users /></ProtectedRoute>} />
        <Route path="/admin/blog" element={<ProtectedRoute adminOnly><Blog /></ProtectedRoute>} />
        <Route path="/admin/blog/posts" element={<ProtectedRoute adminOnly><BlogPosts /></ProtectedRoute>} />
        <Route path="/admin/blog/tags" element={<ProtectedRoute adminOnly><BlogTags /></ProtectedRoute>} />
        <Route path="/admin/blog/comments" element={<ProtectedRoute adminOnly><BlogComments /></ProtectedRoute>} />
        <Route path="/admin/blog/analytics" element={<ProtectedRoute adminOnly><BlogAnalytics /></ProtectedRoute>} />
        <Route path="/admin/testimonials" element={<ProtectedRoute adminOnly><Testimonials /></ProtectedRoute>} />
        <Route path="/admin/delivery-settings" element={<ProtectedRoute adminOnly><DeliverySettings /></ProtectedRoute>} />
        <Route path="/admin/stores" element={<ProtectedRoute adminOnly><Stores /></ProtectedRoute>} />
        <Route path="/admin/settings" element={<ProtectedRoute adminOnly><Settings /></ProtectedRoute>} />
        <Route path="/admin/reports" element={<ProtectedRoute adminOnly><Reports /></ProtectedRoute>} />
        <Route path="/admin/migrate" element={<ProtectedRoute adminOnly><SlugMigration /></ProtectedRoute>} />
        <Route path="*" element={<ErrorPage />} />
      </Routes>
    </Suspense>
    {/* StickyMobileCTA использует useLocation → должен быть внутри
        BrowserRouter. Раньше стоял снаружи в App, что рушило рендер. */}
    <StickyMobileCTA />
    </MaintenanceGate>
  </BrowserRouter>
);

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
    <QueryClientProvider client={queryClient}>
      <SmoothScroll>
        <AuthProvider>
          <CartProvider>
            <SiteThemeProvider>
            <FulfillmentProvider>
            <BlogProvider>
              <ErrorBoundary>
                <Toaster position="top-right" />
                {router}
              </ErrorBoundary>
            </BlogProvider>
            </FulfillmentProvider>
            </SiteThemeProvider>
          </CartProvider>
        </AuthProvider>
      </SmoothScroll>
    </QueryClientProvider>
    </MotionConfig>
  );
}
