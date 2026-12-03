// Query keys and hooks. /api/meta is loaded once at start-up; everything else reloads after a change.
import {
  keepPreviousData,
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useMemo } from 'react'
import { api, ApiError, withQuery } from './api'
import type {
  Board,
  Contact,
  ContactPage,
  Dashboard,
  Deal,
  DealListItem,
  DeleteCheck,
  Meta,
  Organization,
  OrganizationListItem,
  Page,
  TimelinePage,
} from './types'

/** A failed load is tried once more, unless the record doesn't exist: retrying a 404 can't
 * succeed, and it held back the "doesn't exist" message by a second. */
export function retryLoad(failures: number, error: Error): boolean {
  if (error instanceof ApiError && error.status === 404) return false
  return failures < 1
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: retryLoad, refetchOnWindowFocus: false },
      mutations: { retry: 0 },
    },
  })
}

export const keys = {
  meta: ['meta'] as const,
  organizations: (params: object) => ['organizations', params] as const,
  organization: (id: number) => ['organization', id] as const,
  industries: ['industries'] as const,
  contacts: (params: object) => ['contacts', params] as const,
  contact: (id: number) => ['contact', id] as const,
  deals: (params: object) => ['deals', params] as const,
  deal: (id: number) => ['deal', id] as const,
  timeline: (scope: string, id: number) => ['timeline', scope, id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
}

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: () => api.get<Meta>('/api/meta'),
    staleTime: 5 * 60_000,
  })
}

export type ListParams = { q?: string; sort?: string; dir?: string; page?: number; page_size?: number }

export function useOrganizations(params: ListParams, enabled = true) {
  return useQuery({
    queryKey: keys.organizations(params),
    queryFn: () => api.get<Page<OrganizationListItem>>(withQuery('/api/organizations', params)),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useOrganization(id: number | undefined) {
  return useQuery({
    queryKey: keys.organization(id ?? 0),
    queryFn: () => api.get<Organization>(`/api/organizations/${id}`),
    enabled: id !== undefined,
  })
}

export function useIndustries() {
  return useQuery({ queryKey: keys.industries, queryFn: () => api.get<string[]>('/api/industries') })
}

export type ContactListParams = ListParams & { status?: string; organization_id?: number }

export function useContacts(params: ContactListParams, enabled = true) {
  return useQuery({
    queryKey: keys.contacts(params),
    queryFn: () => api.get<ContactPage>(withQuery('/api/contacts', params)),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useContact(id: number | undefined) {
  return useQuery({
    queryKey: keys.contact(id ?? 0),
    queryFn: () => api.get<Contact>(`/api/contacts/${id}`),
    enabled: id !== undefined,
  })
}

export type DealListParams = ListParams & {
  stage?: string[]
  close_from?: string
  close_to?: string
  reached?: string
  stopped_at?: string
}

export function useDeals(params: DealListParams) {
  return useQuery({
    queryKey: keys.deals(params),
    queryFn: () => api.get<Page<DealListItem>>(withQuery('/api/deals', params)),
    placeholderData: keepPreviousData,
  })
}

export function useDeal(id: number | undefined) {
  return useQuery({
    queryKey: keys.deal(id ?? 0),
    queryFn: () => api.get<Deal>(`/api/deals/${id}`),
    enabled: id !== undefined,
  })
}

export type TimelineScope = 'organizations' | 'contacts' | 'deals'

export function useTimeline(scope: TimelineScope, id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(scope, id),
    queryFn: ({ pageParam }) => api.get<TimelinePage>(withQuery(`/api/${scope}/${id}/timeline`, { cursor: pageParam })),
    initialPageParam: '0',
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  })
}

export function usePipeline() {
  return useQuery({ queryKey: keys.pipeline, queryFn: () => api.get<Board>('/api/pipeline') })
}

/** The dashboard loads fresh figures each time it opens (SCR-28). */
export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>('/api/dashboard'),
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function deleteCheck<K extends keyof DeleteCheck>(kind: K, id: number) {
  const path = { organization: 'organizations', contact: 'contacts', deal: 'deals' }[kind]
  return api.get<DeleteCheck[K]>(`/api/${path}/${id}/delete-check`)
}

/** Any change can touch lists, record pages, timelines, the board and the dashboard, so every
 * query except /api/meta is marked stale. Only the ones on screen reload at once. */
export function useRefreshAfterChange() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'meta' })
}

/** A mutation that refreshes the data on success. */
export function useChange<TVariables, TResult>(run: (variables: TVariables) => Promise<TResult>) {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: run, onSuccess: () => refresh() })
}

/** Stage and status facts from /api/meta: names, order and usual probabilities. */
export function useStageInfo() {
  const meta = useMeta().data
  // The same object until the data changes, so its helper functions can be effect dependencies.
  return useMemo(() => {
    const stages = meta?.stages ?? []
    const statuses = meta?.statuses ?? []
    return {
      ready: Boolean(meta),
      today: meta?.today ?? '',
      stages,
      statuses,
      activityTypes: meta?.activity_types ?? [],
      stageLabel: (id: string) => stages.find((s) => s.id === id)?.label ?? id,
      statusLabel: (id: string) => statuses.find((s) => s.id === id)?.label ?? id,
      usualProbability: (id: string) => stages.find((s) => s.id === id)?.probability_pct ?? 0,
    }
  }, [meta])
}
