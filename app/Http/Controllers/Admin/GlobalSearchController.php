<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\Client;
use App\Models\Product;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GlobalSearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json([
                'clients' => [],
                'appointments' => [],
                'barbers' => [],
                'services' => [],
                'products' => [],
            ]);
        }

        $like = '%'.mb_strtolower($q).'%';

        $clients = Client::query()
            ->whereNull('merged_into_client_id')
            ->where(function ($sq) use ($like, $q): void {
                $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(email, \'\')) LIKE ?', [$like])
                    ->orWhere('phone', 'LIKE', "%{$q}%");
            })
            ->orderBy('name')
            ->limit(5)
            ->get(['id', 'name', 'phone'])
            ->map(static fn (Client $c): array => [
                'id' => $c->id,
                'title' => $c->name,
                'subtitle' => $c->phone ?: 'Sin teléfono',
                'url' => "/admin/clientes/{$c->id}",
            ])
            ->values();

        $appointments = Appointment::query()
            ->with(['client:id,name', 'service:id,name', 'barber.user:id,name'])
            ->where(function ($sq) use ($like): void {
                $sq->whereRaw('LOWER(COALESCE(guest_name, \'\')) LIKE ?', [$like])
                    ->orWhereHas('client', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', [$like]))
                    ->orWhereHas('service', fn ($svq) => $svq->whereRaw('LOWER(name) LIKE ?', [$like]));
            })
            ->latest('starts_at')
            ->limit(5)
            ->get()
            ->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'title' => $a->attendeeDisplayForBarber(),
                'subtitle' => ($a->service->name ?? 'Servicio').' · '.$a->starts_at->format('d/m H:i'),
                'url' => '/admin/agenda?view=list&date='.$a->starts_at->toDateString().'&search='.urlencode($a->client->name ?? $a->guest_name ?? ''),
            ])
            ->values();

        $barbers = Barber::query()
            ->with('user:id,name')
            ->where(function ($sq) use ($like): void {
                $sq->whereRaw('LOWER(COALESCE(specialty, \'\')) LIKE ?', [$like])
                    ->orWhereHas('user', fn ($uq) => $uq->whereRaw('LOWER(name) LIKE ?', [$like]));
            })
            ->limit(5)
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'title' => $b->user->name ?? 'Barbero',
                'subtitle' => $b->specialty ?: $b->status->label(),
                'url' => '/admin/barberos',
            ])
            ->values();

        $services = Service::query()
            ->where(function ($sq) use ($like): void {
                $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(category, \'\')) LIKE ?', [$like]);
            })
            ->limit(5)
            ->get(['id', 'name', 'appointment_price'])
            ->map(static fn (Service $s): array => [
                'id' => $s->id,
                'title' => $s->name,
                'subtitle' => '$'.number_format((float) $s->appointment_price, 2),
                'url' => "/admin/servicios?service_id={$s->id}",
            ])
            ->values();

        $products = Product::query()
            ->where(function ($sq) use ($like): void {
                $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(category, \'\')) LIKE ?', [$like]);
            })
            ->limit(5)
            ->get(['id', 'name', 'stock', 'unit'])
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'title' => $p->name,
                'subtitle' => "Stock: {$p->stock} {$p->unit}",
                'url' => '/admin/inventario',
            ])
            ->values();

        return response()->json([
            'clients' => $clients,
            'appointments' => $appointments,
            'barbers' => $barbers,
            'services' => $services,
            'products' => $products,
        ]);
    }
}
