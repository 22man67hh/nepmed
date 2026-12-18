<?php

namespace App\Http\Controllers;

use App\Models\ForumReply;
use App\Models\ForumThread;
use Illuminate\Http\Request;

class Forumreplycontroller extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $forumThread = ForumThread::whereRelation('category', 'is_active', true)->findOrFail($request->query('forum_thread_id'));
        $forumReplies = $forumThread->forumReplies()->paginate($request->query('page_size', 10));

        return response()->json($forumReplies, 200);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'forum_thread_id' => 'required|integer|exists:forum_threads,id',
            'content' => 'required|string|max:16000',
        ]);
        $thread = ForumThread::whereRelation('category', 'is_active', true)->findOrFail($data['forum_thread_id']);
        abort_if($thread->is_locked, 409, 'This discussion is locked.');

        return response()->json($request->user()->forumReplies()->create($data), 201);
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
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->validate([
            'user_id' => 'nullable|exists:users,id',
            'forum_thread_id' => 'required|exists:forum_threads,id',
            'content' => 'required|string',
        ]);

        $forumReply = ForumReply::findOrFail($id);
        $forumReply->update($request->all());

        return response()->json($forumReply, 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, string $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $forumReply = ForumReply::findOrFail($id);
        $forumReply->delete();

        return response()->json($forumReply, 200);
    }
}
