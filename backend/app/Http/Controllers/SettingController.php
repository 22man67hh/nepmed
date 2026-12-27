<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class SettingController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $settings = Setting::first();
        return response()->json($settings);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:255',
            'whatsapp' => 'nullable|string|max:255',
            'under_maintenance' => 'nullable',
            'logo' => 'nullable|image|max:2048',
            'favicon' => 'nullable|file|mimes:ico,png,jpg,jpeg,svg,webp,gif|max:1024',
        ]);

        $settings = Setting::first() ?? new Setting();
        $settings->fill([
            'name' => $validated['name'],
            'email' => $validated['email'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
            'description' => $validated['description'] ?? null,
            'whatsapp' => $validated['whatsapp'] ?? null,
            'under_maintenance' => $request->boolean('under_maintenance'),
        ]);

        if ($request->hasFile('logo')) {
            if ($settings->logo && str_starts_with($settings->logo, '/storage/')) {
                Storage::disk('public')->delete(substr($settings->logo, strlen('/storage/')));
            }
            $settings->logo = '/storage/' . $request->file('logo')->store('settings', 'public');
        }

        if ($request->hasFile('favicon')) {
            if ($settings->favicon && str_starts_with($settings->favicon, '/storage/')) {
                Storage::disk('public')->delete(substr($settings->favicon, strlen('/storage/')));
            }
            $settings->favicon = '/storage/' . $request->file('favicon')->store('settings', 'public');
        }

        $settings->save();
        return response()->json($settings);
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
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        //
    }
}
