export async function fetchBlueskyPosts(handle) {
  const url = `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(handle)}&limit=30&filter=posts_no_replies`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Bluesky ${res.status}`);
  const data = await res.json();

  return (data.feed ?? [])
    .filter(entry => !entry.reason)
    .map(({ post }) => ({
      id: post.uri,
      text: post.record?.text ?? '',
      url: `https://bsky.app/profile/${post.author.handle}/post/${post.uri.split('/').pop()}`,
      date: Date.parse(post.record?.createdAt ?? post.indexedAt)
    }));
}
