
### 1. Design tokens (put these in `src/index.css` under `@theme`)
- **One brand colour.** Pick a single primary, for example a deep medical teal/emerald (`#0F766E`-ish) or a confident indigo. Pick one and stay with it. Define a 50–950 scale as CSS variables, for example `--color-brand-500`.
- **One accent** used sparingly (for example warm amber or coral for streaks, highlights and "premium").
- **Neutrals:** a single neutral ramp (zinc *or* slate, not both). Dark mode surfaces should step up in lightness (`bg`, then `surface`, then `elevated`) instead of every layer being `slate-950` with a border.
- **Semantic colours:** success, warning, danger and info, used only for meaning (correct/incorrect answers, status badges).
- Replace the scattered `emerald`/`violet`/`indigo`/`teal`/`cyan`/`purple`/`#7f22fe` classes with the brand, accent and semantic tokens. Remove the `#7f22fe` `!important` override hacks from `index.css` once nothing depends on them, and check this visually.
- **Radius scale:** pick 2–3 values (for example 8px for inputs and buttons, 12px for cards, full for pills and avatars) and use them consistently.
- **Spacing:** use a 4px/8px rhythm. Use generous section padding on marketing pages (`py-20`–`py-28`) and comfortable density in the dashboard and admin (`p-5`/`p-6` cards).
- **Shadows:** in light mode, use subtle layered shadows instead of borders for elevation. In dark mode, use a 1px low-contrast border *or* a lighter surface, not both everywhere.

### 2. Typography
- Display: keep `Space Grotesk` (or swap it for something with more character, such as `Bricolage Grotesque`, `Plus Jakarta Sans` or `Manrope`) for headings only. Body: `Inter`.
- **Type scale:** 12 / 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48 / 60. **The minimum is 12px (`text-xs`).** Remove every `text-[8px]`, `text-[9px]` and `text-[10px]`. Use `text-[11px]` only for rare meta labels.
- Use sentence case by default. Keep `uppercase tracking-wide` only for small eyebrow labels and table headers, at most one per section.
- Weights: 400 for body, 500 for UI, 600 for headings, and 700 only for hero numbers and stats. Remove `font-black` from anything smaller than `text-2xl`.
- Use tight leading on large headings (`leading-tight`, `tracking-tight`) and relaxed leading on body copy. Limit body text to a readable line length (`max-w-prose` or about 65ch).
- Use `tabular-nums` for scores, timers, percentages and leaderboard ranks.

### 3. Components (style consistently across every page)
- **Buttons:** primary (solid brand), secondary (neutral surface), ghost and destructive. Consistent height (36/40/44px), padding and radius. Visible `focus-visible:ring`, hover and active press (`active:scale-[0.98]`), and disabled states.
- **Inputs, selects and textareas:** the same height and radius as buttons, a clear focus ring in the brand colour, placeholder contrast that passes WCAG AA, and labels above fields (not tiny uppercase).
- **Cards:** use them only where grouping is meaningful. Not every block needs a border. Use whitespace and headings to separate content.
- **Badges and pills:** soft tinted backgrounds (`bg-brand-500/10 text-brand-600`) rather than saturated fills.
- **Tables (admin):** sticky header, zebra or hover rows, right-aligned numbers, comfortable row height (44–52px) and an empty state.
- **Empty, loading and error states:** use a skeleton shimmer instead of a bare spinner where possible, and a friendly empty state with one clear action.
- **Icons:** one consistent size per context (16px inline, 20px nav). Remove purely decorative icons that sit beside every heading or label.

### 4. Landing page (`LandingPage.tsx`, `LeadershipCards.tsx`, `AboutUsView.tsx`, `SubscriptionView.tsx`, `ReferEarnView.tsx`)
- **Hero:** a strong, large headline (48–60px desktop) with one word or phrase in the brand colour or underlined with an accent. Use a short subheading, then one primary CTA plus one secondary CTA. Make the existing interactive sample-question simulator the visual centrepiece: style it as a realistic, crisp exam UI card with a slight tilt or offset and a soft shadow, as if it were a product screenshot. Remove generic blurred gradient blobs. If you want a background, use a subtle grid or dot pattern, or a single soft radial tint.
- **Social proof strip** directly under the hero: exam names (MECEE, NMCLE, NLEN, Loksewa, IOE) as a muted logo-style row, plus 2–3 big numbers (questions, students, pass rate), rendered from existing data.
- **Features:** break the "3 identical icon cards" pattern. Use a **bento grid** with mixed tile sizes, or alternating left/right rows with a visual on one side. Each tile should show a real mini UI (a progress bar, a streak flame, a leaderboard row) using only CSS and markup.
- **Exam cards:** a consistent image aspect ratio, a gradient scrim for readable text, a hover lift with an image zoom, and clear "questions count / price / CTA".
- **Pricing:** a highlighted recommended plan (brand border plus a "Most popular" ribbon), aligned feature lists with check icons, and the price in large tabular numbers.
- **Testimonials and leadership:** real-feeling cards with avatar, name, role and institution. Vary the layout (for example a marquee or a masonry layout) instead of a rigid grid.
- **Footer:** a proper multi-column footer with muted text and good spacing.
- **Navbar:** sticky, with a translucent `backdrop-blur` background *only* on scroll, a clear active state and a polished mobile menu.
- **Motion:** subtle and purposeful. Fade up on scroll into view (`whileInView`, once, about 0.4s, a small y-offset), staggered children, and hover micro-interactions. Respect `prefers-reduced-motion`. No infinite bouncing or pulsing except one small "live" indicator at most.

