let currentUserId: string | null = null;

export function setStorageUser(userId: string | null): void {
  currentUserId = userId;
}

export function getUserStorage(
  storage: Storage = localStorage,
  userId: string | null = currentUserId,
) {
  const key = (name: string) => `buildtrack_user:${userId}:${name}`;
  return {
    getItem(name: string): string | null {
      return userId ? storage.getItem(key(name)) : null;
    },
    setItem(name: string, value: string): void {
      if (!userId) throw new Error("Sessão validada necessária para salvar dados.");
      storage.setItem(key(name), value);
    },
    removeItem(name: string): void {
      if (!userId) throw new Error("Sessão validada necessária para remover dados.");
      storage.removeItem(key(name));
    },
  };
}
