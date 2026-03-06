import { NextResponse } from 'next/server';
import path from 'path';

const WINDOW_MS = {
  '1m': 60 * 1000,
  '5m': 5 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000
};

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const pairA = searchParams.get('pair_a');
    const pairB = searchParams.get('pair_b');
    const window = searchParams.get('window') || '30m';
    const limit = parseInt(searchParams.get('limit') || '500', 10);

    if (!pairA || !pairB) {
      return NextResponse.json({ error: 'pair_a and pair_b are required' }, { status: 400 });
    }

    const windowMs = WINDOW_MS[window];
    if (!windowMs) {
      return NextResponse.json({ error: `Invalid window: ${window}` }, { status: 400 });
    }

    // Dynamic import to avoid SSR issues with better-sqlite3
    const database = require('../../../../database');
    const since = Date.now() - windowMs;
    const rows = database.getObservationsWithLimit(pairA, pairB, since, limit);

    // Reverse to get chronological order (query returns DESC)
    rows.reverse();

    return NextResponse.json({ data: rows, count: rows.length, window });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
