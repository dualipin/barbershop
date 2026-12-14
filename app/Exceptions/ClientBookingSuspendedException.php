<?php

namespace App\Exceptions;

use RuntimeException;

class ClientBookingSuspendedException extends RuntimeException
{
    /**
     * @param  array<string, mixed>  $suspensionSummary
     */
    public function __construct(
        public readonly array $suspensionSummary,
        string $message = 'Tus reservas en línea están pausadas temporalmente.',
    ) {
        parent::__construct($message);
    }
}
