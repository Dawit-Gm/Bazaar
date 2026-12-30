// Destination in: pages/about.js  (replaces the whole file)
import Link from 'next/link';
import { DefaultSeo } from 'next-seo';
import Layout from '../components/Layout';
import { SITE_URL } from '../utils/site';

const TITLE = 'About Us — Ethiopian Handcrafts & Household Essentials';
const DESCRIPTION =
  'Bazaar is an Ethiopian online shop for authentic souvenirs and handicrafts — wood and leather crafts, metalwork, religious artifacts, beaded work — plus household essentials and women’s products. Fair prices in ETB, delivery arranged by phone in Addis Ababa.';

const categories = [
  {
    title: 'Souvenirs & Handicrafts',
    text: 'Wood and leather crafts, metalwork, religious artifacts and beaded work that carry Ethiopian tradition into your home or into a gift.',
  },
  {
    title: 'Household Essentials',
    text: 'Practical everyday items for the kitchen and the home, chosen to be useful and fairly priced.',
  },
  {
    title: 'Women’s Products',
    text: 'A growing selection of products for women, added alongside our crafts and household range.',
  },
];

const steps = [
  { title: 'Choose', text: 'Browse the shop and send us your order request. No payment is taken online.' },
  { title: 'We confirm', text: 'We check the items and reach out to agree on the product and where it should go.' },
  { title: 'Delivery price', text: 'We tell you the delivery price after we have checked the goods. You decide whether to go ahead.' },
  { title: 'Payment and delivery', text: 'We call you to agree on payment, and our trusted delivery partners bring your order.' },
];

export default function AboutPage() {
  return (
    <Layout>
      <DefaultSeo
        title={TITLE}
        titleTemplate="%s | Bazaar.et"
        description={DESCRIPTION}
        canonical={`${SITE_URL}/about`}
        openGraph={{
          url: `${SITE_URL}/about`,
          title: TITLE,
          description: DESCRIPTION,
          site_name: 'Bazaar',
        }}
      />

      <div className="about mx-4 md:mx-auto max-w-screen-md text-left">
        <h1 className="mb-2 text-center text-2xl font-bold">About Bazaar</h1>
        <p className="mb-8 text-center text-gray-600">
          Authentic Ethiopian handcrafts, souvenirs,plastic products and household essentials.
          <br />
          <span lang="am">ትክክለኛ የኢትዮጵያ የእጅ ሥራዎች፣ ቅርፃ ቅርፅ፣ ፕላስቲክ ውጤጦች እና የቤት አስፈላጊ ዕቃዎች</span>
        </p>

        <p className="mb-8">
          Welcome to Bazaar.et, an Ethiopian online shop based in Addis Ababa. We bring together authentic
          handcrafted souvenirs and everyday household essentials in one place, at fair prices in Ethiopian Birr,
          so you can shop with confidence whether you are buying a gift, decorating your home or stocking your kitchen.
        </p>

        <h2 className="mb-3 text-center text-xl font-bold">What We Sell</h2>
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          {categories.map((c) => (
            <div key={c.title} className="rounded-lg border p-4">
              <h3 className="mb-1 font-semibold">{c.title}</h3>
              <p className="text-sm text-gray-700">{c.text}</p>
            </div>
          ))}
        </div>

        <h2 className="mb-3 text-center text-xl font-bold">Fair Prices</h2>
        <p className="mb-8">
          Every price on the site is shown in ETB and is the price you pay for the item. We want you to get honest
          value, and if you need help choosing something that fits your budget, just ask us.
        </p>

        <h2 className="mb-3 text-center text-xl font-bold">How Ordering Works</h2>
        <ol className="mb-8 space-y-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-green-600 text-sm font-bold text-white">
                {i + 1}
              </span>
              <span>
                <b>{s.title}.</b> {s.text}
              </span>
            </li>
          ))}
        </ol>
        <p className="mb-8 text-sm text-gray-600">
          Delivery in Addis Ababa is arranged with independent delivery providers. We connect you with them and
          make sure your items are checked before they leave.
        </p>

        <h2 className="mb-3 text-center text-xl font-bold">Talk to Us</h2>
        <p className="mb-8">
          We speak English and Amharic. Use the live chat on any page, call us on{' '}
          <a className="text-green-700 underline" href="tel:+251977757992">0977757992</a>, or visit our{' '}
          <Link href="/contact" className="text-green-700 underline">contact page</Link> for our address and email.
        </p>

        <div className="mb-8 text-center">
          <Link href="/" className="primary-button inline-block">
            Start Shopping
          </Link>
        </div>
      </div>
    </Layout>
  );
}