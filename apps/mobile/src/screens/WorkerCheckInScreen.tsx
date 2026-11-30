import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { offlineQueue } from '../services/OfflineQueueService';

interface Worker {
  id: string;
  name: string;
  trade: string;
  checkedIn: boolean;
  checkInTime?: string;
  nr18Valid: boolean;
  nr35Valid: boolean;
  asoValid: boolean;
  blockedReason?: string;
}

export const WorkerCheckInScreen: React.FC = () => {
  // Geofence status: Project site is at Lat -22.9068, Lon -47.0616 (150m radius)
  const [geofenceVerified, setGeofenceVerified] = useState(true);
  const [foremanOverride, setForemanOverride] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const [workers, setWorkers] = useState<Worker[]>([
    {
      id: 'w1',
      name: 'Sebastião Souza',
      trade: 'Pedreiro',
      checkedIn: true,
      checkInTime: '07:05',
      nr18Valid: true,
      nr35Valid: true,
      asoValid: true
    },
    {
      id: 'w2',
      name: 'José Carlos Oliveira',
      trade: 'Pedreiro',
      checkedIn: true,
      checkInTime: '07:12',
      nr18Valid: true,
      nr35Valid: true,
      asoValid: true
    },
    {
      id: 'w3',
      name: 'Antônio Marcos',
      trade: 'Servente',
      checkedIn: false,
      nr18Valid: true,
      nr35Valid: false,
      asoValid: false,
      blockedReason: 'Bloqueio: Exame ASO Periódico Vencido (NR-7/NR-18)'
    },
    {
      id: 'w4',
      name: 'Rafael Mendes',
      trade: 'Servente',
      checkedIn: false,
      nr18Valid: true,
      nr35Valid: true,
      asoValid: true
    },
    {
      id: 'w5',
      name: 'Valter Silva',
      trade: 'Armador',
      checkedIn: false,
      nr18Valid: true,
      nr35Valid: true,
      asoValid: true
    }
  ]);

  const handleToggleCheckIn = (worker: Worker) => {
    if (!worker.checkedIn) {
      // Trying to check-in
      if (!geofenceVerified && !foremanOverride) {
        setNotification('ERRO: Operário fora do perímetro georreferenciado do canteiro. Ative a liberação manual do mestre se necessário.');
        setTimeout(() => setNotification(null), 4000);
        return;
      }

      if (worker.blockedReason && !foremanOverride) {
        setNotification(`ERRO: ${worker.blockedReason}. Check-in bloqueado.`);
        setTimeout(() => setNotification(null), 4000);
        return;
      }

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setWorkers((prev) =>
        prev.map((w) => (w.id === worker.id ? { ...w, checkedIn: true, checkInTime: nowTime } : w))
      );

      offlineQueue.enqueue('worker_checkin', {
        workerId: worker.id,
        workerName: worker.name,
        trade: worker.trade,
        checkInTime: new Date().toISOString(),
        manualOverride: foremanOverride
      });

      setNotification(`Check-in de ${worker.name} registrado às ${nowTime}!`);
    } else {
      // Check-out
      setWorkers((prev) =>
        prev.map((w) => (w.id === worker.id ? { ...w, checkedIn: false, checkInTime: undefined } : w))
      );
      setNotification(`Check-out de ${worker.name} registrado.`);
    }

    setTimeout(() => setNotification(null), 3000);
  };

  const presentCount = workers.filter((w) => w.checkedIn).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Controle de Ponto & Efetivo em Campo</Text>
      <Text style={styles.subtitle}>
        Geolocalização do canteiro, validação de conformidade médica (ASO/NRs) e liberação do mestre de obras.
      </Text>

      {/* Geofence Status Card */}
      <View style={styles.geoCard}>
        <View style={styles.geoRow}>
          <Text style={styles.geoLabel}>Geolocalização do Canteiro (GPS):</Text>
          <Text style={[styles.geoBadge, geofenceVerified ? styles.geoInside : styles.geoOutside]}>
            {geofenceVerified ? 'DENTRO DO RAIO (150m)' : 'FORA DO CANTEIRO'}
          </Text>
        </View>

        <View style={styles.overrideRow}>
          <Text style={styles.overrideLabel}>Liberação Manual do Mestre de Obras:</Text>
          <Switch
            value={foremanOverride}
            onValueChange={setForemanOverride}
            trackColor={{ false: '#cbd5e1', true: '#f59e0b' }}
            thumbColor={foremanOverride ? '#ffffff' : '#f8fafc'}
          />
        </View>
      </View>

      {/* Roster Summary */}
      <View style={styles.summaryBar}>
        <Text style={styles.summaryText}>
          Efetivo Presente: <Text style={styles.summaryBold}>{presentCount} de {workers.length} operários</Text>
        </Text>
      </View>

      {notification && (
        <View style={styles.notificationBox}>
          <Text style={styles.notificationText}>{notification}</Text>
        </View>
      )}

      {/* Workers Roster */}
      <View style={styles.rosterList}>
        {workers.map((w) => (
          <View key={w.id} style={styles.workerCard}>
            <View style={styles.workerInfo}>
              <Text style={styles.workerName}>{w.name}</Text>
              <Text style={styles.workerTrade}>{w.trade}</Text>

              {w.blockedReason ? (
                <Text style={styles.blockedText}>{w.blockedReason}</Text>
              ) : (
                <Text style={styles.safetyOk}>✓ ASO / NR-18 / NR-35 Regulares</Text>
              )}

              {w.checkedIn && (
                <Text style={styles.checkInTimeText}>Entrada registrada: {w.checkInTime}</Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.checkButton,
                w.checkedIn ? styles.checkOutButton : styles.checkInButton,
                w.blockedReason && !foremanOverride && !w.checkedIn ? styles.disabledButton : null
              ]}
              onPress={() => handleToggleCheckIn(w)}
            >
              <Text style={styles.checkButtonText}>{w.checkedIn ? 'Check-out' : 'Check-in'}</Text>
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
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 14 },
  geoCard: { backgroundColor: '#ffffff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 14 },
  geoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  geoLabel: { fontSize: 12, color: '#475569', fontWeight: '500' },
  geoBadge: { fontSize: 10, fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  geoInside: { backgroundColor: '#dcfce7', color: '#15803d' },
  geoOutside: { backgroundColor: '#fee2e2', color: '#b91c1c' },
  overrideRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: '#f1f5f9', paddingTop: 8 },
  overrideLabel: { fontSize: 12, color: '#334155', fontWeight: '600' },
  summaryBar: { backgroundColor: '#0f172a', padding: 12, borderRadius: 8, marginBottom: 14 },
  summaryText: { color: '#e2e8f0', fontSize: 13 },
  summaryBold: { color: '#f59e0b', fontWeight: 'bold' },
  notificationBox: { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1, padding: 10, borderRadius: 8, marginBottom: 14 },
  notificationText: { fontSize: 12, color: '#1d4ed8', fontWeight: '500' },
  rosterList: { gap: 10 },
  workerCard: { backgroundColor: '#ffffff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  workerInfo: { flex: 1, marginRight: 10 },
  workerName: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  workerTrade: { fontSize: 12, color: '#64748b' },
  blockedText: { fontSize: 11, color: '#dc2626', fontWeight: '600', marginTop: 4 },
  safetyOk: { fontSize: 11, color: '#16a34a', marginTop: 2 },
  checkInTimeText: { fontSize: 11, color: '#0284c7', marginTop: 2, fontWeight: '500' },
  checkButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
  checkInButton: { backgroundColor: '#f59e0b' },
  checkOutButton: { backgroundColor: '#94a3b8' },
  disabledButton: { opacity: 0.5 },
  checkButtonText: { fontSize: 12, fontWeight: 'bold', color: '#0f172a' }
});
