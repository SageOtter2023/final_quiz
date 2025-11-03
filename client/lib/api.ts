const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Get auth token from storage
function getAuthToken(): string | null {
  return localStorage.getItem('qm_token') || sessionStorage.getItem('qm_token');
}

// Create headers with auth token
function createHeaders(customHeaders?: HeadersInit): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...customHeaders,
  };

  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
}

// Generic API request function
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const config: RequestInit = {
    ...options,
    headers: createHeaders(options.headers),
  };

  const response = await fetch(url, config);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data;
}

// Auth API
export const authAPI = {
  signup: (data: { name: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: any }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    apiRequest<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  logout: () =>
    apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),
};

// User API
export const userAPI = {
  getProfile: () => apiRequest<any>('/user/me'),

  updateProfile: (data: { name?: string; bio?: string; avatar?: string }) =>
    apiRequest<{ message: string }>('/user/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getStats: () => apiRequest<any>('/user/stats'),

  getUserAttempts: (userId: string) =>
    apiRequest<any[]>(`/users/${userId}/attempts`),

  updatePreferences: (data: {
    theme?: 'light' | 'dark';
    notifications?: boolean;
    emailUpdates?: boolean;
  }) =>
    apiRequest<{ message: string }>('/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};

// Quiz API
export const quizAPI = {
  getAllQuizzes: (params?: {
    category?: string;
    difficulty?: string;
    search?: string;
  }) => {
    const queryParams = new URLSearchParams(
      params as Record<string, string>
    ).toString();
    return apiRequest<any[]>(`/quizzes${queryParams ? `?${queryParams}` : ''}`);
  },

  getQuizById: (id: string) => apiRequest<any>(`/quizzes/${id}`),

  getQuizBySlug: (slug: string) => apiRequest<any>(`/quizzes/slug/${slug}`),

  getQuizQuestions: (id: string) => apiRequest<any[]>(`/quizzes/${id}/questions`),

  startQuiz: (id: string) =>
    apiRequest<{ attemptId: string; quiz: any }>(`/quizzes/${id}/start`, {
      method: 'POST',
    }),

  submitQuiz: (
    id: string,
    data: {
      attemptId: string;
      answers: any[];
      timeTaken: number;
    }
  ) =>
    apiRequest<any>(`/quizzes/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getCategories: () => apiRequest<string[]>('/quizzes/meta/categories'),
};

// Feedback API
export const feedbackAPI = {
  submit: (data: {
    name: string;
    email: string;
    rating: number;
    category: string;
    message: string;
  }) =>
    apiRequest<{ message: string; feedbackId: string }>('/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMyFeedback: () => apiRequest<any[]>('/feedback/my'),

  getAllFeedback: (params?: { status?: string; category?: string }) => {
    const queryParams = new URLSearchParams(
      params as Record<string, string>
    ).toString();
    return apiRequest<any[]>(
      `/feedback${queryParams ? `?${queryParams}` : ''}`
    );
  },
};

export default {
  auth: authAPI,
  user: userAPI,
  quiz: quizAPI,
  feedback: feedbackAPI,
};