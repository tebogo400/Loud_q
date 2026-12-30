# Loud_q

A mobile-first, installable social PWA for accounts, photo/video posts, likes, comments, follows, and real-time direct messages with voice notes.

## Connect Supabase

1. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open the project's **SQL Editor**, paste in `supabase/schema.sql`, and run it once.
3. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy anon key).
4. Put those values in `supabase/config.js` as `SUPABASE_URL` and `SUPABASE_ANON_KEY`. These are public browser credentials; never use the service-role key.
5. In **Authentication → URL Configuration**, set the site URL to your published app URL and add that same URL to the redirect allow list.
6. Enable email/password sign-in in **Authentication → Sign In / Providers**.

Supabase's free tier is enough to get started. The project keeps accounts, posts, follows, comments, and messages online; uploaded post media and voice notes live in Supabase Storage. Post media is capped at 50 MB and voice notes at 20 MB. Review your Supabase storage and bandwidth limits before inviting many users.

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`. Browser microphone access requires HTTPS or localhost.

## Publish and install

The GitHub Actions workflow publishes the site to GitHub Pages after pushes to `main`. Enable **Settings → Pages → Build and deployment → GitHub Actions** once. Once the site is live, open it in a supported browser and choose **Install app** (or **Add to Home Screen** on iOS) for an app-like install. This is an installable web app, not an App Store or Play Store package.
