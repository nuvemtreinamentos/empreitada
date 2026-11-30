import type { Project, Milestone, SitePhoto, PhotoAnalysis, BaselinePriceItem, BomItem, MessageDraft } from '@buildtrack/shared-types';
export interface ApiClientConfig {
    baseUrl: string;
    getAuthToken?: () => Promise<string | null> | string | null;
}
export declare class BuildTrackApiClient {
    private baseUrl;
    private getAuthToken?;
    constructor(config: ApiClientConfig);
    private fetch;
    getProjects(): Promise<Project[]>;
    getProjectById(id: string): Promise<Project>;
    createProject(data: Partial<Project>): Promise<Project>;
    getMilestones(projectId: string): Promise<Milestone[]>;
    getSitePhotos(projectId: string): Promise<SitePhoto[]>;
    uploadPhoto(projectId: string, payload: {
        storagePath: string;
        milestoneId?: string;
        caption?: string;
    }): Promise<SitePhoto>;
    triggerPhotoAnalysis(photoId: string): Promise<PhotoAnalysis>;
    searchBaselinePrices(query: string, region?: string): Promise<BaselinePriceItem[]>;
    getBomItems(projectId: string): Promise<BomItem[]>;
    getMessageDrafts(projectId: string): Promise<MessageDraft[]>;
    approveMessage(messageId: string): Promise<void>;
}
