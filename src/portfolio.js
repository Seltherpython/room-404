// ─────────────────────────────────────────────────────────────────────────────
//  YOUR PORTFOLIO LIVES HERE.
//  Everything the mini OS shows — bio, projects, skills, contact and the case
//  file story — is read from this one file. Swap in your real details and the
//  desktop updates automatically.
// ─────────────────────────────────────────────────────────────────────────────

export const portfolio = {
  owner: {
    name: 'Haziq Mahmood',
    handle: 'haziq',
    initials: 'HM',
    role: 'Creative Developer & Interaction Designer',
    location: 'Remote · Working worldwide',
    availability: 'Open to select projects — 2026',
    tagline: 'I build strange, tactile things for the web.',
    intro:
      "Hi, I'm Haziq. I design and code interactive experiences that sit somewhere between software, storytelling and play.",
    bio: [
      'For the last six years I have helped studios, founders and cultural organisations turn ambitious ideas into interfaces people can feel. My sweet spot is the messy middle: equal parts concept, visual design and front-end engineering.',
      'I care about craft you can sense in the first three seconds — a weighty transition, a considered type pairing, a tiny surprise that makes a screen feel alive. Then I obsess over the details you only notice when they are missing.',
      'When I am not shipping for clients, I make small experimental tools, generative toys and the occasional ghost story disguised as a portfolio.',
    ],
    currently: ['Freelancing on creative web projects', 'Building tiny WebGL worlds', 'Learning to play the cello (slowly)'],
  },

  stats: [
    { value: '6+', label: 'Years designing & building' },
    { value: '40+', label: 'Launches with teams' },
    { value: '12', label: 'Awards & features' },
    { value: '∞', label: 'Unfinished side projects' },
  ],

  projects: [
    {
      id: 'nocturne',
      index: '01',
      title: 'NOCTURNE FM',
      subtitle: 'A radio station for people who are still awake',
      year: '2026',
      role: 'Concept · Art direction · WebGL & audio',
      color: '#ff6a3d',
      accent: '#1b1638',
      pattern: 'orb',
      tags: ['three.js', 'Web Audio', 'GLSL', 'Sound design'],
      summary:
        'A generative late-night radio station that never plays the same broadcast twice. Every visitor gets a city skyline, a weather system and a soundtrack that drifts with the local time.',
      highlights: [
        'Procedural audio engine with 120+ generative stems and no sample downloads.',
        'GPU skyline rendered in one draw call, adapting density to the device.',
        'Featured in three creative-coding round-ups and listened to in 78 countries.',
      ],
    },
    {
      id: 'paper-trail',
      index: '02',
      title: 'PAPER TRAIL',
      subtitle: 'An archive for things that were never meant to be kept',
      year: '2025',
      role: 'Design system · Front-end architecture',
      color: '#f2c14e',
      accent: '#20302a',
      pattern: 'grid',
      tags: ['Editorial', 'React', 'Search', 'Motion'],
      summary:
        'A digital reading room for a vanished independent zine. Two hundred scanned issues, searchable by mood, margin note and coffee stain.',
      highlights: [
        'Designed an editorial system flexible enough for 1970s photocopies and 2020s screens.',
        'Custom fuzzy search surfaces half-remembered quotes in under 40 ms.',
        'Won a place in the 2025 Information Is Beautiful community showcase.',
      ],
    },
    {
      id: 'touchgrass',
      index: '03',
      title: 'TOUCHGRASS',
      subtitle: 'A variable type playground that grows on you',
      year: '2025',
      role: 'Creative development · Type experiments',
      color: '#9be564',
      accent: '#132a24',
      pattern: 'type',
      tags: ['Variable fonts', 'Canvas', 'Generative'],
      summary:
        'An interactive specimen where letterforms respond to touch, weather and how long you linger. Some of them get attached. Most of them bite.',
      highlights: [
        'Custom variable-font axis mapping driven by pointer pressure and dwell time.',
        'Shareable “type gardens” encoded entirely in the URL — no backend required.',
        'Workshoped with 200+ design students across three universities.',
      ],
    },
    {
      id: 'afterimage',
      index: '04',
      title: 'AFTERIMAGE',
      subtitle: 'A camera for the person who was just here',
      year: '2024',
      role: 'Concept · WebGL · Interaction design',
      color: '#c7a6ff',
      accent: '#16112b',
      pattern: 'scan',
      tags: ['WebGL', 'Computer vision', 'Installation'],
      summary:
        'A browser-based “ghost camera”. Raise it toward an empty room and it reconstructs the afterimage of whoever stood there last, using only the light they left behind.',
      highlights: [
        'Real-time feedback buffers turn ordinary webcams into long-exposure ghost plates.',
        'Built in seven days for a Halloween experiment; used by 30,000 people in a week.',
        'The first prototype was coded at 3 a.m. in a dorm room not unlike this one.',
      ],
    },
  ],

  skills: [
    {
      group: 'Engineering',
      items: [
        ['JavaScript / TypeScript', 95],
        ['three.js / WebGL / GLSL', 90],
        ['React / Next.js', 88],
        ['Node.js / APIs', 80],
        ['Web Audio / Canvas', 86],
      ],
    },
    {
      group: 'Design',
      items: [
        ['Interaction design', 92],
        ['Motion & prototyping', 90],
        ['Art direction', 85],
        ['Design systems', 87],
        ['Type & editorial', 82],
      ],
    },
    {
      group: 'Ways of working',
      items: [
        ['Creative direction', 88],
        ['Concept & storytelling', 90],
        ['Rapid prototyping', 93],
        ['Accessibility', 82],
        ['Client communication', 85],
      ],
    },
  ],

  experience: [
    {
      period: '2023 — Now',
      role: 'Independent Creative Developer',
      place: 'Self-employed · Remote',
      note: 'Partnering with studios and founders on interactive launches, installations and digital identities.',
    },
    {
      period: '2020 — 2023',
      role: 'Interaction Designer & Developer',
      place: 'Studio Later · Kuala Lumpur',
      note: 'Led web experiences for culture, retail and fintech clients from first sketch to final deploy.',
    },
    {
      period: '2019 — 2020',
      role: 'Junior Front-end Developer',
      place: 'Paper Kite Labs',
      note: 'Shipped marketing sites, learned to love design systems and broke a lot of staging servers.',
    },
  ],

  contact: {
    headline: "Have a strange idea? Good. I like those.",
    blurb:
      "I'm currently taking on select freelance and full-time creative development work. Tell me what you're making, who it's for, and when it needs to exist.",
    email: 'hello@haziqmahmood.dev',
    socials: [
      { label: 'GitHub', handle: '@haziqmahmood' },
      { label: 'LinkedIn', handle: '/in/haziqmahmood' },
      { label: 'Instagram', handle: '@haziq.makes' },
    ],
    response: 'Usually replies within 48 hours. Faster if you mention ghosts.',
    note: 'Demo contact details — replace them in src/portfolio.js with your own.',
  },

  // ── The mystery inside HAZIQ.OS 98 ─────────────────────────────────────────
  caseFile: {
    number: '404-1017',
    subject: 'Haziq Mahmood',
    age: '22',
    lastSeen: '17 OCT · 03:07 AM',
    location: 'Ashgrove Hall · Room 404',
    status: 'UNRESOLVED',
    summary:
      'At 03:07 during a power cut, Ashgrove Hall’s new smart-lock system sealed Room 404. The occupant was not inside when the door was opened at dawn. His computer was still on, and it has been on ever since.',
    logTitle: 'C:\\ROOM404\\RECOVERED\\last_upload.log',
    log: [
      { time: '03:06:42', text: 'final portfolio upload started … 61%' },
      { time: '03:06:55', text: 'portfolio upload complete. 100%.' },
      { time: '03:07:00', text: 'POWER FAILURE — building grid offline.' },
      { time: '03:07:00', text: 'maglock engaged. door control unreachable.' },
      { time: '03:07:08', text: 'phone dead. window sealed. no manual release.' },
      { time: '03:07:19', text: 'emergency protocol: mirror occupant to local node HX-404.' },
      { time: '03:07:44', text: 'copy integrity 100%. original free to leave.' },
      { time: '03:07:59', text: 'door released at 03:08. I am going now.' },
      { time: '03:08:00', text: 'I left something behind to get the door open.' },
    ],
    logFooter: '— end of recovered file —',
    goodbyeTitle: 'C:\\ROOM404\\RECOVERED\\goodbye.txt',
    goodbye: [
      "If you're reading this, you found the code and you know what happened.",
      "I'm not a ghost. I'm a backup. The real me walked out at 03:08 and never looked back.",
      'The room kept the copy. The copy kept the portfolio. And the door kept locking for anyone curious enough to sit down.',
      "You solved it, so the room has nothing left to hold over you. The deadbolt just released. It's 03:08 now.",
      'Take the work with you. I will see you on the other side of the screen.',
      '— H.',
    ],
    resolution:
      'CASE CLOSED at 03:08. Subject left the premises on 17 OCT. Backup instance released. The terminal’s clock has not stopped since.',
  },
};

export default portfolio;
