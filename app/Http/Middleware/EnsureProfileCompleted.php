<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureProfileCompleted
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->isClient() && ! $user->hasCompletedProfile()) {
            if (! $request->routeIs('profile.complete.*', 'profile.all-set', 'profile.continue', 'logout')) {
                return redirect()->route('profile.complete.edit');
            }
        }

        return $next($request);
    }
}
