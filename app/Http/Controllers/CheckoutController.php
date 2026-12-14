<?php

namespace App\Http\Controllers;

use App\Enums\DeliveryType;
use App\Enums\OrderPaymentOption;
use App\Enums\ProductType;
use App\Models\Product;
use App\Models\ShippingZone;
use App\Services\OrderService;
use App\Services\SettingsService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly OrderService $orderService,
    ) {}

    public function show(Request $request): Response
    {
        $shippingMode = (string) $this->settings->get('store.shipping_mode', 'pickup_only');

        $products = Product::query()
            ->where('type', ProductType::Retail)
            ->where('is_active', true)
            ->get(['id', 'name', 'photo_path', 'price', 'stock', 'stock_reserved', 'unit'])
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'photo_path' => $p->photo_path,
                'price' => (float) $p->price,
                'available_stock' => $p->availableStock(),
                'unit' => $p->unit,
            ])
            ->values();

        $zones = ShippingZone::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'cost'])
            ->map(static fn (ShippingZone $z): array => [
                'id' => $z->id,
                'name' => $z->name,
                'cost' => (float) $z->cost,
            ])
            ->values();

        return Inertia::render('public/checkout', [
            'products' => $products,
            'storeConfig' => [
                'shipping_mode' => $shippingMode,
                'delivery_enabled' => $shippingMode !== 'pickup_only',
                'flat_shipping_rate' => (float) $this->settings->get('store.flat_shipping_rate', 0),
                'unpaid_order_expiry_hours' => (int) $this->settings->get('store.unpaid_order_expiry_hours', 48),
                'bank_clabe' => (string) $this->settings->get('store.bank_clabe', ''),
                'bank_qr_path' => (string) $this->settings->get('store.bank_qr_path', ''),
                'zones' => $zones,
            ],
            'businessAddress' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;
        if ($client === null) {
            return back()->with('error', 'Completa tu perfil antes de confirmar tu pedido.');
        }

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
            'delivery_type' => ['required', Rule::enum(DeliveryType::class)],
            'shipping_zone_id' => ['nullable', 'integer', 'exists:shipping_zones,id'],
            'shipping_address' => ['nullable', 'string', 'max:250'],
            'payment_option' => ['required', Rule::enum(OrderPaymentOption::class)],
            'transfer_receipt' => ['nullable', 'image', 'max:4096'],
        ]);

        try {
            $order = $this->orderService->createOrder(
                client: $client,
                payload: $validated,
                receipt: $request->file('transfer_receipt'),
                actor: $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return redirect()
            ->route('client.store', ['tab' => 'pedidos', 'nuevo' => $order->order_number])
            ->with('success', "Pedido {$order->order_number} confirmado. Tus productos quedaron apartados.");
    }
}
