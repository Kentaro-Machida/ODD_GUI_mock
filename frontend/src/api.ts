export type ODDModuleRow = {
  role: string;
  content_or_condition?: string;
  order_index?: number;
};

export type ODDModule = {
  module_id: string;
  rows: ODDModuleRow[];
};

import { API_BASE } from './config'

export async function listModules(): Promise<ODDModule[]> {
  const res = await fetch(`${API_BASE}/api/modules`);
  if (!res.ok) throw new Error('Failed to fetch modules');
  return res.json();
}

export async function createModule(payload: ODDModule): Promise<ODDModule> {
  const res = await fetch(`${API_BASE}/api/modules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create module');
  return res.json();
}

export async function exportModule(moduleId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/api/modules/${moduleId}/export`);
  if (!res.ok) throw new Error('Failed to export module');
  return res.json();
}

export type OptionsResponse = {
  concepts: Record<string, string[]>;
  labels: string[];
  modules: string[];
  roles: string[];
}

export async function fetchOptions(): Promise<OptionsResponse> {
  const res = await fetch(`${API_BASE}/api/modules/__meta/options`)
  if (!res.ok) throw new Error('Failed to fetch options')
  return res.json()
}

export type TreeNode = { module_id: string; titles?: Record<string,string>; children: string[] }

export async function fetchTree(): Promise<TreeNode[]> {
  const res = await fetch(`${API_BASE}/api/modules/__meta/tree`)
  if (!res.ok) throw new Error('Failed to fetch tree')
  return res.json()
}

