// Concept groups for product-strategy answers. Every phrase in a group maps to one concept,
// so "NRR", "net revenue retention" and "churn" all count as the same idea.
// Plain data. Add groups or phrases with a test; users can add their own with --synonyms.
//
// Rules: phrases are lowercase; multi-word phrases are matched on word boundaries before
// single words; the first group that claims a phrase wins.

/** @type {Record<string, string[]>} */
export const CONCEPTS = {
  retention: ['net revenue retention', 'gross revenue retention', 'net dollar retention', 'logo retention', 'retention', 'retain', 'retained', 'retaining', 'nrr', 'grr', 'ndr', 'churn', 'churned', 'churning', 'renewal', 'renewals', 'renew', 'keep customers', 'keeping customers'],
  revenue: ['annual recurring revenue', 'monthly recurring revenue', 'new arr', 'net new arr', 'revenue', 'arr', 'mrr', 'bookings', 'top line', 'top-line', 'sales target', 'quota', 'pipeline'],
  growth: ['new logos', 'new customers', 'customer acquisition', 'acquisition', 'acquire', 'signups', 'sign-ups', 'sign ups', 'growth', 'grow', 'growing', 'scale', 'scaling'],
  activation: ['time to value', 'time-to-value', 'first value', 'aha moment', 'activation', 'activate', 'activated', 'onboarding', 'onboard', 'setup', 'set up', 'set-up', 'first week'],
  engagement: ['weekly active users', 'daily active users', 'monthly active users', 'active users', 'engagement', 'engaged', 'wau', 'dau', 'mau', 'usage', 'stickiness'],
  satisfaction: ['customer satisfaction', 'nps', 'csat', 'net promoter', 'satisfaction', 'happy customers', 'customer happiness', 'sentiment'],
  expansion: ['cross-sell', 'cross sell', 'upsell', 'upsells', 'expansion', 'expand', 'seats', 'seat growth'],
  conversion: ['finish checkout', 'complete checkout', 'completing checkout', 'conversion rate', 'conversion', 'convert', 'converts', 'checkout completion', 'completion rate', 'drop-off', 'drop off', 'abandonment', 'abandon', 'abandoned'],
  enterprise: ['move upmarket', 'go upmarket', 'upmarket', 'up-market', 'enterprise', 'large accounts', 'big accounts', 'big customers', 'strategic accounts', 'fortune 500'],
  smb: ['small business', 'small businesses', 'smb', 'smbs', 'self-serve', 'self serve', 'product-led', 'product led', 'plg'],
  midmarket: ['mid-market', 'mid market', 'midmarket'],
  ai: ['artificial intelligence', 'machine learning', 'ai', 'genai', 'gen ai', 'llm', 'llms', 'copilot', 'co-pilot', 'assistant', 'automation', 'automate', 'automated', 'auto-match', 'automatching', 'auto matching'],
  reliability: ['reliability', 'reliable', 'uptime', 'outage', 'outages', 'incident', 'incidents', 'downtime', 'stability', 'stable', 'sla', 'slas', 'on-call', 'pager'],
  performance: ['performance', 'latency', 'speed', 'slow', 'load time', 'page load'],
  security: ['soc 2', 'soc2', 'iso 27001', 'security review', 'security', 'compliance', 'compliant', 'audit', 'gdpr', 'pen test', 'penetration test', 'sso'],
  techdebt: ['technical debt', 'tech debt', 'legacy', 'refactor', 'refactoring', 'rewrite', 'replatform', 're-platform', 'monolith'],
  integrations: ['integration', 'integrations', 'integrate', 'connector', 'connectors', 'api', 'apis', 'salesforce', 'netsuite', 'quickbooks', 'xero', 'hubspot'],
  pricing: ['pricing', 'price', 'prices', 'packaging', 'plans', 'discount', 'discounting', 'discounts', 'price increase'],
  competition: ['competitor', 'competitors', 'competition', 'competitive', 'rival', 'rivals', 'incumbent', 'incumbents', 'undercut', 'undercutting'],
  capacity: ['engineering capacity', 'headcount', 'hiring', 'hire', 'recruiting', 'talent', 'attrition', 'burnout', 'bandwidth', 'capacity', 'understaffed', 'too few engineers', 'stretched thin'],
  mobile: ['mobile app', 'native app', 'mobile', 'phone', 'phones', 'smartphone', 'ios', 'android', 'iphone'],
  international: ['new markets', 'new market', 'new regions', 'new countries', 'international', 'internationally', 'emea', 'apac', 'europe', 'localisation', 'localization', 'expansion abroad', 'geographic'],
  payments: ['payment methods', 'payment method', 'payments', 'payment', 'card', 'cards', 'wallet', 'wallets', 'apple pay', 'google pay', 'paypal'],
  focus: ['too many bets', 'too many things', 'too many projects', 'distraction', 'distractions', 'scattered', 'spread thin', 'lack of focus', 'context switching'],
  roadmap: ['custom work', 'custom features', 'one-off', 'one off', 'bespoke', 'special requests', 'custom requests'],
  marketplace: ['marketplace', 'app store', 'partner ecosystem', 'partners', 'partnerships', 'partnership'],
  invoices: ['invoice', 'invoices', 'invoicing', 'billing', 'bill', 'bills', 'accounts payable', 'ap'],
  reconciliation: ['reconciliation', 'reconcile', 'reconciling', 'matching', 'match', 'month-end close', 'month end close', 'close'],
  guest: ['guest checkout', 'guest', 'without an account', 'no account', 'account creation', 'sign in wall'],
};

/** A readable label for each concept (used in reports instead of the internal key). */
/** @type {Record<string, string>} */
export const CONCEPT_LABELS = {
  retention: 'retention', revenue: 'revenue', growth: 'growth', activation: 'activation', engagement: 'engagement',
  satisfaction: 'satisfaction', expansion: 'expansion', conversion: 'conversion', enterprise: 'enterprise',
  smb: 'self-serve', midmarket: 'mid-market', ai: 'AI', reliability: 'reliability', performance: 'performance',
  security: 'security', techdebt: 'tech debt', integrations: 'integrations', pricing: 'pricing',
  competition: 'competitors', capacity: 'capacity', mobile: 'mobile', international: 'new markets',
  payments: 'payments', focus: 'focus', roadmap: 'custom work', marketplace: 'partners', invoices: 'invoicing',
  reconciliation: 'reconciliation', guest: 'guest checkout',
};
