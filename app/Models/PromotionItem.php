<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * @property int $id
 * @property int $promotion_id
 * @property string $promotable_type
 * @property int $promotable_id
 */
#[Fillable(['promotion_id', 'promotable_type', 'promotable_id'])]
class PromotionItem extends Model
{
    public $timestamps = false;

    /**
     * @return BelongsTo<Promotion, $this>
     */
    public function promotion(): BelongsTo
    {
        return $this->belongsTo(Promotion::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function promotable(): MorphTo
    {
        return $this->morphTo();
    }
}
