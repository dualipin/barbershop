<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\OrderService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ClientOrderController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
    ) {}

    public function cancel(Request $request, Order $order): RedirectResponse
    {
        $client = $request->user()->client;
        if (! $client || $order->client_id !== $client->id) {
            abort(403);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->orderService->cancelOrder(
                order: $order,
                actor: $request->user(),
                reason: $validated['reason'] ?? 'Cancelado por el cliente',
                isSystemExpiry: false,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pedido {$order->order_number} cancelado.");
    }

    public function uploadReceipt(Request $request, Order $order): RedirectResponse
    {
        $client = $request->user()->client;
        if (! $client || $order->client_id !== $client->id) {
            abort(403);
        }

        $request->validate([
            'transfer_receipt' => ['required', 'image', 'max:4096'],
        ]);

        try {
            $this->orderService->uploadReceipt(
                order: $order,
                receipt: $request->file('transfer_receipt'),
                actor: $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Comprobante enviado. El administrador lo validará pronto.');
    }
}
