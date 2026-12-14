<?php

namespace App\Http\Controllers\Admin;

use App\Enums\InventoryMovementType;
use App\Enums\ProductType;
use App\Http\Controllers\Controller;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Services\InventoryService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function __construct(
        private readonly InventoryService $inventoryService,
    ) {}

    public function index(Request $request): Response
    {
        $products = Product::query()
            ->orderBy('type')
            ->orderBy('name')
            ->get()
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'type' => $p->type->value,
                'type_label' => $p->type->label(),
                'description' => $p->description,
                'photo_path' => $p->photo_path,
                'category' => $p->category,
                'price' => $p->price !== null ? (float) $p->price : null,
                'stock' => $p->stock,
                'stock_reserved' => $p->stock_reserved,
                'available_stock' => $p->availableStock(),
                'min_stock' => $p->min_stock,
                'unit' => $p->unit,
                'supplier_name' => $p->supplier_name,
                'is_active' => $p->is_active,
                'is_low_stock' => $p->is_active && $p->min_stock > 0 && $p->stock <= $p->min_stock,
            ])
            ->values();

        return Inertia::render('admin/inventory', [
            'initialTab' => (string) $request->query('tab', 'retail'),
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', Rule::enum(ProductType::class)],
            'description' => ['nullable', 'string', 'max:1000'],
            'category' => ['nullable', 'string', 'max:60'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'stock' => ['required', 'integer', 'min:0'],
            'min_stock' => ['required', 'integer', 'min:0'],
            'unit' => ['required', 'string', 'max:30'],
            'supplier_name' => ['nullable', 'string', 'max:120'],
            'photo' => ['nullable', 'image', 'max:2048'],
        ]);

        $this->inventoryService->create($validated, $request->file('photo'), $request->user());

        return back()->with('success', "Artículo \"{$validated['name']}\" registrado.");
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'category' => ['nullable', 'string', 'max:60'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'min_stock' => ['required', 'integer', 'min:0'],
            'unit' => ['required', 'string', 'max:30'],
            'supplier_name' => ['nullable', 'string', 'max:120'],
            'photo' => ['nullable', 'image', 'max:2048'],
        ]);

        $this->inventoryService->update($product, $validated, $request->file('photo'), $request->user());

        return back()->with('success', "Artículo \"{$product->name}\" actualizado.");
    }

    public function toggleActive(Request $request, Product $product): RedirectResponse
    {
        $updated = $this->inventoryService->toggleActive($product, $request->user());

        return back()->with('success', $updated->is_active ? 'Artículo activado.' : 'Artículo desactivado.');
    }

    public function storeMovement(Request $request, Product $product): RedirectResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in([
                InventoryMovementType::In->value,
                InventoryMovementType::Out->value,
                InventoryMovementType::Adjustment->value,
            ])],
            'quantity' => ['required', 'integer', 'min:0'],
            'detail' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->inventoryService->recordMovement(
                product: $product,
                type: InventoryMovementType::from((string) $validated['type']),
                quantity: (int) $validated['quantity'],
                detail: $validated['detail'] ?? null,
                actor: $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Movimiento de inventario registrado.');
    }

    public function movements(Product $product): JsonResponse
    {
        $movements = InventoryMovement::query()
            ->where('product_id', $product->id)
            ->with('user:id,name')
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(static fn (InventoryMovement $m): array => [
                'id' => $m->id,
                'type' => $m->type->value,
                'type_label' => $m->type->label(),
                'quantity' => $m->quantity,
                'stock_after' => $m->stock_after,
                'detail' => $m->detail,
                'user_name' => $m->user->name ?? 'Sistema',
                'created_at' => $m->created_at->format('d/m/Y H:i'),
            ])
            ->values();

        return response()->json(['movements' => $movements]);
    }
}
