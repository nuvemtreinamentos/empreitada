import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { useProject } from '../services/ProjectContext';
import { MobileMilestone } from '../types/mobileData';

export const ScheduleScreen: React.FC = () => {
  const { selectedProject, updateMilestoneStatus, currentExecutedProgress, currentPlannedProgress } = useProject();
  const [filterMode, setFilterMode] = useState<'all' | 'in_progress' | 'pending' | 'completed'>('all');

  const milestones = selectedProject.milestones;
  const deviation = Number((currentExecutedProgress - currentPlannedProgress).toFixed(1));

  const filteredMilestones = milestones.filter((m) => {
    if (filterMode === 'all') return true;
    return m.status === filterMode;
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Cronograma de Obra</Text>
      <Text style={styles.subtitle}>
        Dupla visão: Planejado (automático no tempo) vs. Executado (confirmado no canteiro).
      </Text>

      {/* KPI Comparison Header Card */}
      <View style={styles.kpiCard}>
        <View style={styles.kpiRow}>
          <View style={styles.kpiBlock}>
            <Text style={styles.kpiLabel}>PLANEJADO (TEMPO)</Text>
            <Text style={styles.kpiValuePlanned}>{currentPlannedProgress.toFixed(1)}%</Text>
            <Text style={styles.kpiSub}>Evolução automática</Text>
          </View>

          <View style={styles.kpiDivider} />

          <View style={styles.kpiBlock}>
            <Text style={styles.kpiLabel}>EXECUTADO (REAL)</Text>
            <Text style={styles.kpiValueExecuted}>{currentExecutedProgress.toFixed(1)}%</Text>
            <Text style={styles.kpiSub}>Confirmado no campo</Text>
          </View>
        </View>

        {/* Status Badge */}
        <View style={styles.statusRow}>
          <Text style={styles.deviationLabel}>Desvio Geral da Obra:</Text>
          <Text
            style={[
              styles.deviationBadge,
              deviation >= 2
                ? styles.badgeAhead
                : deviation <= -2
                ? styles.badgeDelayed
                : styles.badgeOnTrack
            ]}
          >
            {deviation >= 2
              ? `Adiantado (+${deviation.toFixed(1)}%)`
              : deviation <= -2
              ? `Atrasado (${deviation.toFixed(1)}%)`
              : 'No Prazo (Alinhado)'}
          </Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[styles.filterTab, filterMode === 'all' && styles.filterTabActive]}
          onPress={() => setFilterMode('all')}
        >
          <Text style={[styles.filterText, filterMode === 'all' && styles.filterTextActive]}>
            Todas ({milestones.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterMode === 'in_progress' && styles.filterTabActive]}
          onPress={() => setFilterMode('in_progress')}
        >
          <Text style={[styles.filterText, filterMode === 'in_progress' && styles.filterTextActive]}>
            Em Execução
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterMode === 'pending' && styles.filterTabActive]}
          onPress={() => setFilterMode('pending')}
        >
          <Text style={[styles.filterText, filterMode === 'pending' && styles.filterTextActive]}>
            Pendentes
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, filterMode === 'completed' && styles.filterTabActive]}
          onPress={() => setFilterMode('completed')}
        >
          <Text style={[styles.filterText, filterMode === 'completed' && styles.filterTextActive]}>
            Concluídas
          </Text>
        </TouchableOpacity>
      </View>

      {/* Milestones List */}
      <View style={styles.listContainer}>
        {filteredMilestones.map((milestone, idx) => {
          // Calculate individual milestone planned percent based on elapsed days
          const start = new Date(selectedProject.startDate);
          const diffDays = Math.max(0, Math.floor((new Date().getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
          
          let earlyStart = 0;
          for (let i = 0; i < idx; i++) {
            earlyStart += milestones[i].durationDays;
          }
          const earlyFinish = earlyStart + milestone.durationDays;

          let plannedPercent = 0;
          if (diffDays >= earlyFinish) plannedPercent = 100;
          else if (diffDays <= earlyStart) plannedPercent = 0;
          else plannedPercent = Math.min(100, Math.round(((diffDays - earlyStart) / milestone.durationDays) * 100));

          const executedPercent =
            milestone.status === 'completed'
              ? 100
              : milestone.status === 'in_progress'
              ? milestone.progressPercent > 0
                ? milestone.progressPercent
                : 50
              : 0;

          return (
            <View key={milestone.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.stageName}>{milestone.name}</Text>
                <Text
                  style={[
                    styles.stageBadge,
                    milestone.status === 'completed'
                      ? styles.badgeCompleted
                      : milestone.status === 'in_progress'
                      ? styles.badgeInProgress
                      : styles.badgePending
                  ]}
                >
                  {milestone.status === 'completed'
                    ? 'CONCLUÍDA'
                    : milestone.status === 'in_progress'
                    ? 'EM EXECUÇÃO'
                    : 'PENDENTE'}
                </Text>
              </View>

              <Text style={styles.cardDetails}>
                Duração: {milestone.durationDays} dias • Peso orçamentário: {milestone.weight}%
              </Text>

              {/* VERTICAL STACKED PROGRESS BARS */}
              <View style={styles.barsContainer}>
                {/* Bar 1: Planejado (Indigo / Azul) */}
                <View style={styles.barItem}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barTitlePlanned}>Planejado (Tempo):</Text>
                    <Text style={styles.barPercentPlanned}>{plannedPercent}%</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFillPlanned, { width: `${plannedPercent}%` }]} />
                  </View>
                </View>

                {/* Bar 2: Executado (Emerald / Verde) - Stacked Below */}
                <View style={styles.barItem}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barTitleExecuted}>Executado (Confirmado):</Text>
                    <Text style={styles.barPercentExecuted}>{executedPercent}%</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFillExecuted, { width: `${executedPercent}%` }]} />
                  </View>
                </View>
              </View>

              {/* QUICK CONFIRMATION BUTTONS */}
              <View style={styles.actionsContainer}>
                <Text style={styles.actionsLabel}>Confirmar status no canteiro:</Text>
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      milestone.status === 'pending' ? styles.actionBtnActivePending : styles.actionBtnInactive
                    ]}
                    onPress={() => updateMilestoneStatus(milestone.id, 'pending')}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        milestone.status === 'pending' ? styles.actionBtnTextActive : styles.actionBtnTextInactive
                      ]}
                    >
                      Pendente (0%)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      milestone.status === 'in_progress' ? styles.actionBtnActiveInProgress : styles.actionBtnInactive
                    ]}
                    onPress={() => updateMilestoneStatus(milestone.id, 'in_progress')}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        milestone.status === 'in_progress' ? styles.actionBtnTextActiveDark : styles.actionBtnTextInactive
                      ]}
                    >
                      Em Execução (50%)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      milestone.status === 'completed' ? styles.actionBtnActiveCompleted : styles.actionBtnInactive
                    ]}
                    onPress={() => updateMilestoneStatus(milestone.id, 'completed')}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        milestone.status === 'completed' ? styles.actionBtnTextActive : styles.actionBtnTextInactive
                      ]}
                    >
                      Concluída (100%)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 14 },
  kpiCard: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  kpiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kpiBlock: { flex: 1, alignItems: 'center' },
  kpiLabel: { fontSize: 10, color: '#94a3b8', fontWeight: 'bold', letterSpacing: 0.5 },
  kpiValuePlanned: { fontSize: 24, fontWeight: 'black', color: '#818cf8', marginVertical: 2 },
  kpiValueExecuted: { fontSize: 24, fontWeight: 'black', color: '#34d399', marginVertical: 2 },
  kpiSub: { fontSize: 10, color: '#64748b' },
  kpiDivider: { width: 1, height: 40, backgroundColor: '#1e293b' },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#1e293b',
  },
  deviationLabel: { fontSize: 11, color: '#cbd5e1' },
  deviationBadge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeAhead: { backgroundColor: '#1e3a8a', color: '#93c5fd' },
  badgeDelayed: { backgroundColor: '#881337', color: '#fecdd3' },
  badgeOnTrack: { backgroundColor: '#064e3b', color: '#a7f3d0' },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 2,
    marginBottom: 14,
  },
  filterTab: { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 6 },
  filterTabActive: { backgroundColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2 },
  filterText: { fontSize: 10, color: '#64748b', fontWeight: '500' },
  filterTextActive: { color: '#0f172a', fontWeight: 'bold' },
  listContainer: { gap: 12 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  stageName: { fontSize: 14, fontWeight: 'bold', color: '#0f172a', flex: 1, marginRight: 8 },
  stageBadge: { fontSize: 9, fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeCompleted: { backgroundColor: '#dcfce7', color: '#166534' },
  badgeInProgress: { backgroundColor: '#fef3c7', color: '#92400e' },
  badgePending: { backgroundColor: '#f1f5f9', color: '#475569' },
  cardDetails: { fontSize: 11, color: '#64748b', marginBottom: 12 },
  barsContainer: { gap: 8, marginBottom: 12 },
  barItem: { gap: 3 },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTitlePlanned: { fontSize: 11, color: '#4f46e5', fontWeight: '600' },
  barPercentPlanned: { fontSize: 11, color: '#4f46e5', fontWeight: 'bold' },
  barTitleExecuted: { fontSize: 11, color: '#059669', fontWeight: '600' },
  barPercentExecuted: { fontSize: 11, color: '#059669', fontWeight: 'bold' },
  barTrack: { height: 7, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden' },
  barFillPlanned: { height: '100%', backgroundColor: '#6366f1', borderRadius: 4 },
  barFillExecuted: { height: '100%', backgroundColor: '#10b981', borderRadius: 4 },
  actionsContainer: {
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
    paddingTop: 10,
    gap: 6,
  },
  actionsLabel: { fontSize: 10, color: '#94a3b8', fontWeight: 'bold', textTransform: 'uppercase' },
  buttonRow: { flexDirection: 'row', gap: 6 },
  actionBtn: { flex: 1, paddingVertical: 7, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  actionBtnInactive: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1' },
  actionBtnActivePending: { backgroundColor: '#475569' },
  actionBtnActiveInProgress: { backgroundColor: '#f59e0b' },
  actionBtnActiveCompleted: { backgroundColor: '#10b981' },
  actionBtnText: { fontSize: 10, fontWeight: 'bold' },
  actionBtnTextInactive: { color: '#64748b' },
  actionBtnTextActive: { color: '#ffffff' },
  actionBtnTextActiveDark: { color: '#0f172a' },
});
