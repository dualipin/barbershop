<?php

namespace App\Http\Controllers\Barber;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Services\CashRegisterService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BarberCashRegisterController extends Controller
{
    public function __construct(
        private readonly CashRegisterService $cashService,
    ) {}

    public function index(Request $request): Response
    {
        $this->assertCanOperateCashRegister($request);

        $openRegister = $this->cashService->getCurrentOpen();
        $summary = $this->cashService->buildSummary($openRegister);

        return Inertia::render('barber/cash-register', [
            'openRegister' => $openRegister ? [
                'id' => $openRegister->id,
                'opened_at' => $openRegister->opened_at->format('d/m/Y H:i'),
                'opening_balance' => (float) $openRegister->opening_balance,
            ] : null,
            'summary' => $summary,
        ]);
    }

    public function open(Request $request): RedirectResponse
    {
        $this->assertCanOperateCashRegister($request);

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
        $this->assertCanOperateCashRegister($request);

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

        return back()->with('success', 'Gasto registrado en caja.');
    }

    public function close(Request $request): RedirectResponse
    {
        $this->assertCanOperateCashRegister($request);

        $validated = $request->validate([
            'actual_cash_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $openRegister = $this->cashService->getCurrentOpen();
        if ($openRegister === null) {
            return back()->with('error', 'No hay una caja abierta actualmente.');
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

    private function assertCanOperateCashRegister(Request $request): Barber
    {
        $barber = $request->user()->barber()->firstOrFail();

        if (! $barber->can_operate_cash_register) {
            abort(403, 'No tienes permiso para operar la caja.');
        }

        return $barber;
    }
}
