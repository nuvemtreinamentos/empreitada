export interface QueuedItem {
  id: string;
  type: 'photo_analysis' | 'worker_checkin' | 'task_update';
  payload: any;
  createdAt: string;
  synced: boolean;
  retryCount: number;
}

class OfflineQueueService {
  private queue: QueuedItem[] = [
    {
      id: 'queue-001',
      type: 'photo_analysis',
      payload: {
        phase: 'Estrutura & Alvenaria',
        checklistItem: 'Conferência de espaçadores e armadura',
        imageUri: 'file:///data/user/0/com.buildtrack/cache/IMG_20261128_103422.jpg',
        timestamp: '2026-11-28T10:34:22Z'
      },
      createdAt: '2026-11-28T10:34:22Z',
      synced: false,
      retryCount: 0
    },
    {
      id: 'queue-002',
      type: 'worker_checkin',
      payload: {
        workerId: 'worker-pedreiro-01',
        workerName: 'Sebastião Souza',
        trade: 'Pedreiro',
        checkInTime: '2026-11-28T07:05:12Z',
        lat: -22.9068,
        lon: -47.0616,
        inGeofence: true
      },
      createdAt: '2026-11-28T07:05:12Z',
      synced: true,
      retryCount: 0
    }
  ];

  public getQueue(): QueuedItem[] {
    return this.queue;
  }

  public enqueue(type: QueuedItem['type'], payload: any): QueuedItem {
    const item: QueuedItem = {
      id: `queue-${Date.now()}`,
      type,
      payload,
      createdAt: new Date().toISOString(),
      synced: false,
      retryCount: 0
    };
    this.queue.unshift(item);
    return item;
  }

  public syncPending(): { syncedCount: number; pendingCount: number } {
    let syncedCount = 0;
    this.queue.forEach((item) => {
      if (!item.synced) {
        item.synced = true;
        syncedCount++;
      }
    });
    return {
      syncedCount,
      pendingCount: 0
    };
  }
}

export const offlineQueue = new OfflineQueueService();
