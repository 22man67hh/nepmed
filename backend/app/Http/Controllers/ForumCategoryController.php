<?php

namespace App\Http\Controllers;

use App\Models\ForumCategory;
use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ForumCategoryController extends Controller
{
    public function index(Request $request)
    {
        $search = $request->validate(['search' => 'nullable|string|max:255'])['search'] ?? '';
        $includeInactive = $request->user()->role === 'admin' && $request->boolean('include_inactive');

        return ForumCategory::query()
            ->unless($includeInactive, fn ($query) => $query->where('is_active', true))
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search) {
                $query->where('name', 'like', "%$search%")->orWhere('slug', 'like', "%$search%");
            }))
            ->orderBy('sort_order')->orderBy('name')->get();
    }

    private function validatedCategory(Request $request, ?ForumCategory $category = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('forum_categories')->ignore($category)],
            'slug' => ['required', 'string', 'max:255', Rule::unique('forum_categories')->ignore($category)],
            'is_active' => 'required|boolean',
            'sort_order' => 'required|integer|min:0|max:2147483647',
        ]);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->role === 'admin', 403);

        return response()->json(ForumCategory::create($this->validatedCategory($request)), 201);
    }

    public function syncSubjects(Request $request)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $created = DB::transaction(function () {
            $count = 0;
            foreach (Subject::orderBy('name')->distinct()->pluck('name') as $name) {
                $name = trim($name);
                if ($name === '' || ForumCategory::where('name', $name)->exists()) {
                    continue;
                }

                $base = Str::substr(Str::slug($name) ?: 'subject', 0, 240);
                $slug = $base;
                for ($i = 2; ForumCategory::where('slug', $slug)->exists(); $i++) {
                    $slug = "$base-$i";
                }
                ForumCategory::create(compact('name', 'slug'));
                $count++;
            }

            return $count;
        }, 3);

        return response()->json(['message' => 'Subjects synced successfully.', 'created' => $created]);
    }

    public function show(Request $request, ForumCategory $forumCategory)
    {
        abort_unless($forumCategory->is_active || $request->user()->role === 'admin', 404);

        return $forumCategory;
    }

    public function update(Request $request, ForumCategory $forumCategory)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $forumCategory->update($this->validatedCategory($request, $forumCategory));

        return $forumCategory;
    }

    public function destroy(Request $request, ForumCategory $forumCategory)
    {
        abort_unless($request->user()->role === 'admin', 403);
        abort_if($forumCategory->forumThreads()->withTrashed()->exists(), 409, 'Category has discussions.');
        $forumCategory->delete();

        return response()->noContent();
    }
}
