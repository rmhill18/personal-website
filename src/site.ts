// Site text lives in src/data/site.json and src/data/resume.json (editable in /admin/).
import siteData from './data/site.json';
import resumeData from './data/resume.json';

export const site = siteData as {
  name: string; role: string; location: string; tagline: string; now: string[];
  links: { github?: string; linkedin?: string; email?: string }; life_intro: string;
};

export const resume = resumeData as {
  summary: string;
  experience: { role: string; org: string; when: string; points: string[] }[];
  education: { school: string; degree: string; when: string; notes?: string }[];
  skills: { group: string; items: string[] }[];
  pdf: string;
};

export const initials = site.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
export const contactLinks = () =>
  Object.entries(site.links)
    .filter(([, v]) => v)
    .map(([k, v]) => ({
      label: k === 'github' ? 'GitHub' : k === 'linkedin' ? 'LinkedIn' : 'Email',
      href: k === 'email' ? `mailto:${v}` : v!,
      text: k === 'email' ? v : undefined,
    }));

export const url = (path = '') =>
  `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
