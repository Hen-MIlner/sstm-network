# Supabase

This folder holds the database changes applied to the live Supabase project. File names use the exact version numbers Supabase has on record, so the repo and the database agree.

- `migrations/20261201213429_add_likes_comments_notification_triggers.sql`: likes, comments, notification triggers
- `migrations/20261201213446_revoke_rpc_on_internal_trigger_functions.sql`: locks internal trigger functions
- `migrations/20261201214606_friendships_guard_and_accept_notification.sql`: friendship safety checks and accept notification

The original tables (profiles, posts, friendships, albums, photos, messages, notifications, timetable_entries, invite_codes) were created earlier in the Supabase SQL editor and are not recorded here.

In future, apply every database change as a migration and keep the file name equal to the version Supabase records.

The app needs these environment variables in Vercel (tick Production, Preview and Development):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

New environment variables only apply to new deployments, so redeploy after changing them.

Never commit `.env` files or a `service_role` / secret key. This repository is public.
