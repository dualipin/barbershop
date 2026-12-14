<?php

namespace App\Services;

use App\Enums\OtpChannel;
use App\Mail\LoginOtpMail;
use App\Models\LoginOtp;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class OtpService
{
    public const MAX_ATTEMPTS = 5;

    public const EXPIRY_MINUTES = 10;

    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    public function sendEmailOtp(string $email, ?string $ipAddress = null): LoginOtp
    {
        $normalizedEmail = mb_strtolower(trim($email));

        LoginOtp::query()
            ->where('channel', OtpChannel::Email)
            ->where('identifier', $normalizedEmail)
            ->whereNull('consumed_at')
            ->update(['consumed_at' => now()]);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $otp = LoginOtp::create([
            'channel' => OtpChannel::Email,
            'identifier' => $normalizedEmail,
            'code_hash' => Hash::make($code),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::EXPIRY_MINUTES),
            'ip_address' => $ipAddress,
        ]);

        $this->settings->applyMailConfig();
        Mail::to($normalizedEmail)->queue(new LoginOtpMail($code, self::EXPIRY_MINUTES));

        return $otp;
    }

    public function verifyEmailOtp(string $email, string $code): bool
    {
        $normalizedEmail = mb_strtolower(trim($email));

        $otp = LoginOtp::query()
            ->where('channel', OtpChannel::Email)
            ->where('identifier', $normalizedEmail)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if (! $otp) {
            return false;
        }

        $otp->increment('attempts');

        if ($otp->attempts > self::MAX_ATTEMPTS) {
            return false;
        }

        if (! Hash::check(trim($code), $otp->code_hash)) {
            return false;
        }

        $otp->update(['consumed_at' => now()]);

        return true;
    }
}
