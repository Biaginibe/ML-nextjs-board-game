'use client';

import { AVATAR_OPTIONS } from '@/hooks/useProfiles';
import { useState } from 'react';

/**
 * Componente para selecionar e gerenciar perfis de usuários
 */
export function ProfileSelector({
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onUpdateProfile,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('👤');
  const [showDropdown, setShowDropdown] = useState(false);

  const handleCreate = () => {
    if (newName.trim()) {
      const profile = onCreateProfile(newName, newAvatar);
      if (profile) {
        onSelectProfile(profile.id);
      }
      setNewName('');
      setNewAvatar('👤');
      setIsCreating(false);
    }
  };

  const handleEdit = () => {
    if (newName.trim()) {
      onUpdateProfile(activeProfile.id, { name: newName, avatar: newAvatar });
      setIsEditing(false);
      setNewName('');
    }
  };

  const handleDelete = () => {
    if (profiles.length > 1 && confirm(`Excluir perfil "${activeProfile.name}"?`)) {
      onDeleteProfile(activeProfile.id);
    }
  };

  const startEditing = () => {
    setNewName(activeProfile.name);
    setNewAvatar(activeProfile.avatar);
    setIsEditing(true);
    setShowDropdown(false);
  };

  const startCreating = () => {
    setNewName('');
    setNewAvatar('👤');
    setIsCreating(true);
    setShowDropdown(false);
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <span>👥</span>
        <span>Perfis</span>
      </div>

      {/* Seletor de perfil ativo */}
      <div className="relative">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="w-full flex items-center gap-3 p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors"
        >
          <span className="text-2xl">{activeProfile.avatar}</span>
          <div className="flex-1 text-left">
            <p className="font-medium text-white">{activeProfile.name}</p>
            <p className="text-xs text-gray-400">
              {profiles.length} {profiles.length === 1 ? 'perfil' : 'perfis'} disponíveis
            </p>
          </div>
          <span className="text-gray-400">{showDropdown ? '▲' : '▼'}</span>
        </button>

        {/* Dropdown de perfis */}
        {showDropdown && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 rounded-lg border border-gray-700 shadow-xl z-10 max-h-64 overflow-y-auto">
            {profiles.map(profile => (
              <button
                key={profile.id}
                onClick={() => {
                  onSelectProfile(profile.id);
                  setShowDropdown(false);
                }}
                className={`w-full flex items-center gap-3 p-3 hover:bg-gray-700 transition-colors ${
                  profile.id === activeProfile.id ? 'bg-purple-900/30' : ''
                }`}
              >
                <span className="text-xl">{profile.avatar}</span>
                <span className="flex-1 text-left text-sm">{profile.name}</span>
                {profile.id === activeProfile.id && (
                  <span className="text-purple-400 text-sm">✓</span>
                )}
              </button>
            ))}
            
            <div className="border-t border-gray-700">
              <button
                onClick={startCreating}
                className="w-full flex items-center gap-3 p-3 hover:bg-gray-700 transition-colors text-green-400"
              >
                <span>➕</span>
                <span className="text-sm">Novo perfil</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Botões de ação */}
      {!isCreating && !isEditing && (
        <div className="flex gap-2 mt-3">
          <button
            onClick={startEditing}
            className="flex-1 py-2 px-3 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
          >
            ✏️ Editar
          </button>
          <button
            onClick={startCreating}
            className="flex-1 py-2 px-3 text-sm bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
          >
            ➕ Novo
          </button>
          {profiles.length > 1 && (
            <button
              onClick={handleDelete}
              className="py-2 px-3 text-sm bg-red-900/50 hover:bg-red-800 text-red-300 rounded-lg transition-colors"
              title="Excluir perfil"
            >
              🗑️
            </button>
          )}
        </div>
      )}

      {/* Formulário de criação */}
      {isCreating && (
        <div className="mt-4 p-3 bg-gray-800 rounded-lg space-y-3">
          <p className="text-sm font-medium text-gray-300">Novo Perfil</p>
          
          {/* Seletor de avatar */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Avatar</label>
            <div className="flex flex-wrap gap-1">
              {AVATAR_OPTIONS.map(avatar => (
                <button
                  key={avatar}
                  onClick={() => setNewAvatar(avatar)}
                  className={`w-8 h-8 rounded-lg transition-all ${
                    newAvatar === avatar
                      ? 'bg-purple-600 scale-110'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  {avatar}
                </button>
              ))}
            </div>
          </div>

          {/* Nome */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Nome</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: João, Maria, Teste..."
              className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') setIsCreating(false);
              }}
            />
          </div>

          {/* Botões */}
          <div className="flex gap-2">
            <button
              onClick={() => setIsCreating(false)}
              className="flex-1 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreate}
              disabled={!newName.trim()}
              className="flex-1 py-2 text-sm bg-green-600 hover:bg-green-500 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Criar
            </button>
          </div>
        </div>
      )}

      {/* Formulário de edição */}
      {isEditing && (
        <div className="mt-4 p-3 bg-gray-800 rounded-lg space-y-3">
          <p className="text-sm font-medium text-gray-300">Editar Perfil</p>
          
          {/* Seletor de avatar */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Avatar</label>
            <div className="flex flex-wrap gap-1">
              {AVATAR_OPTIONS.map(avatar => (
                <button
                  key={avatar}
                  onClick={() => setNewAvatar(avatar)}
                  className={`w-8 h-8 rounded-lg transition-all ${
                    newAvatar === avatar
                      ? 'bg-purple-600 scale-110'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  {avatar}
                </button>
              ))}
            </div>
          </div>

          {/* Nome */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Nome</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleEdit();
                if (e.key === 'Escape') setIsEditing(false);
              }}
            />
          </div>

          {/* Botões */}
          <div className="flex gap-2">
            <button
              onClick={() => setIsEditing(false)}
              className="flex-1 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleEdit}
              disabled={!newName.trim()}
              className="flex-1 py-2 text-sm bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Salvar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileSelector;
