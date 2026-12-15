export type UserRole = 'USER' | 'ADMIN';
export type PlanCode = 'FREE' | 'STARTER' | 'PRO' | 'CREATOR';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path: string;
}

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  creditsBalance: number;
  planCode: PlanCode;
  planName: string;
  headline?: string | null;
  createdAt: string;
}

export interface DashboardOverview {
  user: UserSummary;
  stats: {
    totalPosts: number;
    generatedImages: number;
    carouselProjects: number;
    scheduledEntries: number;
  };
  recentProjects: Array<{
    id: string;
    type: 'POST' | 'IMAGE' | 'CAROUSEL';
    title: string;
    status: string;
    updatedAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    creditsDelta: number;
    createdAt: string;
  }>;
  suggestedTemplates: Array<{
    id: string;
    title: string;
    category: string;
    description: string;
    type: string;
  }>;
  subscription: {
    planCode: PlanCode;
    planName: string;
    status: string;
    monthlyCredits: number;
    creditsBalance: number;
    currentPeriodEnd: string | null;
  };
}
