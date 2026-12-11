<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exam_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('question_set_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->string('exam_type');
            $table->string('province')->nullable();
            $table->decimal('correct_marks', 3, 2);
            $table->decimal('incorrect_marks', 3, 2);
            $table->json('questions');
            $table->json('answers');
            $table->json('result')->nullable();
            $table->timestamp('started_at', 6);
            $table->timestamp('expires_at', 6);
            $table->timestamp('completed_at', 6)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'question_set_id', 'id']);
            $table->index(['user_id', 'completed_at', 'expires_at']);
        });

        Schema::table('user_question_attempts', function (Blueprint $table) {
            $table->foreignId('exam_attempt_id')->nullable()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('user_question_attempts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('exam_attempt_id');
        });
        Schema::dropIfExists('exam_attempts');
    }
};
