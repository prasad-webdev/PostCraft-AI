export const BRAND = {
  name: 'PostCraft AI',
  tagline: 'Create. Design. Format. Grow.',
  colors: {
    primaryPurple: '#7657E8',
    lavender: '#A78BFA',
    coral: '#FF6B8A',
    yellow: '#FFB84D',
    mint: '#29C7AC',
    background: '#F8F7FC',
    white: '#FFFFFF',
    text: '#24213A',
  },
} as const;

export const CREDIT_COSTS = {
  POST_GENERATION: 1,
  POST_REWRITE: 1,
  POST_ANALYSIS: 1,
  IMAGE_GENERATION: 5,
  CAROUSEL_FIVE_SLIDES: 5,
} as const;

export const PLAN_TIERS = {
  FREE: {
    code: 'FREE',
    name: 'Free',
    priceInr: 0,
    monthlyCredits: 25,
    description: 'Get started with AI writing, formatting, and starter templates.',
    features: [
      '25 AI credits / month',
      'LinkedIn Text Formatter',
      'Starter templates',
      'Basic post history & library',
    ],
  },
  STARTER: {
    code: 'STARTER',
    name: 'Starter',
    priceInr: 199,
    monthlyCredits: 150,
    description: 'Ideal for students, job seekers, and consistent individual creators.',
    features: [
      '150 AI credits / month',
      'AI Post Writer + Post Analyzer',
      'AI Image Studio access',
      'Content Planner & reminders',
    ],
  },
  PRO: {
    code: 'PRO',
    name: 'Pro',
    priceInr: 499,
    monthlyCredits: 500,
    description: 'For active creators, founders, and freelancers scaling LinkedIn growth.',
    features: [
      '500 AI credits / month',
      'Carousel Maker with PDF/PNG export',
      'Brand Studio voice & style profiles',
      'Priority AI generation queue',
    ],
  },
  CREATOR: {
    code: 'CREATOR',
    name: 'Creator',
    priceInr: 999,
    monthlyCredits: 1500,
    description: 'Full creative studio for power creators, agencies, and corporate teams.',
    features: [
      '1,500 AI credits / month',
      'Unlimited Brand Profiles & Folders',
      'High-volume image & carousel exports',
      'Dedicated priority support',
    ],
  },
} as const;

export const POST_TONES = [
  'Professional',
  'Conversational',
  'Storytelling',
  'Inspirational',
  'Technical',
  'Educational',
  'Friendly',
  'Thought leadership',
] as const;

export const IMAGE_STYLES = [
  'Professional',
  'Minimalist',
  'Corporate',
  'Technology',
  'Cybersecurity',
  'Creative',
  'Educational',
  'Cinematic',
  'Illustration',
  'Gradient poster',
] as const;

export const IMAGE_DIMENSIONS = [
  { label: 'Square (1080 × 1080)', width: 1080, height: 1080, ratio: '1:1' },
  { label: 'Portrait (1080 × 1350)', width: 1080, height: 1350, ratio: '4:5' },
  { label: 'Link Card (1200 × 627)', width: 1200, height: 627, ratio: '1.91:1' },
  { label: 'Story / Vertical (1080 × 1920)', width: 1080, height: 1920, ratio: '9:16' },
] as const;
