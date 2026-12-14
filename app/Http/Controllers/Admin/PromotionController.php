<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductType;
use App\Enums\PromotionType;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Service;
use App\Services\PromotionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PromotionController extends Controller
{
    public function __construct(
        private readonly PromotionService $promotionService,
    ) {}

    public function index(): Response
    {
        $promotions = Promotion::query()
            ->with('items')
            ->latest('id')
            ->get()
            ->map(static fn (Promotion $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'description' => $p->description,
                'type' => $p->type->value,
                'type_label' => $p->type->label(),
                'value' => (float) $p->value,
                'coupon_code' => $p->coupon_code,
                'starts_at' => $p->starts_at->toDateString(),
                'ends_at' => $p->ends_at->toDateString(),
                'max_uses' => $p->max_uses,
                'uses_count' => $p->uses_count,
                'image_path' => $p->image_path,
                'applies_to_all' => $p->applies_to_all,
                'is_active' => $p->is_active,
                'service_ids' => $p->items->where('promotable_type', Service::class)->pluck('promotable_id')->values()->all(),
                'product_ids' => $p->items->where('promotable_type', Product::class)->pluck('promotable_id')->values()->all(),
            ])
            ->values();

        $services = Service::query()
            ->where('is_active', true)
            ->orderBy('display_order')
            ->get(['id', 'name']);

        $products = Product::query()
            ->where('type', ProductType::Retail)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('admin/promotions', [
            'promotions' => $promotions,
            'services' => $services,
            'products' => $products,
            'promotionTypes' => array_map(
                static fn (PromotionType $t): array => ['value' => $t->value, 'label' => $t->label()],
                PromotionType::cases(),
            ),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validatePayload($request);

        $this->promotionService->create($validated, $request->file('image'), $request->user());

        return back()->with('success', "Promoción \"{$validated['name']}\" creada.");
    }

    public function update(Request $request, Promotion $promotion): RedirectResponse
    {
        $validated = $this->validatePayload($request, $promotion->id);

        $this->promotionService->update($promotion, $validated, $request->file('image'), $request->user());

        return back()->with('success', "Promoción \"{$promotion->name}\" actualizada.");
    }

    public function toggleActive(Request $request, Promotion $promotion): RedirectResponse
    {
        $updated = $this->promotionService->toggleActive($promotion, $request->user());

        return back()->with('success', $updated->is_active ? 'Promoción activada.' : 'Promoción desactivada.');
    }

    public function destroy(Request $request, Promotion $promotion): RedirectResponse
    {
        $name = $promotion->name;
        $this->promotionService->delete($promotion, $request->user());

        return back()->with('success', "Promoción \"{$name}\" eliminada.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePayload(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'type' => ['required', Rule::enum(PromotionType::class)],
            'value' => ['required', 'numeric', 'min:0'],
            'coupon_code' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('promotions', 'coupon_code')->ignore($ignoreId),
            ],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'applies_to_all' => ['boolean'],
            'service_ids' => ['nullable', 'array'],
            'service_ids.*' => ['integer', 'exists:services,id'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
            'image' => ['nullable', 'image', 'max:2048'],
        ]);
    }
}
