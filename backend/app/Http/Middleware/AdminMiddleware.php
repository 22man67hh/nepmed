<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class AdminMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (!Auth::check()) {
            return response()->json([
                'message' => 'Unauthenticated.',
                'status' => false
            ], 401);
        }

        if (Auth::user()->role !== 'admin') {
            return response()->json([
                'message' => 'You are not an admin',
                'status' => false
            ], 403);
        }

        return $next($request);
    }
}
