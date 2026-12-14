<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Services\SaleService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class BarberSaleController extends Controller
{
    public function __construct(
        private readonly SaleService $saleService,
    ) {}

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'appointment_id' => ['nullable', 'integer', 'exists:appointments,id'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'client_id' => ['nullable', 'integer', 'exists:clients,id'],
            'new_client_name' => ['nullable', 'string', 'max:120'],
            'new_client_phone' => ['nullable', 'string', 'max:20'],
            'products' => ['nullable', 'array'],
            'products.*.product_id' => ['required_with:products', 'integer', 'exists:products,id'],
            'products.*.quantity' => ['required_with:products', 'integer', 'min:1'],
            'discount' => ['nullable', 'array'],
            'discount.type' => ['required_with:discount', 'in:percentage,fixed'],
            'discount.value' => ['required_with:discount', 'numeric', 'min:0'],
            'discount.reason_type' => ['required_with:discount', 'string'],
            'discount.reason_note' => ['nullable', 'string', 'max:250'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'tip_amount' => ['nullable', 'numeric', 'min:0'],
            'leave_pending' => ['nullable', 'boolean'],
            'payments' => ['nullable', 'array'],
            'payments.*.method' => ['required_with:payments', 'string'],
            'payments.*.amount' => ['required_with:payments', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $sale = $this->saleService->createQuickCharge($validated, $request->user(), isAdmin: false);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        $msg = match ($sale->status->value) {
            'pending_discount_approval' => "Cobro {$sale->receipt_number} enviado a autorización del administrador por superar el tope de descuento.",
            'pending_payment' => "Cobro {$sale->receipt_number} guardado como pendiente.",
            default => "Cobro {$sale->receipt_number} registrado (\${$sale->total}).",
        };

        return back()->with('success', $msg);
    }

    public function undo(Request $request, Sale $sale): RedirectResponse
    {
        try {
            $this->saleService->undoSale($sale, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Cobro {$sale->receipt_number} deshecho correctamente.");
    }
}
