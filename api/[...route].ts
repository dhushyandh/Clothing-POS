import type { IncomingMessage, ServerResponse } from 'node:http'
import { createNodeResponseWrapper, parseNodeRequest } from '../server/http.ts'
import { routeApiRequest } from '../server/router.ts'

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const apiReq = await parseNodeRequest(req)
  const apiRes = createNodeResponseWrapper(res)
  await routeApiRequest(apiReq, apiRes)
}
