import React, { useState } from 'react';
import { Bug, Heart, Code, ExternalLink, ShieldCheck, ChevronRight, Smartphone } from 'lucide-react';
import { t, isES } from '../src/lib/i18n';
import { inAndroidApp, PLAY_STORE_URL } from '../src/lib/androidApp';
import { version } from '../package.json';
import changelog from '../CHANGELOG.md?raw';
import { parseChangelog } from '../src/lib/changelog';
import { AnimatedLogo } from './AnimatedLogo';
import { Dialog } from './Dialog';

const [latest, ...history] = parseChangelog(changelog);

const releaseDate = new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-GB', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(latest.title));

const translations: Record<string, [string, string]> = {
  'World clock': ['Reloj mundial',
    'Explora el globo giratorio con su malla geodésica, cambia al mapa plano o amplía cualquiera de las vistas. Puedes acercarte con dos dedos y pausar el giro.'],
  'Cities': ['Ciudades',
    'Compara seis ciudades sugeridas de un vistazo. Busca con o sin tildes y selecciona una ciudad guardada para centrarla en el mapa.'],
  'Timeline': ['Línea de tiempo',
    'Arrastra la nueva escala, usa las flechas para avanzar o retroceder un minuto o pulsa Re Pág y Av Pág para saltar una hora. Vuelve a la hora actual con un toque.'],
  'Design': ['Diseño',
    'El reloj, la barra de noticias, los menús, las herramientas y las páginas de ciudades comparten el logotipo orbital, los colores y los controles del globo. Puedes pausar los titulares por separado.'],
  'Reminders': ['Recordatorios',
    'Programa un aviso o una alarma en hora local con una nota. Mantén ChronoMap abierto para recibir la alerta, incluso en una pestaña en segundo plano.'],
  'Time zones': ['Husos horarios',
    'Convierte una fecha y una hora entre ciudades y husos horarios y comparte el resultado. Las fichas de ciudades incluyen el amanecer, la puesta de sol, lugares cercanos y horas recomendadas para llamar.'],
  'Meetings and Discord': ['Reuniones y Discord',
    'Elige la fecha de la reunión y consulta la mejor alternativa si ningún horario viene bien a todos. Genera nueve formatos de timestamp para Discord o lee un código que hayas recibido.'],
  'Travel': ['Viajes',
    'Consulta qué hora será en casa al aterrizar y planifica el descanso durante el viaje. La calculadora de jet lag tiene en cuenta el desfase horario más corto.'],
  'Apps and widgets': ['Aplicaciones y widgets',
    'ChronoMap está en Google Play. Las ventanas instaladas tienen una barra de noticias que se puede arrastrar y una pantalla para reintentar la conexión. El reloj insertable conserva los temas claro y oscuro.'],
  'Privacy and hosting': ['Privacidad y alojamiento',
    'Cloudflare Workers sirve ahora la web. Las fuentes se cargan desde ChronoMap y las páginas de información y privacidad explican las fuentes de datos y su uso.'],
};

function Changes({ release, translate = false }: { release: typeof latest; translate?: boolean }) {
  return (
    <ul className="divide-y divide-white/10">
      {release.changes.map(([topic, body], index) => {
        const [title, description] = (translate && translations[topic]) || [topic, body];
        return (
          <li key={index} className="py-3 text-[13px] leading-relaxed text-muted-foreground">
            <h4 className="font-semibold text-foreground mb-0.5">{title}</h4>
            {description}
          </li>
        );
      })}
    </ul>
  );
}

function Changelog() {
  return (
    <section>
      <h3 className="flex items-center justify-between gap-2">
        <span className="text-primary font-mono font-medium">v{version}</span>
        <span className="text-xs text-muted-foreground"><time dateTime={latest.title}>{releaseDate}</time></span>
      </h3>
      <Changes release={latest} translate={isES} />
      <details className="border-t border-border pt-3">
        <summary className="text-sm font-medium text-primary">
          {isES ? 'Versiones anteriores (en inglés)' : 'Previous versions'}
        </summary>
        <div lang="en" className="mt-4">
          {history.map(release => (
            <details key={release.version} className="border-b border-white/10 pb-1">
              <summary className="py-2 text-sm text-muted-foreground">
                <span className="font-mono text-foreground mr-2">v{release.version}</span>{release.title}
              </summary>
              <Changes release={release} />
            </details>
          ))}
        </div>
      </details>
    </section>
  );
}

const links = [
  { href: 'mailto:dev@agenciarse.com', icon: Bug, title: 'Report a Bug', detail: 'Found an issue? Let us know.' },
  { href: `${PLAY_STORE_URL}&utm_source=chronomap.top&utm_medium=website&utm_campaign=about_modal`, icon: Smartphone,
    title: 'Get it on Google Play', detail: 'ChronoMap for Android, free.', hideInApp: true },
  // Google Play restricts links to outside payment methods.
  { href: 'https://www.paypal.com/paypalme/dmeijide', icon: Heart,
    title: 'Support & Donations', detail: 'Help keep the servers running.', hideInApp: true },
  { href: 'https://agenciarse.com', icon: Code, title: 'Web Development', detail: 'We bring your ideas to life.' },
  { href: isES ? '/es/privacy' : '/privacy', icon: ShieldCheck, title: 'Privacy Policy', detail: 'What data is used and why.' },
];

function Support() {
  return (
    <div className="grid gap-2">
      {links.filter(link => !(inAndroidApp && link.hideInApp)).map(({ href, title, detail, icon: Icon }) => (
        <a key={href} href={href} className="cm-row"
          target={href.startsWith('https:') ? '_blank' : undefined} rel="noopener noreferrer">
          <Icon className="shrink-0 text-primary" size={18} />
          <span className="flex-1">
            <span className="block text-sm font-medium">{t(title)}</span>
            <span className="text-xs text-muted-foreground">{t(detail)}</span>
          </span>
          {href.startsWith('/') ? <ChevronRight size={16} /> : <ExternalLink size={15} />}
        </a>
      ))}
    </div>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  const [section, setSection] = useState('Changelog');
  return (
    <Dialog title={t('About ChronoMap')} onClose={onClose} icon={<AnimatedLogo className="size-8" />}>
      <div className="cm-toolbar">
        {['Changelog', 'Community & Support'].map(name => (
          <button key={name} type="button" aria-pressed={section === name}
            onClick={() => setSection(name)}
            className={`cm-button flex-1 whitespace-normal py-1 px-2 text-xs ${section === name ? 'cm-primary' : ''}`}>
            {t(name)}
          </button>
        ))}
      </div>
      {section === 'Changelog' ? <Changelog /> : <Support />}
      <p className="border-t border-white/10 pt-4 text-center text-xs text-muted-foreground">
        &copy; {new Date().getFullYear()} Agenciarse. {t('All rights reserved.')}
      </p>
    </Dialog>
  );
}
