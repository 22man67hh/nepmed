<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ForumThread extends Model
{
    use SoftDeletes;

    public function author()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function category()
    {
        return $this->belongsTo(ForumCategory::class, 'forum_category_id');
    }

    protected $fillable = [
        'user_id',
        'forum_category_id',
        'title',
        'content',
        'is_pinned',
        'is_locked',
    ];

    public function forumReplies()
    {
        return $this->hasMany(ForumReply::class, 'forum_thread_id', 'id');
    }
}
