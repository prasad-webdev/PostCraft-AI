import { PrismaClient, PlanCode, ContentResourceType } from '@prisma/client';
import { PLAN_TIERS } from '@postcraft/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding PostCraft AI plans and starter templates...');

  const planList = [
    { ...PLAN_TIERS.FREE, priceUsd: 0, sortOrder: 1 },
    { ...PLAN_TIERS.STARTER, priceUsd: 3, sortOrder: 2 },
    { ...PLAN_TIERS.PRO, priceUsd: 7, sortOrder: 3 },
    { ...PLAN_TIERS.CREATOR, priceUsd: 13, sortOrder: 4 },
  ];

  for (const plan of planList) {
    await prisma.plan.upsert({
      where: { code: plan.code as PlanCode },
      update: {
        name: plan.name,
        description: plan.description,
        priceInr: plan.priceInr,
        priceUsd: plan.priceUsd,
        monthlyCredits: plan.monthlyCredits,
        features: plan.features,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
      create: {
        code: plan.code as PlanCode,
        name: plan.name,
        description: plan.description,
        priceInr: plan.priceInr,
        priceUsd: plan.priceUsd,
        monthlyCredits: plan.monthlyCredits,
        features: plan.features,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
    });
  }

  const starterTemplates = [
    {
      title: 'Technical Breakdown & Lessons Learned',
      category: 'Software Engineering',
      type: ContentResourceType.POST,
      description: 'Share an architectural decision, trade-off, or debugging takeaway in a crisp 5-part LinkedIn structure.',
      isFeatured: true,
      structure: {
        hook: 'State the engineering problem or surprising constraint in 1-2 lines.',
        body: 'Explain what you tried, why the obvious approach fell short, and what actually worked.',
        takeaway: 'Summarize one repeatable engineering principle.',
        cta: 'Ask how others handle this trade-off in production.',
      },
    },
    {
      title: 'Cybersecurity Incident & Mitigation Guide',
      category: 'Cybersecurity',
      type: ContentResourceType.POST,
      description: 'Turn a common security vulnerability or misconfiguration into an actionable checklist for practitioners.',
      isFeatured: true,
      structure: {
        hook: 'Highlight the overlooked security risk without fearmongering.',
        body: 'Break down the attack surface and 3 concrete defensive controls.',
        takeaway: 'Reiterate defense-in-depth best practice.',
        cta: 'Invite security peers to add their top hardening check.',
      },
    },
    {
      title: '5-Slide Framework Carousel',
      category: 'Thought Leadership',
      type: ContentResourceType.CAROUSEL,
      description: 'Structured cover, 3 core step slides, and a clear summary CTA slide ready for PDF export.',
      isFeatured: true,
      structure: {
        slideCount: 5,
        slides: ['Cover Hook', 'Step 1: Context', 'Step 2: Execution', 'Step 3: Outcome', 'Summary & CTA'],
      },
    },
    {
      title: 'Job Search Project Showcase',
      category: 'Career Growth',
      type: ContentResourceType.POST,
      description: 'Present a portfolio project honestly by focusing on the problem solved, architecture, and measurable learning.',
      isFeatured: true,
      structure: {
        hook: 'Open with the real-world problem your project tackles.',
        body: 'Describe the stack, a tricky challenge you solved, and what you would improve next.',
        takeaway: 'Show curiosity and engineering ownership.',
        cta: 'Welcome feedback from engineers and hiring managers.',
      },
    },
  ];

  const existingCount = await prisma.template.count({ where: { isPublic: true } });
  if (existingCount === 0) {
    await prisma.template.createMany({
      data: starterTemplates,
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
