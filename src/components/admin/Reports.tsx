import { FC, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getOrderStats, OrderStats } from "@/firebase/services/orderService";

const Reports: FC = () => {
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadStats = async () => {
    setLoading(true);
    setError(false);
    try {
      setStats(await getOrderStats());
    } catch (error) {
      console.error("Error loading reports:", error);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  // Функция для форматирования суммы
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' }).format(amount);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Отчёты</h2>
          <p className="text-muted-foreground">Выручка по доставленным заказам, по дате создания заказа</p>
        </div>

        {loading ? (
          <p role="status">Загрузка отчётов...</p>
        ) : error ? (
          <div role="alert" className="space-y-2">
            <p className="text-destructive">Не удалось загрузить отчёты</p>
            <Button variant="outline" onClick={loadStats}>Повторить</Button>
          </div>
        ) : stats && (
          <>
            {/* Основные показатели */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                ['Выручка сегодня', stats.todayRevenue],
                ['Выручка за неделю (с понедельника)', stats.weekRevenue],
                ['Выручка за месяц', stats.monthRevenue],
                ['Общая выручка', stats.totalRevenue]
              ].map(([label, value]) => (
                <Card key={label}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{label}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-2xl font-bold">{formatCurrency(Number(value))}</CardContent>
                </Card>
              ))}
            </div>
            <Card>
              <CardHeader><CardTitle>Заказы по статусу</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    ['Всего заказов', stats.totalOrders],
                    ['Ожидают', stats.pendingOrders],
                    ['В обработке', stats.processingOrders],
                    ['Готовы к выдаче', stats.readyOrders],
                    ['Отправлены', stats.shippedOrders],
                    ['Доставлены / выданы', stats.deliveredOrders],
                    ['Отменены', stats.cancelledOrders]
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt>{label}</dt><dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </>
        )}

        {['Динамика продаж', 'Топ продуктов', 'Анализ клиентов', 'Распределение по категориям'].map(title => (
          <Card key={title}>
            <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
            <CardContent><p className="text-muted-foreground">Připravujeme</p></CardContent>
          </Card>
        ))}
      </div>
    </AdminLayout>
  );
};

export default Reports;
