<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ExamAttempt extends Model
{
    protected $guarded = [];
    protected $hidden = ['questions', 'answers', 'result'];
    protected $dateFormat = 'Y-m-d H:i:s.u';

    protected function casts(): array
    {
        return [
            'questions' => 'array',
            'answers' => 'array',
            'result' => 'array',
            'started_at' => 'datetime',
            'expires_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function finalizeIfExpired(Carbon $now): void
    {
        if ($this->completed_at === null && $now->gte($this->expires_at)) {
            $this->finalize($now);
        }
    }

    // Call under an exam-attempt row lock and inside a transaction.
    public function finalize(Carbon $now): void
    {
        if ($this->completed_at !== null) {
            return;
        }

        $completedAt = $now->min($this->expires_at);
        $questions = collect($this->questions)->keyBy('id');
        $answers = $this->answers;
        $correct = 0;

        foreach ($answers as $id => $selection) {
            if ($selection === $questions[$id]['correctOptionIndex']) {
                $correct++;
            }
        }

        $incorrect = count($answers) - $correct;
        $this->update([
            'completed_at' => $completedAt,
            'result' => [
                'timeSpentSeconds' => (int) $this->started_at->diffInSeconds($completedAt),
                'score' => round($correct * $this->correct_marks - $incorrect * $this->incorrect_marks, 2),
                'totalQuestions' => $questions->count(),
                'correctAnswersCount' => $correct,
                'incorrectAnswersCount' => $incorrect,
                'leftAnswersCount' => $questions->count() - count($answers),
            ],
        ]);

        // Preserve per-question statistics and leaderboard entries for finalized timed exams.
        if ($answers === []) {
            return;
        }

        $setId = $this->question_set_id === null
            ? null
            : QuestionSet::query()->whereKey($this->question_set_id)->sharedLock()->value('id');
        $availableQuestions = Question::query()->whereKey(array_keys($answers))->orderBy('id')->lockForUpdate()->get();
        $rows = [];
        foreach ($availableQuestions as $question) {
            $selection = $answers[$question->id];
            $isCorrect = $selection === $questions[$question->id]['correctOptionIndex'];
            $rows[] = [
                'user_id' => $this->user_id,
                'question_id' => $question->id,
                'question_set_id' => $setId,
                'exam_attempt_id' => $this->id,
                'is_correct' => $isCorrect,
                'selected_option_index' => $selection,
                'created_at' => $completedAt,
                'updated_at' => $completedAt,
            ];
            $question->increment('total_attempts', 1, ['correct_attempts' => DB::raw(
                $isCorrect ? 'correct_attempts + 1' : 'correct_attempts'
            )]);
        }

        if ($rows !== []) {
            UserQuestionAttempt::insert($rows);
        }
    }

    public function progress(): array
    {
        return [
            ...$this->result,
            'examAttemptId' => (string) $this->id,
            'setId' => (string) $this->question_set_id,
            'title' => $this->title,
            'examType' => $this->exam_type,
            'province' => $this->province,
            'completedAt' => $this->completed_at->toISOString(),
            'answers' => (object) $this->answers,
            'mode' => 'timed',
        ];
    }
}
