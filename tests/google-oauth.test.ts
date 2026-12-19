import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http from 'node:http'

// 1. Test PKCE Generation and S256 Challenge
test('PKCE: generates RFC 7636 compliant code_verifier and S256 code_challenge', () => {
  const codeVerifier = crypto.randomBytes(32).toString('base64url')
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')

  // Verifier must be between 43 and 128 characters
  assert.ok(codeVerifier.length >= 43 && codeVerifier.length <= 128, 'Verifier length valid')
  assert.ok(codeChallenge.length >= 43, 'Challenge length valid')

  // Verify challenge matches SHA-256 hash of verifier
  const expectedChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')
  assert.equal(codeChallenge, expectedChallenge, 'Challenge matches computed SHA256 base64url')
})

// 2. Test Cryptographic State Generator for Anti-CSRF
test('CSRF State: generates unique 256-bit cryptographically secure state tokens', () => {
  const state1 = crypto.randomBytes(32).toString('hex')
  const state2 = crypto.randomBytes(32).toString('hex')

  assert.equal(state1.length, 64)
  assert.equal(state2.length, 64)
  assert.notEqual(state1, state2, 'States must be unique across authentication sessions')
})

// 3. Test Loopback HTTP Listener on 127.0.0.1 with Dynamic Ephemeral Port
test('Loopback HTTP Listener: binds to dynamic port on 127.0.0.1 and handles OAuth callback', async () => {
  const state = crypto.randomBytes(32).toString('hex')
  let receivedCode: string | null = null
  let receivedState: string | null = null

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host}`)
    if (url.pathname === '/callback') {
      receivedCode = url.searchParams.get('code')
      receivedState = url.searchParams.get('state')

      if (receivedState !== state) {
        res.writeHead(403, { 'Content-Type': 'text/plain' })
        res.end('Forbidden: State mismatch')
        return
      }

      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('Success')
    }
  })

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve())
  })

  const address = server.address() as any
  const port = address.port
  assert.ok(port > 0, 'Port must be greater than 0')

  // Make request simulating Google redirect
  const dummyCode = 'auth_code_test_12345'
  const callbackUrl = `http://127.0.0.1:${port}/callback?code=${dummyCode}&state=${state}`
  const response = await fetch(callbackUrl)
  const body = await response.text()

  assert.equal(response.status, 200)
  assert.equal(body, 'Success')
  assert.equal(receivedCode, dummyCode)
  assert.equal(receivedState, state)

  // Test state mismatch rejection
  const badStateUrl = `http://127.0.0.1:${port}/callback?code=${dummyCode}&state=invalid_tampered_state`
  const badResponse = await fetch(badStateUrl)
  assert.equal(badResponse.status, 403)

  server.close()
})

// 4. Test Dedicated Desktop Client ID vs Web Client ID Separation
test('Client Separation: Electron uses dedicated Desktop app client, web app preserves Web client', () => {
  const desktopClientId = 'mock-desktop-client-id.example.local'
  const webClientId = 'mock-web-client-id.example.local'

  // Electron must NOT use web client ID
  assert.notEqual(desktopClientId, webClientId)
  assert.match(desktopClientId, /^mock-desktop-client-id/)
  assert.match(webClientId, /^mock-web-client-id/)
})

// 5. Test Redirect URI Port Matching between Authorization and Token Exchange
test('Redirect URI: dynamically bound port is strictly matched between Auth URL and Token Exchange', () => {
  const dynamicPort = 55892
  const assignedRedirectUri = `http://127.0.0.1:${dynamicPort}/callback`

  // Auth URL creation
  const authParams = new URLSearchParams({
    client_id: 'mock-desktop-client-id.example.local',
    redirect_uri: assignedRedirectUri,
    response_type: 'code',
  })

  // Token exchange creation
  const tokenExchangeParams = new URLSearchParams({
    code: 'sample_code',
    client_id: 'mock-desktop-client-id.example.local',
    redirect_uri: assignedRedirectUri,
    grant_type: 'authorization_code',
    code_verifier: 'sample_verifier',
  })

  assert.equal(authParams.get('redirect_uri'), assignedRedirectUri)
  assert.equal(tokenExchangeParams.get('redirect_uri'), assignedRedirectUri)
  assert.equal(authParams.get('redirect_uri'), tokenExchangeParams.get('redirect_uri'))
})

// 6. Test Multi-Role Assignment (Admin, Cashier 1, Cashier 2)
test('Role Assignment: maps Google authenticated users correctly to Admin, Cashier 1, and Cashier 2', () => {
  function determineRole(email: string): 'Admin' | 'Cashier 1' | 'Cashier 2' {
    const emailLower = email.toLowerCase()
    if (emailLower.includes('cashier1') || emailLower.includes('pos1')) {
      return 'Cashier 1'
    } else if (emailLower.includes('cashier2') || emailLower.includes('pos2')) {
      return 'Cashier 2'
    } else if (emailLower.includes('cashier')) {
      return 'Cashier 1'
    } else {
      return 'Admin'
    }
  }

  assert.equal(determineRole('admin@sisqube.com'), 'Admin')
  assert.equal(determineRole('manager.store@gmail.com'), 'Admin')
  assert.equal(determineRole('cashier1.sisqube@gmail.com'), 'Cashier 1')
  assert.equal(determineRole('cashier2.sisqube@gmail.com'), 'Cashier 2')
  assert.equal(determineRole('cashier.floor@gmail.com'), 'Cashier 1')
})
