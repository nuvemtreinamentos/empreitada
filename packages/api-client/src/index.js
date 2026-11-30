"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BuildTrackApiClient = void 0;
class BuildTrackApiClient {
    baseUrl;
    getAuthToken;
    constructor(config) {
        this.baseUrl = config.baseUrl.replace(/\/$/, '');
        this.getAuthToken = config.getAuthToken;
    }
    async fetch(path, options = {}) {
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
        return response.json();
    }
    // Projects
    async getProjects() {
        return this.fetch('/api/projects');
    }
    async getProjectById(id) {
        return this.fetch(`/api/projects/${id}`);
    }
    async createProject(data) {
        return this.fetch('/api/projects', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }
    // Milestones
    async getMilestones(projectId) {
        return this.fetch(`/api/projects/${projectId}/milestones`);
    }
    // Site Photos & AI Analysis
    async getSitePhotos(projectId) {
        return this.fetch(`/api/projects/${projectId}/photos`);
    }
    async uploadPhoto(projectId, payload) {
        return this.fetch(`/api/projects/${projectId}/photos`, {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    }
    async triggerPhotoAnalysis(photoId) {
        return this.fetch(`/api/site-photos/${photoId}/analyze`, {
            method: 'POST'
        });
    }
    // Baseline Prices (SINAPI / CUB)
    async searchBaselinePrices(query, region = 'SP') {
        const params = new URLSearchParams({ query, region });
        return this.fetch(`/api/baseline-prices?${params.toString()}`);
    }
    // BOM
    async getBomItems(projectId) {
        return this.fetch(`/api/projects/${projectId}/bom`);
    }
    // Messages & Procurement
    async getMessageDrafts(projectId) {
        return this.fetch(`/api/projects/${projectId}/messages`);
    }
    async approveMessage(messageId) {
        return this.fetch(`/api/messages/${messageId}/approve`, {
            method: 'POST'
        });
    }
}
exports.BuildTrackApiClient = BuildTrackApiClient;
