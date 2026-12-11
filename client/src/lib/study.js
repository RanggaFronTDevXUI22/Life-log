import api from '../api/client'

export const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export const getPlan = () => api.get('/study/plan').then((r) => r.data)
export const addPlan = (p) => api.post('/study/plan', p).then((r) => r.data)
export const editPlan = (id, p) => api.put(`/study/plan/${id}`, p).then((r) => r.data)
export const removePlan = (id) => api.delete(`/study/plan/${id}`)
export const getDay = (date) => api.get(`/study/day/${date}`).then((r) => r.data)
export const setDone = (date, planId, done) => api.put(`/study/day/${date}/check`, { planId, done })