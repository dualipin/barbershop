<?php

namespace App\Enums;

enum ScheduleBlockType: string
{
    case AbsenceNotice = 'absence_notice';
    case Vacation = 'vacation';
    case ManualBlock = 'manual_block';
    case Holiday = 'holiday';
    case WalkInOnly = 'walk_in_only';

    public function label(): string
    {
        return match ($this) {
            self::AbsenceNotice => 'Aviso de ausencia',
            self::Vacation => 'Vacaciones',
            self::ManualBlock => 'Bloqueo manual',
            self::Holiday => 'Día festivo',
            self::WalkInOnly => 'Solo sin cita (fecha puntual)',
        };
    }
}
