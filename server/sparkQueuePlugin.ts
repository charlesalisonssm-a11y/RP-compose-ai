import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Plugin } from 'vite';

/**
 * Fila local do Modo Spark (somente servidor de desenvolvimento).
 *
 * POST /api/spark/compose        -> salva o pedido em spark-queue/<id>/
 * GET  /api/spark/compose/<id>   -> status; quando existir result.* na
 *                                   pasta, devolve a imagem em data URL.
 *
 * Quem processa a fila e o Spark (agente), usando a habilidade de
 * geracao de imagens dele. Nenhuma chave de API fica no app.
 */

const QUEUE_DIR = path.resolve(__dirname, '..', 'spark-queue');

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function sendJson(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 40 * 1024 * 1024) {
        reject(new Error('Pedido grande demais (limite de 40 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function saveImage(dir: string, name: string, image: any): string | null {
  if (!image?.data) return null;
  const ext = EXT_BY_MIME[image.mimeType] || 'png';
  const base64 = String(image.data).split(',')[1] || '';
  const file = `${name}.${ext}`;
  fs.writeFileSync(path.join(dir, file), Buffer.from(base64, 'base64'));
  return file;
}

export function sparkQueuePlugin(): Plugin {
  return {
    name: 'spark-queue',
    configureServer(server) {
      server.middlewares.use('/api/spark/compose', async (req: any, res: any) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');

          if (req.method === 'POST' && url.pathname === '/') {
            const params = JSON.parse(await readBody(req));
            const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
            const dir = path.join(QUEUE_DIR, id);
            fs.mkdirSync(dir, { recursive: true });

            const files: Record<string, string | null> = {
              subject: saveImage(dir, 'subject', params.subjectImage),
              environment: saveImage(dir, 'environment', params.environmentImage),
              style: saveImage(dir, 'style', params.styleImage),
              pose: saveImage(dir, 'pose', params.poseImage),
              clothing: saveImage(dir, 'clothing', params.clothingImage),
            };

            const request = {
              id,
              status: 'pending',
              createdAt: new Date().toISOString(),
              subjectType: params.subjectType,
              aspectRatio: params.aspectRatio || '1:1',
              refinementPrompt: params.refinementPrompt || '',
              files,
            };
            fs.writeFileSync(
              path.join(dir, 'request.json'),
              JSON.stringify(request, null, 2)
            );
            return sendJson(res, 202, { id, status: 'pending' });
          }

          const match = url.pathname.match(/^\/([a-z0-9-]+)$/i);
          if (req.method === 'GET' && match) {
            const dir = path.join(QUEUE_DIR, match[1]);
            const requestPath = path.join(dir, 'request.json');
            if (!fs.existsSync(requestPath)) {
              return sendJson(res, 404, { status: 'error', error: 'Pedido nao encontrado.' });
            }
            const request = JSON.parse(fs.readFileSync(requestPath, 'utf8'));

            const resultFile = fs
              .readdirSync(dir)
              .find((f) => /^result\.(png|jpg|jpeg|webp)$/i.test(f));
            if (resultFile) {
              const ext = path.extname(resultFile).slice(1).toLowerCase();
              const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
              const data = fs.readFileSync(path.join(dir, resultFile)).toString('base64');
              return sendJson(res, 200, {
                status: 'done',
                image: `data:${mime};base64,${data}`,
              });
            }

            const errorPath = path.join(dir, 'error.txt');
            if (fs.existsSync(errorPath)) {
              return sendJson(res, 200, {
                status: 'error',
                error: fs.readFileSync(errorPath, 'utf8'),
              });
            }

            return sendJson(res, 200, { status: request.status || 'pending' });
          }

          return sendJson(res, 404, { status: 'error', error: 'Rota nao encontrada.' });
        } catch (err: any) {
          return sendJson(res, 500, {
            status: 'error',
            error: err?.message || 'Erro interno da fila do Spark.',
          });
        }
      });
    },
  };
}
