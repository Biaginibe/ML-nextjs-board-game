import { Embedding, Game } from '@/lib/db/models';
import connectDB from '@/lib/db/mongoose';
import { GameEncoder } from '@/lib/tensorflow/encoder';
import { NextResponse } from 'next/server';

// Fallback para JSON
import gamesJson from '../../../../public/data/games.json';

export const dynamic = 'force-dynamic';

/**
 * POST - Obter recomendações baseadas em jogos jogados
 * 
 * Usa embeddings pré-calculados para similaridade por cosseno
 * (mais rápido que treinar modelo a cada vez)
 * 
 * Body: { playedGameIds: number[], topN?: number }
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { playedGameIds, topN = 20 } = body;
    
    if (!playedGameIds?.length) {
      return NextResponse.json(
        { error: 'É necessário informar os jogos jogados' },
        { status: 400 }
      );
    }
    
    let games, embeddings, source;
    const encoderVersion = process.env.ENCODER_VERSION || '1.0.0';
    
    // Tentar MongoDB
    try {
      await connectDB();
      
      // Buscar games com embeddings
      const [allGames, allEmbeddings] = await Promise.all([
        Game.find().limit(5000).lean(),
        Embedding.find({ encoderVersion }).lean(),
      ]);
      
      // Converter para formato necessário
      games = allGames.map(g => ({
        id: g.bgg_id,
        name: g.name,
        year: g.year,
        avgRating: g.avg_rating,
        complexity: g.complexity,
        cooperative: g.cooperative,
        minPlayers: g.min_players,
        maxPlayers: g.max_players,
        minTime: g.min_time,
        maxTime: g.max_time,
        categoryIds: g.categoryIds || [],
        mechanicIds: g.mechanicIds || [],
      }));
      
      // Mapa de embeddings
      embeddings = {};
      allEmbeddings.forEach(e => {
        embeddings[e.gameId] = e.vector;
      });
      
      source = 'mongodb';
    } catch (error) {
      console.warn('Usando fallback JSON para recomendações:', error.message);
      games = gamesJson.slice(0, 5000);
      embeddings = null; // Vai calcular on-the-fly
      source = 'json';
    }
    
    // Se não temos embeddings pré-calculados, calcular agora
    if (!embeddings || Object.keys(embeddings).length < games.length * 0.5) {
      console.log('Calculando embeddings on-the-fly...');
      
      // Criar metadata para encoder
      const categoryIds = [...new Set(games.flatMap(g => g.categoryIds || []))];
      const mechanicIds = [...new Set(games.flatMap(g => g.mechanicIds || []))];
      
      const categoryIndex = {};
      categoryIds.forEach((id, idx) => { categoryIndex[id] = idx; });
      
      const mechanicIndex = {};
      mechanicIds.forEach((id, idx) => { mechanicIndex[id] = idx; });
      
      const stats = calculateStats(games);
      
      const metadata = {
        totalCategories: categoryIds.length,
        totalMechanics: mechanicIds.length,
        featureDimensions: categoryIds.length + mechanicIds.length + 6,
        categoryIndex,
        mechanicIndex,
        stats,
      };
      
      const encoder = new GameEncoder(metadata);
      
      embeddings = {};
      games.forEach(game => {
        try {
          embeddings[game.id] = encoder.encodeGame(game);
        } catch (err) {
          console.warn(`Erro ao codificar jogo ${game.id}`);
        }
      });
    }
    
    // Filtrar jogos jogados
    const playedGames = games.filter(g => playedGameIds.includes(g.id));
    const playedIdsSet = new Set(playedGameIds);
    
    if (playedGames.length === 0) {
      return NextResponse.json(
        { error: 'Nenhum dos jogos informados foi encontrado' },
        { status: 400 }
      );
    }
    
    // Calcular perfil do usuário (média dos embeddings dos jogos jogados)
    const playedEmbeddings = playedGames
      .map(g => embeddings[g.id])
      .filter(Boolean);
    
    if (playedEmbeddings.length === 0) {
      return NextResponse.json(
        { error: 'Não foi possível gerar embeddings para os jogos informados' },
        { status: 400 }
      );
    }
    
    const dimension = playedEmbeddings[0].length;
    const userProfile = new Array(dimension).fill(0);
    
    playedEmbeddings.forEach(emb => {
      emb.forEach((val, idx) => {
        userProfile[idx] += val / playedEmbeddings.length;
      });
    });
    
    // Calcular similaridade por cosseno com todos os jogos
    const userNorm = Math.sqrt(userProfile.reduce((sum, v) => sum + v * v, 0));
    
    const recommendations = games
      .filter(g => !playedIdsSet.has(g.id) && embeddings[g.id])
      .map(game => {
        const gameEmb = embeddings[game.id];
        const gameNorm = Math.sqrt(gameEmb.reduce((sum, v) => sum + v * v, 0));
        
        // Similaridade por cosseno
        let dotProduct = 0;
        for (let i = 0; i < dimension; i++) {
          dotProduct += userProfile[i] * gameEmb[i];
        }
        
        const similarity = userNorm && gameNorm 
          ? dotProduct / (userNorm * gameNorm) 
          : 0;
        
        return {
          id: game.id,
          name: game.name,
          year: game.year,
          avgRating: game.avgRating,
          complexity: game.complexity,
          cooperative: game.cooperative,
          minPlayers: game.minPlayers,
          maxPlayers: game.max_players,
          score: similarity,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topN);
    
    return NextResponse.json({
      recommendations,
      playedCount: playedGames.length,
      totalGames: games.length,
      source,
    });
  } catch (error) {
    console.error('Error getting recommendations:', error);
    return NextResponse.json(
      { error: 'Failed to get recommendations', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Calcula estatísticas para normalização
 */
function calculateStats(games) {
  const stats = {
    minComplexity: 1,
    maxComplexity: 5,
    minRating: 0,
    maxRating: 10,
    minPlayers: 1,
    maxPlayers: 20,
    minTime: 0,
    maxTime: 600,
    minYear: 1950,
    maxYear: new Date().getFullYear(),
  };

  for (const game of games) {
    if (game.complexity) {
      stats.minComplexity = Math.min(stats.minComplexity, game.complexity);
      stats.maxComplexity = Math.max(stats.maxComplexity, game.complexity);
    }
    if (game.avgRating) {
      stats.minRating = Math.min(stats.minRating, game.avgRating);
      stats.maxRating = Math.max(stats.maxRating, game.avgRating);
    }
  }

  return stats;
}
