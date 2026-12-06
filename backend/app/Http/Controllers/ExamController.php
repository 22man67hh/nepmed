<?php

namespace App\Http\Controllers;

use App\Models\Exam;
use Illuminate\Http\Request;

class ExamController extends Controller
{
    public function index()
    {
        return response()->json([
            'status' => true,
            'exams' => Exam::all()
        ]);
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
        $data =   $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif,svg|max:2048',
        ]);
        $data['slug'] = \Str::slug($data['name']);
        if ($request->hasFile('image')) {
            $image = $request->file('image');
            $imageName = time() . '.' . $image->getClientOriginalExtension();
            $image->move(public_path('images/exams'), $imageName);
            $data['image'] = 'images/exams/' . $imageName;
        }
        $exam = \App\Models\Exam::create($data);
        return response()->json([
            'message' => 'Exam created successfully',
            'exam' => $exam,
            'status' => true

        ], 201);
    }

    public function show(string $id)
    {
        $exam = Exam::findOrFail($id);
        return response()->json([
            'status' => true,
            'exam' => $exam
        ]);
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
    public function update(Request $request,  $id)
    {


        $exam = Exam::findOrFail($id);

        $data =    $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif,svg|max:2048',
        ]);
        $data['slug'] = \Str::slug($data['name']);
        if ($request->hasFile('image')) {


            if ($exam->image && file_exists(public_path($exam->image))) {
                unlink(public_path($exam->image));
            }

            $image = $request->file('image');
            $imageName = time() . '.' . $image->getClientOriginalExtension();
            $image->move(public_path('images/exams'), $imageName);
            $data['image'] = 'images/exams/' . $imageName;
        }
        $exam->update($data);

        return response()->json([
            'message' => 'Exam updated successfully',
            'exam' => $exam,
            'status' => true
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        $exam = Exam::findOrFail($id);
        $exam->delete();
        return response()->json([
            'message' => 'Exam deleted successfully',
            'status' => true
        ], 200);
    }
}
