<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->foreignId('sale_item_id')->nullable()->change();
            $table->unique('appointment_id');
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->timestamp('review_requested_at')->nullable()->after('reminder_sent_at');
            $table->timestamp('return_reminder_sent_at')->nullable()->after('review_requested_at');
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->timestamp('review_requested_at')->nullable()->after('settlement_id');
            $table->timestamp('return_reminder_sent_at')->nullable()->after('review_requested_at');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_method', 20)->nullable()->after('payment_option');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('payment_method');
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropColumn(['review_requested_at', 'return_reminder_sent_at']);
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->dropColumn(['review_requested_at', 'return_reminder_sent_at']);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique(['appointment_id']);
        });
    }
};
