<?php

namespace Database\Seeders;

use App\Models\Subject;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ExamSubjectSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        Subject::whereNotNull('exam_id')->chunkById(500, function ($subjects) {
            $now = now();
            $assignments = $subjects->map(fn (Subject $subject) => [
                'exam_id' => $subject->exam_id,
                'subject_id' => $subject->uuid,
                'weight' => $subject->weight,
                'created_at' => $now,
                'updated_at' => $now,
            ])->all();

            // Preserve weights already set in the admin editor.
            DB::table('exam_subjects')->insertOrIgnore($assignments);
        });
    }
}
