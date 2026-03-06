import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET() {
  const encoder = new TextEncoder();
  const latestPath = path.join(process.cwd(), 'data', 'latest.json');
  const statusPath = path.join(process.cwd(), 'data', 'status.json');

  const stream = new ReadableStream({
    start(controller) {
      const interval = setInterval(() => {
        try {
          let data = {};
          if (fs.existsSync(latestPath)) {
            data = JSON.parse(fs.readFileSync(latestPath, 'utf-8'));
          }

          let status = { status: 'unknown' };
          if (fs.existsSync(statusPath)) {
            status = JSON.parse(fs.readFileSync(statusPath, 'utf-8'));
          }

          const payload = {
            observations: Object.values(data),
            connectionStatus: status.status,
            serverTime: Date.now()
          };

          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch (e) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: e.message })}\n\n`));
        }
      }, 500);

      // Cleanup when client disconnects
      const cleanup = () => {
        clearInterval(interval);
      };

      // Store cleanup for later
      controller._cleanup = cleanup;
    },
    cancel() {
      if (this._cleanup) this._cleanup();
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}
