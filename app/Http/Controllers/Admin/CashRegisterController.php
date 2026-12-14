<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberStatus;
use App\Enums\CashRegisterStatus;
use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\CashRegister;
use App\Models\Order;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Services\CashRegisterService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CashRegisterController extends Controller
{
    public function __construct(
        private readonly CashRegisterService $cashService,
    ) {}

    public function index(Request $request): Response
    {
        $openRegister = $this->cashService->getCurrentOpen();
        $selectedRegisterId = $request->integer('register_id') ?: null;

        $activeRegister = $selectedRegisterId
            ? CashRegister::query()->with(['openedBy:id,name', 'closedBy:id,name'])->find($selectedRegisterId)
            : $openRegister;

        $summary = $this->cashService->buildSummary($activeRegister);

        $salesHistory = Sale::query()
            ->with(['client:id,name', 'barber.user:id,name', 'items', 'payments', 'discounts'])
            ->latest('id')
            ->limit(60)
            ->get()
            ->map(static fn (Sale $s): array => [
                'id' => $s->id,
                'receipt_number' => $s->receipt_number,
                'client_name' => $s->client?->name ?? 'Cliente de paso',
                'barber_name' => $s->barber?->user?->name ?? 'Mostrador',
                'status' => $s->status->value,
                'status_label' => $s->status->label(),
                'subtotal' => (float) $s->subtotal,
                'discount_total' => (float) $s->discount_total,
                'tip_amount' => (float) $s->tip_amount,
                'total' => (float) $s->total,
                'paid_at' => $s->paid_at?->format('d/m/Y H:i'),
                'created_at' => $s->created_at?->format('d/m/Y H:i'),
                'items' => $s->items->map(static fn ($i): array => [
                    'name' => $i->item_name,
                    'type' => $i->item_type->label(),
                    'quantity' => $i->quantity,
                    'unit_price' => (float) $i->unit_price,
                    'discount_amount' => (float) $i->discount_amount,
                    'line_total' => (float) $i->line_total,
                ])->values()->all(),
                'payments' => $s->payments->map(static fn ($p): array => [
                    'method' => $p->method->value,
                    'method_label' => $p->method->label(),
                    'amount' => (float) $p->amount,
                    'reference' => $p->reference,
                ])->values()->all(),
                'pending_discount_note' => $s->discounts->first()?->reason_label ?? $s->discounts->first()?->reason_type->label(),
                'discount_reason_note' => $s->discounts->first()?->reason_note,
            ])
            ->values();

        $pendingSales = $salesHistory
            ->filter(static fn (array $s): bool => in_array($s['status'], [SaleStatus::PendingPayment->value, SaleStatus::PendingDiscountApproval->value], true))
            ->values();

        $discountAudit = SaleDiscount::query()
            ->with(['sale.barber.user:id,name', 'sale.client:id,name', 'appliedBy:id,name', 'approvedBy:id,name'])
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(static fn (SaleDiscount $d): array => [
                'id' => $d->id,
                'receipt_number' => $d->sale?->receipt_number ?? '-',
                'barber_name' => $d->sale?->barber?->user?->name ?? 'Mostrador',
                'applied_by' => $d->appliedBy?->name ?? 'Usuario',
                'approved_by' => $d->approvedBy?->name,
                'client_name' => $d->sale?->client?->name ?? 'Cliente de paso',
                'original_amount' => (float) $d->original_amount,
                'discount_amount' => (float) $d->discount_amount,
                'reason_label' => $d->reason_type->label(),
                'reason_note' => $d->reason_note,
                'status' => $d->status->value,
                'status_label' => $d->status->label(),
                'created_at' => $d->created_at?->format('d/m/Y H:i'),
            ])
            ->values();

        $pastRegisters = CashRegister::query()
            ->where('status', CashRegisterStatus::Closed)
            ->with(['openedBy:id,name', 'closedBy:id,name'])
            ->latest('closed_at')
            ->limit(15)
            ->get()
            ->map(static fn (CashRegister $r): array => [
                'id' => $r->id,
                'opened_at' => $r->opened_at->format('d/m/Y H:i'),
                'closed_at' => $r->closed_at?->format('d/m/Y H:i'),
                'opening_balance' => (float) $r->opening_balance,
                'expected_cash_balance' => (float) $r->expected_cash_balance,
                'actual_cash_balance' => (float) $r->actual_cash_balance,
                'difference' => (float) $r->difference,
                'closed_by' => $r->closedBy?->name ?? '-',
            ])
            ->values();

        $barbers = Barber::query()
            ->where('status', BarberStatus::Active)
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user?->name ?? 'Barbero',
            ])
            ->values();

        $webOrders = Order::query()
            ->with(['client:id,name,phone', 'shippingZone:id,name,cost', 'items'])
            ->latest('id')
            ->limit(80)
            ->get()
            ->map(static fn (Order $o): array => [
                'id' => $o->id,
                'order_number' => $o->order_number,
                'client_name' => $o->client?->name ?? 'Cliente',
                'client_phone' => $o->client?->phone,
                'status' => $o->status->value,
                'status_label' => $o->status->label(),
                'delivery_type' => $o->delivery_type->value,
                'delivery_type_label' => $o->delivery_type->label(),
                'shipping_zone_name' => $o->shippingZone?->name,
                'shipping_address' => $o->shipping_address,
                'payment_option' => $o->payment_option->value,
                'payment_option_label' => $o->payment_option->label(),
                'payment_method' => $o->payment_method?->value,
                'transfer_receipt_path' => $o->transfer_receipt_path,
                'receipt_validated_at' => $o->receipt_validated_at?->format('d/m/Y H:i'),
                'subtotal' => (float) $o->subtotal,
                'shipping_cost' => (float) $o->shipping_cost,
                'total' => (float) $o->total,
                'expires_at' => $o->expires_at?->format('d/m/Y H:i'),
                'paid_at' => $o->paid_at?->format('d/m/Y H:i'),
                'delivered_at' => $o->delivered_at?->format('d/m/Y H:i'),
                'cancelled_at' => $o->cancelled_at?->format('d/m/Y H:i'),
                'cancellation_reason' => $o->cancellation_reason,
                'created_at' => $o->created_at?->format('d/m/Y H:i'),
                'items' => $o->items->map(static fn ($i): array => [
                    'product_name' => $i->product_name,
                    'quantity' => $i->quantity,
                    'unit_price' => (float) $i->unit_price,
                    'subtotal' => (float) $i->subtotal,
                ])->values()->all(),
            ])
            ->values();

        return Inertia::render('admin/sales-cash', [
            'initialTab' => (string) $request->query('tab', 'corte'),
            'openRegister' => $openRegister ? [
                'id' => $openRegister->id,
                'opened_at' => $openRegister->opened_at->format('d/m/Y H:i'),
                'opened_by' => $openRegister->openedBy?->name ?? 'Usuario',
                'opening_balance' => (float) $openRegister->opening_balance,
                'status' => $openRegister->status->value,
            ] : null,
            'viewingRegister' => $activeRegister ? [
                'id' => $activeRegister->id,
                'status' => $activeRegister->status->value,
                'opened_at' => $activeRegister->opened_at->format('d/m/Y H:i'),
                'closed_at' => $activeRegister->closed_at?->format('d/m/Y H:i'),
            ] : null,
            'summary' => $summary,
            'salesHistory' => $salesHistory,
            'pendingSales' => $pendingSales,
            'discountAudit' => $discountAudit,
            'pastRegisters' => $pastRegisters,
            'barbers' => $barbers,
            'webOrders' => $webOrders,
        ]);
    }

    public function open(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'opening_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $this->cashService->open(
                (float) $validated['opening_balance'],
                $request->user(),
                $validated['notes'] ?? null,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Caja abierta correctamente.');
    }

    public function storeExpense(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'category' => ['required', 'string', 'max:60'],
            'description' => ['required', 'string', 'max:250'],
        ]);

        try {
            $this->cashService->recordExpense(
                (float) $validated['amount'],
                PaymentMethod::from((string) $validated['payment_method']),
                $validated['category'],
                $validated['description'],
                $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Gasto operativo registrado en caja.');
    }

    public function storeTip(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'barber_id' => ['nullable', 'integer', 'exists:barbers,id'],
            'description' => ['required', 'string', 'max:250'],
        ]);

        $barber = ! empty($validated['barber_id'])
            ? Barber::query()->with('user')->findOrFail((int) $validated['barber_id'])
            : null;

        try {
            $this->cashService->recordTip(
                (float) $validated['amount'],
                PaymentMethod::from((string) $validated['payment_method']),
                $barber,
                $validated['description'],
                $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Propina registrada en caja.');
    }

    public function close(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'actual_cash_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $openRegister = $this->cashService->getCurrentOpen();
        if ($openRegister === null) {
            return back()->with('error', 'No hay ninguna caja abierta para cerrar.');
        }

        try {
            $this->cashService->close(
                $openRegister,
                (float) $validated['actual_cash_balance'],
                $request->user(),
                $validated['notes'] ?? null,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Corte y cierre de caja realizado.');
    }
}
