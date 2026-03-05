'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'boardgames-profiles';
const ACTIVE_PROFILE_KEY = 'boardgames-active-profile';

// Perfil padrão inicial
const DEFAULT_PROFILE = {
  id: 'default',
  name: 'Jogador 1',
  avatar: '👤',
  createdAt: new Date().toISOString(),
};

// Lista de avatares disponíveis
export const AVATAR_OPTIONS = ['👤', '🎮', '🎲', '🃏', '🎯', '🧙', '🧝', '🦸', '🤖', '👾', '🐉', '🦊', '🐺', '🦁', '🐸'];

/**
 * Hook para gerenciar múltiplos perfis de usuários
 */
export function useProfiles() {
  const [profiles, setProfiles] = useState([DEFAULT_PROFILE]);
  const [activeProfileId, setActiveProfileId] = useState(DEFAULT_PROFILE.id);
  const [isLoaded, setIsLoaded] = useState(false);

  // Carregar do localStorage na inicialização
  useEffect(() => {
    try {
      const storedProfiles = localStorage.getItem(STORAGE_KEY);
      const storedActiveId = localStorage.getItem(ACTIVE_PROFILE_KEY);
      
      if (storedProfiles) {
        const parsed = JSON.parse(storedProfiles);
        if (parsed.length > 0) {
          setProfiles(parsed);
        }
      }
      
      if (storedActiveId) {
        setActiveProfileId(storedActiveId);
      }
    } catch (e) {
      console.error('Erro ao carregar perfis:', e);
    }
    setIsLoaded(true);
  }, []);

  // Salvar perfis no localStorage quando mudar
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
      } catch (e) {
        console.error('Erro ao salvar perfis:', e);
      }
    }
  }, [profiles, isLoaded]);

  // Salvar perfil ativo quando mudar
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
      } catch (e) {
        console.error('Erro ao salvar perfil ativo:', e);
      }
    }
  }, [activeProfileId, isLoaded]);

  // Perfil ativo
  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];

  // Criar novo perfil
  const createProfile = useCallback((name, avatar = '👤') => {
    const newProfile = {
      id: `profile-${Date.now()}`,
      name: name.trim() || `Jogador ${profiles.length + 1}`,
      avatar,
      createdAt: new Date().toISOString(),
    };
    
    setProfiles(current => [...current, newProfile]);
    return newProfile;
  }, [profiles.length]);

  // Selecionar perfil
  const selectProfile = useCallback((profileId) => {
    const profile = profiles.find(p => p.id === profileId);
    if (profile) {
      setActiveProfileId(profileId);
    }
  }, [profiles]);

  // Atualizar perfil
  const updateProfile = useCallback((profileId, updates) => {
    setProfiles(current =>
      current.map(p =>
        p.id === profileId
          ? { ...p, ...updates }
          : p
      )
    );
  }, []);

  // Excluir perfil
  const deleteProfile = useCallback((profileId) => {
    // Não pode excluir o último perfil
    if (profiles.length <= 1) {
      return false;
    }
    
    setProfiles(current => current.filter(p => p.id !== profileId));
    
    // Se excluiu o perfil ativo, seleciona o primeiro disponível
    if (activeProfileId === profileId) {
      const remaining = profiles.filter(p => p.id !== profileId);
      if (remaining.length > 0) {
        setActiveProfileId(remaining[0].id);
      }
    }
    
    return true;
  }, [profiles, activeProfileId]);

  return {
    profiles,
    activeProfile,
    activeProfileId,
    isLoaded,
    createProfile,
    selectProfile,
    updateProfile,
    deleteProfile,
  };
}

export default useProfiles;
