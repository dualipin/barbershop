<?php

namespace App\Http\Controllers\Admin;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\OrderService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
    ) {}

    public function markPaid(Request $request, Order $order): RedirectResponse
    {
        try {
            $this->orderService->markPaid($order, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pedido {$order->order_number} marcado como pagado.");
    }

    public function markInTransit(Request $request, Order $order): RedirectResponse
    {
        try {
            $this->orderService->markInTransit($order, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pedido {$order->order_number} marcado como En camino.");
    }

    public function markDelivered(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'payment_method' => ['nullable', Rule::enum(PaymentMethod::class)],
        ]);

        $method = isset($validated['payment_method'])
            ? PaymentMethod::from((string) $validated['payment_method'])
            : null;

        try {
            $this->orderService->markDelivered($order, $request->user(), $method);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pedido {$order->order_number} entregado y registrado en caja.");
    }

    public function cancel(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->orderService->cancelOrder(
                order: $order,
                actor: $request->user(),
                reason: $validated['reason'] ?? 'Cancelado por el administrador',
                isSystemExpiry: false,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pedido {$order->order_number} cancelado y stock apartado liberado.");
    }
}
