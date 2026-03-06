import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    const configPath = path.join(process.cwd(), 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    return NextResponse.json({ pairs: config.pairs, fee_assumptions: config.fee_assumptions });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
