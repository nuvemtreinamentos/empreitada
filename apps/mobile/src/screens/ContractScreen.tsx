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

export const ContractScreen: React.FC = () => {
  const { selectedProject } = useProject();

  const handleSimulateGovBrSign = () => {
    Alert.alert(
      'Assinatura Gov.BR',
      'O contrato desta obra foi autenticado com certificado digital Gov.BR Avançado. Todas as cláusulas e medições possuem fé pública.'
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Contrato & Medições</Text>
      <Text style={styles.subtitle}>
        Status do contrato digital Gov.BR e fluxo de desembolso vinculado às medições.
      </Text>

      {/* GOV.BR SIGNATURE STATUS CARD */}
      <View style={styles.govBrCard}>
        <View style={styles.govBrHeader}>
          <View style={styles.govBrBadge}>
            <Text style={styles.govBrBadgeText}>GOV.BR CERTIFICADO</Text>
          </View>
          <Text style={styles.statusSignedBadge}>✓ ASSINADO DIGITALMENTE</Text>
        </View>

        <Text style={styles.contractTitle}>
          Contrato de Empreitada • Obra: {selectedProject.name}
        </Text>
        <Text style={styles.contractMeta}>
          Regime: Somente Mão de Obra (Lavor) • Área: {selectedProject.areaM2} m²
        </Text>

        <View style={styles.signatureDetailsBox}>
          <Text style={styles.signatoryRow}>
            ✍️ <Text style={styles.boldText}>Empreiteiro:</Text> Thiago Empreiteiro (CPF ***.123.456-**)
          </Text>
          <Text style={styles.signatoryRow}>
            ✍️ <Text style={styles.boldText}>Contratante:</Text> Carlos Eduardo (CPF ***.789.012-**)
          </Text>
          <Text style={styles.hashText}>Hash SHA-256: 7f8a91b...34c9d1e (Assinatura Avançada)</Text>
        </View>

        <TouchableOpacity style={styles.verifyButton} onPress={handleSimulateGovBrSign}>
          <Text style={styles.verifyButtonText}>Validar Integridade no Portal Gov.BR</Text>
        </TouchableOpacity>
      </View>

      {/* MANDATORY THREE VALUES REGIME */}
      <View style={styles.valuesSummaryCard}>
        <Text style={styles.valuesTitle}>Valores da Construção (Configuração Obrigatória)</Text>
        <Text style={styles.valuesSubtitle}>
          Transparência total exigida para o regime de Empreitada de Mão de Obra:
        </Text>

        <View style={styles.valuesList}>
          <View style={styles.valueRow}>
            <Text style={styles.valueLabel}>1. Valor da Mão de Obra (Contratado):</Text>
            <Text style={styles.valueNumber}>R$ {(selectedProject.areaM2 * 850).toLocaleString('pt-BR')},00</Text>
          </View>
          <Text style={styles.valueNote}>Base: R$ 850,00 / m² acabado</Text>

          <View style={[styles.valueRow, styles.valueRowBorder]}>
            <Text style={styles.valueLabel}>2. Previsão de Materiais (Insumos):</Text>
            <Text style={styles.valueNumber}>R$ {(selectedProject.areaM2 * 1450).toLocaleString('pt-BR')},00</Text>
          </View>
          <Text style={styles.valueNote}>Base: Lista de insumos do projeto + CUB/SINAPI</Text>

          <View style={[styles.valueRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>3. Estimativa Total da Obra:</Text>
            <Text style={styles.totalNumber}>
              R$ {(selectedProject.areaM2 * (850 + 1450)).toLocaleString('pt-BR')},00
            </Text>
          </View>
        </View>
      </View>

      {/* DISBURSEMENTS SCHEDULE */}
      <View style={styles.disbursementsSection}>
        <Text style={styles.disbursementsTitle}>Fluxo de Desembolso por Medições Físicas</Text>
        <Text style={styles.disbursementsSubtitle}>
          Liberação de recursos condicionada ao percentual executado confirmado no canteiro.
        </Text>

        <View style={styles.disbursementsList}>
          {selectedProject.milestones.map((m, index) => {
            const isReleased = m.status === 'completed';
            const isInProgress = m.status === 'in_progress';
            const stageValue = Math.round((selectedProject.areaM2 * 850 * m.weight) / 100);

            return (
              <View
                key={m.id}
                style={[
                  styles.disbursementCard,
                  isReleased && styles.disbursementReleased,
                  isInProgress && styles.disbursementCurrent
                ]}
              >
                <View style={styles.disbursementHeader}>
                  <Text style={styles.disbursementStageName}>
                    {index + 1}. {m.name}
                  </Text>
                  <Text
                    style={[
                      styles.disbursementBadge,
                      isReleased
                        ? styles.badgeReleased
                        : isInProgress
                        ? styles.badgeInProgress
                        : styles.badgePending
                    ]}
                  >
                    {isReleased ? 'PAGO / LIBERADO' : isInProgress ? 'EM MEDIÇÃO' : 'PENDENTE'}
                  </Text>
                </View>

                <View style={styles.disbursementDetails}>
                  <Text style={styles.disbursementWeight}>Peso: {m.weight}%</Text>
                  <Text style={styles.disbursementAmount}>
                    R$ {stageValue.toLocaleString('pt-BR')},00
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 14 },
  govBrCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  govBrHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  govBrBadge: { backgroundColor: '#1d4ed8', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  govBrBadgeText: { fontSize: 9, fontWeight: 'bold', color: '#ffffff' },
  statusSignedBadge: { fontSize: 10, fontWeight: 'bold', color: '#059669' },
  contractTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  contractMeta: { fontSize: 11, color: '#64748b', marginTop: 2, marginBottom: 10 },
  signatureDetailsBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#1d4ed8',
    marginBottom: 10,
  },
  signatoryRow: { fontSize: 11, color: '#334155', marginBottom: 3 },
  boldText: { fontWeight: 'bold', color: '#0f172a' },
  hashText: { fontSize: 9, color: '#94a3b8', marginTop: 4, fontFamily: 'monospace' },
  verifyButton: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  verifyButtonText: { fontSize: 11, fontWeight: 'bold', color: '#1d4ed8' },
  valuesSummaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  valuesTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  valuesSubtitle: { fontSize: 10, color: '#64748b', marginTop: 2, marginBottom: 10 },
  valuesList: { gap: 4 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  valueRowBorder: { borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8, marginTop: 8 },
  valueLabel: { fontSize: 11, color: '#334155', flex: 1 },
  valueNumber: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' },
  valueNote: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', marginBottom: 4 },
  totalRow: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  totalLabel: { fontSize: 11, fontWeight: 'bold', color: '#f59e0b' },
  totalNumber: { fontSize: 14, fontWeight: 'black', color: '#ffffff' },
  disbursementsSection: { marginTop: 4 },
  disbursementsTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  disbursementsSubtitle: { fontSize: 10, color: '#64748b', marginTop: 2, marginBottom: 10 },
  disbursementsList: { gap: 8 },
  disbursementCard: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  disbursementReleased: { borderColor: '#a7f3d0', backgroundColor: '#fafffd' },
  disbursementCurrent: { borderColor: '#bfdbfe', backgroundColor: '#f8fbff' },
  disbursementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  disbursementStageName: { fontSize: 12, fontWeight: 'bold', color: '#0f172a', flex: 1 },
  disbursementBadge: { fontSize: 9, fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeReleased: { backgroundColor: '#ecfdf5', color: '#059669' },
  badgeInProgress: { backgroundColor: '#eff6ff', color: '#2563eb' },
  badgePending: { backgroundColor: '#f1f5f9', color: '#64748b' },
  disbursementDetails: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  disbursementWeight: { fontSize: 10, color: '#64748b' },
  disbursementAmount: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' },
});
