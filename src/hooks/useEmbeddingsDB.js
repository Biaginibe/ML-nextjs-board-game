'use client';

import { useCallback, useEffect } from 'react';

/**
 * Hook para persistir embeddings no IndexedDB
 * 
 * Em aplicações de produção com grande volume de dados, os embeddings
 * seriam armazenados em um banco de dados vetorial como:
 * - Vercel KV / PostgreSQL com pgvector
 * - Pinecone, Weaviate, Qdrant (bancos vetoriais especializados)
 * 
 * Para simplicidade do deploy na Vercel, usamos IndexedDB no browser
 */

const DB_NAME = 'boardgames-embeddings-db';

// Sistema de eventos para sincronização entre componentes
const EMBEDDINGS_UPDATED_EVENT = 'embeddings-db-updated';

export function emitEmbeddingsUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EMBEDDINGS_UPDATED_EVENT));
  }
}

export function useEmbeddingsUpdateListener(callback) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handler = () => callback();
    window.addEventListener(EMBEDDINGS_UPDATED_EVENT, handler);
    return () => window.removeEventListener(EMBEDDINGS_UPDATED_EVENT, handler);
  }, [callback]);
}
const DB_VERSION = 1;
const STORE_GAME_EMBEDDINGS = 'game-embeddings';
const STORE_USER_PROFILES = 'user-profiles';

/**
 * Abre conexão com IndexedDB
 */
function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('IndexedDB não disponível no servidor'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Store para embeddings dos jogos
      if (!db.objectStoreNames.contains(STORE_GAME_EMBEDDINGS)) {
        const gameStore = db.createObjectStore(STORE_GAME_EMBEDDINGS, { keyPath: 'id' });
        gameStore.createIndex('name', 'name', { unique: false });
      }

      // Store para perfis de usuário
      if (!db.objectStoreNames.contains(STORE_USER_PROFILES)) {
        const profileStore = db.createObjectStore(STORE_USER_PROFILES, { keyPath: 'id' });
        profileStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

/**
 * Hook para gerenciar embeddings persistidos
 */
export function useEmbeddingsDB() {
  /**
   * Salva embeddings de jogos no IndexedDB
   * @param {Array<{id: number, name: string, embedding: number[]}>} embeddings 
   */
  const saveGameEmbeddings = useCallback(async (embeddings) => {
    const db = await openDB();
    const tx = db.transaction(STORE_GAME_EMBEDDINGS, 'readwrite');
    const store = tx.objectStore(STORE_GAME_EMBEDDINGS);

    for (const item of embeddings) {
      store.put({
        id: item.id,
        name: item.name,
        embedding: item.embedding,
        updatedAt: Date.now(),
      });
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        emitEmbeddingsUpdate(); // Notificar outros componentes
        resolve(embeddings.length);
      };
      tx.onerror = () => reject(tx.error);
    });
  }, []);

  /**
   * Carrega embeddings de jogos do IndexedDB
   * @returns {Promise<Array<{id: number, name: string, embedding: number[]}>>}
   */
  const loadGameEmbeddings = useCallback(async () => {
    const db = await openDB();
    const tx = db.transaction(STORE_GAME_EMBEDDINGS, 'readonly');
    const store = tx.objectStore(STORE_GAME_EMBEDDINGS);
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }, []);

  /**
   * Verifica se embeddings já foram computados
   */
  const hasEmbeddings = useCallback(async () => {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_GAME_EMBEDDINGS, 'readonly');
      const store = tx.objectStore(STORE_GAME_EMBEDDINGS);
      const countReq = store.count();
      return new Promise((resolve) => {
        countReq.onsuccess = () => resolve(countReq.result > 0);
        countReq.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }, []);

  /**
   * Salva perfil do usuário (embedding médio dos jogos jogados)
   */
  const saveUserProfile = useCallback(async (profileId, playedGameIds, profileVector) => {
    const db = await openDB();
    const tx = db.transaction(STORE_USER_PROFILES, 'readwrite');
    const store = tx.objectStore(STORE_USER_PROFILES);

    store.put({
      id: profileId,
      playedGameIds,
      profileVector,
      createdAt: Date.now(),
    });

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }, []);

  /**
   * Carrega perfil do usuário
   */
  const loadUserProfile = useCallback(async (profileId) => {
    const db = await openDB();
    const tx = db.transaction(STORE_USER_PROFILES, 'readonly');
    const store = tx.objectStore(STORE_USER_PROFILES);
    const request = store.get(profileId);

    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }, []);

  /**
   * Limpa todos os dados
   */
  const clearAll = useCallback(async () => {
    const db = await openDB();
    const tx = db.transaction([STORE_GAME_EMBEDDINGS, STORE_USER_PROFILES], 'readwrite');
    
    tx.objectStore(STORE_GAME_EMBEDDINGS).clear();
    tx.objectStore(STORE_USER_PROFILES).clear();

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        emitEmbeddingsUpdate(); // Notificar outros componentes
        resolve(true);
      };
      tx.onerror = () => reject(tx.error);
    });
  }, []);

  /**
   * Estatísticas do banco
   */
  const getStats = useCallback(async () => {
    try {
      const db = await openDB();
      
      // Buscar embeddings
      const tx1 = db.transaction(STORE_GAME_EMBEDDINGS, 'readonly');
      const store1 = tx1.objectStore(STORE_GAME_EMBEDDINGS);
      const embeddingsReq = store1.getAll();
      
      const embeddings = await new Promise((resolve, reject) => {
        embeddingsReq.onsuccess = () => resolve(embeddingsReq.result);
        embeddingsReq.onerror = () => reject(embeddingsReq.error);
      });
      
      // Buscar perfis
      const tx2 = db.transaction(STORE_USER_PROFILES, 'readonly');
      const store2 = tx2.objectStore(STORE_USER_PROFILES);
      const profilesReq = store2.count();

      return new Promise((resolve) => {
        profilesReq.onsuccess = () => {
          resolve({
            gameEmbeddings: embeddings.length,
            userProfiles: profilesReq.result,
            embeddingDimension: embeddings[0]?.embedding?.length || 0,
          });
        };
        profilesReq.onerror = () => {
          resolve({
            gameEmbeddings: embeddings.length,
            userProfiles: 0,
            embeddingDimension: embeddings[0]?.embedding?.length || 0,
          });
        };
      });
    } catch {
      return { gameEmbeddings: 0, userProfiles: 0, embeddingDimension: 0 };
    }
  }, []);

  return {
    saveGameEmbeddings,
    loadGameEmbeddings,
    hasEmbeddings,
    saveUserProfile,
    loadUserProfile,
    clearAll,
    getStats,
  };
}

export default useEmbeddingsDB;
