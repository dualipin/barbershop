<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('phone', 20)->nullable()->index();
            $table->string('email')->nullable()->index();
            $table->boolean('is_provisional')->default(false)->index();
            $table->text('notes')->nullable();
            $table->timestamp('booking_suspended_at')->nullable();
            $table->string('booking_suspended_reason')->nullable();
            $table->json('notification_preferences')->nullable();
            $table->foreignId('merged_into_client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('client_guests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->timestamps();

            $table->unique(['client_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_guests');
        Schema::dropIfExists('clients');
    }
};
