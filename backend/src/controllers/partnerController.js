const PartnerOrganization = require('../models/PartnerOrganization');

const partners = [
  {
    id: 'arel',
    name: 'Action for Refugee Life (AReL)',
    logo: '/media/logo-arel.svg',
    website: 'https://refugeelife.org/',
    description: 'AReL is a refugee-led social impact organization based in Kakuma, Kenya, empowering refugees through digital skills training, education, entrepreneurship and employment opportunities to promote economic independence and sustainable livelihoods.'
  },
  {
    id: 'the-u-turn',
    name: 'The U-Turn',
    logo: '/media/U%20turn%20logo.jpg',
    logoFit: 'cover',
    website: 'https://theuturn.online/',
    tagline: 'Inspiring Lasting Positive Change',
    description: 'The U-Turn is a youth-led social impact platform dedicated to empowering young people and women through mentorship, education, innovation, storytelling and community engagement to inspire positive and sustainable change.'
  }
];

const limits = { name: 120, description: 1000, tagline: 120, website: 2048, logo: 2048 };
const nameKey = (value) => value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

function httpsUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password && url.href.length <= 2048) return url.href;
  } catch {
    return null;
  }
  return null;
}

function logoUrl(value) {
  if (!value.startsWith('/media/')) return httpsUrl(value);
  try {
    const name = decodeURIComponent(value.slice('/media/'.length));
    if (/^[\p{L}\p{N}_ .-]+\.(?:jpe?g|png|svg|gif|webp|avif)$/iu.test(name) && !name.includes('..')) {
      const url = '/media/' + encodeURIComponent(name);
      if (url.length <= limits.logo) return url;
    }
  } catch {
    return null;
  }
  return null;
}

function publicPartner(partner) {
  return {
    id: String(partner._id || partner.id),
    name: partner.name,
    description: partner.description,
    tagline: partner.tagline || '',
    logo: partner.logo || '',
    logoFit: partner.logoFit || 'contain',
    website: partner.website || '',
    domain: partner.website ? new URL(partner.website).hostname.replace(/^www\./, '') : ''
  };
}

async function listPartners(req, res) {
  const organizations = await PartnerOrganization.find().select('name description tagline website logo').sort({ createdAt: 1, _id: 1 }).lean();
  return res.set('Cache-Control', 'no-store').json({ success: true, data: [...partners, ...organizations].map(publicPartner) });
}

async function createPartner(req, res) {
  const details = Object.fromEntries(Object.keys(limits).map((key) => [key,
    typeof req.body?.[key] === 'string' ? req.body[key].trim() : ''
  ]));
  if (!details.name || !details.description || Object.entries(limits).some(([key, limit]) => details[key].length > limit)) {
    return res.status(400).json({ success: false, message: 'Enter an organization name and description within the field limits.' });
  }

  const website = httpsUrl(details.website);
  const logo = logoUrl(details.logo);
  if (website === null || logo === null) {
    return res.status(400).json({ success: false, message: 'Use an HTTPS website and an HTTPS logo URL or a file path under /media/.' });
  }

  const key = nameKey(details.name);
  const duplicate = () => res.status(409).json({ success: false, message: 'A partner organization with this name is already published.' });
  if (partners.some((partner) => nameKey(partner.name) === key)) return duplicate();
  await PartnerOrganization.init();
  try {
    const partner = await PartnerOrganization.create({ ...details, website, logo, nameKey: key });
    return res.status(201).json({ success: true, data: publicPartner(partner) });
  } catch (error) {
    if (error.code === 11000) return duplicate();
    throw error;
  }
}

module.exports = { listPartners, createPartner };
