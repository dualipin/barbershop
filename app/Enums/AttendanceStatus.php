<?php

namespace App\Enums;

enum AttendanceStatus: string
{
    case Present = 'present';
    case Late = 'late';
    case Absent = 'absent';
    case ExcusedAbsence = 'excused_absence';

    public function label(): string
    {
        return match ($this) {
            self::Present => 'Presente',
            self::Late => 'Retardo',
            self::Absent => 'Falta',
            self::ExcusedAbsence => 'Ausencia justificada',
        };
    }
}
