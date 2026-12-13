import type {
  ForumPost,
  KillFeedEvent,
  NotificationItem,
  ServerEntry,
  ServerIncident,
} from '@/src/types/domain';

export interface SimEventMap {
  serverUpdated: {
    serverId: string;
    playersOnline: number;
    ping: number;
    currentMap: string;
    status: ServerEntry['status'];
    consecutiveFailures: number;
  };
  postCreated: {
    threadId: string;
    post: ForumPost;
  };
  notification: NotificationItem;
  incidentOpened: ServerIncident;
  incidentResolved: { incidentId: string; serverId: string; resolvedAt: string };
  killFeed: KillFeedEvent;
}

type Listener<K extends keyof SimEventMap> = (payload: SimEventMap[K]) => void;

class TypedEventBus {
  private listeners = new Map<keyof SimEventMap, Set<(payload: never) => void>>();

  on<K extends keyof SimEventMap>(event: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const fn = listener as (payload: never) => void;
    set.add(fn);
    return () => {
      this.listeners.get(event)?.delete(fn);
    };
  }

  emit<K extends keyof SimEventMap>(event: K, payload: SimEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      try {
        (fn as Listener<K>)(payload);
      } catch {
        // Keep bus resilient to individual consumer errors
      }
    });
  }
}

export const simEventBus = new TypedEventBus();
