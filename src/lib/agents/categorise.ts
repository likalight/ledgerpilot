// Categorisation Agent — deterministic keyword rules with explanations.
// Runs the same with or without an AI key (rules are auditable and cheap).

const RULES: { category: string; keywords: string[] }[] = [
  { category: "Software & subscriptions", keywords: ["saas", "subscription", "software", "figma", "notion", "google workspace", "microsoft", "adobe", "github", "vercel", "aws", "cloud", "openai", "anthropic", "zoom", "slack", "canva", "hosting", "domain"] },
  { category: "Professional services", keywords: ["consult", "legal", "lawyer", "accounting", "accountant", "audit", "secretarial", "corporate services", "bookkeeping"] },
  { category: "Marketing & advertising", keywords: ["ads", "advertis", "marketing", "meta", "facebook", "google ads", "linkedin", "sponsor", "seo"] },
  { category: "Travel & transport", keywords: ["grab", "gojek", "taxi", "mrt", "transport", "flight", "airline", "hotel", "travel", "parking", "comfortdelgro"] },
  { category: "Meals & entertainment", keywords: ["restaurant", "cafe", "coffee", "lunch", "dinner", "catering", "food", "kopitiam", "hawker"] },
  { category: "Office & supplies", keywords: ["office", "stationery", "supplies", "furniture", "ikea", "popular", "printer", "paper"] },
  { category: "Equipment & hardware", keywords: ["laptop", "macbook", "monitor", "hardware", "equipment", "challenger", "apple store", "computer"] },
  { category: "Rent & utilities", keywords: ["rent", "rental", "lease", "utilities", "electricity", "sp group", "internet", "singtel", "starhub", "m1", "wifi", "broadband"] },
  { category: "Insurance", keywords: ["insurance", "insur", "policy premium"] },
  { category: "Telecommunications", keywords: ["mobile", "phone plan", "telco", "circles.life", "simba"] },
  { category: "Bank & payment fees", keywords: ["bank fee", "stripe fee", "paypal fee", "transaction fee", "charges", "fast transfer fee"] },
];

export function categorise(text: string): {
  category: string;
  confidence: number;
  explanation: string;
} {
  const hay = text.toLowerCase();
  for (const rule of RULES) {
    const hit = rule.keywords.find((k) => hay.includes(k));
    if (hit) {
      return {
        category: rule.category,
        confidence: 0.85,
        explanation: `Matched keyword "${hit}" in the description.`,
      };
    }
  }
  return {
    category: "General expenses",
    confidence: 0.4,
    explanation: "No category keyword matched; defaulted to General expenses. Please review.",
  };
}
