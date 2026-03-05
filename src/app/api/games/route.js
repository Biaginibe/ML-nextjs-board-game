import { NextResponse } from 'next/server';
import games from '../../../../public/data/games.json';

// Marcar rota como dinâmica para evitar erro de build
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Parâmetros de paginação
    const page = parseInt(searchParams.get('page')) || 1;
    const limit = parseInt(searchParams.get('limit')) || 20;
    
    // Parâmetros de filtro
    const search = searchParams.get('search')?.toLowerCase();
    const category = searchParams.get('category');
    const mechanic = searchParams.get('mechanic');
    const minPlayers = parseInt(searchParams.get('minPlayers'));
    const maxPlayers = parseInt(searchParams.get('maxPlayers'));
    const minComplexity = parseFloat(searchParams.get('minComplexity'));
    const maxComplexity = parseFloat(searchParams.get('maxComplexity'));
    
    // Ordenação
    const sortBy = searchParams.get('sortBy') || 'avgRating';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    let filteredGames = [...games];

    // Aplicar filtros
    if (search) {
      filteredGames = filteredGames.filter(game => 
        game.name.toLowerCase().includes(search)
      );
    }

    if (category) {
      filteredGames = filteredGames.filter(game => 
        game.categories.includes(category)
      );
    }

    if (mechanic) {
      filteredGames = filteredGames.filter(game => 
        game.mechanics.includes(mechanic)
      );
    }

    if (!isNaN(minPlayers)) {
      filteredGames = filteredGames.filter(game => 
        game.maxPlayers >= minPlayers
      );
    }

    if (!isNaN(maxPlayers)) {
      filteredGames = filteredGames.filter(game => 
        game.minPlayers <= maxPlayers
      );
    }

    if (!isNaN(minComplexity)) {
      filteredGames = filteredGames.filter(game => 
        game.complexity >= minComplexity
      );
    }

    if (!isNaN(maxComplexity)) {
      filteredGames = filteredGames.filter(game => 
        game.complexity <= maxComplexity
      );
    }

    // Ordenar
    filteredGames.sort((a, b) => {
      const aVal = a[sortBy] || 0;
      const bVal = b[sortBy] || 0;
      return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });

    // Paginar
    const total = filteredGames.length;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;
    const paginatedGames = filteredGames.slice(offset, offset + limit);

    return NextResponse.json({
      data: paginatedGames,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    console.error('Error fetching games:', error);
    return NextResponse.json(
      { error: 'Failed to fetch games' },
      { status: 500 }
    );
  }
}
