<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('client')->index()->after('name');
            $table->string('username', 60)->nullable()->unique()->after('role');
            $table->string('email')->nullable()->change();
            $table->string('phone', 20)->nullable()->unique()->after('email');
            $table->string('google_id')->nullable()->unique()->after('phone');
            $table->string('avatar_path')->nullable()->after('google_id');
            $table->string('password')->nullable()->change();
            $table->boolean('must_change_password')->default(false)->after('password');
            $table->boolean('is_active')->default(true)->index()->after('must_change_password');
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropUnique(['phone']);
            $table->dropUnique(['google_id']);
            $table->dropIndex(['role']);
            $table->dropIndex(['is_active']);

            $table->dropColumn([
                'role',
                'username',
                'phone',
                'google_id',
                'avatar_path',
                'must_change_password',
                'is_active',
            ]);
            $table->dropSoftDeletes();

            $table->string('email')->nullable(false)->change();
            $table->string('password')->nullable(false)->change();
        });
    }
};
