import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert
} from 'react-native';
import { useProject } from '../services/ProjectContext';
import { MobileWorker } from '../types/mobileData';

export const CrewScreen: React.FC = () => {
  const { selectedProject, toggleWorkerStatus } = useProject();

  const availableWorkers = selectedProject.workers.filter((w) => w.status === 'available');
  const allocatedWorkers = selectedProject.workers.filter((w) => w.status === 'allocated');

  const handleToggle = (worker: MobileWorker) => {
    const nextStatus = worker.status === 'available' ? 'alocar na obra' : 'liberar como disponível';
    Alert.alert(
      'Alterar Alocação',
      `Deseja ${nextStatus} o profissional ${worker.name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: () => toggleWorkerStatus(worker.id)
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Equipe & Presença</Text>
      <Text style={styles.subtitle}>
        Visão simplificada com foco em profissionais disponíveis e alocados no canteiro.
      </Text>

      {/* QUICK SUMMARY COUNTERS */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.summaryAvailable]}>
          <Text style={styles.summaryCount}>{availableWorkers.length}</Text>
          <Text style={styles.summaryLabel}>PARADOS / DISPONÍVEIS</Text>
          <Text style={styles.summarySub}>Prontos para início imediato</Text>
        </View>

        <View style={[styles.summaryCard, styles.summaryAllocated]}>
          <Text style={styles.summaryCount}>{allocatedWorkers.length}</Text>
          <Text style={styles.summaryLabel}>ALOCADOS NA OBRA</Text>
          <Text style={styles.summarySub}>Em atividade no canteiro</Text>
        </View>
      </View>

      {/* SECTION 1: PARADOS / DISPONÍVEIS (FIRST PRIORITY) */}
      <View style={styles.sectionHeaderBox}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.availableBadge}>⚡ DISPONÍVEIS PRIMEIRO</Text>
        </View>
        <Text style={styles.sectionTitle}>Profissionais Parados para Início Imediato</Text>
        <Text style={styles.sectionSubtitle}>
          Mão de obra livre para reforçar as frentes de trabalho ou iniciar novas etapas.
        </Text>
      </View>

      {availableWorkers.length > 0 ? (
        <View style={styles.workersList}>
          {availableWorkers.map((worker) => (
            <View key={worker.id} style={[styles.workerCard, styles.workerCardAvailable]}>
              <View style={styles.workerInfo}>
                <View style={styles.avatarCircleAvailable}>
                  <Text style={styles.avatarInitial}>{worker.name.charAt(0)}</Text>
                </View>
                <View style={styles.workerDetails}>
                  <Text style={styles.workerName}>{worker.name}</Text>
                  <Text style={styles.workerRole}>{worker.role}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.allocateButton}
                onPress={() => handleToggle(worker)}
              >
                <Text style={styles.allocateButtonText}>+ Alocar na Obra</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Nenhum profissional disponível no momento.</Text>
        </View>
      )}

      {/* SECTION 2: ALOCADOS NA OBRA (BELOW AVAILABLE WORKERS) */}
      <View style={[styles.sectionHeaderBox, styles.allocatedSectionHeader]}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.allocatedBadge}>🏗️ EM ATIVIDADE</Text>
        </View>
        <Text style={styles.sectionTitle}>Profissionais Alocados no Canteiro</Text>
        <Text style={styles.sectionSubtitle}>
          Equipe atualmente mobilizada no projeto {selectedProject.name}.
        </Text>
      </View>

      {allocatedWorkers.length > 0 ? (
        <View style={styles.workersList}>
          {allocatedWorkers.map((worker) => (
            <View key={worker.id} style={styles.workerCard}>
              <View style={styles.workerInfo}>
                <View style={styles.avatarCircleAllocated}>
                  <Text style={styles.avatarInitial}>{worker.name.charAt(0)}</Text>
                </View>
                <View style={styles.workerDetails}>
                  <Text style={styles.workerName}>{worker.name}</Text>
                  <Text style={styles.workerRole}>{worker.role}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.deallocateButton}
                onPress={() => handleToggle(worker)}
              >
                <Text style={styles.deallocateButtonText}>Liberar</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Nenhum profissional alocado nesta obra.</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 14 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  summaryCard: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  summaryAvailable: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  summaryAllocated: { backgroundColor: '#f8fafc', borderColor: '#e2e8f0' },
  summaryCount: { fontSize: 24, fontWeight: 'black', color: '#0f172a' },
  summaryLabel: { fontSize: 9, fontWeight: 'bold', color: '#475569', marginTop: 2 },
  summarySub: { fontSize: 9, color: '#64748b', marginTop: 1 },
  sectionHeaderBox: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  allocatedSectionHeader: { marginTop: 14 },
  sectionTitleRow: { flexDirection: 'row', marginBottom: 4 },
  availableBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#059669',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  allocatedBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#475569',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  sectionSubtitle: { fontSize: 11, color: '#64748b', marginTop: 2 },
  workersList: { gap: 8, marginBottom: 6 },
  workerCard: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 2,
  },
  workerCardAvailable: { borderColor: '#bbf7d0', backgroundColor: '#fafffd' },
  workerInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatarCircleAvailable: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  avatarCircleAllocated: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  avatarInitial: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  workerDetails: { flex: 1 },
  workerName: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  workerRole: { fontSize: 11, color: '#64748b', marginTop: 1 },
  allocateButton: {
    backgroundColor: '#059669',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  allocateButtonText: { fontSize: 11, fontWeight: 'bold', color: '#ffffff' },
  deallocateButton: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  deallocateButtonText: { fontSize: 11, fontWeight: 'bold', color: '#475569' },
  emptyCard: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    marginBottom: 6,
  },
  emptyText: { fontSize: 11, color: '#94a3b8' },
});
