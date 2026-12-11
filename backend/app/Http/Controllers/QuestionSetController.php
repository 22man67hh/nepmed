<?php

namespace App\Http\Controllers;

use App\Models\QuestionSet;
use App\Models\Question;
use App\Models\Subject;
use App\Models\Topic;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Str;

class QuestionSetController extends Controller
{



public function index(Request $request)
{
$filters=$request->only(['search','exam_id','isFree']);

    $sets=QuestionSet::filter($filters)->withCount('questions')->latest()->paginate(10);
    return response()->json([
        'sets'=>$sets,
        'status'=>true
    ]);

}


    public function store(Request $request)
    {
        $data = $request->validate([
            'exam_id' => 'required|exists:exams,id',
            'title' => 'required|string',
            'type' => 'required|in:mock-test,past-year',
            'is_free' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0',
            'year_or_date' => 'nullable|string',
            'duration_minutes' => 'required|numeric|min:1',
            'correct_marks' => 'nullable|numeric|min:0',
            'incorrect_marks' => 'nullable|numeric|min:0',
            'province' => 'nullable|string',
            'question_ids' => 'sometimes|array',
            'question_ids.*' => 'nullable|integer|exists:questions,id',
            'questions' => 'sometimes|array|min:1|list',
            ...$this->importQuestionRules(),
        ]);

        $questionIds = array_values($data['question_ids'] ?? []);
        $csvQuestions = $data['questions'] ?? [];
        unset($data['question_ids'], $data['questions']);
        if (!empty($data['is_free'])) {
            $data['price'] = 0;
        }

        // A null entry reserves that position for the next imported CSV question.
        $importSlots = count(array_filter($questionIds, fn ($id) => $id === null));
        if ($importSlots !== count($csvQuestions)) {
            throw ValidationException::withMessages([
                'question_ids' => ['The question order must include one slot for each CSV row.'],
            ]);
        }

        return DB::transaction(function () use ($data, $questionIds, $csvQuestions) {
            $set = QuestionSet::create($data);
            $imported = $this->createImportedQuestions($csvQuestions);
            $importIndex = 0;
            $links = [];

            foreach ($questionIds as $index => $questionId) {
                $link = ['sort_order' => $index + 1];
                if ($questionId === null) {
                    $questionId = $imported[$importIndex]->id;
                    $link['source_refernce'] = $csvQuestions[$importIndex]['sourceReference'] ?? null;
                    $importIndex++;
                }
                $links[$questionId] = $link;
            }

            $set->questions()->sync($links);

            return response()->json([
                'set' => $this->loadSetQuestions($set),
                'imported_question_ids' => array_map(fn (Question $question) => $question->id, $imported),
                'status' => true,
            ]);
        });
    }

    public function importQuestions(Request $request, QuestionSet $questionSet)
    {
        $data = $request->validate([
            'questions' => 'required|array|min:1|list',
            ...$this->importQuestionRules(),
        ]);

        [$imported, $count] = DB::transaction(function () use ($data, $questionSet) {
            $set = QuestionSet::query()->lockForUpdate()->findOrFail($questionSet->id);
            $order = $set->questions()->max('question_set_questions.sort_order') ?? 0;
            $questions = $this->createImportedQuestions($data['questions']);
            $links = [];

            foreach ($questions as $index => $question) {
                $links[$question->id] = [
                    'sort_order' => ++$order,
                    'source_refernce' => $data['questions'][$index]['sourceReference'] ?? null,
                ];
            }
            $set->questions()->attach($links);

            return [
                (new Collection($questions))->load('options', 'subject', 'topic'),
                $set->questions()->count(),
            ];
        });

        return response()->json([
            'status' => true,
            'message' => "Successfully imported {$imported->count()} questions to the question set.",
            'questions' => $imported,
            'questions_count' => $count,
        ]);
    }

