<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\PremiumPackages;
use App\Models\Question;
use App\Models\QuestionSet;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TimedExamTest extends TestCase
{
    use RefreshDatabase;

    public function test_server_deadline_grades_saved_snapshot_and_rejects_late_answers(): void
    {
        $this->freezeSecond();
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        [$set, $first, $second] = $this->paper();
        $start = "/api/question-sets/{$set->id}/timed-attempt";

        $attempt = $this->postJson($start, ['duration_minutes' => 1000])
            ->assertCreated()
            ->assertJsonMissingPath('attempt.questions.0.correctOptionIndex')
            ->assertJsonMissingPath('attempt.questions.0.explanation')
            ->json('attempt');

        $path = "/api/question-sets/timed-attempts/{$attempt['id']}";
        $this->assertSame((int) strtotime($attempt['startedAt']) + 60, strtotime($attempt['expiresAt']));
        $this->travel(20)->seconds();
        $this->postJson($start)->assertOk()
            ->assertJsonPath('attempt.id', $attempt['id'])
            ->assertJsonPath('attempt.expiresAt', $attempt['expiresAt']);

        $this->putJson("$path/answer", [
            'question_id' => $first->id,
            'selected_option_index' => 1,
        ])->assertOk();
        $this->putJson("$path/answer", [
            'question_id' => $first->id,
            'selected_option_index' => 0,
        ])->assertOk();
        $this->putJson("$path/answer", [
            'question_id' => $second->id,
            'selected_option_index' => 100,
        ])->assertUnprocessable();

        $other = Question::create(['question_text' => 'Outside this exam', 'explanation' => 'Example']);
        $this->putJson("$path/answer", [
            'question_id' => $other->id,
            'selected_option_index' => 0,
        ])->assertUnprocessable();

        $this->getJson("/api/exam-attempts/{$attempt['id']}")->assertOk()
            ->assertJsonPath('attempt.id', $attempt['id']);
        $this->getJson($path)->assertOk()
            ->assertJsonMissingPath('attempt.questions.0.correctOptionIndex')
            ->assertJsonPath("attempt.answers.{$first->id}", 0)
            ->assertJsonPath('attempt.result', null);

        // Edits to the live set or its answer key do not change the attempt snapshot.
        $set->update(['duration_minutes' => 120, 'correct_marks' => 1]);
        $first->options()->where('option_index', 0)->update(['is_correct' => false]);
        $first->options()->where('option_index', 1)->update(['is_correct' => true]);

        $this->travel(40)->seconds();
        $this->putJson("$path/answer", [
            'question_id' => $second->id,
            'selected_option_index' => 0,
            'expires_at' => now()->addDay()->toISOString(),
        ])->assertConflict()
            ->assertJsonPath('attempt.result.correctAnswersCount', 1)
            ->assertJsonPath('attempt.result.leftAnswersCount', 1)
            ->assertJsonPath('attempt.result.timeSpentSeconds', 60)
            ->assertJsonPath('attempt.result.score', 2)
            ->assertJsonPath('attempt.result.completedAt', $attempt['expiresAt'])
            ->assertJsonPath('attempt.questions.0.correctOptionIndex', 0);

        $this->postJson("$path/submit")->assertOk()->assertJsonPath('attempt.result.score', 2);
        $this->assertDatabaseCount('user_question_attempts', 1);
        $this->getJson('/api/my-history')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.examAttemptId', $attempt['id']);

        $newId = $this->postJson($start, ['after_attempt_id' => $attempt['id']])
            ->assertCreated()->json('attempt.id');
        $this->assertNotSame($attempt['id'], $newId);
        $this->postJson($start, ['after_attempt_id' => $attempt['id']])
            ->assertOk()->assertJsonPath('attempt.id', $newId);

        $this->putJson("/api/question-sets/timed-attempts/$newId/answer", [
            'question_id' => $first->id,
            'selected_option_index' => 0,
        ])->assertOk();
        $this->postJson("/api/question-sets/timed-attempts/$newId/submit")->assertOk()
            ->assertJsonPath('attempt.result.leftAnswersCount', 1)
            ->assertJsonPath('attempt.result.score', -0.25);
        $this->getJson('/api/my-history')->assertOk()->assertJsonCount(2, 'data');

        $this->postJson('/api/question-attempts', [
            'question_id' => $first->id,
            'question_set_id' => $set->id,
            'selected_option_index' => 1,
            'mode' => 'tutor',
        ])->assertOk();
        $this->getJson('/api/my-history')->assertOk()->assertJsonCount(3, 'data')
            ->assertJsonFragment(['setId' => (string) $set->id, 'mode' => 'tutor']);
    }

    public function test_an_expired_attempt_is_finalized_in_history_and_only_its_owner_can_access_it(): void
    {
        $this->freezeSecond();
        [$set] = $this->paper();
        $start = "/api/question-sets/{$set->id}/timed-attempt";
        $this->postJson($start)->assertUnauthorized();

        $owner = User::factory()->create();
        Sanctum::actingAs($owner);
        $id = $this->postJson($start)->assertCreated()->json('attempt.id');
        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/question-sets/timed-attempts/$id")->assertNotFound();
        $this->postJson("/api/question-sets/timed-attempts/$id/submit")->assertNotFound();
        $set->update(['is_free' => false, 'price' => 100]);
        $this->postJson($start)->assertForbidden();

        Sanctum::actingAs($owner);
        $this->travel(61)->seconds();
        $this->getJson('/api/my-history')->assertOk()
            ->assertJsonPath('data.0.examAttemptId', $id)
            ->assertJsonPath('data.0.leftAnswersCount', 2);
    }

    public function test_student_profile_identifies_papers_and_exams_in_active_packages(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        [$set] = $this->paper();
        $package = PremiumPackages::create(['name' => 'Student pass']);
        $package->exams()->attach($set->exam_id);
        $package->questionSets()->attach($set->id);
        $user->activePackages()->attach($package->id, [
            'is_active' => true,
            'payment_status' => 'completed',
            'end_date' => now()->addDay(),
        ]);

        $this->getJson('/api/me')->assertOk()
            ->assertJsonPath('user.active_packages.0.exams.0.id', $set->exam_id)
            ->assertJsonPath('user.active_packages.0.question_sets.0.id', $set->id);

        $this->travel(2)->days();
        $this->getJson('/api/me')->assertOk()->assertJsonCount(0, 'user.active_packages');
    }

    private function paper(): array
    {
        $exam = Exam::create(['name' => 'Licensing', 'slug' => 'licensing']);
        $set = QuestionSet::create([
            'exam_id' => $exam->id,
            'title' => 'Licensing Mock',
            'type' => 'mock-test',
            'is_free' => true,
            'duration_minutes' => 1,
            'correct_marks' => 2,
            'incorrect_marks' => 0.25,
        ]);

        $questions = [];
        foreach (['First question', 'Second question'] as $index => $prompt) {
            $question = Question::create(['question_text' => $prompt, 'explanation' => 'Answer explanation']);
            $question->options()->createMany([
                ['option_text' => 'Correct', 'option_index' => 0, 'is_correct' => true],
                ['option_text' => 'Incorrect', 'option_index' => 1, 'is_correct' => false],
            ]);
            $set->questions()->attach($question->id, ['sort_order' => $index + 1]);
            $questions[] = $question;
        }

        return [$set, ...$questions];
    }
}
