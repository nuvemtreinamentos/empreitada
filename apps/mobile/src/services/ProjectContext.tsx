import React, { createContext, useContext, useState, ReactNode } from 'react';
import {
  MobileProject,
  MobileMilestone,
  MobileWorker,
  MobilePhotoAnalysis,
  INITIAL_MOBILE_PROJECTS,
  calculateMobileExecutedProgress,
  calculateMobilePlannedProgress
} from '../types/mobileData';

interface ProjectContextType {
  projects: MobileProject[];
  selectedProject: MobileProject;
  selectProject: (projectId: string) => void;
  updateMilestoneStatus: (milestoneId: string, status: 'pending' | 'in_progress' | 'completed', progressPercent?: number) => void;
  toggleWorkerStatus: (workerId: string) => void;
  addPhotoAnalysis: (analysis: MobilePhotoAnalysis) => void;
  currentExecutedProgress: number;
  currentPlannedProgress: number;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<MobileProject[]>(INITIAL_MOBILE_PROJECTS);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(INITIAL_MOBILE_PROJECTS[0].id);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  const selectProject = (projectId: string) => {
    setSelectedProjectId(projectId);
  };

  const updateMilestoneStatus = (
    milestoneId: string,
    status: 'pending' | 'in_progress' | 'completed',
    progressPercent?: number
  ) => {
    setProjects((prevProjects) =>
      prevProjects.map((proj) => {
        if (proj.id !== selectedProjectId) return proj;

        const updatedMilestones: MobileMilestone[] = proj.milestones.map((m) => {
          if (m.id !== milestoneId) return m;

          let percent = progressPercent;
          if (percent === undefined) {
            if (status === 'completed') percent = 100;
            else if (status === 'pending') percent = 0;
            else percent = m.progressPercent > 0 && m.progressPercent < 100 ? m.progressPercent : 50;
          }

          return {
            ...m,
            status,
            progressPercent: percent
          };
        });

        return {
          ...proj,
          milestones: updatedMilestones
        };
      })
    );
  };

  const toggleWorkerStatus = (workerId: string) => {
    setProjects((prevProjects) =>
      prevProjects.map((proj) => {
        if (proj.id !== selectedProjectId) return proj;

        const updatedWorkers: MobileWorker[] = proj.workers.map((w) => {
          if (w.id !== workerId) return w;
          const nextStatus = w.status === 'available' ? 'allocated' : 'available';
          return { ...w, status: nextStatus };
        });

        return { ...proj, workers: updatedWorkers };
      })
    );
  };

  const addPhotoAnalysis = (analysis: MobilePhotoAnalysis) => {
    setProjects((prevProjects) =>
      prevProjects.map((proj) => {
        if (proj.id !== selectedProjectId) return proj;
        return {
          ...proj,
          photoAnalyses: [analysis, ...proj.photoAnalyses]
        };
      })
    );
  };

  const currentExecutedProgress = calculateMobileExecutedProgress(selectedProject.milestones);
  const currentPlannedProgress = calculateMobilePlannedProgress(selectedProject.startDate, selectedProject.milestones);

  return (
    <ProjectContext.Provider
      value={{
        projects,
        selectedProject,
        selectProject,
        updateMilestoneStatus,
        toggleWorkerStatus,
        addPhotoAnalysis,
        currentExecutedProgress,
        currentPlannedProgress
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
}
