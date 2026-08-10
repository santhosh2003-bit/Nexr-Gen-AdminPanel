import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth, isAdmin } from '@/auth/AuthContext';
import { Layout } from '@/components/Layout';
import { Loading } from '@/components/ui';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { ProductFormPage } from '@/pages/ProductFormPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { CustomersPage } from '@/pages/CustomersPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { BrandsPage } from '@/pages/BrandsPage';
import { CouponsPage } from '@/pages/CouponsPage';
import { AdsPage } from '@/pages/AdsPage';
import { ProductRequestsPage } from '@/pages/ProductRequestsPage';
import { BusinessPage } from '@/pages/BusinessPage';
import { FeedbackPage } from '@/pages/FeedbackPage';

export default function App() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loading label="Starting…" />
      </div>
    );
  }

  // Not signed in, or signed in without admin rights → login screen.
  if (!user || !isAdmin(user)) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/new" element={<ProductFormPage />} />
        <Route path="products/:id/edit" element={<ProductFormPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="brands" element={<BrandsPage />} />
        <Route path="coupons" element={<CouponsPage />} />
        <Route path="ads" element={<AdsPage />} />
        <Route path="requests" element={<ProductRequestsPage />} />
        <Route path="business" element={<BusinessPage />} />
        <Route path="feedback" element={<FeedbackPage />} />
      </Route>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
