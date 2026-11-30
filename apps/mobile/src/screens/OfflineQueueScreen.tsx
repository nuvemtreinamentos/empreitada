import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { offlineQueue, QueuedItem } from '../services/OfflineQueueService';

export const OfflineQueueScreen: React.FC = () => {
  const [queue, setQueue] = useState<QueuedItem[]>(offlineQueue.getQueue());
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const handleSyncAll = () => {
    const result = offlineQueue.syncPending();
    setQueue([...offlineQueue.getQueue()]);
    setSyncStatus(`Sincronização concluída! ${result.syncedCount} item(ns) sincronizados com o Supabase.`);
    setTimeout(() => setSyncStatus(null), 4000);
  };

  const pendingCount = queue.filter((q) => !q.synced).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Fila de Sincronização Offline (SQLite)</Text>
      <Text style={styles.subtitle}>
        Operações gravadas em campo sem sinal de internet aguardando sincronização com a nuvem.
      </Text>

      <View style={styles.headerCard}>
        <View>
          <Text style={styles.headerLabel}>Itens Pendentes de Upload</Text>
          <Text style={styles.headerValue}>{pendingCount} itens</Text>
        </View>

        <TouchableOpacity style={styles.syncButton} onPress={handleSyncAll}>
          <Text style={styles.syncButtonText}>🔄 Sincronizar Agora</Text>
        </TouchableOpacity>
      </View>

      {syncStatus && (
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{syncStatus}</Text>
        </View>
      )}

      <View style={styles.list}>
        {queue.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemTop}>
              <Text style={styles.typeBadge}>
                {item.type === 'photo_analysis'
                  ? 'FOTO DE INSPEÇÃO'
                  : item.type === 'worker_checkin'
                  ? 'CHECK-IN OPERÁRIO'
                  : 'ATUALIZAÇÃO DE TAREFA'}
              </Text>
              <Text style={[styles.statusBadge, item.synced ? styles.synced : styles.pending]}>
                {item.synced ? 'SINCRONIZADO' : 'PENDENTE'}
              </Text>
            </View>

            <Text style={styles.timeText}>Gravado em: {new Date(item.createdAt).toLocaleString('pt-BR')}</Text>

            <View style={styles.payloadBox}>
              <Text style={styles.payloadText}>{JSON.stringify(item.payload, null, 2)}</Text>
            </View>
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
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 14 },
  headerCard: {
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  headerLabel: { color: '#94a3b8', fontSize: 12 },
  headerValue: { color: '#ffffff', fontSize: 20, fontWeight: 'bold' },
  syncButton: { backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  syncButtonText: { color: '#0f172a', fontWeight: 'bold', fontSize: 12 },
  statusBox: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0', borderWidth: 1, padding: 10, borderRadius: 8, marginBottom: 14 },
  statusText: { fontSize: 12, color: '#065f46', fontWeight: '500' },
  list: { gap: 10 },
  itemCard: { backgroundColor: '#ffffff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  typeBadge: { fontSize: 10, fontWeight: 'bold', color: '#334155' },
  statusBadge: { fontSize: 9, fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  synced: { backgroundColor: '#dcfce7', color: '#166534' },
  pending: { backgroundColor: '#fef3c7', color: '#92400e' },
  timeText: { fontSize: 11, color: '#64748b', marginBottom: 6 },
  payloadBox: { backgroundColor: '#f8fafc', padding: 8, borderRadius: 6, borderWidth: 1, borderColor: '#f1f5f9' },
  payloadText: { fontSize: 10, color: '#475569', fontFamily: 'monospace' }
});
