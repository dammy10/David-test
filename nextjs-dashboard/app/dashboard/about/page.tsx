import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRightIcon, ArchiveBoxIcon, CubeIcon, KeyIcon, TruckIcon } from '@heroicons/react/24/outline';
import { readPreferences } from '@/app/lib/preferences';
import { lusitana } from '@/app/ui/fonts';

const staff = ['Aino Lehto', 'Mika Salmi', 'Sara Niemi', 'Leo Ranta'];
const serviceIcons = [TruckIcon, CubeIcon, ArchiveBoxIcon, KeyIcon];

const copy = {
  en: {
    title: 'About Acme Logistics',
    intro: 'Acme Logistics helps businesses move, store, and pack their goods. Customers can book a delivery, arrange freight, rent a vehicle, or buy supplies to prepare their shipments.',
    catalog: 'View products and services',
    servicesHeading: 'What we do',
    services: [
      {
        title: 'Parcel delivery and express courier',
        text: 'We collect and deliver local parcels. Express courier service is available for time-sensitive shipments.',
      },
      {
        title: 'Regional freight and pallet transport',
        text: 'We coordinate pickup, loading, and delivery for larger shipments and palletized goods.',
      },
      {
        title: 'Warehousing and packing supplies',
        text: 'We store and handle goods between shipments and supply shipping boxes, packing tape, protective packing kits, and pallet wrap.',
      },
      {
        title: 'Vehicle rentals',
        text: 'Customers can rent a vehicle to handle their own pickups, deliveries, or goods transport.',
      },
    ],
    teamHeading: 'Our team',
    roles: [
      {
        title: 'Operations Manager',
        text: 'Plans daily operations and coordinates work across delivery and warehouse teams.',
      },
      {
        title: 'Dispatch Coordinator',
        text: 'Assigns routes, schedules pickups, and tracks shipments in transit.',
      },
      {
        title: 'Warehouse Lead',
        text: 'Oversees storage, stock checks, and safe loading and handling.',
      },
      {
        title: 'Customer Service Specialist',
        text: 'Helps customers book shipments and vehicle rentals, find packing supplies, and track deliveries.',
      },
    ],
  },
  fi: {
    title: 'Tietoa Acme Logisticsista',
    intro: 'Acme Logistics auttaa yrityksiä kuljettamaan, varastoimaan ja pakkaamaan tavaroitaan. Asiakkaat voivat tilata kuljetuksen, järjestää rahtikuljetuksen, vuokrata ajoneuvon tai hankkia pakkaustarvikkeita.',
    catalog: 'Katso tuotteet ja palvelut',
    servicesHeading: 'Mitä teemme',
    services: [
      {
        title: 'Pakettikuljetukset ja pikakuriiripalvelut',
        text: 'Noudamme ja toimitamme paketteja lähialueella. Kiireellisiin lähetyksiin on saatavilla pikakuriiripalvelu.',
      },
      {
        title: 'Alueelliset rahti- ja lavakuljetukset',
        text: 'Järjestämme suurten lähetysten ja lavatavaran noudon, lastauksen ja toimituksen.',
      },
      {
        title: 'Varastointi ja pakkaustarvikkeet',
        text: 'Varastoimme ja käsittelemme tavaroita kuljetusten välillä. Myymme lähetyslaatikoita, pakkausteippiä, suojapakkaussarjoja ja lavakalvoa.',
      },
      {
        title: 'Ajoneuvojen vuokraus',
        text: 'Asiakkaat voivat vuokrata ajoneuvon tavaroiden noutoon, toimitukseen tai muuhun kuljetukseen.',
      },
    ],
    teamHeading: 'Henkilöstö',
    roles: [
      {
        title: 'Operatiivinen päällikkö',
        text: 'Suunnittelee päivittäistä toimintaa ja koordinoi kuljetus- ja varastotiimien työtä.',
      },
      {
        title: 'Ajojärjestelijä',
        text: 'Jakaa reitit kuljettajille, aikatauluttaa noudot ja seuraa kuljetusten etenemistä.',
      },
      {
        title: 'Varastovastaava',
        text: 'Vastaa varastoinnista, varastosaldojen tarkistuksesta ja tavaroiden turvallisesta lastauksesta ja käsittelystä.',
      },
      {
        title: 'Asiakaspalvelun asiantuntija',
        text: 'Auttaa asiakkaita kuljetusten ja vuokra-ajoneuvojen varaamisessa, pakkaustarvikkeiden valinnassa ja toimitusten seurannassa.',
      },
    ],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await readPreferences();
  return { title: copy[language].title };
}

export default async function AboutPage() {
  const { language } = await readPreferences();
  const content = copy[language];

  return (
    <main className="mx-auto max-w-6xl space-y-8 md:space-y-10">
      <header className="rounded-2xl border border-blue-100 bg-blue-50 px-5 py-7 sm:px-8 sm:py-9">
        <h1 className={`${lusitana.className} text-3xl font-semibold text-gray-900 md:text-4xl`}>
          {content.title}
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-gray-700">{content.intro}</p>
        <Link
          href="/dashboard/products"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {content.catalog}
          <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
        </Link>
      </header>

      <section aria-labelledby="about-services">
        <h2 id="about-services" className={`${lusitana.className} mb-4 text-2xl`}>{content.servicesHeading}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {content.services.map(({ title, text }, index) => {
            const Icon = serviceIcons[index];
            return (
              <li key={title} className="rounded-xl border border-gray-200 bg-white p-5">
                <span className="mb-3 inline-flex rounded-lg bg-blue-50 p-2 text-blue-700">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="about-staff">
        <h2 id="about-staff" className={`${lusitana.className} mb-4 text-2xl`}>{content.teamHeading}</h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          {content.roles.map(({ title, text }, index) => {
            const name = staff[index];
            return (
              <li key={name} className="flex items-start gap-4 rounded-xl border border-gray-200 bg-gray-50 p-5">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-800">
                  {name.split(' ').map((part) => part[0]).join('')}
                </span>
                <div>
                  <h3 className="font-semibold">{name}</h3>
                  <p className="text-sm font-medium text-blue-700">{title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
