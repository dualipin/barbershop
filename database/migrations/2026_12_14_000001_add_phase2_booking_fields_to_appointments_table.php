<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->string('active_slot_key', 80)->nullable()->unique()->after('status');
            $table->timestamp('reschedule_requested_at')->nullable()->after('reminder_sent_at');
            $table->string('reschedule_request_reason')->nullable()->after('reschedule_requested_at');
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropUnique(['active_slot_key']);
            $table->dropColumn([
                'active_slot_key',
                'reschedule_requested_at',
                'reschedule_request_reason',
            ]);
        });
    }
};
