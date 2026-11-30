import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { offlineQueue } from '../services/OfflineQueueService';

interface Task {
  id: string;
  name: string;
  category: string;
  assignedTrade: string;
  completed: boolean;
  isCritical: boolean;
}

export const TasksScreen: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([
    {
      id: 't1',
      name: 'Montagem de armadura dos pilares P101 e P102',
      category: 'Estrutura',
      assignedTrade: 'Armador',
      completed: true,
      isCritical: true
    },
    {
      id: 't2',
      name: 'Posicionamento de espaçadores plásticos tipo roseta',
      category: 'Estrutura',
      assignedTrade: 'Armador',
      completed: false,
      isCritical: true
    },
    {
      id: 't3',
      name: 'Fechamento e prumagem das fôrmas de compensado',
      category: 'Fôrmas',
      assignedTrade: 'Carpinteiro',
      completed: false,
      isCritical: true
    },
    {
      id: 't4',
      name: 'Chumbamento de eletrodutos e caixas de tomada 4x2',
      category: 'Instalações',
      assignedTrade: 'Eletricista',
      completed: false,
      isCritical: false
    }
  ]);

  const handleToggleTask = (task: Task) => {
    const nextState = !task.completed;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: nextState } : t)));

    offlineQueue.enqueue('task_update', {
      taskId: task.id,
      name: task.name,
      completed: nextState,
      timestamp: new Date().toISOString()
    });
  };

  const completedCount = tasks.filter((t) => t.completed).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Tarefas do Dia & Frente de Trabalho</Text>
      <Text style={styles.subtitle}>
        Acompanhe e valide o cumprimento das metas diárias pactuadas com as equipes.
      </Text>

      <View style={styles.progressCard}>
        <Text style={styles.progressLabel}>Progresso das Tarefas de Hoje:</Text>
        <Text style={styles.progressPercent}>{Math.round((completedCount / tasks.length) * 100)}%</Text>
        <Text style={styles.progressDetail}>
          {completedCount} de {tasks.length} concluídas
        </Text>
      </View>

      <View style={styles.taskList}>
        {tasks.map((task) => (
          <TouchableOpacity
            key={task.id}
            style={[styles.taskCard, task.completed && styles.taskCardDone]}
            onPress={() => handleToggleTask(task)}
          >
            <View style={styles.checkCircle}>
              <Text style={styles.checkMark}>{task.completed ? '✓' : ''}</Text>
            </View>

            <View style={styles.taskInfo}>
              <View style={styles.badgeRow}>
                <Text style={styles.categoryBadge}>{task.category}</Text>
                {task.isCritical && <Text style={styles.criticalBadge}>CAMINHO CRÍTICO</Text>}
              </View>

              <Text style={[styles.taskName, task.completed && styles.taskNameDone]}>{task.name}</Text>
              <Text style={styles.tradeText}>Responsável: {task.assignedTrade}</Text>
            </View>
          </TouchableOpacity>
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
  progressCard: { backgroundColor: '#0f172a', padding: 14, borderRadius: 10, marginBottom: 16, alignItems: 'center' },
  progressLabel: { color: '#94a3b8', fontSize: 12 },
  progressPercent: { color: '#f59e0b', fontSize: 28, fontWeight: 'bold', marginVertical: 2 },
  progressDetail: { color: '#e2e8f0', fontSize: 11 },
  taskList: { gap: 10 },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center'
  },
  taskCardDone: { backgroundColor: '#f1f5f9', opacity: 0.8 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  checkMark: { color: '#f59e0b', fontWeight: 'bold', fontSize: 14 },
  taskInfo: { flex: 1 },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  categoryBadge: { fontSize: 9, backgroundColor: '#f1f5f9', color: '#475569', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontWeight: '600' },
  criticalBadge: { fontSize: 9, backgroundColor: '#fee2e2', color: '#b91c1c', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontWeight: 'bold' },
  taskName: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  taskNameDone: { textDecorationLine: 'line-through', color: '#94a3b8' },
  tradeText: { fontSize: 11, color: '#64748b', marginTop: 2 }
});
