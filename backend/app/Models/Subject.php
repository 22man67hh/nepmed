<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Subject extends Model
{
    use HasUuids;

    protected $primaryKey = 'uuid';
    protected $keyType = 'string';
    public $incrementing = false;

    protected $guarded = [];

    public function uniqueIds(): array
    {
        return ['uuid'];
    }
    public function topics()
    {
        return $this->hasMany(Topic::class, 'subject_id', 'uuid');
    }
    public function exam()
    {
        return $this->belongsTo(Exam::class);
    }

    public function questions()
    {
        return $this->hasMany(Question::class, 'subject_id', 'uuid');
    }

    public function exams()
    {
        return $this->belongsToMany(Exam::class, 'exam_subjects', 'subject_id', 'exam_id')
            ->withPivot('weight')
            ->withTimestamps();
    }
}
