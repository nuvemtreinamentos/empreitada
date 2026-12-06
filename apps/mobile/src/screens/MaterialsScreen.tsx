import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert
} from 'react-native';
import { useProject } from '../services/ProjectContext';
import { MobileMaterial } from '../types/mobileData';

export const MaterialsScreen: React.FC = () => {
  const { selectedProject } = useProject();
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'current' | 'next'>('all');

  const currentStageMaterials = selectedProject.materials.filter((m) => m.stageType === 'current');
  const nextStageMaterials = selectedProject.materials.filter((m) => m.stageType === 'next');

  const displayedMaterials =
    selectedFilter === 'current'
      ? currentStageMaterials
      : selectedFilter === 'next'
      ? nextStageMaterials
      : selectedProject.materials;

  const handleSendSupplierWhatsApp = (material: MobileMaterial) => {
    const defaultPhone = '5511999998888';
    const message = encodeURIComponent(
      `Olá! Gostaria de solicitar cotação para o projeto *${selectedProject.name}*:\n` +
      `- Insumo: *${material.name}*\n` +
      `- Quantidade necessária: *${material.quantity} ${material.unit}*\n` +
      `- Categoria: ${material.category}\n` +
      `Poderia informar preço unitário, disponibilidade de entrega e frete? Obrigado!`
    );

    const whatsappUrl = `https://api.whatsapp.com/send?phone=${defaultPhone}&text=${message}`;

    Linking.canOpenURL(whatsappUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(whatsappUrl);
        } else {
          Alert.alert('WhatsApp Indisponível', 'Não foi possível abrir o WhatsApp neste dispositivo.');
        }
      })
      .catch((err) => {
        console.error('Erro ao abrir WhatsApp:', err);
        Alert.alert('Erro', 'Ocorreu um erro ao tentar abrir o WhatsApp.');
      });
  };

  const handleBatchQuotationWhatsApp = (stage: 'current' | 'next') => {
    const targetItems = selectedProject.materials.filter((m) => m.stageType === stage);
    if (targetItems.length === 0) {
      Alert.alert('Aviso', 'Nenhum insumo disponível para esta etapa.');
      return;
    }

    const stageTitle = stage === 'current' ? 'ETAPA ATUAL' : 'PRÓXIMA ETAPA';
    const itemsList = targetItems
      .map((item, idx) => `${idx + 1}. ${item.name} (${item.quantity} ${item.unit})`)
      .join('\n');

    const defaultPhone = '5511999998888';
    const message = encodeURIComponent(
      `Olá! Gostaria de cotar o pacote de insumos para a *${stageTitle}* da obra *${selectedProject.name}*:\n\n` +
      `${itemsList}\n\n` +
      `Poderia nos enviar a proposta comercial completa com condições de pagamento e prazo de entrega?`
    );

    const whatsappUrl = `https://api.whatsapp.com/send?phone=${defaultPhone}&text=${message}`;
    Linking.openURL(whatsappUrl).catch(() => {
      Alert.alert('WhatsApp Indisponível', 'Não foi possível abrir o WhatsApp.');
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Materiais & Suprimentos</Text>
      <Text style={styles.subtitle}>
        Controle inteligente de insumos para evitar paralisações no canteiro de obras.
      </Text>

      {/* FILTER BUTTONS */}
      <View style={styles.filterTabsRow}>
        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'all' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('all')}
        >
          <Text style={[styles.filterTabText, selectedFilter === 'all' && styles.filterTabTextActive]}>
            Todos ({selectedProject.materials.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'current' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('current')}
        >
          <Text style={[styles.filterTabText, selectedFilter === 'current' && styles.filterTabTextActive]}>
            Etapa Atual ({currentStageMaterials.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'next' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('next')}
        >
          <Text style={[styles.filterTabText, selectedFilter === 'next' && styles.filterTabTextActive]}>
            Próxima Etapa ({nextStageMaterials.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* CURRENT STAGE CALLOUT */}
      {(selectedFilter === 'all' || selectedFilter === 'current') && currentStageMaterials.length > 0 && (
        <View style={styles.sectionHeaderCard}>
          <View style={styles.sectionHeaderLeft}>
            <Text style={styles.badgeImmediate}>⚡ DEMANDA IMEDIATA</Text>
            <Text style={styles.sectionHeaderTitle}>Insumos da Etapa Atual</Text>
            <Text style={styles.sectionHeaderSub}>Materiais necessários para o avanço em andamento</Text>
          </View>
          <TouchableOpacity
            style={styles.batchQuoteButton}
            onPress={() => handleBatchQuotationWhatsApp('current')}
          >
            <Text style={styles.batchQuoteButtonText}>💬 Cotar Lote</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* NEXT STAGE CALLOUT */}
      {(selectedFilter === 'all' || selectedFilter === 'next') && nextStageMaterials.length > 0 && (
        <View style={[styles.sectionHeaderCard, styles.nextStageCard]}>
          <View style={styles.sectionHeaderLeft}>
            <Text style={styles.badgeAnticipation}>📅 ANTECIPAÇÃO DE COMPRAS</Text>
            <Text style={styles.sectionHeaderTitle}>Insumos da Próxima Etapa</Text>
            <Text style={styles.sectionHeaderSub}>Compre com antecedência para evitar atrasos</Text>
          </View>
          <TouchableOpacity
            style={[styles.batchQuoteButton, styles.nextBatchButton]}
            onPress={() => handleBatchQuotationWhatsApp('next')}
          >
            <Text style={styles.batchQuoteButtonText}>💬 Cotar Lote</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* MATERIALS LIST */}
      <View style={styles.materialsList}>
        {displayedMaterials.map((mat) => {
          const isCurrent = mat.stageType === 'current';
          return (
            <View key={mat.id} style={styles.materialCard}>
              <View style={styles.matHeader}>
                <View style={styles.matInfo}>
                  <Text style={styles.matName}>{mat.name}</Text>
                  <Text style={styles.matCategory}>{mat.category}</Text>
                </View>
                <View
                  style={[
                    styles.tagBadge,
                    isCurrent ? styles.tagBadgeCurrent : styles.tagBadgeNext
                  ]}
                >
                  <Text
                    style={[
                      styles.tagBadgeText,
                      isCurrent ? styles.tagBadgeTextCurrent : styles.tagBadgeTextNext
                    ]}
                  >
                    {isCurrent ? 'Etapa Atual' : 'Próxima'}
                  </Text>
                </View>
              </View>

              <View style={styles.matFooter}>
                <View style={styles.qtyBlock}>
                  <Text style={styles.qtyLabel}>QUANTIDADE:</Text>
                  <Text style={styles.qtyValue}>
                    {mat.quantity} <Text style={styles.qtyUnit}>{mat.unit}</Text>
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.whatsappQuoteButton}
                  onPress={() => handleSendSupplierWhatsApp(mat)}
                >
                  <Text style={styles.whatsappQuoteButtonText}>📱 Cotar no WhatsApp</Text>
                </TouchableOpacity>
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
  filterTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterTabActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  filterTabText: { fontSize: 11, fontWeight: 'bold', color: '#64748b' },
  filterTabTextActive: { color: '#ffffff' },
  sectionHeaderCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  nextStageCard: { backgroundColor: '#faf5ff', borderColor: '#e9d5ff' },
  sectionHeaderLeft: { flex: 1 },
  badgeImmediate: { fontSize: 9, fontWeight: 'bold', color: '#2563eb', marginBottom: 2 },
  badgeAnticipation: { fontSize: 9, fontWeight: 'bold', color: '#7c3aed', marginBottom: 2 },
  sectionHeaderTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  sectionHeaderSub: { fontSize: 10, color: '#64748b', marginTop: 1 },
  batchQuoteButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginLeft: 8,
  },
  nextBatchButton: { backgroundColor: '#7c3aed' },
  batchQuoteButtonText: { fontSize: 10, fontWeight: 'bold', color: '#ffffff' },
  materialsList: { gap: 10, marginTop: 4 },
  materialCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 2,
  },
  matHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  matInfo: { flex: 1, paddingRight: 8 },
  matName: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  matCategory: { fontSize: 11, color: '#64748b', marginTop: 2 },
  tagBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  tagBadgeCurrent: { backgroundColor: '#eff6ff' },
  tagBadgeNext: { backgroundColor: '#faf5ff' },
  tagBadgeText: { fontSize: 10, fontWeight: 'bold' },
  tagBadgeTextCurrent: { color: '#2563eb' },
  tagBadgeTextNext: { color: '#7c3aed' },
  matFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  qtyBlock: {},
  qtyLabel: { fontSize: 9, color: '#94a3b8', fontWeight: 'bold' },
  qtyValue: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  qtyUnit: { fontSize: 11, fontWeight: 'normal', color: '#64748b' },
  whatsappQuoteButton: {
    backgroundColor: '#10b981',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  whatsappQuoteButtonText: { fontSize: 11, fontWeight: 'bold', color: '#ffffff' },
});
