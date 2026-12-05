# The V-Zone Coherence: Next.js rebuild

Next.js 16 (App Router) · Supabase (Postgres, auth, file storage) · PayPal · Vimeo · Brevo · Jitsi · Vercel

## Setup (about 30 minutes)

1. **Supabase**: create a project, open the SQL editor and run `supabase/schema.sql`.
   Then in Authentication → URL configuration set the Site URL to your domain and add `https://YOURDOMAIN/auth/callback` as a redirect URL.
   For an existing project, run `supabase/migrations/20261025_vzone_start_presale.sql`, `supabase/migrations/20261025_direct_video_upload.sql` and `supabase/migrations/20261204_lesson_sections_site_settings.sql` and `supabase/migrations/20261205_bunny_video.sql` (in that order) instead of re-running the full schema.
2. **Env vars**: copy `.env.example` to `.env.local` and fill it in (Supabase keys, PayPal, Brevo, `CRON_SECRET`).
3. `npm install && npm run dev`
4. Sign up on the site with Vilma's email, then in the SQL editor run:
   `update public.profiles set role = 'admin' where email = 'vilma@example.com';`
   She now sees "Instructor" in the header and gets the admin area at `/admin`.
5. **Deploy**: push to GitHub, import in Vercel, paste the same env vars, then add the domain `vzonecoherence.com` in Vercel → Domains and point the DNS records it shows.
6. **PayPal**: create a REST app at developer.paypal.com. Test with sandbox credentials (`PAYPAL_ENV=sandbox`), then switch to live credentials and `PAYPAL_ENV=live`.
7. **Brevo**: create a contact list, put its numeric id in `BREVO_LIST_ID`, add an API key, and verify the sender email/domain.
8. **Images**: the logo and Vilma photo in `public/images/` were cropped from screenshots (low resolution). Replace `logo.png` and `vilma.jpg` with the originals, and swap `pose-1..3.svg` for the real pose photos. To give a program card a background photo, paste an image URL in its "Cover image URL" field in the admin.

## How each agreed feature is covered

| Feature | Where |
|---|---|
| Add/remove course, content | `/admin/courses`, edit page: direct video-file upload (MP4, WebM, MOV), descriptions, thumbnails, documents, order, delete |
| Allow preview | Per video and per document toggle: free preview, public without login. Any number of lessons can be previews (V-Zone Start: Lessons 1 and 2) and each shows a gold “Learn more” button to the program page |
| Lesson groups | Each lesson can have a group name and note (e.g. “Phase 1 — Foundation”); the program page and the player sidebar show them as headings. Lessons can be created before their video exists and the video attached later |
| Homepage film | Admin → Homepage film: paste a Vimeo, YouTube or direct .mp4 link and a caption; it replaces the three pictures on the home page |
| Add/remove client | `/admin/clients`: invites by email, gives/removes access, deletes client |
| Access statistics | `/admin/stats` (per video: views, unique viewers, time watched) and per client page |
| Online classes | `/admin/live` schedules; rooms open at `/live/[id]` (embedded Jitsi) |
| Purchase, promo code | Cart → PayPal. Promo codes (percent or fixed, max uses, expiry) at `/admin/promos`. Prices are always computed on the server |
| V-Zone Start pre-sale | In Admin → Courses, set a launch date and a lower pre-launch price. Before launch, only the first video marked “Free preview” can play; purchasers receive confirmation, see their reserved place in My classes, and receive an email when the scheduled launch notification runs. |
| Watch in order | Enforced in the database (`can_watch`): a video unlocks when the previous one reaches 90% |
| Reminders | Per-video reminders, live class and meeting reminders, plus a nudge to inactive learners (`/api/cron/reminders`) |
| Preview/download documents | Private storage, short-lived signed links, per-document download switch |
| Meetings schedule | `/account/schedule`: clients add meetings, see live classes, join rooms |
| Newsletter | Footer + signup checkbox → Brevo list. Admin can send an update at `/admin/newsletter` |
| Contact form | Same fields as the old site; saved and emailed to `CONTACT_TO_EMAIL` |

## Things to know

- **Reminder timing**: `vercel.json` runs the cron once a day (Vercel Hobby limit). For 1-hour-before reminders, either use Vercel Pro (`*/15 * * * *`) or point a free service like cron-job.org at `GET /api/cron/reminders` every 10 minutes with header `Authorization: Bearer <CRON_SECRET>`.
- **Bunny Stream (recommended for the paid lessons)**: create a free-trial account at bunny.net, then Stream → Add Video Library. In the library's **Security** page add `vzonecoherence.com` and your `.vercel.app` address under *Allowed domains*, turn on *Embed view token authentication*, and copy the *Token authentication key* into `BUNNY_TOKEN_KEY` (and the library number into `BUNNY_LIBRARY_ID`) in Vercel. Upload videos in the Bunny dashboard (drag and drop), open a video and copy its **Play** link, then in Admin → Courses → (program) → *Add or attach a video* choose the lesson and paste the link. Links the site hands out are signed and expire after 4 hours.
- **Cover pictures**: use *Upload picture* in the admin (stored in the public `covers` bucket); no URLs to paste.
- **Big videos**: Supabase's free plan limits storage and file size (check your plan). For a 700 MB film or 25+ workout videos, put the videos on Vimeo (or similar) and paste the links; direct uploads in the admin are fine for small files. The 742 MB homepage film should be hosted on Vimeo/YouTube or compressed first.
- **Video uploads**: upload MP4, WebM, or MOV files (up to 500 MB) directly from the course editor. Files stay in the private Supabase `videos` bucket and are served using short-lived links only after the viewer’s access is checked. The V-Zone Start cosmic image is used as the video thumbnail when no custom thumbnail URL is provided.
- **Live classes**: the public `meet.jit.si` server limits embedded calls. For real use, self-host Jitsi or use 8x8 JaaS and set `NEXT_PUBLIC_JITSI_DOMAIN` (JaaS also needs JWT tokens, which are not implemented yet).
- **Cover images** are pasted as URLs for now (no upload UI).
- **V-Zone Start setup**: the supplied cosmic artwork is the default Start cover and fallback video cover. In Admin → Courses → V-Zone Start, add “Welcome to V-Zone Start” as the first video, paste its supplied description, and turn on “Free preview.” Add “V-Zone Tools” second with its supplied description; it stays locked until the course launch date.
- **Pre-sale defaults**: the schema/migration uses a $200 pre-launch price for the existing $300 V-Zone Start course and the next November 1 launch date. Both are editable in Admin → Courses before publishing the offer.
- The seed data creates the four offers from the old site (Start $300, Embody $500, ONE by application, LIVE $1). Edit prices and text in the admin.
