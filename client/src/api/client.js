import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.response.use(
  (res) => res,
  (err) => {
      if (err.response?.status === 401 && !err.config.url.startsWith('/auth/') && !err.config.noAuthRedirect)  {
      window.dispatchEvent(new Event('auth-expired'))
    }
    return Promise.reject(err)
  }
)

export function getErrorMessage(err) {
  return err.response?.data?.error || 'Tidak bisa terhubung ke server'
}

export default api