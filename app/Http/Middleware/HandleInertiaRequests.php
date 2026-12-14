<?php

namespace App\Http\Middleware;

use App\Services\SettingsService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $settings = app(SettingsService::class);

        $sharedUser = null;
        if ($user) {
            $user->loadMissing('barber:id,user_id,can_operate_cash_register,availability_status,status');
            $sharedUser = [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role->value,
                'avatar_path' => $user->avatar_path,
                'must_change_password' => $user->must_change_password,
                'profile_completed_at' => $user->profile_completed_at?->toISOString(),
                'can_operate_cash_register' => $user->isBarber()
                    ? (bool) $user->barber?->can_operate_cash_register
                    : false,
                'availability_status' => $user->isBarber()
                    ? $user->barber?->availability_status?->value
                    : null,
            ];
        }

        return [
            ...parent::share($request),
            'name' => (string) $settings->get('business.name', config('app.name')),
            'auth' => [
                'user' => $sharedUser,
            ],
            'business' => [
                'name' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'phone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'hours_summary' => (string) $settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
                'logo_path' => (string) $settings->get('business.logo_path', ''),
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'status' => fn () => $request->session()->get('status'),
            ],
            'unreadNotificationsCount' => $user ? $user->unreadNotifications()->count() : 0,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
