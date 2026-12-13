<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->text('description')->nullable();
            $table->string('category', 60)->nullable()->index();
            $table->string('photo_path')->nullable();
            $table->unsignedSmallInteger('duration_minutes');
            $table->decimal('appointment_price', 10, 2);
            $table->decimal('walk_in_price', 10, 2);
            $table->unsignedSmallInteger('suggested_return_days')->nullable();
            $table->boolean('is_package')->default(false)->index();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedSmallInteger('display_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('package_services', function (Blueprint $table) {
            $table->foreignId('package_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();

            $table->primary(['package_id', 'service_id']);
        });

        Schema::create('barber_service', function (Blueprint $table) {
            $table->foreignId('barber_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained()->cascadeOnDelete();

            $table->primary(['barber_id', 'service_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barber_service');
        Schema::dropIfExists('package_services');
        Schema::dropIfExists('services');
    }
};
