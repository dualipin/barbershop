<?php

namespace App\Services;

use App\Enums\PromotionType;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\PromotionItem;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class PromotionService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?UploadedFile $image, User $actor): Promotion
    {
        return DB::transaction(function () use ($data, $image, $actor): Promotion {
            $imagePath = $image ? '/storage/'.$image->store('promotions', 'public') : null;
            $couponCode = filled($data['coupon_code'] ?? null)
                ? mb_strtoupper(trim((string) $data['coupon_code']))
                : null;

            $promotion = Promotion::create([
                'name' => trim((string) $data['name']),
                'description' => filled($data['description'] ?? null) ? trim((string) $data['description']) : null,
                'type' => PromotionType::from((string) $data['type']),
                'value' => round((float) ($data['value'] ?? 0), 2),
                'coupon_code' => $couponCode,
                'starts_at' => (string) $data['starts_at'],
                'ends_at' => (string) $data['ends_at'],
                'max_uses' => filled($data['max_uses'] ?? null) ? (int) $data['max_uses'] : null,
                'uses_count' => 0,
                'image_path' => $imagePath,
                'applies_to_all' => (bool) ($data['applies_to_all'] ?? false),
                'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
            ]);

            $this->syncItems(
                $promotion,
                $data['service_ids'] ?? [],
                $data['product_ids'] ?? [],
            );

            $this->auditLog->record(
                action: 'promotion.created',
                description: "Promoción creada: {$promotion->name} ({$promotion->type->label()}).",
                auditable: $promotion,
                newValues: $promotion->only(['name', 'type', 'value', 'coupon_code', 'starts_at', 'ends_at', 'max_uses', 'applies_to_all', 'is_active']),
                actor: $actor,
            );

            return $promotion->fresh('items');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Promotion $promotion, array $data, ?UploadedFile $image, User $actor): Promotion
    {
        return DB::transaction(function () use ($promotion, $data, $image, $actor): Promotion {
            $oldValues = $promotion->only(['name', 'type', 'value', 'coupon_code', 'starts_at', 'ends_at', 'max_uses', 'applies_to_all', 'is_active']);
            $imagePath = $image ? '/storage/'.$image->store('promotions', 'public') : $promotion->image_path;
            $couponCode = filled($data['coupon_code'] ?? null)
                ? mb_strtoupper(trim((string) $data['coupon_code']))
                : null;

            $promotion->update([
                'name' => trim((string) $data['name']),
                'description' => filled($data['description'] ?? null) ? trim((string) $data['description']) : null,
                'type' => PromotionType::from((string) $data['type']),
                'value' => round((float) ($data['value'] ?? 0), 2),
                'coupon_code' => $couponCode,
                'starts_at' => (string) $data['starts_at'],
                'ends_at' => (string) $data['ends_at'],
                'max_uses' => filled($data['max_uses'] ?? null) ? (int) $data['max_uses'] : null,
                'image_path' => $imagePath,
                'applies_to_all' => (bool) ($data['applies_to_all'] ?? false),
            ]);

            $this->syncItems(
                $promotion,
                $data['service_ids'] ?? [],
                $data['product_ids'] ?? [],
            );

            $this->auditLog->record(
                action: 'promotion.updated',
                description: "Promoción actualizada: {$promotion->name}.",
                auditable: $promotion,
                oldValues: $oldValues,
                newValues: $promotion->only(['name', 'type', 'value', 'coupon_code', 'starts_at', 'ends_at', 'max_uses', 'applies_to_all', 'is_active']),
                actor: $actor,
            );

            return $promotion->fresh('items');
        });
    }

    public function toggleActive(Promotion $promotion, User $actor): Promotion
    {
        $old = $promotion->is_active;
        $promotion->forceFill(['is_active' => ! $old])->save();

        $this->auditLog->record(
            action: 'promotion.toggled',
            description: "Promoción {$promotion->name} ".($promotion->is_active ? 'activada' : 'desactivada').'.',
            auditable: $promotion,
            oldValues: ['is_active' => $old],
            newValues: ['is_active' => $promotion->is_active],
            actor: $actor,
        );

        return $promotion;
    }

    public function delete(Promotion $promotion, User $actor): void
    {
        $this->auditLog->record(
            action: 'promotion.deleted',
            description: "Promoción eliminada: {$promotion->name}.",
            auditable: $promotion,
            oldValues: $promotion->only(['name', 'type', 'value', 'coupon_code']),
            actor: $actor,
        );

        $promotion->delete();
    }

    /**
     * @param  array<int, array{service_id?: int|null, product_id?: int|null, quantity: int, unit_price: float}>  $lines
     * @return array{promotion: Promotion, discount_amount: float}
     */
    public function validateCoupon(string $code, array $lines, ?CarbonImmutable $now = null): array
    {
        $cleanCode = mb_strtoupper(trim($code));
        if ($cleanCode === '') {
            throw new DomainException('Ingresa un código de cupón.');
        }

        $today = ($now ?? CarbonImmutable::now())->toDateString();

        $promotion = Promotion::query()
            ->with('items')
            ->whereRaw('UPPER(coupon_code) = ?', [$cleanCode])
            ->first();

        if ($promotion === null || ! $promotion->is_active) {
            throw new DomainException('El código de cupón no existe o no está activo.');
        }

        if ($promotion->starts_at->toDateString() > $today || $promotion->ends_at->toDateString() < $today) {
            throw new DomainException('Este cupón está fuera de su fecha de vigencia.');
        }

        if ($promotion->max_uses !== null && $promotion->uses_count >= $promotion->max_uses) {
            throw new DomainException('Este cupón alcanzó su límite máximo de usos.');
        }

        $discountAmount = $this->calculateDiscountForLines($promotion, $lines);
        if ($discountAmount <= 0) {
            throw new DomainException('Este cupón no aplica a los servicios o productos seleccionados.');
        }

        return [
            'promotion' => $promotion,
            'discount_amount' => $discountAmount,
        ];
    }

    /**
     * @param  array<int, array{service_id?: int|null, product_id?: int|null, quantity: int, unit_price: float}>  $lines
     */
    public function calculateDiscountForLines(Promotion $promo, array $lines): float
    {
        $promo->loadMissing('items');

        $matchingLines = [];
        $applicableTotal = 0.0;

        foreach ($lines as $line) {
            $serviceId = isset($line['service_id']) ? (int) $line['service_id'] : null;
            $productId = isset($line['product_id']) ? (int) $line['product_id'] : null;
            $qty = max(1, (int) $line['quantity']);
            $unitPrice = max(0.0, (float) $line['unit_price']);

            if ($this->promotionAppliesTo($promo, $serviceId, $productId)) {
                $matchingLines[] = ['qty' => $qty, 'unit_price' => $unitPrice];
                $applicableTotal += round($unitPrice * $qty, 2);
            }
        }

        if ($applicableTotal <= 0 || count($matchingLines) === 0) {
            return 0.0;
        }

        $applicableTotal = round($applicableTotal, 2);

        return match ($promo->type) {
            PromotionType::Percentage => round($applicableTotal * (min(100.0, max(0.0, (float) $promo->value)) / 100), 2),
            PromotionType::FixedAmount => round(min($applicableTotal, max(0.0, (float) $promo->value)), 2),
            PromotionType::TwoForOne => $this->calculateTwoForOneDiscount($matchingLines),
            PromotionType::Bundle => $this->calculateBundleDiscount($promo, $lines, $applicableTotal),
        };
    }

    public function promotionAppliesTo(Promotion $promo, ?int $serviceId, ?int $productId): bool
    {
        if ($promo->applies_to_all) {
            return true;
        }

        if ($serviceId !== null && $promo->items->contains(
            static fn (PromotionItem $pi): bool => $pi->promotable_type === Service::class && (int) $pi->promotable_id === $serviceId
        )) {
            return true;
        }

        if ($productId !== null && $promo->items->contains(
            static fn (PromotionItem $pi): bool => $pi->promotable_type === Product::class && (int) $pi->promotable_id === $productId
        )) {
            return true;
        }

        return false;
    }

    /**
     * @param  array<int, array{qty: int, unit_price: float}>  $matchingLines
     */
    private function calculateTwoForOneDiscount(array $matchingLines): float
    {
        $unitPrices = [];
        foreach ($matchingLines as $line) {
            for ($i = 0; $i < $line['qty']; $i++) {
                $unitPrices[] = $line['unit_price'];
            }
        }

        if (count($unitPrices) < 2) {
            return 0.0;
        }

        sort($unitPrices);
        $freeItemsCount = intdiv(count($unitPrices), 2);
        $discount = 0.0;
        for ($i = 0; $i < $freeItemsCount; $i++) {
            $discount += $unitPrices[$i];
        }

        return round($discount, 2);
    }

    /**
     * @param  array<int, array{service_id?: int|null, product_id?: int|null, quantity: int, unit_price: float}>  $lines
     */
    private function calculateBundleDiscount(Promotion $promo, array $lines, float $applicableTotal): float
    {
        if (! $promo->applies_to_all && $promo->items->isNotEmpty()) {
            $presentServiceIds = array_filter(array_map(static fn ($l): ?int => isset($l['service_id']) ? (int) $l['service_id'] : null, $lines));
            $presentProductIds = array_filter(array_map(static fn ($l): ?int => isset($l['product_id']) ? (int) $l['product_id'] : null, $lines));

            foreach ($promo->items as $pi) {
                if ($pi->promotable_type === Service::class && ! in_array((int) $pi->promotable_id, $presentServiceIds, true)) {
                    return 0.0;
                }
                if ($pi->promotable_type === Product::class && ! in_array((int) $pi->promotable_id, $presentProductIds, true)) {
                    return 0.0;
                }
            }
        }

        return round(min($applicableTotal, max(0.0, (float) $promo->value)), 2);
    }

    /**
     * @param  array<int, int|string>  $serviceIds
     * @param  array<int, int|string>  $productIds
     */
    private function syncItems(Promotion $promotion, array $serviceIds, array $productIds): void
    {
        $promotion->items()->delete();

        if ($promotion->applies_to_all) {
            return;
        }

        foreach (array_unique(array_map('intval', $serviceIds)) as $serviceId) {
            if ($serviceId > 0) {
                $promotion->items()->create([
                    'promotable_type' => Service::class,
                    'promotable_id' => $serviceId,
                ]);
            }
        }

        foreach (array_unique(array_map('intval', $productIds)) as $productId) {
            if ($productId > 0) {
                $promotion->items()->create([
                    'promotable_type' => Product::class,
                    'promotable_id' => $productId,
                ]);
            }
        }
    }
}
