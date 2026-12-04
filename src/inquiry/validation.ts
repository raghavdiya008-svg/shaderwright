export const SCOPES = [
  'WebGL & 3D Interactive',
  'High-Impact Product Launch',
  'Creative Dev Retainer',
  'Spec / Concept Adaptation',
] as const;

export type ScopeOption = (typeof SCOPES)[number];

export interface BudgetTier {
  value: string;
  sub: string;
}

export const BUDGET_TIERS: readonly BudgetTier[] = [
  { value: '$5,000 – $10,000', sub: 'Micro-launch / Spec build' },
  { value: '$10,000 – $25,000', sub: 'Full bespoke WebGL experience' },
  { value: '$25,000+', sub: 'Enterprise / Complex 3D application' },
  { value: 'Retainer / Advisory', sub: 'Ongoing creative engineering' },
] as const;

export const STUDIO_CONTACT = {
  email: 'hello@shaderwright.studio',
  // TODO: Replace placeholder URLs with your exact Discord & Instagram handle URLs
  discordUrl: 'https://discord.com/users/shaderwright',
  discordLabel: 'Discord',
  instagramUrl: 'https://instagram.com/shaderwright',
  instagramLabel: 'Instagram',
} as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface InquiryPayload {
  scopes: string[];
  budget: string;
  name: string;
  email: string;
  timeline?: string;
  brief: string;
  _gotcha?: string;
}

export type InquiryField = 'scopes' | 'budget' | 'name' | 'email' | 'timeline' | 'brief';
export type InquiryErrors = Partial<Record<InquiryField, string>>;

export function getRecommendedScopesForCase(caseInfo: {
  cat: string;
  status: string;
  stack: readonly string[];
}): ScopeOption[] {
  const scopes: ScopeOption[] = [];
  if (caseInfo.status === 'spec') {
    scopes.push('Spec / Concept Adaptation');
  }
  if (
    caseInfo.cat === '3D & WebGL' ||
    caseInfo.cat === 'Studio' ||
    caseInfo.stack.some((s) => /webgl|webgpu|glsl|three/i.test(s))
  ) {
    scopes.push('WebGL & 3D Interactive');
  }
  if (caseInfo.cat === 'Product Launch') {
    scopes.push('High-Impact Product Launch');
  }
  if (scopes.length === 0) {
    scopes.push('High-Impact Product Launch');
  }
  return scopes;
}

export function validateInquiryField(
  field: InquiryField,
  data: Pick<InquiryPayload, 'scopes' | 'budget' | 'name' | 'email' | 'timeline' | 'brief'>
): string | undefined {
  switch (field) {
    case 'scopes': {
      const valid = Array.isArray(data.scopes)
        ? data.scopes.filter((s) => (SCOPES as readonly string[]).includes(s))
        : [];
      return valid.length > 0 ? undefined : 'Select at least one project scope.';
    }
    case 'budget': {
      const match = BUDGET_TIERS.some((t) => t.value === data.budget);
      return match ? undefined : 'Select an estimated budget range.';
    }
    case 'name': {
      const trimmed = (data.name ?? '').trim();
      return trimmed.length >= 2
        ? undefined
        : 'Please enter your name (at least 2 characters).';
    }
    case 'email': {
      const trimmed = (data.email ?? '').trim();
      if (!trimmed) return 'Please enter your work email address.';
      return EMAIL_REGEX.test(trimmed)
        ? undefined
        : 'Enter a valid email address (e.g. you@company.com).';
    }
    case 'timeline': {
      const trimmed = (data.timeline ?? '').trim();
      return trimmed.length <= 120 ? undefined : 'Keep timeline summary under 120 characters.';
    }
    case 'brief': {
      const trimmed = (data.brief ?? '').trim();
      return trimmed.length >= 20
        ? undefined
        : 'Please share a bit more detail (at least 20 characters).';
    }
  }
}

export function validateInquiryPayload(
  data: Pick<InquiryPayload, 'scopes' | 'budget' | 'name' | 'email' | 'timeline' | 'brief'>
): InquiryErrors {
  const errors: InquiryErrors = {};
  (['scopes', 'budget', 'name', 'email', 'timeline', 'brief'] as const).forEach((field) => {
    const err = validateInquiryField(field, data);
    if (err) errors[field] = err;
  });
  return errors;
}
