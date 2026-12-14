<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Services\SaleService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SaleController extends Controller
{
    public function __construct(
        private readonly SaleService $saleService,
    ) {}

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'appointment_id' => ['nullable', 'integer', 'exists:appointments,id'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'barber_id' => ['nullable', 'integer', 'exists:barbers,id'],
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
            'tip_amount' => ['nullable', 'numeric', 'min:0'],
            'leave_pending' => ['nullable', 'boolean'],
            'payments' => ['nullable', 'array'],
            'payments.*.method' => ['required_with:payments', 'string'],
            'payments.*.amount' => ['required_with:payments', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $sale = $this->saleService->createQuickCharge($validated, $request->user(), isAdmin: true);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Cobro {$sale->receipt_number} registrado ({$sale->status->label()}).");
    }

    public function undo(Request $request, Sale $sale): RedirectResponse
    {
        try {
            $this->saleService->undoSale($sale, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Cobro {$sale->receipt_number} revertido correctamente.");
    }

    public function cancel(Request $request, Sale $sale): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:250'],
        ]);

        try {
            $this->saleService->cancelSale($sale, $request->user(), $validated['reason']);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Ticket {$sale->receipt_number} cancelado.");
    }

    public function settle(Request $request, Sale $sale): RedirectResponse
    {
        $validated = $request->validate([
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.method' => ['required', 'string'],
            'payments.*.amount' => ['required', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $this->saleService->settlePendingSale($sale, $request->user(), $validated['payments']);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Cobro {$sale->receipt_number} liquidado.");
    }

    public function approveDiscount(Request $request, Sale $sale): RedirectResponse
    {
        $validated = $request->validate([
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.method' => ['required', 'string'],
            'payments.*.amount' => ['required', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $this->saleService->approveDiscountAndPay($sale, $request->user(), $validated['payments']);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Descuento autorizado y ticket {$sale->receipt_number} cobrado.");
    }

    public function rejectDiscount(Request $request, Sale $sale): RedirectResponse
    {
        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->saleService->rejectDiscount($sale, $request->user(), $validated['note'] ?? null);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Descuento rechazado en ticket {$sale->receipt_number}. Queda pendiente de cobro sin descuento.");
    }
}
