import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
};

export const eventsAPI = {
  getUpcoming: () => api.get('/events'),
  search: (params) => api.get('/events/search', { params }),
  create: (data) => api.post('/events', data),
  update: (id, data) => api.put(`/events/${id}`, data),
  remove: (id) => api.delete(`/events/${id}`),
  book: (id, tickets) => api.post(`/events/${id}/book`, { tickets }),
  addSeats: (id, seats) => api.post(`/events/${id}/add-seats`, { seats }),
};

export const bookingsAPI = {
  getMyBookings: () => api.get('/bookings/me'),
  cancel: (id) => api.post(`/bookings/${id}/cancel`),
};

export default api;
