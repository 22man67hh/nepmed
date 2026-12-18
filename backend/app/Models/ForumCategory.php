<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ForumCategory extends Model
{
    protected $casts = ['is_active' => 'boolean', 'sort_order' => 'integer'];

    protected $fillable = [
        'name',
        'slug',
        'is_active',
        'sort_order',
    ];

    public function forumThreads()
    {
        return $this->hasMany(ForumThread::class);
    }
}
