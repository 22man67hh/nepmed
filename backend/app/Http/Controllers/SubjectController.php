<?php

namespace App\Http\Controllers;

use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SubjectController extends Controller
{
    public function index()
    {
        return response()->json([
            'status' => true,
            'subjects' => Subject::with(['exam', 'exams', 'questions'])->get(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validateSubject($request);
        $assignments = $data['exam_assignments'] ?? null;
        unset($data['exam_assignments']);
        $data['slug'] = Str::slug($data['name']);

        $subject = DB::transaction(function () use ($data, $assignments) {
            $subject = Subject::create($data);
            if ($assignments !== null) {
                $this->syncExams($subject, $assignments);
            }

            return $subject;
        });

        return response()->json([
            'message' => 'Subject created successfully',
            'subject' => $subject->load('exams'),
            'status' => true,
        ], 201);
    }

    public function show(string $id)
    {
        $subject = Subject::with('exams')->findOrFail($id);

        return response()->json([
            'status' => true,
            'subject' => $subject,
        ]);
    }

    public function update(Request $request, string $id)
    {
        $subject = Subject::findOrFail($id);
        $data = $this->validateSubject($request, $subject);
        $assignments = $data['exam_assignments'] ?? null;
        unset($data['exam_assignments']);

        $subject = DB::transaction(function () use ($id, $data, $assignments) {
            $subject = Subject::lockForUpdate()->findOrFail($id);
            $subject->update($data);
            if ($assignments !== null) {
                $this->syncExams($subject, $assignments);
            }

            return $subject;
        });

        return response()->json([
            'message' => 'Subject updated successfully',
            'subject' => $subject->load('exams'),
            'status' => true,
        ]);
    }

    public function destroy(string $id)
    {
        Subject::findOrFail($id)->delete();

        return response()->json([
            'status' => true,
            'message' => 'Subject deleted successfully',
        ]);
    }

    private function validateSubject(Request $request, ?Subject $subject = null): array
    {
        if ($request->has('exam_assignments')) {
            $user = $request->user('sanctum');
            abort_unless($user, 401, 'Sign in as an admin to manage exam assignments.');
            abort_unless($user->role === 'admin', 403, 'Only admins can manage exam assignments.');
        }

        $uniqueCode = Rule::unique('subjects', 'code');
        if ($subject) {
            $uniqueCode->ignore($subject);
        }

        return $request->validate([
            'name' => 'required|string|max:255',
            'code' => ['required', 'string', 'max:10', $uniqueCode],
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
            'exam_id' => 'nullable|exists:exams,id',
            'weight' => 'nullable|numeric|min:0|max:1000',
            'exam_assignments' => 'sometimes|array|list',
            'exam_assignments.*' => 'required|array:exam_id,weight',
            'exam_assignments.*.exam_id' => 'required|integer|distinct|exists:exams,id',
            'exam_assignments.*.weight' => 'nullable|numeric|decimal:0,2|min:0|max:999.99',
        ]);
    }

    private function syncExams(Subject $subject, array $assignments): void
    {
        $weights = [];
        foreach ($assignments as $assignment) {
            $weights[$assignment['exam_id']] = ['weight' => $assignment['weight'] ?? null];
        }

        $subject->exams()->sync($weights);

        // Keep the primary assignment available to callers that read the legacy columns.
        $primaryExamId = isset($weights[$subject->exam_id]) ? $subject->exam_id : array_key_first($weights);
        $subject->update([
            'exam_id' => $primaryExamId,
            'weight' => $weights[$primaryExamId]['weight'] ?? null,
        ]);
    }
}
