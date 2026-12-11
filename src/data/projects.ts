export interface Project {
  name: string;
  description: string;
  url?: string;
  action?: string;
  tech: string[];
  image: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
  wip?: boolean;
}

export const projects: Project[] = [
  {
    name: 'DCF Teacher',
    description: 'AI-powered value investing platform. Like having a tech-savvy Warren Buffett in your pocket.',
    url: 'https://dcfteacher.com/',
    action: 'Open DCF Teacher',
    tech: ['Python', 'Flask', 'React', 'Gemini AI'],
    image: {
      src: '/images/dcf-teacher.webp',
      alt: 'DCF Teacher’s reverse discounted cash flow calculator and stock search.',
      width: 1160,
      height: 750,
    },
  },
  {
    name: 'TypeWriter.io',
    description: 'A 3D typewriter for writing with mechanical keys, a ringing carriage, and Vim-style page navigation.',
    url: '/typewriter/',
    action: 'Open TypeWriter.io',
    tech: ['Three.js', 'JavaScript'],
    image: {
      src: '/images/typewriter.webp',
      alt: 'A sage-green typewriter with cream keys and a sheet of paper on a wooden table.',
      width: 1040,
      height: 740,
    },
  },
  {
    name: 'Quizbowl.io',
    description: 'Practice quizbowl on your own, challenge a friend, or find an opponent for a live one-on-one match.',
    url: 'https://quizbowl.io/',
    action: 'Play Quizbowl.io',
    tech: ['React', 'FastAPI', 'PostgreSQL'],
    image: {
      src: '/images/quizbowl.webp',
      alt: 'Quizbowl.io’s purple header above solo practice and multiplayer controls.',
      width: 1160,
      height: 750,
    },
  },
  {
    name: 'CaptureThis',
    description: 'Chrome extension for visual web scraping. Click elements, find patterns, export data.',
    tech: ['Chrome Extension', 'JavaScript'],
    wip: true,
    image: {
      src: '/images/capturethis.webp',
      alt: 'The CaptureThis extension popup with visual selection and CSV export controls.',
      width: 850,
      height: 560,
    },
  },
];
