import api from '../api/client'

export const CATS = [
  ['personal', 'Personal'],
  ['recharge', 'Recharge'],
  ['important', 'Penting'],
  ['later', 'Tidak Mendesak'],
]
export const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export const listTemplates = () => api.get('/routine/templates').then((r) => r.data.templates)
export const createTemplate = (p) => api.post('/routine/templates', p).then((r) => r.data)
export const updateTemplate = (id, p) => api.put(`/routine/templates/${id}`, p)
export const saveActivities = (id, activities) =>
  api.put(`/routine/templates/${id}/activities`, { activities })
export const removeTemplate = (id) => api.delete(`/routine/templates/${id}`)