### 5. User dashboard (`DashboardView.tsx`, `Sidebar.tsx`, `PracticeView.tsx`, `PracticeSession.tsx`, `TestHistoryView.tsx`, `LeaderboardView.tsx`, `BookmarksView.tsx`, `ForumView.tsx`, `ExamSpecificView.tsx`, `LibrarySidebarView.tsx`, `AITutorModal.tsx`, `LoginScreen.tsx`)
- **Sidebar:** a clean nav with grouped sections, a 20px icon plus a 14px label, an active item with a brand-tinted background and a left indicator bar, and a collapsed state that still works if one exists.
- **Dashboard header:** a personal greeting, today's goal or streak as a hero "focus" card (the one place that can be colourful), then a KPI row with consistent stat tiles (label, big number, delta or trend).
- **Charts and progress:** thin, rounded progress bars and rings in the brand colour, muted tracks, and no rainbow colouring.
- **Practice session:** treat it like a distraction-free exam screen. Large readable question text (18px), option rows with generous padding and a clear selected state, and correct/incorrect states using the semantic colours with an explanation panel that slides in. Put the timer and the question navigator in a calm top or side bar.
- **Leaderboard:** a podium treatment for the top 3, then clean rows with rank, avatar, name, score (tabular) and a highlighted "you" row.
- **Forum:** a readable thread list (title 16px/600, meta 12–13px muted) with avatars and reply counts.
- **Login and sign-up:** a split layout (form on one side, brand visual or testimonial on the other). Keep the form fields, handlers and validation exactly as they are.

### 6. Admin panel (`AdminPanel.tsx`, `CustomAdminPanel.tsx`, `CmsControlPanel.tsx`, `AdminLoginScreen.tsx`, everything in `components/admin/`, `RichTextEditor.tsx`)
- The admin side should feel like a professional internal tool (in the style of Linear or Retool): a denser layout, a neutral palette, and the brand colour only for primary actions and active states.
- A consistent page header pattern: title, description, then primary actions on the right, with filters and search in a toolbar row below.
- Tabs: an underline or segmented-control style, consistent across all admin tabs.
- Tables and lists: see the table rules above. Show bulk actions in a sticky bar when rows are selected (only if this feature already exists; don't add logic).
- Forms and overlays (`EditSetOverlay`, `JsonVisualEditor`, `PagesManagerTab`): sectioned forms with headings, 2-column layouts on wide screens, a sticky footer with Save/Cancel, and modals with a proper backdrop, focus styling and 12–16px radius.
- Status badges (review queue, flagged issues, premium) use the semantic tint colours.

### 7. Quality bar
- **Responsive:** test at 360px, 768px, 1024px and 1440px. No horizontal scroll and no overlapping text. Touch targets must be at least 40px.
- **Accessibility:** text contrast must meet WCAG AA in *both* themes. Visible focus states on every interactive element. Don't rely on colour alone for correct/incorrect (keep the icon and label).
- **Consistency:** the same component must look the same everywhere. If a pattern repeats in 3 or more places, give it one consistent class recipe. You may add small presentational helper classes to `index.css` with `@layer components`, but don't create new React component files.
- **No AI clichés:** no sparkle emoji or ✨ in headings, no gratuitous gradient text on every heading (one use at most), no glassmorphism everywhere, no "Unlock your potential" filler, and no rainbow icon backgrounds.

## Process
1. Start with `src/index.css`: tokens, base typography, focus styles, scrollbar and the removal of the `!important` hacks. Show me the token set before you continue.
2. Then go file by file in this order: `Sidebar` → `DashboardView` → `PracticeView` / `PracticeSession` → the other user views → `LandingPage` and its marketing subcomponents → `LoginScreen` / `AdminLoginScreen` → `AdminPanel` / `CustomAdminPanel` / `CmsControlPanel` → the `admin/*` tabs.
3. For each file: change only `className` strings, styling and presentational markup, then run `npm run lint`, then review `git diff` to confirm there are no logic or comment changes.
4. At the end, give me a short summary per file of what changed visually, and confirm explicitly that no handlers, state, props, data flow or commented code were modified.