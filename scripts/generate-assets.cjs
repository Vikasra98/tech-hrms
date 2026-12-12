const fs = require('fs');
const path = require('path');

/**
 * Generates clean vector SVG brand assets for Tech Refresh Solution
 * in the public/ directory.
 */

const iconInner = (primaryColor, accentColor, refreshColor) => `
  <!-- Outer rounded tech frame -->
  <rect x="20" y="20" width="216" height="216" rx="48" fill="${primaryColor}" />
  <!-- Subtle inner border -->
  <rect x="30" y="30" width="196" height="196" rx="40" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="2" />
  <!-- Refresh arc (top-right to bottom-left sweep) -->
  <path d="M 190 103 A 68 68 0 0 0 70 90" fill="none" stroke="${refreshColor}" stroke-width="13" stroke-linecap="round" />
  <polygon points="200,115 176,103 196,89" fill="${refreshColor}" />
  <path d="M 66 153 A 68 68 0 0 0 186 166" fill="none" stroke="${accentColor}" stroke-width="13" stroke-linecap="round" />
  <polygon points="56,141 80,153 60,167" fill="${accentColor}" />
  <!-- Central TRS monogram -->
  <text x="128" y="144" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-weight="800" font-size="48" letter-spacing="2" fill="#FFFFFF">TRS</text>
`;

const logoIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="100%" height="100%">
${iconInner('#172554', '#D97706', '#3B82F6')}
</svg>
`;

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
${iconInner('#172554', '#D97706', '#3B82F6')}
</svg>
`;

const makeFullLogoSvg = ({ bgText, subText, lineColor, iconPrimary, iconAccent, iconRefresh }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 858 184" width="100%" height="100%">
  <g transform="translate(12, 10) scale(0.64)">
${iconInner(iconPrimary, iconAccent, iconRefresh)}
  </g>
  <text x="196" y="88" font-family="Inter, Segoe UI, Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="58" letter-spacing="2.5" fill="${bgText}">TECH REFRESH</text>
  <line x1="198" y1="126" x2="292" y2="126" stroke="${lineColor}" stroke-width="3.5" stroke-linecap="round" />
  <text x="466" y="135" text-anchor="middle" font-family="Inter, Segoe UI, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="30" letter-spacing="10" fill="${subText}">SOLUTION</text>
  <line x1="640" y1="126" x2="734" y2="126" stroke="${lineColor}" stroke-width="3.5" stroke-linecap="round" />
</svg>
`;

const logoSvg = makeFullLogoSvg({
  bgText: '#0F172A',
  subText: '#B45309',
  lineColor: '#D97706',
  iconPrimary: '#172554',
  iconAccent: '#D97706',
  iconRefresh: '#3B82F6',
});

const logoWhiteSvg = makeFullLogoSvg({
  bgText: '#FFFFFF',
  subText: '#FBBF24',
  lineColor: '#F59E0B',
  iconPrimary: '#1E3A8A',
  iconAccent: '#FBBF24',
  iconRefresh: '#60A5FA',
});

const publicDir = path.join(__dirname, '..', 'public');
fs.writeFileSync(path.join(publicDir, 'logo-icon.svg'), logoIconSvg);
fs.writeFileSync(path.join(publicDir, 'favicon.svg'), faviconSvg);
fs.writeFileSync(path.join(publicDir, 'logo.svg'), logoSvg);
fs.writeFileSync(path.join(publicDir, 'logo-white.svg'), logoWhiteSvg);

console.log('Successfully generated vector SVG assets in public/');
