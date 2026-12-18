<?php

namespace App\Http\Controllers;

use App\Models\ForumThread;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ForumThreadController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $request->validate([
            'category_id' => 'nullable|integer|exists:forum_categories,id',
            'search' => 'nullable|string|max:255',
            'page_size' => 'sometimes|integer|between:1,50',
        ]);
        $search = $request->query('search', '');

        return ForumThread::query()
            ->whereRelation('category', 'is_active', true)
            ->when($request->query('category_id'), fn ($query, $id) => $query->where('forum_category_id', $id))
            ->when($request->filled('search'), fn ($query) => $query->where(function ($query) use ($search) {
                $query->where('title', 'like', "%$search%")
                    ->orWhere('content', 'like', "%$search%")
                    ->orWhereRelation('category', 'name', 'like', "%$search%");
            }))
            ->with(['category:id,name', 'author:id,name,role', 'forumReplies.author:id,name,role'])
            ->orderByDesc('is_pinned')->latest('id')
            ->paginate($request->integer('page_size', 10))
            ->through(function ($thread) {
                // Skip user dashboard appends when serializing forum authors.
                $thread->author?->setAppends([]);
                foreach ($thread->forumReplies as $reply) {
                    $reply->author?->setAppends([]);
                }

                return $thread;
            });
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'forum_category_id' => ['required', 'integer', Rule::exists('forum_categories', 'id')->where('is_active', true)],
            'title' => 'required|string|max:255',
            'content' => 'required|string|max:16000',
        ]);

        return response()->json($request->user()->forumThreads()->create($data), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(string $id)
    {
        $forumThread = ForumThread::findOrFail($id);

        return response()->json($forumThread, 200);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->validate([
            'user_id' => 'nullable|exists:users,id',
            'forum_category_id' => 'required|exists:forum_categories,id',
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'is_pinned' => 'boolean',
            'is_locked' => 'boolean',
        ]);

        $forumThread = ForumThread::findOrFail($id);
        $forumThread->update($request->all());

        return response()->json($forumThread, 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, string $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $forumThread = ForumThread::findOrFail($id);
        $forumThread->delete();

        return response()->json($forumThread, 200);
    }
}
