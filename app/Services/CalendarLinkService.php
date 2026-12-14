<?php

namespace App\Services;

use App\Models\Appointment;
use Carbon\CarbonImmutable;

class CalendarLinkService
{
    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    public function googleCalendarUrl(Appointment $appointment): string
    {
        $appointment->loadMissing(['service:id,name', 'barber.user:id,name']);

        $businessName = (string) $this->settings->get('business.name', 'Barbería Jadhi');
        $address = (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi');
        $tolerance = (int) $this->settings->get('booking.tolerance_minutes', 15);

        $startUtc = CarbonImmutable::instance($appointment->starts_at)->utc()->format('Ymd\THis\Z');
        $endUtc = CarbonImmutable::instance($appointment->ends_at)->utc()->format('Ymd\THis\Z');

        $serviceName = $appointment->service->name ?? 'Servicio';
        $barberName = $appointment->barber->user->name ?? 'Barbero';
        $title = "Cita: {$serviceName} — {$businessName}";

        $details = implode("\n", [
            "Barbero: {$barberName}",
            'Precio con cita: $'.number_format((float) $appointment->quoted_price, 2).' MXN',
            "Tolerancia de llegada: {$tolerance} minutos.",
            $appointment->guest_name ? "Para: {$appointment->guest_name}" : '',
        ]);

        return 'https://calendar.google.com/calendar/render?'.http_build_query([
            'action' => 'TEMPLATE',
            'text' => $title,
            'dates' => "{$startUtc}/{$endUtc}",
            'details' => trim($details),
            'location' => $address,
        ]);
    }

    public function generateIcs(Appointment $appointment): string
    {
        $appointment->loadMissing(['service:id,name', 'barber.user:id,name']);

        $businessName = (string) $this->settings->get('business.name', 'Barbería Jadhi');
        $address = (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi');
        $tolerance = (int) $this->settings->get('booking.tolerance_minutes', 15);

        $uid = "appointment-{$appointment->id}@barberia-jadhi.local";
        $dtStamp = CarbonImmutable::now('UTC')->format('Ymd\THis\Z');
        $dtStart = CarbonImmutable::instance($appointment->starts_at)->utc()->format('Ymd\THis\Z');
        $dtEnd = CarbonImmutable::instance($appointment->ends_at)->utc()->format('Ymd\THis\Z');

        $serviceName = $this->escapeIcs($appointment->service->name ?? 'Servicio');
        $barberName = $this->escapeIcs($appointment->barber->user->name ?? 'Barbero');
        $summary = $this->escapeIcs("Cita: {$serviceName} — {$businessName}");
        $description = $this->escapeIcs(
            "Barbero: {$barberName}. Precio: $".number_format((float) $appointment->quoted_price, 2)
            ." MXN. Tolerancia: {$tolerance} minutos."
        );
        $location = $this->escapeIcs($address);

        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Barberia Jadhi//Citas//ES',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            "UID:{$uid}",
            "DTSTAMP:{$dtStamp}",
            "DTSTART:{$dtStart}",
            "DTEND:{$dtEnd}",
            "SUMMARY:{$summary}",
            "DESCRIPTION:{$description}",
            "LOCATION:{$location}",
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        return implode("\r\n", $lines)."\r\n";
    }

    private function escapeIcs(string $value): string
    {
        return str_replace(
            ['\\', ';', ',', "\r\n", "\n", "\r"],
            ['\\\\', '\;', '\,', '\\n', '\\n', '\\n'],
            $value,
        );
    }
}
