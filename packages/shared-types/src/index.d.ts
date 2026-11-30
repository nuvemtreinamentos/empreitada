/**
 * BuildTrack Core Domain Types & DTOs
 */
export type ProjectStatus = 'draft' | 'planning' | 'in_progress' | 'paused' | 'completed' | 'archived';
export type MilestoneStatus = 'pending' | 'in_progress' | 'completed' | 'delayed' | 'blocked';
export type TaskStatus = 'todo' | 'in_progress' | 'under_review' | 'done' | 'blocked';
export type PriceIndexType = 'sinapi' | 'cub' | 'custom';
export type MessageChannelType = 'email' | 'whatsapp';
export type MessageStatus = 'draft' | 'pending_approval' | 'approved' | 'sent' | 'delivered' | 'failed' | 'rejected';
export interface Organization {
    id: string;
    name: string;
    slug: string;
    createdAt: string;
    updatedAt: string;
}
export interface Project {
    id: string;
    organizationId: string;
    name: string;
    description?: string;
    address?: string;
    city?: string;
    state?: string;
    status: ProjectStatus;
    startDate?: string;
    targetCompletionDate?: string;
    budget?: number;
    currency: string;
    totalAreaM2?: number;
    cubRegionalCode?: string;
    createdAt: string;
    updatedAt: string;
}
export interface Milestone {
    id: string;
    projectId: string;
    name: string;
    description?: string;
    sequenceOrder: number;
    weightPercentage: number;
    progressPercentage: number;
    status: MilestoneStatus;
    targetStartDate?: string;
    targetEndDate?: string;
    actualStartDate?: string;
    actualEndDate?: string;
}
export interface SitePhoto {
    id: string;
    projectId: string;
    milestoneId?: string;
    uploadedBy: string;
    storagePath: string;
    publicUrl?: string;
    caption?: string;
    takenAt: string;
    capturedLatitude?: number;
    capturedLongitude?: number;
    createdAt: string;
}
export interface DetectedElement {
    label: string;
    confidence: number;
    boundingBox: {
        xMin: number;
        yMin: number;
        xMax: number;
        yMax: number;
    };
    attributes?: Record<string, unknown>;
}
export interface PhotoAnalysis {
    id: string;
    sitePhotoId: string;
    processedAt: string;
    milestoneDetected?: string;
    estimatedProgressDelta: number;
    overallMilestoneProgress: number;
    detectedElements: DetectedElement[];
    detectedTrades: string[];
    safetyIssues: string[];
    qualityIssues: string[];
    recommendedActions: string[];
    modelConfidence: number;
    rawLlmResponse?: string;
}
export interface BaselinePriceList {
    id: string;
    name: string;
    indexType: PriceIndexType;
    region: string;
    referenceMonth: string;
    isOfficial: boolean;
    version: string;
    createdAt: string;
}
export interface BaselinePriceItem {
    id: string;
    priceListId: string;
    code: string;
    description: string;
    category: string;
    unit: string;
    materialUnitCost: number;
    laborUnitCost: number;
    equipmentUnitCost: number;
    totalUnitCost: number;
    laborProductivityHoursPerUnit?: number;
    defaultWasteFactor: number;
}
export interface BomItem {
    id: string;
    projectId: string;
    milestoneId?: string;
    baselinePriceItemId?: string;
    name: string;
    specification?: string;
    unit: string;
    estimatedQuantity: number;
    purchasedQuantity: number;
    consumedQuantity: number;
    targetPricePerUnit?: number;
    requiredDate?: string;
}
export interface Supplier {
    id: string;
    organizationId: string;
    name: string;
    contactName?: string;
    email?: string;
    phone?: string;
    category: string;
    city?: string;
    state?: string;
    rating?: number;
}
export interface Trade {
    id: string;
    name: string;
    code: string;
    standardHourlyRate: number;
}
export interface CrewMember {
    id: string;
    organizationId: string;
    tradeId: string;
    fullName: string;
    phone?: string;
    active: boolean;
}
export interface MessageDraft {
    id: string;
    projectId: string;
    supplierId: string;
    channel: MessageChannelType;
    recipient: string;
    subject?: string;
    content: string;
    status: MessageStatus;
    approvedBy?: string;
    approvedAt?: string;
    sentAt?: string;
}
