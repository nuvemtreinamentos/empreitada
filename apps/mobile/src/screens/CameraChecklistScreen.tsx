import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { offlineQueue } from '../services/OfflineQueueService';

interface ChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  photoTaken: boolean;
}

export const CameraChecklistScreen: React.FC = () => {
  const [selectedPhase, setSelectedPhase] = useState<'fundacoes' | 'estrutura' | 'cobertura'>('estrutura');
  const [notification, setNotification] = useState<string | null>(null);

  const [checklists, setChecklists] = useState<{ [phase: string]: ChecklistItem[] }>({
    fundacoes: [
      { id: 'f1', label: '1. Locação e eixos das sapatas/estacas', completed: true, photoTaken: true },
      { id: 'f2', label: '2. Fundo de vala limpo e lastro de concreto magro', completed: true, photoTaken: true },
      { id: 'f3', label: '3. Armadura de arranque dos pilares conferida', completed: true, photoTaken: true }
    ],
    estrutura: [
      { id: 'e1', label: '1. Armadura de vigas e pilares conforme projeto', completed: true, photoTaken: true },
      { id: 'e2', label: '2. Espaçadores plásticos garantindo cobrimento mínimo', completed: false, photoTaken: false },
      { id: 'e3', label: '3. Prumo e estanqueidade das fôrmas de madeira', completed: false, photoTaken: false },
      { id: 'e4', label: '4. Passagem de dutos elétricos e hidráulicos nas lajes', completed: false, photoTaken: false }
    ],
    cobertura: [
      { id: 'c1', label: '1. Fixação e alinhamento do vigamento de madeira/aço', completed: false, photoTaken: false },
      { id: 'c2', label: '2. Inclinação mínima das telhas e calhas instaladas', completed: false, photoTaken: false }
    ]
  });

  const handleCapturePhoto = (item: ChecklistItem) => {
    // Simulate camera capture and queuing for YOLO + Qwen3-VL analysis
    offlineQueue.enqueue('photo_analysis', {
      phase: selectedPhase,
      checklistItem: item.label,
      imageUri: `file:///storage/emulated/0/DCIM/BuildTrack/IMG_${Date.now()}.jpg`,
      timestamp: new Date().toISOString()
    });

    setChecklists((prev) => ({
      ...prev,
      [selectedPhase]: prev[selectedPhase].map((i) =>
        i.id === item.id ? { ...i, photoTaken: true, completed: true } : i
      )
    }));

    setNotification(`Foto capturada para: "${item.label}". Gravada na fila offline com sucesso!`);
    setTimeout(() => setNotification(null), 3500);
  };

  const currentItems = checklists[selectedPhase] || [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Checklist Fotográfico de Campo</Text>
      <Text style={styles.subtitle}>
        Registre evidências fotográficas direcionadas por fase construtiva para validação da IA.
      </Text>

      {/* Phase Selector Tabs */}
      <View style={styles.phaseTabs}>
        <TouchableOpacity
          style={[styles.tab, selectedPhase === 'fundacoes' && styles.tabActive]}
          onPress={() => setSelectedPhase('fundacoes')}
        >
          <Text style={[styles.tabText, selectedPhase === 'fundacoes' && styles.tabTextActive]}>Fundações</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedPhase === 'estrutura' && styles.tabActive]}
          onPress={() => setSelectedPhase('estrutura')}
        >
          <Text style={[styles.tabText, selectedPhase === 'estrutura' && styles.tabTextActive]}>Estrutura</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedPhase === 'cobertura' && styles.tabActive]}
          onPress={() => setSelectedPhase('cobertura')}
        >
          <Text style={[styles.tabText, selectedPhase === 'cobertura' && styles.tabTextActive]}>Cobertura</Text>
        </TouchableOpacity>
      </View>

      {notification && (
        <View style={styles.alertBox}>
          <Text style={styles.alertText}>{notification}</Text>
        </View>
      )}

      {/* Checklist items */}
      <View style={styles.itemsContainer}>
        {currentItems.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemLabel}>{item.label}</Text>
              <Text style={[styles.badge, item.completed ? styles.badgeSuccess : styles.badgePending]}>
                {item.completed ? 'VERIFICADO' : 'PENDENTE'}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.cameraButton, item.photoTaken ? styles.cameraButtonDone : styles.cameraButtonAction]}
              onPress={() => handleCapturePhoto(item)}
            >
              <Text style={styles.cameraButtonText}>
                {item.photoTaken ? '📸 Foto Registrada (Tirar Outra)' : '📷 Abrir Câmera & Fotografar'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 16 },
  phaseTabs: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 8, padding: 3, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
  tabActive: { backgroundColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 2 },
  tabText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  tabTextActive: { color: '#0f172a', fontWeight: 'bold' },
  alertBox: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0', borderWidth: 1, padding: 10, borderRadius: 8, marginBottom: 14 },
  alertText: { fontSize: 12, color: '#065f46', fontWeight: '500' },
  itemsContainer: { gap: 12 },
  itemCard: { backgroundColor: '#ffffff', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  itemLabel: { fontSize: 13, fontWeight: '600', color: '#1e293b', flex: 1, marginRight: 8 },
  badge: { fontSize: 10, fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeSuccess: { backgroundColor: '#dcfce7', color: '#166534' },
  badgePending: { backgroundColor: '#fef3c7', color: '#92400e' },
  cameraButton: { paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  cameraButtonAction: { backgroundColor: '#f59e0b' },
  cameraButtonDone: { backgroundColor: '#e2e8f0' },
  cameraButtonText: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' }
});
