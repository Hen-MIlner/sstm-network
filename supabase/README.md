# Supabase

This folder holds records of the database changes applied to the live Supabase project.

- `migrations/001_likes_comments.sql`: likes, comments, notification triggers
- `migrations/002_friendships_guard.sql`: friendship safety checks and accept notification

The app needs these environment variables in Vercel (tick Production, Preview and Development):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

New environment variables only apply to new deployments, so redeploy after changing them.

Never commit `.env` files or a `service_role` / secret key. This repository is public.