    private function importQuestionRules(): array
    {
        return [
            'questions.*.questionText' => 'required|string',
            'questions.*.explanation' => 'required|string',
            'questions.*.subjectName' => 'required|string',
            'questions.*.topicName' => 'required|string',
            'questions.*.options' => 'required|array|min:4',
            'questions.*.options.*.optionText' => 'required|string',
            'questions.*.options.*.isCorrect' => 'required|boolean',
            'questions.*.options.*.optionIndex' => 'required|integer',
            'questions.*.sourceReference' => 'nullable|string',
        ];
    }

    /** @return list<Question> */
    private function createImportedQuestions(array $rows): array
    {
        if ($rows === []) {
            return [];
        }

        $subjects = Subject::all()->keyBy(fn (Subject $subject) => strtolower($subject->name));
        $questions = [];
        $errors = [];

        foreach ($rows as $index => $row) {
            $rowNumber = $index + 1;
            $correctCount = collect($row['options'])->where('isCorrect', true)->count();
            if ($correctCount !== 1) {
                $errors["questions.{$index}.options"] = ["Row {$rowNumber}: Exactly one option must be correct."];
                continue;
            }

         $subjectName = trim($row['subjectName']);

$subject = $subjects->get(strtolower($subjectName))
    ?? Subject::where('code', $subjectName)->first();

if (!$subject) {
    $subject = Subject::create([
        'name' => $subjectName,
        'code' => Str::slug($subjectName),
    ]);

    $subjects->put(strtolower($subjectName), $subject);
}
            $topic = Topic::firstOrCreate([
                'subject_id' => $subject->uuid,
                'name' => trim($row['topicName']),
            ]);

            $question = Question::create([
                'subject_id' => $subject->uuid,
                'topic_id' => $topic->id,
                'question_text' => trim($row['questionText']),
                'explanation' => trim($row['explanation']),
            ]);

            $question->options()->createMany(array_map(fn ($option) => [
                'option_text' => $option['optionText'],
                'is_correct' => $option['isCorrect'],
                'option_index' => $option['optionIndex'],
            ], $row['options']));

            $questions[] = $question;
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $questions;
    }

    private function loadSetQuestions(QuestionSet $set): QuestionSet
    {
        return $set->load([
            'questions' => fn ($query) => $query->orderBy('question_set_questions.sort_order'),
            'questions.options',
            'questions.subject',
            'questions.topic',
        ]);
    }

    public function show(QuestionSet $questionSet)
    {
        return response()->json([
            'set' => $this->loadSetQuestions($questionSet),
            'status' => true,
        ]);
    }

public function update(Request $request, QuestionSet $questionSet)
{
    $data = $request->validate([
        'exam_id'           => 'sometimes|required|exists:exams,id',
        'title'             => 'sometimes|required|string',
        'type'              => 'sometimes|required|in:mock-test,past-year',
        'is_free'           => 'nullable|boolean',
        'price'             => 'nullable|numeric|min:0',
        'year_or_date'      => 'nullable|string',
        'duration_minutes'  => 'nullable|numeric|min:1',
        'correct_marks'     => 'nullable|numeric|min:0',
        'incorrect_marks'   => 'nullable|numeric|min:0',
        'province'          => 'nullable|string'
    ]);

    if (isset($data['is_free']) && $data['is_free'] == true) {
        $data['price'] = 0;
    }

    $questionSet->update($data);

    if ($request->has('question_ids')) {
        $syncData = [];
        foreach ($request->input('question_ids') as $index => $qId) {
            $syncData[$qId] = ['sort_order' => $index + 1];
        }
        $questionSet->questions()->sync($syncData);
    }

    return response()->json([
        'set'    => $questionSet->fresh()->load('questions'),
        'status' => true
    ]);
}

public function destroy(QuestionSet $questionSet)
{
    // Detach all questions from the pivot table first
    $questionSet->questions()->detach();
    $questionSet->delete();

    return response()->json([
        'status'  => true,
        'message' => 'Question set deleted successfully.'
    ]);
}
}
