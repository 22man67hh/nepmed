<?php

namespace App\Http\Controllers;

use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionSet;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ExamAttemptController extends Controller
{
    public function start(Request $request, QuestionSet $questionSet): JsonResponse
    {
        $data = $request->validate(['after_attempt_id' => 'sometimes|required|integer|min:1']);
        $user = $request->user();

        return DB::transaction(function () use ($user, $questionSet, $data) {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $latest = ExamAttempt::query()->where('user_id', $user->id)
                ->where('question_set_id', $questionSet->id)->latest('id')->lockForUpdate()->first();

            if ($latest) {
                $latest->finalizeIfExpired(now());
                if ($latest->completed_at === null || (int) ($data['after_attempt_id'] ?? 0) !== $latest->id) {
                    return $this->respond($latest);
                }
            }

            $set = QuestionSet::query()->whereKey($questionSet->id)->sharedLock()->firstOrFail();
            abort_unless($set->is_free || $user->role === 'admin'
                || $user->hasAccessToQuestionSet($set->id) || $user->hasAccessToExam($set->exam_id),
                403, 'Your account does not have access to this exam.');

            $questions = $set->questions()->orderByPivot('sort_order')->orderBy('questions.id')
                ->with(['options', 'subject', 'topic'])->get()->map(function (Question $question) {
                    $options = $question->options->sortBy('option_index')->values();
                    $correct = $options->search(fn ($option) => (bool) $option->is_correct);
                    if ($correct === false || $options->where('is_correct', true)->count() !== 1) {
                        throw ValidationException::withMessages(['set' => 'Every exam question must have exactly one correct option.']);
                    }

                    return [
                        'id' => (string) $question->id,
                        'questionText' => $question->question_text,
                        'options' => $options->pluck('option_text')->all(),
                        'correctOptionIndex' => $correct,
                        'explanation' => $question->explanation,
                        'subject' => $question->subject?->name,
                        'topic' => $question->topic?->name,
                    ];
                })->all();

            if ($questions === [] || (int) $set->duration_minutes < 1) {
                throw ValidationException::withMessages(['set' => 'This exam needs questions and a valid duration before it can start.']);
            }

            $exam = Exam::findOrFail($set->exam_id);
            $startedAt = now();
            $attempt = ExamAttempt::create([
                'user_id' => $user->id,
                'question_set_id' => $set->id,
                'title' => $set->title,
                'exam_type' => $exam->slug ?: (string) $exam->id,
                'province' => $set->province,
                'questions' => $questions,
                'answers' => [],
                'correct_marks' => $set->correct_marks ?? 1,
                'incorrect_marks' => $set->incorrect_marks ?? 0,
                'started_at' => $startedAt,
                'expires_at' => $startedAt->copy()->addMinutes((int) $set->duration_minutes),
            ]);

            return $this->respond($attempt, 201);
        }, 3);
    }

    public function show(Request $request, string $attempt): JsonResponse
    {
        return DB::transaction(function () use ($request, $attempt) {
            $run = $this->lockAttempt($request, $attempt);
            $run->finalizeIfExpired(now());

            return $this->respond($run);
        }, 3);
    }

    public function answer(Request $request, string $attempt): JsonResponse
    {
        $data = $request->validate([
            'question_id' => 'required|integer|min:1',
            'selected_option_index' => 'required|integer|min:0',
        ]);

        return DB::transaction(function () use ($request, $attempt, $data) {
            $run = $this->lockAttempt($request, $attempt);
            $run->finalizeIfExpired(now());
            if ($run->completed_at !== null) {
                return $this->respond($run, 409);
            }

            $question = collect($run->questions)->firstWhere('id', (string) $data['question_id']);
            if (!$question || !array_key_exists((int) $data['selected_option_index'], $question['options'])) {
                throw ValidationException::withMessages(['answer' => 'Choose a valid option for a question in this exam.']);
            }

            $answers = $run->answers;
            $answers[$question['id']] = (int) $data['selected_option_index'];
            $run->update(['answers' => $answers]);

            return response()->json(['saved' => true]);
        }, 3);
    }

    public function submit(Request $request, string $attempt): JsonResponse
    {
        return DB::transaction(function () use ($request, $attempt) {
            $run = $this->lockAttempt($request, $attempt);
            $run->finalize(now());

            return $this->respond($run);
        }, 3);
    }

    private function lockAttempt(Request $request, string $id): ExamAttempt
    {
        return ExamAttempt::query()->where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($id);
    }

    private function respond(ExamAttempt $attempt, int $status = 200): JsonResponse
    {
        $finished = $attempt->completed_at !== null;

        return response()->json([
            'attempt' => [
                'id' => (string) $attempt->id,
                'setId' => (string) $attempt->question_set_id,
                'title' => $attempt->title,
                'examType' => $attempt->exam_type,
                'startedAt' => $attempt->started_at->toISOString(),
                'expiresAt' => $attempt->expires_at->toISOString(),
                'serverNow' => now()->toISOString(),
                'correctMarks' => (float) $attempt->correct_marks,
                'incorrectMarks' => (float) $attempt->incorrect_marks,
                'questions' => $finished ? $attempt->questions : array_map(
                    fn (array $question) => Arr::except($question, ['correctOptionIndex', 'explanation']),
                    $attempt->questions,
                ),
                'answers' => (object) $attempt->answers,
                'result' => $finished ? $attempt->progress() : null,
            ],
        ], $status)->header('Cache-Control', 'no-store');
    }
}
