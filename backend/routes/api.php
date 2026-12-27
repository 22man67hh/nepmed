<?php

use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\ExamAttemptController;
use App\Http\Controllers\PageController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::post('/login', [App\Http\Controllers\LoginController::class, 'login']);
Route::post('/admin-login', [App\Http\Controllers\LoginController::class, 'adminLogin']);
Route::post('/logout', [App\Http\Controllers\LoginController::class, 'logout'])->middleware('auth:sanctum');
Route::post('/register', [App\Http\Controllers\LoginController::class, 'register']);
Route::get('/me', [App\Http\Controllers\LoginController::class, 'me'])->middleware('auth:sanctum');
Route::post('/verify-otp', [App\Http\Controllers\LoginController::class, 'verifyOtp']);
Route::post('/resend-otp', [App\Http\Controllers\LoginController::class, 'resendOtp'])->middleware('throttle:5,1');
Route::post('/callback/google', [App\Http\Controllers\LoginController::class, 'handleGoogleCallback']);
// Public read-only catalog & content endpoints
Route::apiResource('subjects', App\Http\Controllers\SubjectController::class)->only(['index', 'show']);
Route::apiResource('exams', App\Http\Controllers\ExamController::class)->only(['index', 'show']);
Route::apiResource('topics', App\Http\Controllers\TopicController::class)->only(['index', 'show']);
Route::apiResource('questions', App\Http\Controllers\QuestionController::class)->only(['index', 'show']);
Route::apiResource('question-sets', App\Http\Controllers\QuestionSetController::class)->only(['index', 'show']);
Route::apiResource('premium-packages', App\Http\Controllers\PremiumPackageController::class)->only(['index', 'show']);
Route::apiResource('pages', PageController::class)->only(['index', 'show']);
Route::apiResource('teams', App\Http\Controllers\TeamController::class)->only(['index', 'show']);
Route::apiResource('settings', App\Http\Controllers\SettingController::class)->only(['index']);

// Authenticated student & user endpoints
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/question-sets/{questionSet}/timed-attempt', [ExamAttemptController::class, 'start']);
    Route::get('/question-sets/timed-attempts/{attempt}', [ExamAttemptController::class, 'show'])->whereNumber('attempt');
    Route::put('/question-sets/timed-attempts/{attempt}/answer', [ExamAttemptController::class, 'answer'])->whereNumber('attempt');
    Route::post('/question-sets/timed-attempts/{attempt}/submit', [ExamAttemptController::class, 'submit'])->whereNumber('attempt');
    Route::get('/exam-attempts/{attempt}', [ExamAttemptController::class, 'show'])->whereNumber('attempt');
    Route::put('/exam-attempts/{attempt}/answer', [ExamAttemptController::class, 'answer'])->whereNumber('attempt');
    Route::post('/exam-attempts/{attempt}/submit', [ExamAttemptController::class, 'submit'])->whereNumber('attempt');

    Route::post('/question-attempts', [App\Http\Controllers\QuestionAttemptControllelr::class, 'userQuestionAttempt']);
    Route::get('/my-history', [App\Http\Controllers\QuestionAttemptControllelr::class, 'myHistory']);

    // Initiate payment from frontend
    Route::post('/payment/khalti/initiate', [App\Http\Controllers\PaymentController::class, 'initiateKhalti']);
    Route::apiResource('forum-threads', App\Http\Controllers\ForumThreadController::class);
    Route::apiResource('forum-replies', App\Http\Controllers\Forumreplycontroller::class);
    Route::apiResource('forum-categories', App\Http\Controllers\ForumCategoryController::class)->only(['index', 'show']);
});

// Admin-only management endpoints
Route::middleware(['auth:sanctum', 'admin'])->group(function () {
    Route::get('/admin-insights', [AdminDashboardController::class, 'overview']);
    Route::get('/admin-insights/search', [AdminDashboardController::class, 'search']);
    Route::get('/admin-insights/{section}', [AdminDashboardController::class, 'directory'])
        ->whereIn('section', ['students', 'transactions']);
    Route::apiResource('subjects', App\Http\Controllers\SubjectController::class)->except(['index', 'show']);
    Route::apiResource('exams', App\Http\Controllers\ExamController::class)->except(['index', 'show']);
    Route::post('/topics/bulk', [App\Http\Controllers\TopicController::class, 'bulkSync']);
    Route::apiResource('topics', App\Http\Controllers\TopicController::class)->except(['index', 'show']);
    Route::apiResource('questions', App\Http\Controllers\QuestionController::class)->except(['index', 'show']);
    Route::post('/question-import', [App\Http\Controllers\QuestionController::class, 'singleStore']);
    Route::post('/question-sets/{questionSet}/import', [App\Http\Controllers\QuestionSetController::class, 'importQuestions']);
    Route::apiResource('question-sets', App\Http\Controllers\QuestionSetController::class)->except(['index', 'show']);
    Route::apiResource('premium-packages', App\Http\Controllers\PremiumPackageController::class)->except(['index', 'show']);
    Route::apiResource('pages', PageController::class)->except(['index', 'show']);
    Route::apiResource('teams', App\Http\Controllers\TeamController::class)->except(['index', 'show']);
    Route::apiResource('settings', App\Http\Controllers\SettingController::class)->except(['index']);
    Route::post('/sync-subjects', [App\Http\Controllers\ForumCategoryController::class, 'syncSubjects']);
    Route::apiResource('forum-categories', App\Http\Controllers\ForumCategoryController::class)->except(['index', 'show']);
});

Route::get('/leaderboard', [App\Http\Controllers\QuestionAttemptControllelr::class, 'leaderboard']);

// Khalti redirect callback (no auth middleware because Khalti redirects the user directly here)
Route::get('/payment/callback', [App\Http\Controllers\PaymentController::class, 'verifyKhalti'])->name('payment.callback');
