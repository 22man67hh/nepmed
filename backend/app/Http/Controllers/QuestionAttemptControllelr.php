<?php

namespace App\Http\Controllers;

use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\UserQuestionAttempt;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class QuestionAttemptControllelr extends Controller
{
    public function userQuestionAttempt(Request $request)
    {
        $data = $request->validate([
            'question_id' => 'required|exists:questions,id',
            'question_set_id' => 'nullable|exists:question_sets,id',
            'mode' => 'sometimes|in:tutor',
            'selected_option_index' => 'required|integer|min:0|max:4',
            'time_taken_seconds' => 'nullable|integer|min:0',
            'practice_session' => 'sometimes|array:id,title,exam_type,mode|prohibits:question_set_id',
            'practice_session.id' => 'required_with:practice_session|string|max:100',
            'practice_session.title' => 'required_with:practice_session|string|max:600',
            'practice_session.exam_type' => 'required_with:practice_session|string|max:255',
            'practice_session.mode' => 'required_with:practice_session|in:timed,tutor',
        ]);

        $user = $request->user();
        $questionId = $request->question_id;
        $questionSetId = $request->question_set_id;
        $userOptionIndex = (int) $request->selected_option_index;

        $question = Question::with('options')->findOrFail($questionId);

        $correctOption = $question->options->firstWhere('is_correct', true);

        if (!$correctOption) {
            return response()->json(['error' => 'Question has no correct option defined'], 400);
        }

        $correctOptionIndex = (int) $correctOption->option_index;

        $isCorrect = ($userOptionIndex === $correctOptionIndex);

        $practiceSession = $data['practice_session'] ?? [];
        $attempt = $user->questionAttempts()->create([
            'question_id' => $questionId,
            'question_set_id' => $questionSetId,
            'user_id' => $user->id,
            'is_correct' => $isCorrect,
            'selected_option_index' => $userOptionIndex,
            'time_taken_seconds' => $request->time_taken_seconds,
            'practice_session_id' => $practiceSession['id'] ?? null,
            'practice_title' => $practiceSession['title'] ?? null,
            'practice_exam_type' => $practiceSession['exam_type'] ?? null,
            'practice_mode' => $practiceSession['mode'] ?? ($questionSetId ? ($data['mode'] ?? null) : null),
        ]);

        $question->increment('total_attempts');
        if ($isCorrect) {
            $question->increment('correct_attempts');
        }

        return response()->json([
            'status' => true,
            'message' => 'Attempt recorded',
            'is_correct' => $isCorrect,
            'correct_option_index' => $correctOptionIndex,
            'attempt' => $attempt
        ]);
    }


    public function leaderboard(Request $request)
    {
        $setId = $request->query('question_set_id');

        $query = UserQuestionAttempt::query()
            ->join('users', 'user_question_attempts.user_id', '=', 'users.id')
            ->selectRaw('users.id, users.name, users.email,
                         COUNT(user_question_attempts.id) as total_attempted,
                         SUM(CASE WHEN user_question_attempts.is_correct = 1 THEN 1 ELSE 0 END) as correct_answers')
            ->groupBy('users.id', 'users.name', 'users.email')
            ->having('total_attempted', '>=', 10)
            ;

        if ($setId) {
            $query->where('user_question_attempts.question_set_id', $setId);

        }


        $leaderboard = $query->orderBy('correct_answers', 'desc')
                             ->orderBy('total_attempted', 'asc')
                             ->limit(100)
                             ->get();

        return response()->json([
            'status' => true,
            'data' => $leaderboard
        ]);
    }

    public function myHistory(Request $request)
    {
        $attempts = ExamAttempt::query()->where('user_id', $request->user()->id);
        (clone $attempts)->whereNull('completed_at')->where('expires_at', '<=', now()->format('Y-m-d H:i:s.u'))
            ->select('id')->chunkById(100, function ($expired) {
                foreach ($expired as $attempt) {
                    DB::transaction(function () use ($attempt) {
                        ExamAttempt::query()->lockForUpdate()->find($attempt->id)?->finalizeIfExpired(now());
                    }, 3);
                }
            });
        $timed = $attempts->whereNotNull('completed_at')->get([
            'id', 'question_set_id', 'title', 'exam_type', 'province', 'completed_at', 'result',
        ])->map(fn (ExamAttempt $attempt) => $attempt->progress());

        $summary = $request->user()->questionAttempts()
            ->whereNull('user_question_attempts.exam_attempt_id')
            ->selectRaw('
                MAX(user_question_attempts.created_at) as completedAt,
                COALESCE(SUM(time_taken_seconds), 0) as timeSpentSeconds,
                COUNT(*) as totalQuestions,
                SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correctAnswersCount,
                SUM(CASE WHEN is_correct = 0 THEN 1 ELSE 0 END) as incorrectAnswersCount
            ');

        $sets = (clone $summary)
            ->whereNotNull('question_set_id')
            ->selectRaw('question_set_id as setId, practice_mode as mode')
            ->groupBy('question_set_id', 'practice_mode')
            ->get();

        foreach ($sets as $run) {
            $run->setId = (string) $run->setId;
            $run->mode ??= 'timed';
        }

        $practice = (clone $summary)
            ->whereNull('question_set_id')
            ->whereNotNull('practice_session_id')
            ->selectRaw('practice_session_id as setId, MAX(practice_title) as title,
                MAX(practice_exam_type) as examType, MAX(practice_mode) as mode')
            ->groupBy('practice_session_id')
            ->get();

        foreach ($practice as $run) {
            $run->setId = 'subject-practice-' . $run->setId;
        }

        $legacyPractice = (clone $summary)
            ->whereNull('user_question_attempts.question_set_id')
            ->whereNull('user_question_attempts.practice_session_id')
            ->join('questions', 'questions.id', '=', 'user_question_attempts.question_id')
            ->leftJoin('subjects', 'subjects.uuid', '=', 'questions.subject_id')
            ->selectRaw('DATE(user_question_attempts.created_at) as practice_date,
                subjects.uuid as subject_id, subjects.name as subject_name')
            ->groupByRaw('DATE(user_question_attempts.created_at), subjects.uuid, subjects.name')
            ->get();

        foreach ($legacyPractice as $run) {
            $run->setId = 'subject-practice-' . $run->practice_date . '-' . ($run->subject_id ?? 'general');
            $run->title = $run->subject_name ? $run->subject_name . ' Subject Practice' : 'Subject Practice';
            $run->mode = 'tutor';
            unset($run->practice_date, $run->subject_id, $run->subject_name);
        }

        $history = $sets->concat($practice)->concat($legacyPractice);
        foreach ($history as $run) {
            $run->leftAnswersCount = 0;
            $run->score = $run->correctAnswersCount - $run->incorrectAnswersCount * 0.25;
        }

        return response()->json([
            'status' => true,
            'data' => $history->toBase()->concat($timed)
                ->sortByDesc(fn ($run) => strtotime(data_get($run, 'completedAt')))->values(),
        ]);
    }

}
