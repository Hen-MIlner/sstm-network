import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { createPost } from './actions';
import PostCard, { nameOf, type Author, type FeedComment, type Post } from './PostCard';

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading SSTM Network...</p>
    </main>
  );
}

async function AuthenticatedFeed() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const { data: postRows } = await supabase
    .from('posts')
    .select('id, author_id, body, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  const posts: Post[] = postRows ?? [];
  const postIds = posts.map((p) => p.id);

  const [likesRes, commentsRes] = await Promise.all([
    supabase.from('likes').select('post_id, user_id').in('post_id', postIds),
    supabase
      .from('comments')
      .select('id, post_id, author_id, body, created_at')
      .in('post_id', postIds)
      .order('created_at', { ascending: true }),
  ]);
  const likes: { post_id: string; user_id: string }[] = likesRes.data ?? [];
  const comments: FeedComment[] = commentsRes.data ?? [];

  const profileIds = Array.from(new Set([...posts.map((p) => p.author_id), ...comments.map((c) => c.author_id)]));
  const { data: profileRows } = await supabase
    .from('profiles')
    .select('id, username, display_name')
    .in('id', profileIds);
  const names = new Map<string, string>(
    ((profileRows ?? []) as Author[]).map((a): [string, string] => [a.id, nameOf(a)]),
  );

  return (
    <AppShell>
      <div className='flex flex-col gap-4'>
        <form action={createPost} className='card'>
          <textarea
            name='body'
            required
            maxLength={2000}
            className='input min-h-24 py-2'
            placeholder='What is on your mind?'
          />
          <button type='submit' className='btn btn-primary mt-2'>Post</button>
        </form>

        {posts.length === 0 ? (
          <div className='card text-center text-sm text-muted'>No posts yet. Be the first to post!</div>
        ) : (
          posts.map((post) => {
            const postLikes = likes.filter((l) => l.post_id === post.id);
            return (
              <PostCard
                key={post.id}
                post={post}
                authorName={names.get(post.author_id) ?? 'Student'}
                likeCount={postLikes.length}
                liked={postLikes.some((l) => l.user_id === user.id)}
                comments={comments.filter((c) => c.post_id === post.id)}
                names={names}
                isOwn={post.author_id === user.id}
                userId={user.id}
              />
            );
          })
        )}
      </div>
    </AppShell>
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedFeed />
    </Suspense>
  );
}
