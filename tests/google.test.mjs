import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GOOGLE_SCOPES,
  buildGoogleAuthUrl,
  parseOAuthCallback,
  reviewWriteUrl,
  ratingValue,
  averageRating,
  formatReview,
  normalizeLocation,
  calendarEventFromCard,
  mapCalendarEventToCard,
} from '../src/lib/google.js'

test('buildGoogleAuthUrl inclui escopos, offline e state', () => {
  const url = buildGoogleAuthUrl({
    clientId: 'client-123',
    redirectUri: 'http://localhost:4300/google/oauth/callback',
    state: 'nonce-abc',
  })
  const params = new URL(url).searchParams
  assert.equal(params.get('client_id'), 'client-123')
  assert.equal(params.get('response_type'), 'code')
  assert.equal(params.get('access_type'), 'offline')
  assert.equal(params.get('prompt'), 'consent')
  assert.equal(params.get('state'), 'nonce-abc')
  assert.equal(params.get('scope'), GOOGLE_SCOPES.join(' '))
})

test('buildGoogleAuthUrl aceita escopos customizados e loginHint', () => {
  const url = buildGoogleAuthUrl({
    clientId: 'c',
    redirectUri: 'r',
    scopes: ['scope-a'],
    loginHint: 'a@b.com',
  })
  const params = new URL(url).searchParams
  assert.equal(params.get('scope'), 'scope-a')
  assert.equal(params.get('login_hint'), 'a@b.com')
})

test('parseOAuthCallback lê code e state', () => {
  const result = parseOAuthCallback(new URLSearchParams('code=xyz&state=s1'))
  assert.deepEqual(result, { ok: true, code: 'xyz', state: 's1' })
})

test('parseOAuthCallback trata erro e code ausente', () => {
  assert.equal(parseOAuthCallback(new URLSearchParams('error=access_denied')).ok, false)
  assert.equal(parseOAuthCallback(new URLSearchParams('')).error, 'missing_code')
})

test('reviewWriteUrl usa place_id quando informado', () => {
  const url = reviewWriteUrl('ChIJ123')
  assert.equal(url, 'https://search.google.com/local/writereview?place_id=ChIJ123')
})

test('reviewWriteUrl cai no Maps sem place_id', () => {
  assert.equal(reviewWriteUrl(''), 'https://www.google.com/maps')
})

test('ratingValue converte estrelas textuais e numéricas', () => {
  assert.equal(ratingValue({ starRating: 'FIVE' }), 5)
  assert.equal(ratingValue({ starRating: 'ONE' }), 1)
  assert.equal(ratingValue({ rating: 4 }), 4)
  assert.equal(ratingValue({}), 0)
})

test('averageRating calcula média com uma casa', () => {
  const reviews = [{ rating: 5 }, { rating: 4 }, { starRating: 'FOUR' }]
  assert.equal(averageRating(reviews), 4.3)
  assert.equal(averageRating([]), 0)
})

test('formatReview normaliza avaliação e resposta', () => {
  const review = formatReview({
    reviewId: 'r1',
    reviewer: { displayName: 'Ana' },
    starRating: 'FIVE',
    comment: 'Ótimo',
    createTime: '2026-01-01T00:00:00Z',
    reviewReply: { comment: 'Obrigado!' },
  })
  assert.equal(review.id, 'r1')
  assert.equal(review.author, 'Ana')
  assert.equal(review.rating, 5)
  assert.equal(review.reply, 'Obrigado!')
})

test('normalizeLocation extrai placeId e endereço', () => {
  const loc = normalizeLocation({
    name: 'accounts/1/locations/2',
    title: 'Dourados',
    metadata: { placeId: 'ChIJ999' },
    storefrontAddress: { addressLines: ['Rua A, 10'], locality: 'Dourados', administrativeArea: 'MS' },
  })
  assert.equal(loc.placeId, 'ChIJ999')
  assert.equal(loc.title, 'Dourados')
  assert.ok(loc.address.includes('Dourados'))
})

test('calendarEventFromCard monta evento com duração padrão', () => {
  const event = calendarEventFromCard(
    { name: 'Ana', summary: 'Limpeza' },
    { start: '2026-02-01T12:00:00.000Z', timeZone: 'America/Sao_Paulo' },
  )
  assert.equal(event.summary, 'Consulta - Ana')
  assert.equal(event.description, 'Limpeza')
  assert.equal(event.start.dateTime, '2026-02-01T12:00:00.000Z')
  assert.equal(event.end.dateTime, '2026-02-01T13:00:00.000Z')
  assert.equal(event.start.timeZone, 'America/Sao_Paulo')
})

test('mapCalendarEventToCard gera card a partir do evento', () => {
  const card = mapCalendarEventToCard({
    id: 'evt1',
    summary: 'Consulta',
    description: 'Retorno',
    start: { dateTime: '2026-02-01T12:00:00Z' },
    end: { dateTime: '2026-02-01T13:00:00Z' },
    htmlLink: 'https://calendar.google.com/event?eid=1',
  })
  assert.equal(card.id, 'gcal-evt1')
  assert.equal(card.name, 'Consulta')
  assert.equal(card.start, '2026-02-01T12:00:00Z')
  assert.equal(card.htmlLink, 'https://calendar.google.com/event?eid=1')
})
