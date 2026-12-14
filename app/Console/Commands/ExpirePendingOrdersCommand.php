<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\OrderService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class ExpirePendingOrdersCommand extends Command
{
    protected $signature = 'orders:expire-pending';

    protected $description = 'Cancela pedidos web pendientes que superaron el plazo de pago/recolección y libera su inventario apartado.';

    public function handle(OrderService $orderService): int
    {
        $now = CarbonImmutable::now();

        $expiredOrders = Order::query()
            ->where('status', OrderStatus::Pending)
            ->whereNull('paid_at')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', $now)
            ->get();

        $count = 0;
        foreach ($expiredOrders as $order) {
            $orderService->cancelOrder(
                order: $order,
                actor: null,
                reason: 'Pedido cancelado automáticamente por vencimiento del plazo de pago/recolección.',
                isSystemExpiry: true,
            );
            $count++;
        }

        $this->info("Pedidos vencidos procesados: {$count}");

        return self::SUCCESS;
    }
}
