<?php

namespace App\Providers;

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\MailDeliveryFailedNotification;
use App\Services\AuditLogService;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void {}

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureQueueHooks();
    }

    protected function configureQueueHooks(): void
    {
        Queue::before(function (): void {
            app(SettingsService::class)->applyMailConfig();
        });

        Queue::failing(function (JobFailed $event): void {
            $jobName = $event->job->resolveName();
            $isMailOrNotification = str_contains($jobName, 'Mail')
                || str_contains($jobName, 'Notification')
                || str_contains($jobName, 'SendQueuedMailable')
                || str_contains($jobName, 'SendQueuedNotifications');

            if (! $isMailOrNotification) {
                return;
            }

            $errorMessage = Str::limit($event->exception->getMessage(), 200);

            app(AuditLogService::class)->record(
                action: 'mail.delivery_failed',
                description: "Fallo en envío de correo en cola ({$jobName}): {$errorMessage}",
                newValues: [
                    'job' => $jobName,
                    'error' => $errorMessage,
                ],
            );

            $admins = User::query()
                ->where('role', UserRole::Admin)
                ->where('is_active', true)
                ->get();

            if ($admins->isNotEmpty()) {
                Notification::sendNow($admins, new MailDeliveryFailedNotification($jobName, $errorMessage));
            }
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(app()->isProduction());

        Password::defaults(
            fn (): Password => Password::min(8),
        );
    }
}
