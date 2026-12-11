<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

    //   User::updateOrCreate([
    //         'email' => 'prepzaanepal@practice.com',
    //   ], [
    //         'name' => 'Manish Acharya',
    //         'password' => bcrypt('password'),
    //         'email_verified_at' => now(),
    //         'role' => 'admin',
    //         'status' => 'active'
    //   ]);


      $this->call(ExamSubjectSeeder::class);
    }
}
