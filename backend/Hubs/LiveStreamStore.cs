using System.Collections.Concurrent;
using System.Collections.Generic;

namespace Backend.Hubs
{
    public static class LiveStreamStore
    {
        private static readonly ConcurrentDictionary<string, HashSet<string>> _likes = new();
        private static readonly ConcurrentDictionary<string, HashSet<string>> _viewers = new();
        private static readonly ConcurrentDictionary<string, List<object>> _comments = new();
        private static readonly object _lock = new();

        public static int AddLike(string auctionId, string userId)
        {
            lock (_lock)
            {
                if (!_likes.TryGetValue(auctionId, out var set))
                {
                    set = new HashSet<string>();
                    _likes[auctionId] = set;
                }
                set.Add(userId);
                return set.Count;
            }
        }

        public static int GetLikes(string auctionId)
        {
            lock (_lock)
            {
                if (_likes.TryGetValue(auctionId, out var set)) return set.Count;
                return 0;
            }
        }

        public static int AddViewer(string auctionId, string connectionId)
        {
            lock (_lock)
            {
                if (!_viewers.TryGetValue(auctionId, out var set))
                {
                    set = new HashSet<string>();
                    _viewers[auctionId] = set;
                }
                set.Add(connectionId);
                return set.Count;
            }
        }

        public static int RemoveViewer(string auctionId, string connectionId)
        {
            lock (_lock)
            {
                if (_viewers.TryGetValue(auctionId, out var set))
                {
                    set.Remove(connectionId);
                    return set.Count;
                }
                return 0;
            }
        }

        public static int GetViewerCount(string auctionId)
        {
            lock (_lock)
            {
                if (_viewers.TryGetValue(auctionId, out var set)) return set.Count;
                return 0;
            }
        }

        public static void AddComment(string auctionId, object commentObj)
        {
            lock (_lock)
            {
                if (!_comments.TryGetValue(auctionId, out var list))
                {
                    list = new List<object>();
                    _comments[auctionId] = list;
                }
                list.Add(commentObj);
            }
        }

        public static List<object> GetCommentHistory(string auctionId)
        {
            lock (_lock)
            {
                if (_comments.TryGetValue(auctionId, out var list))
                {
                    return new List<object>(list);
                }
                return new List<object>();
            }
        }

        public static void DeleteComment(string auctionId, string commentId)
        {
            lock (_lock)
            {
                if (_comments.TryGetValue(auctionId, out var list))
                {
                    list.RemoveAll(c =>
                    {
                        var prop = c.GetType().GetProperty("id");
                        return prop != null && prop.GetValue(c)?.ToString() == commentId;
                    });
                }
            }
        }

        public static List<KeyValuePair<string, int>> RemoveConnectionFromAllRooms(string connectionId)
        {
            var results = new List<KeyValuePair<string, int>>();
            lock (_lock)
            {
                foreach (var kv in _viewers)
                {
                    if (kv.Value.Contains(connectionId))
                    {
                        kv.Value.Remove(connectionId);
                        results.Add(new KeyValuePair<string, int>(kv.Key, kv.Value.Count));
                    }
                }
            }
            return results;
        }
    }
}
