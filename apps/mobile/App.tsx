import React, { useState } from 'react';
import { StyleSheet, Text, View, SafeAreaView, TouchableOpacity, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ProjectProvider, useProject } from './src/services/ProjectContext';
import { ProjectsOverviewScreen } from './src/screens/ProjectsOverviewScreen';
import { ScheduleScreen } from './src/screens/ScheduleScreen';
import { PhotoInspectionScreen } from './src/screens/PhotoInspectionScreen';
import { MaterialsScreen } from './src/screens/MaterialsScreen';
import { CrewScreen } from './src/screens/CrewScreen';
import { ContractScreen } from './src/screens/ContractScreen';

type TabType = 'overview' | 'schedule' | 'photos' | 'materials' | 'crew' | 'contract';

const MainAppContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const { selectedProject, currentExecutedProgress } = useProject();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* TOP HEADER WITH SELECTED PROJECT TITLE & REAL EXECUTED PROGRESS */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerBrand}>BuildTrack Mobile</Text>
            <Text style={styles.projectNameText} numberOfLines={1}>
              {selectedProject.name}
            </Text>
          </View>
          <View style={styles.headerBadgeContainer}>
            <Text style={styles.progressLabel}>EXECUÇÃO FÍSICA</Text>
            <Text style={styles.progressBadgeText}>{currentExecutedProgress.toFixed(1)}%</Text>
          </View>
        </View>
      </View>

      {/* ACTIVE SCREEN CONTENT */}
      <View style={styles.screenContainer}>
        {activeTab === 'overview' && (
          <ProjectsOverviewScreen
            onNavigateToSchedule={() => setActiveTab('schedule')}
            onNavigateToPhotos={() => setActiveTab('photos')}
            onNavigateToMaterials={() => setActiveTab('materials')}
            onNavigateToCrew={() => setActiveTab('crew')}
            onNavigateToContract={() => setActiveTab('contract')}
          />
        )}
        {activeTab === 'schedule' && <ScheduleScreen />}
        {activeTab === 'photos' && <PhotoInspectionScreen />}
        {activeTab === 'materials' && <MaterialsScreen />}
        {activeTab === 'crew' && <CrewScreen />}
        {activeTab === 'contract' && <ContractScreen />}
      </View>

      {/* COMPREHENSIVE HORIZONTAL BOTTOM NAVIGATION */}
      <View style={styles.bottomNavContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bottomNavScroll}
        >
          <TouchableOpacity
            style={[styles.navItem, activeTab === 'overview' && styles.navItemActive]}
            onPress={() => setActiveTab('overview')}
          >
            <Text style={styles.navIcon}>🏠</Text>
            <Text style={[styles.navText, activeTab === 'overview' && styles.navTextActive]}>
              Obras
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, activeTab === 'schedule' && styles.navItemActive]}
            onPress={() => setActiveTab('schedule')}
          >
            <Text style={styles.navIcon}>📅</Text>
            <Text style={[styles.navText, activeTab === 'schedule' && styles.navTextActive]}>
              Cronograma
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, activeTab === 'photos' && styles.navItemActive]}
            onPress={() => setActiveTab('photos')}
          >
            <Text style={styles.navIcon}>📷</Text>
            <Text style={[styles.navText, activeTab === 'photos' && styles.navTextActive]}>
              Fotos & IA
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, activeTab === 'materials' && styles.navItemActive]}
            onPress={() => setActiveTab('materials')}
          >
            <Text style={styles.navIcon}>🧱</Text>
            <Text style={[styles.navText, activeTab === 'materials' && styles.navTextActive]}>
              Materiais
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, activeTab === 'crew' && styles.navItemActive]}
            onPress={() => setActiveTab('crew')}
          >
            <Text style={styles.navIcon}>👷</Text>
            <Text style={[styles.navText, activeTab === 'crew' && styles.navTextActive]}>
              Equipe
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, activeTab === 'contract' && styles.navItemActive]}
            onPress={() => setActiveTab('contract')}
          >
            <Text style={styles.navIcon}>📜</Text>
            <Text style={[styles.navText, activeTab === 'contract' && styles.navTextActive]}>
              Contrato
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <ProjectProvider>
      <MainAppContent />
    </ProjectProvider>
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
    paddingTop: 40,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: '#1e293b',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flex: 1,
    paddingRight: 10,
  },
  headerBrand: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  projectNameText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 2,
  },
  headerBadgeContainer: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#94a3b8',
  },
  progressBadgeText: {
    fontSize: 14,
    fontWeight: 'black',
    color: '#10b981',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  bottomNavContainer: {
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderColor: '#1e293b',
    paddingVertical: 6,
  },
  bottomNavScroll: {
    paddingHorizontal: 10,
    gap: 6,
  },
  navItem: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: 70,
  },
  navItemActive: {
    backgroundColor: '#1e293b',
    borderBottomWidth: 2,
    borderBottomColor: '#f59e0b',
  },
  navIcon: {
    fontSize: 16,
    marginBottom: 2,
  },
  navText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '500',
  },
  navTextActive: {
    color: '#f59e0b',
    fontWeight: 'bold',
  },
});
