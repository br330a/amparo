// Ponto único de acesso ao CRUD real no frontend.
import { ensureAnonymousSession, getSupabaseClient } from './supabaseClient.js'
import { createEventsService } from './eventsService.js'

export const { listEvents, createEvent, updateEvent, deleteEvent } = createEventsService({
  getClient: getSupabaseClient,
  ensureSession: ensureAnonymousSession,
})
