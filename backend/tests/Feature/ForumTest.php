<?php

namespace Tests\Feature;

use App\Models\ForumCategory;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ForumTest extends TestCase
{
    use RefreshDatabase;

    public function test_category_creation_sync_and_visibility(): void
    {
        $path = '/api/forum-categories';
        $this->getJson($path)->assertUnauthorized();
        $student = User::factory()->create();
        Sanctum::actingAs($student);
        $data = ['name' => 'General Study', 'slug' => 'anatomy', 'is_active' => true, 'sort_order' => 5];
        $this->postJson($path, $data)->assertForbidden();
        $this->postJson('/api/sync-subjects')->assertForbidden();

        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->postJson($path, $data)->assertCreated();
        $this->postJson($path, $data)->assertUnprocessable()->assertJsonValidationErrors(['slug', 'name']);
        Subject::create(['name' => 'Anatomy']);
        Subject::create(['name' => 'Pathology']);
        ForumCategory::create(['name' => 'Pathology', 'slug' => 'hidden', 'is_active' => false]);
        $this->postJson('/api/sync-subjects')->assertOk()->assertJsonPath('created', 1);
        $this->postJson('/api/sync-subjects')->assertOk()->assertJsonPath('created', 0);
        $this->getJson("$path?include_inactive=1")->assertJsonCount(3);

        Sanctum::actingAs($student);
        $this->getJson("$path?include_inactive=1")->assertJsonCount(2)->assertJsonPath('0.slug', 'anatomy-2');
        $this->getJson("$path?search=hidden")->assertJsonCount(0);
    }

    public function test_student_discussions_are_scoped_and_authored_by_the_current_user(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $area = ForumCategory::create(['name' => 'General', 'slug' => 'general']);
        $other = ForumCategory::create(['name' => 'Other', 'slug' => 'other']);
        $data = ['title' => 'Question', 'content' => 'Topic', 'forum_category_id' => $area->id, 'user_id' => 999];
        $id = $this->postJson('/api/forum-threads', $data)->assertCreated()->assertJsonPath('user_id', $user->id)->json('id');
        $this->postJson('/api/forum-replies', ['forum_thread_id' => $id, 'content' => 'Answer'])->assertCreated();
        $this->getJson("/api/forum-threads?category_id=$other->id")->assertJsonCount(0, 'data');
        $this->getJson("/api/forum-threads?category_id=$area->id&search=General")->assertOk()
            ->assertJsonPath('data.0.category.name', 'General')
            ->assertJsonPath('data.0.forum_replies.0.author.name', $user->name)
            ->assertJsonMissingPath('data.0.author.email');
        $area->update(['is_active' => false]);
        $this->getJson('/api/forum-threads')->assertJsonCount(0, 'data');
        $this->postJson('/api/forum-threads', $data)->assertUnprocessable();
    }
}
