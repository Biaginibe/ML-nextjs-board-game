import { Embedding, Game } from '@/lib/db/models';
import connectDB from '@/lib/db/mongoose';
import { GameEncoder } from '@/lib/tensorflow/encoder';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Permite até 60 segundos para geração

// Fallback para JSON estático
import gamesJson from '../../../../public/data/games.json';
import metadataJson from '../../../../public/data/metadata.json';

/**
 * GET - Buscar embeddings existentes
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const gameIds = searchParams.get('ids')?.split(',').map(Number);
    const encoderVersion = process.env.ENCODER_VERSION || '1.0.0';
    
    await connectDB();
    
    let query = { encoderVersion };
    if (gameIds?.length) {
      query.gameId = { $in: gameIds };
    }
    
    const embeddings = await Embedding.find(query).lean();
    
    // Converter para mapa gameId -> vector
    const embeddingsMap = {};
    embeddings.forEach(e => {
      embeddingsMap[e.gameId] = e.vector;
    });
    
    return NextResponse.json({
      embeddings: embeddingsMap,
      count: embeddings.length,
      encoderVersion,
    });
  } catch (error) {
    console.error('Error fetching embeddings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch embeddings', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST - Gerar embeddings para jogos
 * 
 * Body: { gameIds?: number[], forceRegenerate?: boolean }
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { gameIds, forceRegenerate = false } = body;
    const encoderVersion = process.env.ENCODER_VERSION || '1.0.0';
    
    let games, metadata, source;
    
    // Tentar MongoDB
    try {
      await connectDB();
      
      // Buscar metadados para o encoder
      const [categories, mechanics, allGames] = await Promise.all([
        Game.distinct('categoryIds'),
        Game.distinct('mechanicIds'),
        Game.find(gameIds ? { bgg_id: { $in: gameIds } } : {}).limit(5000).lean(),
      ]);
      
      // Criar metadata para encoder
      const categoryIndex = {};
      const uniqueCategories = [...new Set(categories.flat())];
      uniqueCategories.forEach((id, idx) => { categoryIndex[id] = idx; });
      
      const mechanicIndex = {};
      const uniqueMechanics = [...new Set(mechanics.flat())];
      uniqueMechanics.forEach((id, idx) => { mechanicIndex[id] = idx; });
      
      // Calcular stats
      const stats = calculateStats(allGames);
      
      metadata = {
        totalCategories: uniqueCategories.length,
        totalMechanics: uniqueMechanics.length,
        featureDimensions: uniqueCategories.length + uniqueMechanics.length + 6,
        categoryIndex,
        mechanicIndex,
        stats,
      };
      
      // Normalizar jogos para formato do encoder
      games = allGames.map(g => ({
        id: g.bgg_id,
        categoryIds: g.categoryIds || [],
        mechanicIds: g.mechanicIds || [],
        complexity: g.complexity,
        avgRating: g.avg_rating,
        minPlayers: g.min_players,
        maxPlayers: g.max_players,
        minTime: g.min_time,
        maxTime: g.max_time,
        year: g.year,
        cooperative: g.cooperative,
      }));
      
      source = 'mongodb';
    } catch (error) {
      console.warn('Usando fallback JSON para embeddings:', error.message);
      games = gameIds 
        ? gamesJson.filter(g => gameIds.includes(g.id))
        : gamesJson.slice(0, 5000);
      metadata = metadataJson;
      source = 'json';
    }
    
    // Verificar embeddings existentes (se não forçar regeneração)
    let existingIds = new Set();
    if (!forceRegenerate && source === 'mongodb') {
      const existing = await Embedding.find({ 
        gameId: { $in: games.map(g => g.id) },
        encoderVersion,
      }).select('gameId').lean();
      existingIds = new Set(existing.map(e => e.gameId));
    }
    
    // Filtrar jogos que precisam de embedding
    const gamesToEncode = forceRegenerate 
      ? games 
      : games.filter(g => !existingIds.has(g.id));
    
    if (gamesToEncode.length === 0) {
      return NextResponse.json({
        message: 'Todos os embeddings já existem',
        generated: 0,
        total: games.length,
        source,
      });
    }
    
    // Criar encoder e gerar embeddings
    const encoder = new GameEncoder(metadata);
    const newEmbeddings = [];
    
    for (const game of gamesToEncode) {
      try {
        const vector = encoder.encodeGame(game);
        newEmbeddings.push({
          gameId: game.id,
          vector,
          dimension: vector.length,
          encoderVersion,
        });
      } catch (err) {
        console.warn(`Erro ao codificar jogo ${game.id}:`, err.message);
      }
    }
    
    // Salvar no banco (se disponível)
    let saved = 0;
    if (source === 'mongodb' && newEmbeddings.length > 0) {
      try {
        // Usar bulkWrite para upsert eficiente
        const operations = newEmbeddings.map(emb => ({
          updateOne: {
            filter: { gameId: emb.gameId },
            update: { $set: emb },
            upsert: true,
          },
        }));
        
        const result = await Embedding.bulkWrite(operations);
        saved = result.upsertedCount + result.modifiedCount;
      } catch (err) {
        console.error('Erro ao salvar embeddings:', err.message);
      }
    }
    
    return NextResponse.json({
      message: 'Embeddings gerados com sucesso',
      generated: newEmbeddings.length,
      saved,
      skipped: existingIds.size,
      total: games.length,
      dimension: metadata.featureDimensions,
      encoderVersion,
      source,
    });
  } catch (error) {
    console.error('Error generating embeddings:', error);
    return NextResponse.json(
      { error: 'Failed to generate embeddings', details: error.message },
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
    const complexity = game.complexity;
    const rating = game.avg_rating || game.avgRating;
    const minPlayers = game.min_players || game.minPlayers;
    const maxPlayers = game.max_players || game.maxPlayers;
    const minTime = game.min_time || game.minTime;
    const maxTime = game.max_time || game.maxTime;
    
    if (complexity) {
      stats.minComplexity = Math.min(stats.minComplexity, complexity);
      stats.maxComplexity = Math.max(stats.maxComplexity, complexity);
    }
    if (rating) {
      stats.minRating = Math.min(stats.minRating, rating);
      stats.maxRating = Math.max(stats.maxRating, rating);
    }
    if (minPlayers) {
      stats.minPlayers = Math.min(stats.minPlayers, minPlayers);
    }
    if (maxPlayers) {
      stats.maxPlayers = Math.max(stats.maxPlayers, maxPlayers);
    }
    if (minTime) {
      stats.minTime = Math.min(stats.minTime, minTime);
    }
    if (maxTime) {
      stats.maxTime = Math.max(stats.maxTime, maxTime);
    }
    if (game.year) {
      stats.minYear = Math.min(stats.minYear, game.year);
      stats.maxYear = Math.max(stats.maxYear, game.year);
    }
  }

  return stats;
}
