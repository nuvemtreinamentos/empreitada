import React, { useState } from 'react';
import { StyleSheet, Text, View, SafeAreaView, TouchableOpacity } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { TasksScreen } from './src/screens/TasksScreen';
import { CameraChecklistScreen } from './src/screens/CameraChecklistScreen';
import { WorkerCheckInScreen } from './src/screens/WorkerCheckInScreen';
import { OfflineQueueScreen } from './src/screens/OfflineQueueScreen';

export default function App() {
  const [activeTab, setActiveTab] = useState<'tasks' | 'checklist' | 'checkin' | 'offline'>('tasks');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>BuildTrack Field</Text>
          <Text style={styles.siteBadge}>Residencial Casa Alvorada</Text>
        </View>
        <Text style={styles.headerSubtitle}>App de Canteiro & Operações de Campo</Text>
      </View>

      {/* Main Tab Screen */}
      <View style={styles.screenContainer}>
        {activeTab === 'tasks' && <TasksScreen />}
        {activeTab === 'checklist' && <CameraChecklistScreen />}
        {activeTab === 'checkin' && <WorkerCheckInScreen />}
        {activeTab === 'offline' && <OfflineQueueScreen />}
      </View>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'tasks' && styles.navItemActive]}
          onPress={() => setActiveTab('tasks')}
        >
          <Text style={[styles.navText, activeTab === 'tasks' && styles.navTextActive]}>📋 Tarefas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'checklist' && styles.navItemActive]}
          onPress={() => setActiveTab('checklist')}
        >
          <Text style={[styles.navText, activeTab === 'checklist' && styles.navTextActive]}>📷 Fotos & IA</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'checkin' && styles.navItemActive]}
          onPress={() => setActiveTab('checkin')}
        >
          <Text style={[styles.navText, activeTab === 'checkin' && styles.navTextActive]}>👷 Ponto</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'offline' && styles.navItemActive]}
          onPress={() => setActiveTab('offline')}
        >
          <Text style={[styles.navText, activeTab === 'offline' && styles.navTextActive]}>💾 Offline</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingTop: 36,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: '#1e293b',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  siteBadge: {
    color: '#f59e0b',
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 8,
  },
  navItemActive: {
    backgroundColor: '#1e293b',
  },
  navText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '500',
  },
  navTextActive: {
    color: '#f59e0b',
    fontWeight: 'bold',
  },
});
