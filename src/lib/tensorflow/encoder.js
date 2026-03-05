/**
 * Encoder de Features para Jogos de Tabuleiro
 * 
 * Converte características de jogos em vetores numéricos para uso no ML
 */

// Pesos para cada feature (ajustáveis para tuning)
export const WEIGHTS = {
  categories: 0.30,   // Categorias têm peso alto pois definem o tipo de jogo
  mechanics: 0.30,    // Mecânicas são importantes para preferências
  complexity: 0.15,   // Complexidade afeta muito a preferência
  rating: 0.10,       // Rating é indicador de qualidade
  players: 0.05,      // Número de jogadores
  time: 0.05,         // Duração
  cooperative: 0.05,  // Se é cooperativo
};

/**
 * Normaliza um valor para o range 0-1
 */
export function normalize(value, min, max) {
  if (max === min) return 0.5;
  return (value - min) / (max - min);
}

/**
 * Cria one-hot encoding para uma lista de IDs
 * @param {number[]} ids - IDs presentes
 * @param {Object} indexMap - Mapa de ID para índice
 * @param {number} length - Tamanho total do vetor
 * @param {number} weight - Peso a aplicar
 */
export function oneHotMultiple(ids, indexMap, length, weight) {
  const vector = new Array(length).fill(0);
  ids.forEach(id => {
    const idx = indexMap[id];
    if (idx !== undefined) {
      vector[idx] = weight;
    }
  });
  return vector;
}

/**
 * Encoder de jogos - converte um jogo em vetor numérico
 */
export class GameEncoder {
  constructor(metadata) {
    this.metadata = metadata;
    this.stats = metadata.stats;
    this.categoryIndex = metadata.categoryIndex;
    this.mechanicIndex = metadata.mechanicIndex;
    this.numCategories = metadata.totalCategories;
    this.numMechanics = metadata.totalMechanics;
    this.dimensions = metadata.featureDimensions;
  }

  /**
   * Codifica um único jogo em vetor numérico
   */
  encodeGame(game) {
    // One-hot para categorias (com peso)
    const categoriesVec = oneHotMultiple(
      game.categoryIds,
      this.categoryIndex,
      this.numCategories,
      WEIGHTS.categories / Math.max(1, game.categoryIds.length) // Normaliza pelo número de categorias
    );

    // One-hot para mecânicas (com peso)
    const mechanicsVec = oneHotMultiple(
      game.mechanicIds,
      this.mechanicIndex,
      this.numMechanics,
      WEIGHTS.mechanics / Math.max(1, game.mechanicIds.length)
    );

    // Features numéricas normalizadas
    const complexity = normalize(
      game.complexity || 2.5,
      this.stats.minComplexity,
      this.stats.maxComplexity
    ) * WEIGHTS.complexity;

    const rating = normalize(
      game.avgRating,
      this.stats.minRating,
      this.stats.maxRating
    ) * WEIGHTS.rating;

    const players = normalize(
      (game.minPlayers + game.maxPlayers) / 2,
      this.stats.minPlayers,
      this.stats.maxPlayers
    ) * WEIGHTS.players;

    const time = normalize(
      (game.minTime + game.maxTime) / 2,
      this.stats.minTime,
      this.stats.maxTime
    ) * WEIGHTS.time;

    const year = game.year ? normalize(
      game.year,
      this.stats.minYear,
      this.stats.maxYear
    ) * 0.05 : 0.5 * 0.05;

    const cooperative = (game.cooperative ? 1 : 0) * WEIGHTS.cooperative;

    // Concatena todos os vetores
    return [
      ...categoriesVec,
      ...mechanicsVec,
      complexity,
      rating,
      players,
      time,
      year,
      cooperative,
    ];
  }

  /**
   * Codifica um perfil de usuário baseado nos jogos que ele jogou
   * Retorna a média dos vetores dos jogos
   */
  encodeUserProfile(playedGames) {
    if (playedGames.length === 0) {
      // Retorna vetor zero se não tiver jogos
      return new Array(this.dimensions).fill(0);
    }

    // Codifica cada jogo
    const vectors = playedGames.map(game => this.encodeGame(game));

    // Calcula a média
    const avgVector = new Array(this.dimensions).fill(0);
    vectors.forEach(vec => {
      vec.forEach((val, idx) => {
        avgVector[idx] += val / vectors.length;
      });
    });

    return avgVector;
  }

  /**
   * Cria dados de treino para o modelo
   * @param {Object[]} users - Lista de usuários com seus jogos jogados
   * @param {Object[]} allGames - Lista de todos os jogos disponíveis
   */
  createTrainingData(users, allGames) {
    const inputs = [];
    const labels = [];

    users.forEach(user => {
      if (user.playedGames.length === 0) return;

      const userVector = this.encodeUserProfile(user.playedGames);
      const playedIds = new Set(user.playedGames.map(g => g.id));

      allGames.forEach(game => {
        const gameVector = this.encodeGame(game);
        
        // Combina vetor do usuário com vetor do jogo
        const combinedVector = [...userVector, ...gameVector];
        
        // Label: 1 se jogou, 0 se não jogou
        const label = playedIds.has(game.id) ? 1 : 0;

        inputs.push(combinedVector);
        labels.push(label);
      });
    });

    return {
      inputs,
      labels,
      inputDimension: this.dimensions * 2, // usuário + jogo
    };
  }
}

export default GameEncoder;
