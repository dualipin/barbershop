<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('barbers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('specialty', 120)->nullable();
            $table->text('bio')->nullable();
            $table->decimal('commission_rate', 5, 2)->default(0);
            $table->boolean('can_operate_cash_register')->default(false);
            $table->date('hire_date')->nullable();
            $table->string('status', 20)->default('active')->index();
            $table->string('availability_status', 20)->default('offline');
            $table->unsignedSmallInteger('display_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barbers');
    }
};
