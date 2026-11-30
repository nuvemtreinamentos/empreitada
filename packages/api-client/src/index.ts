import type {
  Project,
  Milestone,
  SitePhoto,
  PhotoAnalysis,
  BaselinePriceItem,
  BomItem,
  Supplier,
  MessageDraft
} from '@buildtrack/shared-types';

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => Promise<string | null> | string | null;
}

export class BuildTrackApiClient {
  private baseUrl: string;
  private getAuthToken?: () => Promise<string | null> | string | null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getAuthToken = config.getAuthToken;
  }

  private async fetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers || {});
    headers.set('Content-Type', 'application/json');

    if (this.getAuthToken) {
      const token = await this.getAuthToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`API Error [${response.status}]: ${errorBody || response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  // Projects
  public async getProjects(): Promise<Project[]> {
    return this.fetch<Project[]>('/api/projects');
  }

  public async getProjectById(id: string): Promise<Project> {
    return this.fetch<Project>(`/api/projects/${id}`);
  }

  public async createProject(data: Partial<Project>): Promise<Project> {
    return this.fetch<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // Milestones
  public async getMilestones(projectId: string): Promise<Milestone[]> {
    return this.fetch<Milestone[]>(`/api/projects/${projectId}/milestones`);
  }

  // Site Photos & AI Analysis
  public async getSitePhotos(projectId: string): Promise<SitePhoto[]> {
    return this.fetch<SitePhoto[]>(`/api/projects/${projectId}/photos`);
  }

  public async uploadPhoto(projectId: string, payload: { storagePath: string; milestoneId?: string; caption?: string }): Promise<SitePhoto> {
    return this.fetch<SitePhoto>(`/api/projects/${projectId}/photos`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async triggerPhotoAnalysis(photoId: string): Promise<PhotoAnalysis> {
    return this.fetch<PhotoAnalysis>(`/api/site-photos/${photoId}/analyze`, {
      method: 'POST'
    });
  }

  // Baseline Prices (SINAPI / CUB)
  public async searchBaselinePrices(query: string, region: string = 'SP'): Promise<BaselinePriceItem[]> {
    const params = new URLSearchParams({ query, region });
    return this.fetch<BaselinePriceItem[]>(`/api/baseline-prices?${params.toString()}`);
  }

  // BOM
  public async getBomItems(projectId: string): Promise<BomItem[]> {
    return this.fetch<BomItem[]>(`/api/projects/${projectId}/bom`);
  }

  // Messages & Procurement
  public async getMessageDrafts(projectId: string): Promise<MessageDraft[]> {
    return this.fetch<MessageDraft[]>(`/api/projects/${projectId}/messages`);
  }

  public async approveMessage(messageId: string): Promise<void> {
    return this.fetch<void>(`/api/messages/${messageId}/approve`, {
      method: 'POST'
    });
  }
}
