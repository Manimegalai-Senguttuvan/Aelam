using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;

namespace Backend.Hubs
{
    public static class LiveStreamStore
    {
        // Per-auction sharded concurrent sets (no global lock across rooms)
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _likes = new();
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _viewers = new();
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _connToRooms = new();
        private static readonly ConcurrentDictionary<string, List<object>> _comments = new();

        public static int AddLike(string auctionId, string userId)
        {
            var set = _likes.GetOrAdd(auctionId, _ => new ConcurrentDictionary<string, byte>());
            set.TryAdd(userId, 0);
            return set.Count;
        }

        public static int GetLikes(string auctionId)
        {
            return _likes.TryGetValue(auctionId, out var set) ? set.Count : 0;
        }

        public static void SyncLikes(string auctionId, IEnumerable<string> userIds)
        {
            var dict = new ConcurrentDictionary<string, byte>();
            foreach (var uid in userIds) dict.TryAdd(uid, 0);
            _likes[auctionId] = dict;
        }

        public static int AddViewer(string auctionId, string connectionId)
        {
            var roomSet = _viewers.GetOrAdd(auctionId, _ => new ConcurrentDictionary<string, byte>());
            roomSet.TryAdd(connectionId, 0);
            var connRooms = _connToRooms.GetOrAdd(connectionId, _ => new ConcurrentDictionary<string, byte>());
            connRooms.TryAdd(auctionId, 0);
            return roomSet.Count;
        }

        public static int RemoveViewer(string auctionId, string connectionId)
        {
            if (_connToRooms.TryGetValue(connectionId, out var connRooms))
            {
                connRooms.TryRemove(auctionId, out _);
                if (connRooms.IsEmpty) _connToRooms.TryRemove(connectionId, out _);
            }

            if (_viewers.TryGetValue(auctionId, out var roomSet))
            {
                roomSet.TryRemove(connectionId, out _);
                return roomSet.Count;
            }
            return 0;
        }

        public static int GetViewerCount(string auctionId)
        {
            return _viewers.TryGetValue(auctionId, out var set) ? set.Count : 0;
        }

        public static void AddComment(string auctionId, object commentObj)
        {
            var list = _comments.GetOrAdd(auctionId, _ => new List<object>());
            lock (list)
            {
                list.Add(commentObj);
                if (list.Count > 200) list.RemoveAt(0);
            }
        }

        public static List<object> GetCommentHistory(string auctionId)
        {
            if (_comments.TryGetValue(auctionId, out var list))
            {
                lock (list)
                {
                    return new List<object>(list);
                }
            }
            return new List<object>();
        }

        public static void DeleteComment(string auctionId, string commentId)
        {
            if (_comments.TryGetValue(auctionId, out var list))
            {
                lock (list)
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
            if (_connToRooms.TryRemove(connectionId, out var rooms))
            {
                foreach (var roomId in rooms.Keys)
                {
                    if (_viewers.TryGetValue(roomId, out var roomSet) && roomSet.TryRemove(connectionId, out _))
                    {
                        results.Add(new KeyValuePair<string, int>(roomId, roomSet.Count));
                    }
                }
            }
            return results;
        }
    }
}
