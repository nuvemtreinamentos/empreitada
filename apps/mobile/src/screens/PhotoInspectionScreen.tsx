import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useProject } from '../services/ProjectContext';
import { MobilePhotoAnalysis } from '../types/mobileData';

export const PhotoInspectionScreen: React.FC = () => {
  const { selectedProject, addPhotoAnalysis } = useProject();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const activeMilestone =
    selectedProject.milestones.find((m) => m.status === 'in_progress') ||
    selectedProject.milestones.find((m) => m.status === 'pending') ||
    selectedProject.milestones[0];

  const handlePickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'É necessário conceder acesso à galeria para selecionar fotos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        processCapturedPhoto(result.assets[0].uri);
      }
    } catch (e) {
      console.error('Erro ao abrir galeria:', e);
      Alert.alert('Erro', 'Não foi possível carregar a imagem da galeria.');
    }
  };

  const handleCaptureCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'É necessário conceder acesso à câmera para fotografar o canteiro.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        allowsEditing: true
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        processCapturedPhoto(result.assets[0].uri);
      }
    } catch (e) {
      console.error('Erro ao capturar câmera:', e);
      Alert.alert('Erro', 'Não foi possível abrir a câmera.');
    }
  };

  const processCapturedPhoto = (uri: string) => {
    setSelectedImageUri(uri);
    setIsAnalyzing(true);
    setFeedbackMessage('Processando imagem com IA multimodal (Qwen3-VL & YOLO)...');

    // Simulate backend call to /api/sites/photos/analyze or local intelligence
    setTimeout(() => {
      const newAnalysis: MobilePhotoAnalysis = {
        id: `photo-${Date.now()}`,
        photoUri: uri,
        stageName: activeMilestone.name,
        capturedAt: new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
        estimatedStagePercent: Math.min(100, (activeMilestone.progressPercent || 50) + 10),
        overallProjectPercent: Math.min(100, Math.round(selectedProject.milestones.reduce((acc, m) => acc + (m.progressPercent || 0), 0) / selectedProject.milestones.length)),
        technicalDescription: `Inspeção visual da etapa "${activeMilestone.name}". Alinhamento estrutural em conformidade técnica. Elementos de suporte conferidos sem desvios aparentes.`,
        status: 'approved'
      };

      addPhotoAnalysis(newAnalysis);
      setIsAnalyzing(false);
      setFeedbackMessage('✓ Análise concluída com sucesso! Medição fotográfica registrada no histórico.');
      setTimeout(() => setFeedbackMessage(null), 4000);
    }, 1800);
  };

  const recentAnalyses = selectedProject.photoAnalyses;
  const latestAnalysis = recentAnalyses[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Inspeção Fotográfica & IA</Text>
      <Text style={styles.subtitle}>
        Fotografe o canteiro de obras para medição física e parecer técnico vinculado ao cronograma.
      </Text>

      {/* Target Active Stage Card */}
      <View style={styles.stageTargetCard}>
        <Text style={styles.stageTargetLabel}>ETAPA ATUAL EM MONITORAMENTO:</Text>
        <Text style={styles.stageTargetName}>{activeMilestone.name}</Text>
        <Text style={styles.stageTargetSub}>
          Peso: {activeMilestone.weight}% • Status: {activeMilestone.status === 'in_progress' ? 'Em Execução' : 'Pendente'}
        </Text>
      </View>

      {/* Camera and Gallery Capture Buttons */}
      <View style={styles.captureButtonsRow}>
        <TouchableOpacity
          style={[styles.captureButton, styles.cameraButton]}
          onPress={handleCaptureCamera}
          disabled={isAnalyzing}
        >
          <Text style={styles.cameraIcon}>📷</Text>
          <Text style={styles.cameraButtonText}>Tirar Foto no Canteiro</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.captureButton, styles.galleryButton]}
          onPress={handlePickFromGallery}
          disabled={isAnalyzing}
        >
          <Text style={styles.galleryIcon}>🖼️</Text>
          <Text style={styles.galleryButtonText}>Galeria do Aparelho</Text>
        </TouchableOpacity>
      </View>

      {/* Analysis Loading Indicator */}
      {isAnalyzing && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#f59e0b" />
          <Text style={styles.loadingText}>Analisando canteiro com modelo de visão computacional...</Text>
        </View>
      )}

      {/* Notification Banner */}
      {feedbackMessage && !isAnalyzing && (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{feedbackMessage}</Text>
        </View>
      )}

      {/* LATEST CAPTURE INSPECTION CARD (CLEAN WITHOUT BOUNDING BOXES) */}
      {latestAnalysis ? (
        <View style={styles.latestCard}>
          <View style={styles.latestHeader}>
            <Text style={styles.latestTitle}>Última Imagem Analisada</Text>
            <Text style={styles.latestDate}>{latestAnalysis.capturedAt}</Text>
          </View>

          {/* Clean Image Display */}
          {latestAnalysis.photoUri ? (
            <Image
              source={{ uri: latestAnalysis.photoUri }}
              style={styles.photoPreview}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.placeholderIcon}>🏗️</Text>
              <Text style={styles.placeholderText}>Registro Fotográfico Homologado</Text>
            </View>
          )}

          {/* Metrics Row */}
          <View style={styles.metricsRow}>
            <View style={styles.metricBlock}>
              <Text style={styles.metricLabel}>AVANÇO DA ETAPA</Text>
              <Text style={styles.metricValue}>{latestAnalysis.estimatedStagePercent}%</Text>
              <Text style={styles.metricSub}>{latestAnalysis.stageName}</Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricBlock}>
              <Text style={styles.metricLabel}>PROGRESSO DA OBRA</Text>
              <Text style={styles.metricValue}>{latestAnalysis.overallProjectPercent}%</Text>
              <Text style={styles.metricSub}>Avanço físico total</Text>
            </View>
          </View>

          {/* Technical Description Linked to Schedule */}
          <View style={styles.descriptionBox}>
            <Text style={styles.descriptionLabel}>Parecer Técnico do Cronograma:</Text>
            <Text style={styles.descriptionText}>{latestAnalysis.technicalDescription}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.emptyStateCard}>
          <Text style={styles.emptyIcon}>📷</Text>
          <Text style={styles.emptyTitle}>Nenhuma inspeção fotográfica recente</Text>
          <Text style={styles.emptySubtitle}>
            Tire uma foto ou selecione da galeria para analisar o avanço da obra com inteligência artificial.
          </Text>
        </View>
      )}

      {/* INSPECTION HISTORY LIST */}
      {recentAnalyses.length > 1 && (
        <View style={styles.historySection}>
          <Text style={styles.historySectionTitle}>Histórico de Medições Fotográficas ({recentAnalyses.length})</Text>
          <View style={styles.historyList}>
            {recentAnalyses.slice(1).map((item) => (
              <View key={item.id} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyStage}>{item.stageName}</Text>
                  <Text style={styles.historyDate}>{item.capturedAt}</Text>
                </View>
                <Text style={styles.historyProgress}>
                  Etapa: <strong>{item.estimatedStagePercent}%</strong> • Obra total: <strong>{item.overallProjectPercent}%</strong>
                </Text>
                <Text style={styles.historyText} numberOfLines={2}>
                  {item.technicalDescription}
                </Text>
              </View>
            ))}
          </View>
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
  stageTargetCard: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  stageTargetLabel: { fontSize: 9, color: '#f59e0b', fontWeight: 'bold', letterSpacing: 0.5 },
  stageTargetName: { fontSize: 14, fontWeight: 'bold', color: '#ffffff', marginTop: 2 },
  stageTargetSub: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  captureButtonsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  captureButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  cameraButton: { backgroundColor: '#f59e0b' },
  galleryButton: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#cbd5e1' },
  cameraIcon: { fontSize: 20, marginBottom: 2 },
  galleryIcon: { fontSize: 20, marginBottom: 2 },
  cameraButtonText: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' },
  galleryButtonText: { fontSize: 12, fontWeight: 'bold', color: '#334155' },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
  },
  loadingText: { fontSize: 11, color: '#b45309', fontWeight: '500' },
  feedbackBanner: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  feedbackText: { fontSize: 12, color: '#065f46', fontWeight: 'bold' },
  latestCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  latestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  latestTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  latestDate: { fontSize: 11, color: '#64748b' },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    marginBottom: 12,
  },
  photoPlaceholder: {
    width: '100%',
    height: 140,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed',
  },
  placeholderIcon: { fontSize: 32, marginBottom: 4 },
  placeholderText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  metricsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  metricBlock: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 9, color: '#64748b', fontWeight: 'bold' },
  metricValue: { fontSize: 20, fontWeight: 'black', color: '#0f172a', marginVertical: 1 },
  metricSub: { fontSize: 9, color: '#94a3b8' },
  metricDivider: { width: 1, height: '80%', backgroundColor: '#cbd5e1', alignSelf: 'center' },
  descriptionBox: {
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#f59e0b',
  },
  descriptionLabel: { fontSize: 10, fontWeight: 'bold', color: '#475569', marginBottom: 2 },
  descriptionText: { fontSize: 11, color: '#1e293b', lineHeight: 16 },
  emptyStateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a', marginBottom: 4 },
  emptySubtitle: { fontSize: 11, color: '#64748b', textAlign: 'center', lineHeight: 16 },
  historySection: { gap: 8, marginTop: 8 },
  historySectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  historyList: { gap: 8 },
  historyCard: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  historyStage: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' },
  historyDate: { fontSize: 10, color: '#94a3b8' },
  historyProgress: { fontSize: 11, color: '#059669', marginBottom: 4 },
  historyText: { fontSize: 11, color: '#475569', lineHeight: 15 }
});
