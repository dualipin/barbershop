<?php

namespace App\Services;

use App\Enums\SettingType;
use App\Models\Setting;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;

class SettingsService
{
    public function get(string $key, mixed $default = null): mixed
    {
        $setting = Setting::query()->where('key', $key)->first();

        if (! $setting) {
            return $default;
        }

        return $this->decodeSetting($setting, $default);
    }

    public function set(
        string $key,
        mixed $value,
        SettingType $type = SettingType::String,
        string $group = 'general',
        bool $encrypt = false,
    ): Setting {
        $encoded = $this->encodeValue($value, $type);

        if ($encrypt && $encoded !== null && $encoded !== '') {
            $encoded = Crypt::encryptString($encoded);
        }

        return Setting::updateOrCreate(
            ['key' => $key],
            [
                'value' => $encoded,
                'type' => $type,
                'group' => $group,
                'is_encrypted' => $encrypt,
            ],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function getGroup(string $group): array
    {
        $settings = Setting::query()->where('group', $group)->get();
        $result = [];

        foreach ($settings as $setting) {
            $result[$setting->key] = $this->decodeSetting($setting, null);
        }

        return $result;
    }

    /**
     * @return array<string, mixed>
     */
    public function allAsMap(): array
    {
        $settings = Setting::query()->get();
        $result = [];

        foreach ($settings as $setting) {
            $result[$setting->key] = $this->decodeSetting($setting, null);
        }

        return $result;
    }

    /**
     * Apply stored Gmail SMTP configuration at runtime when credentials exist.
     */
    public function applyMailConfig(): void
    {
        $gmailAddress = trim((string) $this->get('mail.gmail_address', ''));
        $gmailPassword = (string) $this->get('mail.gmail_app_password', '');
        $fromName = trim((string) $this->get('mail.from_name', $this->get('business.name', 'Barbería Jadhi')));

        if ($gmailAddress !== '' && $gmailPassword !== '') {
            config([
                'mail.default' => 'smtp',
                'mail.mailers.smtp.transport' => 'smtp',
                'mail.mailers.smtp.host' => 'smtp.gmail.com',
                'mail.mailers.smtp.port' => 587,
                'mail.mailers.smtp.scheme' => null,
                'mail.mailers.smtp.encryption' => 'tls',
                'mail.mailers.smtp.username' => $gmailAddress,
                'mail.mailers.smtp.password' => $gmailPassword,
                'mail.from.address' => $gmailAddress,
                'mail.from.name' => $fromName !== '' ? $fromName : 'Barbería Jadhi',
            ]);
        }
    }

    private function decodeSetting(Setting $setting, mixed $default): mixed
    {
        $raw = $setting->value;

        if ($raw === null) {
            return $default;
        }

        if ($setting->is_encrypted && $raw !== '') {
            try {
                $raw = Crypt::decryptString($raw);
            } catch (DecryptException) {
                return $default;
            }
        }

        return match ($setting->type) {
            SettingType::Integer => (int) $raw,
            SettingType::Decimal => (float) $raw,
            SettingType::Boolean => filter_var($raw, FILTER_VALIDATE_BOOLEAN),
            SettingType::Json => json_decode($raw, true) ?? $default,
            SettingType::String => $raw,
        };
    }

    private function encodeValue(mixed $value, SettingType $type): ?string
    {
        if ($value === null) {
            return null;
        }

        return match ($type) {
            SettingType::Integer => (string) (int) $value,
            SettingType::Decimal => (string) $value,
            SettingType::Boolean => filter_var($value, FILTER_VALIDATE_BOOLEAN) ? '1' : '0',
            SettingType::Json => json_encode($value, JSON_THROW_ON_ERROR),
            SettingType::String => (string) $value,
        };
    }
}
