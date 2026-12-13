<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_registers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('opened_by_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('closed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('opened_at')->index();
            $table->timestamp('closed_at')->nullable()->index();
            $table->decimal('opening_balance', 10, 2);
            $table->decimal('expected_cash_balance', 10, 2)->nullable();
            $table->decimal('actual_cash_balance', 10, 2)->nullable();
            $table->decimal('difference', 10, 2)->nullable();
            $table->string('status', 20)->default('open')->index();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('barber_settlements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('barber_id')->constrained()->restrictOnDelete();
            $table->date('settlement_date')->index();
            $table->decimal('commissions_total', 10, 2)->default(0);
            $table->decimal('tips_total', 10, 2)->default(0);
            $table->decimal('advances_deducted', 10, 2)->default(0);
            $table->decimal('calculated_amount', 10, 2);
            $table->decimal('final_amount', 10, 2);
            $table->string('adjustment_note')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->foreignId('paid_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('barber_advances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('barber_id')->constrained()->restrictOnDelete();
            $table->foreignId('recorded_by_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('settlement_id')->nullable()->constrained('barber_settlements')->nullOnDelete();
            $table->decimal('amount', 10, 2);
            $table->date('advance_date')->index();
            $table->string('notes')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barber_advances');
        Schema::dropIfExists('barber_settlements');
        Schema::dropIfExists('cash_registers');
    }
};
