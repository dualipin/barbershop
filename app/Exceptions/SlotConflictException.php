<?php

namespace App\Exceptions;

use RuntimeException;

class SlotConflictException extends RuntimeException
{
    /**
     * @param  array<int, array<string, mixed>>  $nearestSlots
     */
    public function __construct(
        string $message,
        public readonly array $nearestSlots,
        public readonly string $date,
        public readonly ?int $barberId = null,
    ) {
        parent::__construct($message);
    }
}
