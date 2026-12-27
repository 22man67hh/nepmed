<?php

namespace Tests\Feature;

use App\Models\PremiumPackages;
use App\Models\Question;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_requires_admin(): void
    {
        $this->getJson('/api/admin-insights')->assertUnauthorized();
        Sanctum::actingAs(User::factory()->create());
        foreach (['', '/students', '/transactions', '/search?q=test'] as $path) {
            $this->getJson('/api/admin-insights'.$path)->assertForbidden();
        }
    }

    public function test_overview_counts_students_once_and_excludes_unpaid_packages(): void
    {
        $student = User::factory()->create(['name' => 'Sample Student']);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $question = Question::create(['question_text' => 'Sample question', 'explanation' => 'Example']);
        foreach ([now(), now(), now()->subDays(10)] as $time) {
            DB::table('user_question_attempts')->insert([
                'user_id' => $student->id, 'question_id' => $question->id, 'is_correct' => true, 'created_at' => $time,
            ]);
        }
        $package = PremiumPackages::create(['name' => 'Exam pass']);
        foreach (['completed', 'pending'] as $status) {
            DB::table('user_packages')->insert([
                'user_id' => $student->id, 'premium_package_id' => $package->id, 'payment_status' => $status,
                'price' => 125, 'is_active' => true, 'end_date' => now()->addDay(), 'created_at' => now(),
            ]);
        }
        $this->getJson('/api/admin-insights')->assertOk()->assertJsonPath('students', 1)
            ->assertJsonPath('series.6.joined', 1)->assertJsonPath('series.6.completed', 0)
            ->assertJsonPath('series.6.count', 1)->assertJsonPath('active', 1)->assertJsonPath('revenue', 125)
            ->assertJsonPath('subscriptions', 1)->assertJsonPath('recent.0.id', $question->id);
        $this->getJson('/api/admin-insights?days=30')->assertJsonPath('series.19.count', 1);
        $this->getJson('/api/admin-insights?days=999')->assertUnprocessable();
        $this->getJson('/api/admin-insights/students')->assertJsonPath('total', 1)->assertJsonMissingPath('data.0.password');
        $this->getJson('/api/admin-insights/transactions?search=completed')->assertJsonPath('total', 1);
        $this->getJson('/api/admin-insights/search?q=Sample')->assertJsonCount(1, 'students')->assertJsonCount(1, 'questions');
    }
}
