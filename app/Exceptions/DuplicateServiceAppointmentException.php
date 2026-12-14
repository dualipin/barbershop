<?php

namespace App\Exceptions;

use App\Models\Appointment;
use RuntimeException;

class DuplicateServiceAppointmentException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly Appointment $existingAppointment,
    ) {
        parent::__construct($message);
    }
}
