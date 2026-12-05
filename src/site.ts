// Edit these to change what the whole site says about you.
export const site = {
  name: 'Rhett Hill',
  role: 'Software developer & AI enthusiast',
  location: 'Amarillo, TX',
  tagline: 'I build practical software and AI tools that save people time.',
  // "Now" section on the home page (idea from nownownow.com). Keep it short.
  now: [
    'Building AI automation tools and small web apps.',
    'Open to freelance projects and junior developer roles.',
  ],
  // Only links you want public. Leave a value empty ('') to hide it.
  links: {
    github: 'https://github.com/rmhill18',
    linkedin: '',
    email: 'rmhill529@yahoo.com',
  },
};

export const initials = site.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
export const contactLinks = () =>
  Object.entries(site.links)
    .filter(([, v]) => v)
    .map(([k, v]) => ({
      label: k === 'github' ? 'GitHub' : k === 'linkedin' ? 'LinkedIn' : 'Email',
      href: k === 'email' ? `mailto:${v}` : v,
      text: k === 'email' ? v : undefined,
    }));

export const url = (path = '') =>
  `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
