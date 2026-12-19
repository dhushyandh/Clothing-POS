import type { IncomingMessage, ServerResponse } from 'node:http'

export interface ApiRequest {
  method: string
  url: string
  path: string
  query: Record<string, string>
  headers: Record<string, string | string[] | undefined>
  body: any
  ip: string
}

export interface ApiResponse {
  statusCode: number
  setHeader: (name: string, value: string) => void
  json: (status: number, data: any) => void
}

export async function parseNodeRequest(req: IncomingMessage): Promise<ApiRequest> {
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost'
  const rawUrl = req.url || '/'
  const parsedUrl = new URL(rawUrl, `http://${host}`)

  const query: Record<string, string> = {}
  parsedUrl.searchParams.forEach((v, k) => {
    query[k] = v
  })

  // Support Express/Vercel already-parsed body if present, otherwise read stream
  let body: any = (req as any).body
  if (body === undefined && req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    const chunks: Buffer[] = []
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    const rawText = Buffer.concat(chunks).toString('utf8').trim()
    if (rawText) {
      try {
        body = JSON.parse(rawText)
      } catch {
        body = { raw: rawText }
      }
    } else {
      body = {}
    }
  }

  const xff = req.headers['x-forwarded-for']
  const ipStr = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0].trim() : ''
  const ip = ipStr || req.socket?.remoteAddress || '127.0.0.1'

  return {
    method: (req.method || 'GET').toUpperCase(),
    url: rawUrl,
    path: parsedUrl.pathname,
    query,
    headers: req.headers,
    body: body || {},
    ip,
  }
}

export function createNodeResponseWrapper(res: ServerResponse): ApiResponse {
  return {
    statusCode: 200,
    setHeader(name: string, value: string) {
      res.setHeader(name, value)
    },
    json(status: number, data: any) {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(data))
    },
  }
}
