<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $defaults = json_decode(
            file_get_contents(database_path('data/landing-page-2026-12-07.json')),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        DB::transaction(function () use ($defaults) {
            $pages = DB::table('pages');
            $page = $pages->where('slug', 'landing-page')->lockForUpdate()->first();
            if ($page === null) {
                DB::table('pages')->insert([
                    'slug' => 'landing-page',
                    'title' => 'Landing page',
                    'content' => json_encode($defaults, JSON_THROW_ON_ERROR),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                return;
            }

            $content = json_decode($page->content ?? 'null', true, flags: JSON_THROW_ON_ERROR);
            if (is_string($content)) {
                $content = json_decode($content, true, flags: JSON_THROW_ON_ERROR);
            }
            $content = is_array($content) ? $content : [];
            $hero = $content['hero'] ?? [];
            if (is_array($hero)) {
                foreach (['heroTitle' => 'title', 'heroDescription' => 'subtitle'] as $field => $legacyField) {
                    if (!array_key_exists($field, $content) && array_key_exists($legacyField, $hero)) {
                        $content[$field] = $hero[$legacyField];
                    }
                }
            }

            $pages->where('id', $page->id)->update([
                'content' => json_encode($content + $defaults, JSON_THROW_ON_ERROR),
                'updated_at' => now(),
            ]);
        });
    }

    public function down(): void
    {
        // The page is editable after migration, so keep its saved content.
    }
};
