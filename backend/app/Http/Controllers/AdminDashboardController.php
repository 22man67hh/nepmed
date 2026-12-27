<?php

namespace App\Http\Controllers;

use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    private function students(): Builder
    {
        return DB::table('users')->where('role', 'user');
    }

    private function payments(): Builder
    {
        return DB::table('user_packages as p')
            ->join('users as u', 'u.id', '=', 'p.user_id')
            ->join('premium_packages as plan', 'plan.id', '=', 'p.premium_package_id')
            ->select('p.id', 'u.name', 'plan.name as package', 'p.price', 'p.payment_status as status', 'p.created_at')
            ->orderByDesc('p.id');
    }

    private function questions(): Builder
    {
        return DB::table('questions as q')->leftJoin('subjects as s', 's.uuid', '=', 'q.subject_id');
    }

    public function overview(Request $request)
    {
        $request->validate(['days' => 'sometimes|integer|in:7,30']);
        $days = $request->integer('days', 7);
        $start = today()->subDays($days - 1);
        $answers = DB::table('user_question_attempts')->whereIn('user_id', $this->students()->select('id'))
            ->where('created_at', '>=', $start);
        $exams = DB::table('exam_attempts')->whereIn('user_id', $this->students()->select('id'))
            ->where('completed_at', '>=', $start);
        $registrations = $this->students()->where('created_at', '>=', $start);

        // Include students who completed an exam without submitting an answer.
        $activity = (clone $answers)->selectRaw('user_id, DATE(created_at) as day')
            ->union((clone $exams)->selectRaw('user_id, DATE(completed_at) as day'));
        $active = DB::query()->fromSub($activity, 'activity');
        $daily = (clone $active)->groupBy('day')->selectRaw('day, COUNT(*) as total')->pluck('total', 'day');
        $joined = $registrations->selectRaw('DATE(created_at) as day, COUNT(*) as total')
            ->groupBy('day')->pluck('total', 'day');
        $completed = $exams->selectRaw('DATE(completed_at) as day, COUNT(*) as total')
            ->groupBy('day')->pluck('total', 'day');
        $series = collect(range(0, $days - 1))->map(function ($offset) use ($start, $daily, $joined, $completed) {
            $date = $start->copy()->addDays($offset)->toDateString();
            return [
                'date' => $date,
                'count' => (int) ($daily[$date] ?? 0),
                'joined' => (int) ($joined[$date] ?? 0),
                'completed' => (int) ($completed[$date] ?? 0),
            ];
        });

        return response()->json([
            'students' => $this->students()->count(),
            'questions' => DB::table('questions')->count(),
            'papers' => DB::table('question_sets')->count(),
            'registrations' => $series->sum('joined'),
            'active' => $active->distinct()->count('user_id'),
            'attempts' => $series->sum('completed'),
            'revenue' => (float) DB::table('user_packages')->where('payment_status', 'completed')->sum('price'),
            'subscriptions' => DB::table('user_packages')->where('payment_status', 'completed')
                ->where('is_active', true)->where(fn ($q) => $q->where('is_unlimited', true)->orWhere('end_date', '>=', now()))->count(),
            'series' => $series,
            'subjects' => $this->questions()->groupBy('s.name')->selectRaw('s.name, COUNT(*) as total')
                ->orderByDesc('total')->orderBy('s.name')->limit(8)->get(),
            'boards' => DB::table('exams as e')->leftJoin('question_sets as p', 'e.id', '=', 'p.exam_id')
                ->groupBy('e.id', 'e.name')->selectRaw('e.name, COUNT(p.id) as total')
                ->orderByDesc('total')->orderBy('e.name')->get(),
            'recent' => $this->questions()->orderByDesc('q.id')->limit(5)
                ->get(['q.id', 'q.question_text as title', 's.name as subject', 'q.created_at']),
            'payments' => $this->payments()->limit(5)->get(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function directory(Request $request, string $section)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'page' => 'sometimes|integer|min:1']);
        $term = '%'.trim((string) $request->input('search')).'%';
        $query = $section === 'students'
            ? $this->students()->select('id', 'name', 'email', 'created_at')->orderByDesc('id')
                ->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('email', 'like', $term))
            : $this->payments()->where(fn ($q) => $q->where('u.name', 'like', $term)->orWhere('plan.name', 'like', $term)
                ->orWhere('p.payment_status', 'like', $term));
        return response()->json($query->paginate(20))->header('Cache-Control', 'private, no-store');
    }

    public function search(Request $request)
    {
        $request->validate(['q' => 'required|string|max:100']);
        $term = '%'.$request->input('q').'%';
        return response()->json([
            'students' => $this->students()->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('email', 'like', $term))
                ->limit(5)->get(['id', 'name', 'email']),
            'papers' => DB::table('question_sets')->where('title', 'like', $term)->limit(5)->get(['id', 'title']),
            'questions' => DB::table('questions')->where('question_text', 'like', $term)->limit(5)->get(['id', 'question_text as title']),
        ])->header('Cache-Control', 'private, no-store');
    }
}
