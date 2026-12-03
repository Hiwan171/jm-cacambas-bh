// "Verifique antes de pagar": does a contact match one of JM's official channels (data/site.ts)?
// It only compares against the published list. It cannot prove a call or message is genuine (a caller ID can be
// faked), so the UI always adds: in doubt, call the fixed line.
import { site } from './site';

export type Verdict =
  | { kind: 'official'; what: string }
  | { kind: 'unknown'; what: string }
  | { kind: 'invalid' };

const digits = (s: string) => s.replace(/\D/g, '');
const host = (u: string) => new URL(u).hostname.toLowerCase().replace(/^www\./, '');

// phones as DDD + number (no country code), and the same without the DDD (people often paste it like that)
const phones = Object.values(site.phones).map((p) => digits(p.href).replace(/^55/, ''));
const phonesLocal = phones.map((p) => p.slice(2));
const cnpj = digits(site.cnpj);
const emails = site.emails.map((e) => e.toLowerCase());
const domain = host(site.url);

export function verify(raw: string): Verdict {
  const s = raw.trim().toLowerCase();
  if (!s) return { kind: 'invalid' };

  // e-mail (also a Pix key)
  if (s.includes('@')) {
    const e = s.replace(/^mailto:/, '').trim();
    if (emails.includes(e)) return { kind: 'official', what: 'e-mail' };
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? { kind: 'unknown', what: 'e-mail' } : { kind: 'invalid' };
  }

  // site / link
  if (/[a-z]/.test(s) && /\.[a-z]{2,}/.test(s)) {
    try {
      const h = host(s.includes('://') ? s : `https://${s}`);
      return h === domain ? { kind: 'official', what: 'site' } : { kind: 'unknown', what: 'site' };
    } catch {
      return { kind: 'invalid' };
    }
  }

  const d = digits(s);
  // CNPJ (the Pix key)
  if (d.length === 14) return d === cnpj ? { kind: 'official', what: 'chave Pix (CNPJ)' } : { kind: 'unknown', what: 'CNPJ' };

  // phone: drop a leading 0 (carrier prefix style) and the country code
  let p = d.replace(/^0+/, '');
  if (p.startsWith('55') && p.length >= 12) p = p.slice(2);
  if (phones.includes(p) || phonesLocal.includes(p)) return { kind: 'official', what: 'telefone' };
  if (p.length >= 8 && p.length <= 11) return { kind: 'unknown', what: 'número' };
  return { kind: 'invalid' };
}
