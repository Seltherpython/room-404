// ─────────────────────────────────────────────────────────────────────────────
//  YOUR PORTFOLIO. Edit this file only. It feeds the CRT inside the game, the
//  copy that arrives on the in-game phone, the ending, and portfolio.html.
//  Leave a contact field as '' to hide it.
// ─────────────────────────────────────────────────────────────────────────────
export const portfolio = {
  name: 'Haziq Mahmood',
  title: 'AI Skill Creator · MCP Specialist · Full-Stack Developer',
  tagline: 'I turn complex workflows into reusable AI skills, custom MCP servers, and full-stack web applications.',
  available: 'Available for work',

  contact: {
    email: '', // add your address here; the row appears once it is filled in
    github: 'https://github.com/Seltherpython',
    website: 'https://haziq-mahmood-v1.vercel.app',
    linkedin: '',
  },

  skills: [
    { name: 'AI skill development', note: 'Turning repeatable workflows into skills an agent can run.' },
    { name: 'MCP integration', note: 'Custom servers that connect models to real tools and data.' },
    { name: 'Backend systems', note: 'APIs, databases, auth and the parts nobody sees.' },
    { name: 'Frontend development', note: 'Interfaces in React, Next.js and TypeScript.' },
    { name: 'Motion design', note: 'Movement that explains instead of decorating.' },
  ],

  projects: [
    {
      name: 'framecraft', year: '2026', kind: 'Agent tooling',
      blurb: 'A local-first video editor and motion studio that an AI agent can drive.',
      points: ['MCP server with a live canvas preview and a multi-track timeline', 'Renders on your own machine with FFmpeg, no API keys', 'Works with Claude, OpenCode, Cursor, Antigravity and Codex'],
      stack: ['TypeScript', 'React', 'MCP', 'FFmpeg', 'Tailwind'],
      url: 'https://github.com/Seltherpython/framecraft',
    },
    {
      name: 'Rabita', year: '2026', kind: 'Full-stack product',
      blurb: 'A community operating system that turns chat messages into problems with an owner and an outcome.',
      points: ['Structures loose conversation into trackable issues', 'Every problem has ownership and a resolution state'],
      stack: ['Next.js', 'TypeScript', 'Tailwind'],
      url: 'https://github.com/Seltherpython/Rabita',
    },
    {
      name: 'CodeNova', year: '2026', kind: 'Developer tool',
      blurb: 'Reads a GitHub repository and produces a context map an AI model can use.',
      points: ['Repository analysis behind a REST API', 'Helps prepare code datasets for AI work'],
      stack: ['TypeScript', 'React', 'Vite', 'Express', 'Firebase', 'Gemini'],
      url: 'https://github.com/Seltherpython/CodeNova',
    },
    {
      name: 'BrandDNA', year: '2026', kind: 'AI product',
      blurb: 'AI tools for product research, branding, ad copy and video scripts.',
      points: ['One workspace from research to script', 'Model access through the Vercel AI SDK and OpenRouter'],
      stack: ['Next.js', 'Supabase', 'Vercel AI SDK'],
      url: 'https://github.com/Seltherpython/commerce-buddy',
    },
  ],
};

export const contactRows = () => {
  const c = portfolio.contact, out = [];
  if (c.email) out.push({ label: 'Email', text: c.email, href: `mailto:${c.email}` });
  if (c.github) out.push({ label: 'GitHub', text: c.github.replace('https://', ''), href: c.github });
  if (c.website) out.push({ label: 'Website', text: c.website.replace('https://', ''), href: c.website });
  if (c.linkedin) out.push({ label: 'LinkedIn', text: c.linkedin.replace(/https:\/\/(www\.)?/, ''), href: c.linkedin });
  return out;
};
