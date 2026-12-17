import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag,
  Users,
  DollarSign,
  ArrowUpRight,
  Package,
  FileText,
  Clock,
  Check,
  Ban
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  getAllProducts,
  getAllPublishedPosts
} from "@/firebase/services";
import { getAllCategories } from "@/firebase/services/categoryService";
import { getAllOrders, Order } from "@/firebase/services/orderService";
import { getUserStats } from "@/firebase/services/userService";
import { computeOrderStats, computePopularProducts, type PopularProduct } from "@/lib/orderStats";
import { toast } from "sonner";

// Типы для статистики
interface StatsCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ElementType;
}

// Компонент карточки с статистикой
const StatsCard = ({ title, value, description, icon: Icon }: StatsCardProps) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
        <Icon className="h-5 w-5 text-primary" />
      </div>
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
      <p className="text-xs mt-1 text-muted-foreground">{description}</p>
    </CardContent>
  </Card>
);

// Форматирование даты
const formatDate = (date: Date | undefined) => {
  if (!date) return "-";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
};

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<{
    totalProducts: number;
    totalCategories: number;
    totalUsers: number;
    totalOrders: number;
    revenueToday: number;
    revenueWeek: number;
    revenueMonth: number;
    popularProducts: PopularProduct[];
    blogPosts: number;
  }>({
    totalProducts: 0,
    totalCategories: 0,
    totalUsers: 0,
    totalOrders: 0,
    revenueToday: 0,
    revenueWeek: 0,
    revenueMonth: 0,
    popularProducts: [],
    blogPosts: 0
  });

  // Загрузка данных
  useEffect(() => {
    console.log("Dashboard: mounting");
    const loadDashboardData = async () => {
      setLoading(true);
      try {
        console.log("Dashboard: loading data...");
        // Загружаем данные из Firebase
        const [products, categories, blogPosts] = await Promise.all([
          getAllProducts(),
          getAllCategories(),
          getAllPublishedPosts()
        ]);

        // Загружаем реальную статистику из Firebase
        let orderStats;
        let orders: Order[] = [];
        try {
          orders = await getAllOrders();
          orderStats = computeOrderStats(orders);
        } catch (e) {
          console.error('Error loading order stats:', e);
          orderStats = {
            totalOrders: 0,
            todayRevenue: 0,
            weekRevenue: 0,
            monthRevenue: 0
          };
        }

        let userStats;
        try {
          userStats = await getUserStats();
        } catch (e) {
          console.error('Error loading user stats:', e);
          userStats = {
            totalUsers: 0
          };
        }

        // Set recent orders (last 5)
        setRecentOrders(orders.slice(0, 5));

        setStats({
          totalProducts: products.length,
          totalCategories: categories.length,
          blogPosts: blogPosts.length,
          totalUsers: userStats.totalUsers || 0,
          totalOrders: orderStats?.totalOrders || 0,
          revenueToday: orderStats?.todayRevenue || 0,
          revenueWeek: orderStats?.weekRevenue || 0,
          revenueMonth: orderStats?.monthRevenue || 0,
          popularProducts: computePopularProducts(orders, products, categories)
        });
        console.log("Dashboard: data loaded successfully");
      } catch (error) {
        console.error("Error loading dashboard data:", error);
        toast.error("Не удалось загрузить данные для панели управления");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  // Цвета и иконки для разных статусов заказов
  const orderStatusConfig: Record<Order['status'], { label: string; color: string; icon: React.ElementType }> = {
    delivered: { label: "Доставлен", color: "bg-green-100 text-green-800", icon: Check },
    ready: { label: "Готов к выдаче", color: "bg-teal-100 text-teal-800", icon: Package },
    processing: { label: "Обработка", color: "bg-blue-100 text-blue-800", icon: Clock },
    pending: { label: "Ожидает", color: "bg-yellow-100 text-yellow-800", icon: Clock },
    shipped: { label: "Отправлен", color: "bg-purple-100 text-purple-800", icon: ShoppingBag },
    cancelled: { label: "Отменен", color: "bg-red-100 text-red-800", icon: Ban }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-[80vh]">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold mb-2">Панель управления</h1>
          <p className="text-muted-foreground">
            Добро пожаловать в административную панель Kvitko Sweet
          </p>
        </div>

        {/* Main Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Доход сегодня"
            value={`${stats.revenueToday} Kč`}
            description="за сегодня"
            icon={DollarSign}
          />
          <StatsCard
            title="Заказы"
            value={stats.totalOrders}
            description="всего заказов"
            icon={ShoppingBag}
          />
          <StatsCard
            title="Товары"
            value={stats.totalProducts}
            description="активных товаров"
            icon={Package}
          />
          <StatsCard
            title="Пользователи"
            value={stats.totalUsers}
            description="зарегистрированных"
            icon={Users}
          />
        </div>

        {/* Recent Orders and Popular Products */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Orders */}
          <Card>
            <CardHeader>
              <CardTitle>Последние заказы</CardTitle>
            </CardHeader>
            <CardContent>
              {recentOrders.length === 0 ? (
                <div className="text-center py-8">
                  <ShoppingBag className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                  <p className="text-muted-foreground">Заказов пока нет</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recentOrders.map((order) => {
                    const statusInfo = orderStatusConfig[order.status];
                    const StatusIcon = statusInfo?.icon || Clock;
                    const customerName = order.customerInfo
                      ? `${order.customerInfo.firstName} ${order.customerInfo.lastName}`
                      : 'Гость';

                    return (
                      <div key={order.id} className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${statusInfo?.color || "bg-gray-100"}`}
                            title={statusInfo?.label}
                          >
                            <StatusIcon className="h-4 w-4" aria-hidden="true" />
                            {statusInfo?.label && <span className="sr-only">{statusInfo.label}</span>}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{customerName}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(order.createdAt)}
                              {statusInfo?.label ? ` · ${statusInfo.label}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <p className="text-sm font-medium">{order.totalPrice} Kč</p>
                            <p className="text-xs text-muted-foreground">{order.id.slice(0, 8)}...</p>
                          </div>
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/admin/orders`}>
                              {/* Ссылка ведет к списку, так как детального роута /admin/orders/:id нет в App.tsx, или он открывается в диалоге */}
                              <ArrowUpRight className="h-4 w-4" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-6">
                <Button variant="outline" className="w-full" asChild>
                  <Link to="/admin/orders">Все заказы</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Popular Products */}
          <Card>
            <CardHeader>
              <CardTitle>Популярные товары</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats.popularProducts.length > 0 ? (
                  stats.popularProducts.map((product) => (
                    <div key={product.id} className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-medium truncate">{product.name}</p>
                          <p className="font-semibold shrink-0">{product.price} Kč</p>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {product.category ? `${product.category} · ` : ''}Продано: {product.soldQuantity} шт.
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Пока нет продаж</p>
                  </div>
                )}
              </div>

              <div className="mt-6">
                <Button variant="outline" className="w-full" asChild>
                  <Link to="/admin/products">Все товары</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Быстрые действия</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button asChild className="h-auto py-4 flex flex-col">
                <Link to="/admin/products/new">
                  <Package className="h-8 w-8 mb-2" />
                  <span>Добавить товар</span>
                </Link>
              </Button>
              <Button asChild variant="secondary" className="h-auto py-4 flex flex-col">
                <Link to="/admin/blog/posts?openNew=true">
                  <FileText className="h-8 w-8 mb-2" />
                  <span>Создать статью</span>
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-auto py-4 flex flex-col">
                <Link to="/admin/orders">
                  <ShoppingBag className="h-8 w-8 mb-2" />
                  <span>Управление заказами</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}