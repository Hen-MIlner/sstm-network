import Link from 'next/link';
import { addComment, deletePost, toggleLike } from './actions';

export type Post = { id: string; author_id: string; body: string; created_at: string };
export type Author = { id: string; username: string | null; display_name: string | null };
export type FeedComment = { id: string; post_id: string; author_id: string; body: string; created_at: string };

export function nameOf(author?: Author): string {
  return author?.display_name || author?.username || 'Student';
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + 'm ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + 'h ago';
  const days = Math.floor(hours / 24);
  if (days < 7) return days + 'd ago';
  return new Date(iso).toLocaleDateString('en-AU');
}

type Props = {
  post: Post;
  authorName: string;
  likeCount: number;
  liked: boolean;
  comments: FeedComment[];
  names: Map<string, string>;
  isOwn: boolean;
  userId: string;
};

export default function PostCard({ post, authorName, likeCount, liked, comments, names, isOwn, userId }: Props) {
  return (
    <article className='card'>
      <div className='flex items-start justify-between gap-2'>
        <div>
          <p className='font-bold'>{authorName}</p>
          <p className='mb-2 text-sm text-muted'>{timeAgo(post.created_at)}</p>
        </div>
        {isOwn && (
          <form action={deletePost}>
            <input type='hidden' name='postId' value={post.id} />
            <button type='submit' className='text-sm text-muted'>Delete</button>
          </form>
        )}
        {!isOwn && (
          <Link href={'/settings?reportType=post&reportId=' + post.id + '#report'} className='text-sm text-muted'>
            Report
          </Link>
        )}
      </div>
      <p className='whitespace-pre-wrap break-words'>{post.body}</p>
      <div className='mt-3 flex items-center gap-4 text-sm'>
        <form action={toggleLike}>
          <input type='hidden' name='postId' value={post.id} />
          <button type='submit' className='font-bold'>{liked ? 'Unlike' : 'Like'} ({likeCount})</button>
        </form>
        <span className='text-muted'>{comments.length} {comments.length === 1 ? 'comment' : 'comments'}</span>
      </div>
      <div className='mt-3 flex flex-col gap-2'>
        {comments.map((c) => (
          <div key={c.id} className='text-sm'>
            <span className='font-bold'>{names.get(c.author_id) ?? 'Student'}</span> {c.body}
            {c.author_id !== userId && (
              <Link href={'/settings?reportType=comment&reportId=' + c.id + '#report'} className='ml-2 text-xs text-muted'>
                Report
              </Link>
            )}
          </div>
        ))}
        <form action={addComment} className='flex gap-2'>
          <input type='hidden' name='postId' value={post.id} />
          <input name='body' required maxLength={1000} className='input' placeholder='Write a comment...' />
          <button type='submit' className='btn'>Reply</button>
        </form>
      </div>
    </article>
  );
}
