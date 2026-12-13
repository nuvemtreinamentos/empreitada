import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView
} from 'react-native';
import { useProject } from '../services/ProjectContext';

interface ProjectsOverviewScreenProps {
  onNavigateToSchedule: () => void;
  onNavigateToPhotos: () => void;
  onNavigateToMaterials: () => void;
  onNavigateToCrew: () => void;
  onNavigateToContract: () => void;
}

export const ProjectsOverviewScreen: React.FC<ProjectsOverviewScreenProps> = ({
  onNavigateToSchedule,
  onNavigateToPhotos,
  onNavigateToMaterials,
  onNavigateToCrew,
  onNavigateToContract,
}) => {
  const { projects, selectedProject, selectProject, currentExecutedProgress, currentPlannedProgress } = useProject();

  const availableWorkersCount = selectedProject.workers.filter((w) => w.status === 'available').length;
  const currentMaterialsCount = selectedProject.materials.filter((m) => m.stageType === 'current').length;
  const nextMaterialsCount = selectedProject.materials.filter((m) => m.stageType === 'next').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* PROJECT SELECTOR CAROUSEL */}
      <Text style={styles.sectionTitle}>Suas Obras Cadastradas</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectorScroll}>
        {projects.map((proj) => {
          const isSelected = proj.id === selectedProject.id;
          return (
            <TouchableOpacity
              key={proj.id}
              style={[styles.projCard, isSelected && styles.projCardSelected]}
              onPress={() => selectProject(proj.id)}
            >
              <View style={styles.projHeader}>
                <Text style={[styles.projName, isSelected && styles.projNameSelected]}>
                  {proj.name}
                </Text>
                {isSelected && <Text style={styles.selectedCheck}>✓ Ativa</Text>}
              </View>
              <Text style={styles.projLocation}>📍 {proj.location}</Text>
              <Text style={styles.projType}>
                {proj.typology} • {proj.areaM2} m²
              </Text>
              <View style={styles.projProgressTag}>
                <Text style={styles.projProgressText}>
                  Progresso Executado: {proj.progress}%
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* SELECTED PROJECT SUMMARY CARD */}
      <View style={styles.dashboardCard}>
        <View style={styles.dashboardHeader}>
          <View>
            <Text style={styles.dashLabel}>OBRA SELECIONADA</Text>
            <Text style={styles.dashTitle}>{selectedProject.name}</Text>
          </View>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>EM ANDAMENTO</Text>
          </View>
        </View>

        {/* PROGRESS HIGHLIGHT BOX (EXECUTED VS PLANNED) */}
        <View style={styles.progressHighlightBox}>
          <View style={styles.progressColumn}>
            <Text style={styles.progressHeading}>PROGRESSO FÍSICO GERAL</Text>
            <Text style={styles.executedNumber}>{currentExecutedProgress.toFixed(1)}%</Text>
            <Text style={styles.progressSub}>Estritamente Executado / Confirmado</Text>
          </View>

          <View style={styles.progressDivider} />

          <View style={styles.progressColumn}>
            <Text style={styles.progressHeading}>PLANEJADO TEMPORAL</Text>
            <Text style={styles.plannedNumber}>{currentPlannedProgress.toFixed(1)}%</Text>
            <Text style={styles.progressSub}>Cronograma de Projeto</Text>
          </View>
        </View>

        {/* QUICK NAVIGATION ACTION TILES */}
        <Text style={styles.quickNavHeading}>Acesso Rápido às Frentes de Canteiro</Text>
        <View style={styles.tilesGrid}>
          <TouchableOpacity style={styles.tile} onPress={onNavigateToSchedule}>
            <Text style={styles.tileIcon}>📅</Text>
            <Text style={styles.tileTitle}>Cronograma</Text>
            <Text style={styles.tileDesc}>Planejado vs Executado e confirmações</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tile} onPress={onNavigateToPhotos}>
            <Text style={styles.tileIcon}>📷</Text>
            <Text style={styles.tileTitle}>Fotos & IA</Text>
            <Text style={styles.tileDesc}>Medição visual e parecer técnico</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tile} onPress={onNavigateToMaterials}>
            <Text style={styles.tileIcon}>🧱</Text>
            <Text style={styles.tileTitle}>Materiais</Text>
            <Text style={styles.tileDesc}>
              {currentMaterialsCount} atuais • {nextMaterialsCount} próximos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tile} onPress={onNavigateToCrew}>
            <Text style={styles.tileIcon}>👷</Text>
            <Text style={styles.tileTitle}>Equipe</Text>
            <Text style={styles.tileDesc}>
              {availableWorkersCount} profissionais disponíveis
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.contractTile} onPress={onNavigateToContract}>
          <View style={styles.contractTileContent}>
            <Text style={styles.contractTileIcon}>📜</Text>
            <View>
              <Text style={styles.contractTileTitle}>Contrato Gov.BR & Desembolsos</Text>
              <Text style={styles.contractTileSub}>
                Empreitada de Lavor • 3 Valores Obrigatórios e Medições
              </Text>
            </View>
          </View>
          <Text style={styles.arrowIcon}>→</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a', marginBottom: 10 },
  selectorScroll: { flexDirection: 'row', marginBottom: 16 },
  projCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    width: 220,
    marginRight: 10,
  },
  projCardSelected: {
    borderColor: '#f59e0b',
    backgroundColor: '#fffdfa',
    borderWidth: 2,
  },
  projHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  projName: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  projNameSelected: { color: '#b45309' },
  selectedCheck: { fontSize: 10, color: '#f59e0b', fontWeight: 'bold' },
  projLocation: { fontSize: 10, color: '#64748b', marginTop: 4 },
  projType: { fontSize: 9, color: '#94a3b8', marginTop: 2 },
  projProgressTag: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 4,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  projProgressText: { fontSize: 10, fontWeight: 'bold', color: '#059669' },
  dashboardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  dashboardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dashLabel: { fontSize: 9, color: '#64748b', fontWeight: 'bold' },
  dashTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginTop: 2 },
  statusBadge: { backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  statusBadgeText: { fontSize: 9, fontWeight: 'bold', color: '#059669' },
  progressHighlightBox: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 14,
    marginVertical: 14,
  },
  progressColumn: { flex: 1, alignItems: 'center' },
  progressHeading: { fontSize: 9, fontWeight: 'bold', color: '#94a3b8' },
  executedNumber: { fontSize: 24, fontWeight: 'black', color: '#10b981', marginVertical: 2 },
  plannedNumber: { fontSize: 20, fontWeight: 'bold', color: '#818cf8', marginVertical: 2 },
  progressSub: { fontSize: 8, color: '#cbd5e1', textAlign: 'center' },
  progressDivider: { width: 1, height: '80%', backgroundColor: '#334155', alignSelf: 'center' },
  quickNavHeading: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 10 },
  tilesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  tile: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tileIcon: { fontSize: 20, marginBottom: 4 },
  tileTitle: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' },
  tileDesc: { fontSize: 10, color: '#64748b', marginTop: 2 },
  contractTile: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    padding: 12,
  },
  contractTileContent: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  contractTileIcon: { fontSize: 22 },
  contractTileTitle: { fontSize: 12, fontWeight: 'bold', color: '#1d4ed8' },
  contractTileSub: { fontSize: 10, color: '#60a5fa', marginTop: 1 },
  arrowIcon: { fontSize: 16, color: '#1d4ed8', fontWeight: 'bold' },
});
