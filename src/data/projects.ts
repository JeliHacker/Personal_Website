interface Project {
  name: string;
  description: string;
  url: string;
  tech: string[];
  wip?: boolean;
}

export const typewriter: Project = {
  name: 'TypeWriter.io',
  description: 'A 3D typewriter for writing with mechanical keys, a ringing carriage, and Vim-style page navigation.',
  url: '/typewriter/',
  tech: ['Three.js', 'JavaScript'],
};

export const otherProjects: Project[] = [
  {
    name: 'DCF Teacher',
    description: 'AI-powered value investing platform. Like having a tech-savvy Warren Buffett in your pocket.',
    url: 'https://github.com/JeliHacker/dcf-teacher',
    tech: ['Python', 'Flask', 'React', 'Gemini AI'],
  },
  {
    name: 'CaptureThis',
    description: 'Chrome extension for visual web scraping. Click elements, find patterns, export data.',
    url: 'https://github.com/JeliHacker/capture-this',
    tech: ['Chrome Extension', 'JavaScript'],
    wip: true,
  },
];

export const projects = [typewriter, ...otherProjects];
