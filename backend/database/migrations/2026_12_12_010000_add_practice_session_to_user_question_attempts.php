<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_question_attempts', function (Blueprint $table) {
            $table->string('practice_session_id', 100)->nullable();
            $table->string('practice_title', 600)->nullable();
            $table->string('practice_exam_type')->nullable();
            $table->string('practice_mode', 5)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('user_question_attempts', function (Blueprint $table) {
            $table->dropColumn(['practice_session_id', 'practice_title', 'practice_exam_type', 'practice_mode']);
        });
    }
};
