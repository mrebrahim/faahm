import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { APP_NAME, ROUTES } from '@/lib/constants';
import {
  COURSE_PRICE_USD,
  COURSE_PRICE_EGP,
  AI_BUNDLE,
  BUNDLE_ANCHOR_USD,
  MIN_COURSE_PRICE_USD,
  MIN_COURSE_PRICE_EGP,
} from '@/lib/catalog';
import { HelpCircle, ArrowLeft } from 'lucide-react';

export const metadata = {
  title: `أسئلة شائعة — ${APP_NAME}`,
  description: `إجابات لأكثر الأسئلة شيوعاً عن منصة ${APP_NAME}: الاشتراك، الدفع، الكورسات، الشهادات، والدعم.`,
};

export const dynamic = 'force-dynamic';

function buildFaqs() {
  const FAQS: Array<{ section: string; items: Array<{ q: string; a: React.ReactNode }> }> = [
  {
    section: 'الشراء والوصول',
    items: [
      {
        q: 'ازاي أبدأ مع فاهم؟',
        a: (
          <>
            اختار كورس من{' '}
            <Link href={ROUTES.pricing} className="text-brand-600 underline hover:no-underline">
              صفحة الأسعار
            </Link>
            ، ادفع — وحسابك بيتعمل تلقائياً بعد الدفع والكورس بيتفتح على طول.
            تقدر كمان تتصفّح محتوى أي كورس بالكامل قبل ما تشتري.
          </>
        ),
      },
      {
        q: 'هل أقدر أشاهد محتوى مجاناً قبل ما أشتري؟',
        a: 'أيوه. تقدر تفتح أي كورس وتشوف كل الفصول والدروس اللي جواه، وفيه دروس مجانية كـ free preview تتفرج عليها من غير ما تدفع حاجة.',
      },
      {
        q: 'فيه اشتراك شهري أو سنوي؟',
        a: 'لأ. مفيش اشتراك خالص. بتشتري الكورس مرة واحدة ويفضل معاك سنة كاملة — مفيش تجديد تلقائي، ومحدش هيسحب منك فلوس من غير ما تطلب.',
      },
      {
        q: 'وبعد السنة بيحصل إيه؟',
        a: 'الوصول للكورس بيقف، وبس. مفيش أي خصم تلقائي من كارتك ومحدش هيسحب منك فلوس من غير ما تطلب انت. لو حبيت تكمّل، بتشتري الكورس تاني وتاخد سنة جديدة. ولو جدّدت قبل ما سنتك تخلص، الباقي من سنتك القديمة بيتضاف للجديدة — يعني مش هتخسر يوم.',
      },
      {
        q: 'الكورسات بكام؟',
        a: `الكورس الواحد بين $${MIN_COURSE_PRICE_USD} و$${COURSE_PRICE_USD} حسب العرض الشغال، والتلاتة مع بعض بـ $${AI_BUNDLE.priceUsd} بدل $${BUNDLE_ANCHOR_USD} — يعني بتوفّر $${BUNDLE_ANCHOR_USD - AI_BUNDLE.priceUsd}. الوصول سنة كاملة في الحالتين.`,
      },
      {
        q: 'لو اشتريت كورس، التحديثات الجديدة بتوصلني؟',
        a: 'أيوه، مجاناً. أي درس جديد أو تحديث بينزل على الكورس اللي اشتريته بيبقى متاح لك على طول من غير أي فرق سعر.',
      },
    ],
  },
  {
    section: 'الدفع والاسترداد',
    items: [
      {
        q: 'إيه طرق الدفع المتاحة؟',
        a: 'بنقبل كل البطاقات الائتمانية (Visa, Mastercard, AmEx) عبر Stripe. الدفع مشفّر وآمن 100%. ولو انت في مصر، تقدر تدفع بـ InstaPay أو Vodafone Cash.',
      },
      {
        q: 'الأسعار بأي عملة؟',
        a: `الأسعار بالدولار الأمريكي — الكورس من $${MIN_COURSE_PRICE_USD} والـ Bundle بـ $${AI_BUNDLE.priceUsd}. للعملاء في مصر فيه دفع محلي بالجنيه (من ${MIN_COURSE_PRICE_EGP.toLocaleString('en')} ج.م للكورس / ${AI_BUNDLE.priceEgp.toLocaleString('en')} ج.م للـ Bundle) عبر InstaPay أو Vodafone Cash.`,
      },
      {
        q: 'ينفع أرجّع فلوسي لو الكورسات مش لاقية معايا؟',
        a: (
          <>
            عندنا ضمان استرداد كامل خلال أول 7 أيام من الشراء. التفاصيل في{' '}
            <Link href="/refund" className="text-brand-600 underline hover:no-underline">
              سياسة الاسترداد
            </Link>
            .
          </>
        ),
      },
      {
        q: 'فيه أي تجديد تلقائي أو رسوم بتتخصم بعدين؟',
        a: (
          <>
            لأ. بتدفع مرة واحدة وخلاص — مفيش تجديد ولا خصم شهري. لو عندك اشتراك
            قديم من قبل ما نغيّر النظام، تقدر تديره من{' '}
            <Link href={ROUTES.settings} className="text-brand-600 underline hover:no-underline">
              الإعدادات
            </Link>
            .
          </>
        ),
      },
    ],
  },
  {
    section: 'الكورسات والمحتوى',
    items: [
      {
        q: 'الكورسات بتتجدّد إزاي؟',
        a: 'بنضيف كورسات جديدة باستمرار وبنحدّث القديمة لما الأدوات تتطوّر (n8n, ChatGPT, AI Video tools). الاشتراك بيشمل كل الكورسات الجديدة اللي بتنزل تحته، وأي كورس اشتريته لوحده بتوصلك تحديثاته مجاناً.',
      },
      {
        q: 'أقدر أنزّل الفيديوهات وأشوفها أوفلاين؟',
        a: 'لا، الفيديوهات بتتعرض عبر streaming فقط لحماية حقوق المحتوى. لكن الـ workflows والـ prompts والملفات المرفقة قابلة للتحميل.',
      },
      {
        q: 'الفيديوهات بأي جودة؟',
        a: 'كل فيديو بيتعرض بـ HD (720p) مع تكييف تلقائي لجودة الإنترنت بتاعتك. لو الإنترنت ضعيف، الجودة بتنزل تلقائياً عشان ميقطعش.',
      },
      {
        q: 'في كويزات أو اختبارات؟',
        a: 'أيوه. كل كورس فيه كويزات مرتبطة بالدروس، وفي بعض الكويزات إجبارية للحصول على شهادة الإتمام.',
      },
    ],
  },
  {
    section: 'الشهادات',
    items: [
      {
        q: 'بتقدّموا شهادات إتمام؟',
        a: 'أيوه. لما تخلّص كل دروس الكورس وتعدّي الكويزات الإجبارية، بنصدر لك شهادة إتمام رسمية بإسمك تقدر تحمّلها أو تشاركها على لينكدإن.',
      },
      {
        q: 'الشهادات معتمدة؟',
        a: 'الشهادات صادرة من منصة فاهم! ومش معتمدة من جهة حكومية. الهدف منها إثبات إكمالك للكورس وعرضه على شبكاتك المهنية.',
      },
    ],
  },
  {
    section: 'الحساب والأمان',
    items: [
      {
        q: 'هل أقدر أشارك حسابي مع حد تاني؟',
        a: 'لا. كل حساب لشخص واحد. الفيديوهات عليها watermark بإيميلك لتتبّع أي تسريب، وأي مشاركة بتؤدي لإيقاف الحساب بدون استرداد.',
      },
      {
        q: 'نسيت كلمة السر، أعمل إيه؟',
        a: (
          <>
            ادخل على{' '}
            <Link
              href="/login/password"
              className="text-brand-600 underline hover:no-underline"
            >
              صفحة الدخول
            </Link>{' '}
            ودوس على "نسيت كلمة السر؟". هيوصلك لينك على الإيميل خلال دقايق.
          </>
        ),
      },
      {
        q: 'بياناتي آمنة؟',
        a: (
          <>
            أكيد. كل الاتصالات مشفّرة بـ HTTPS، وكلمات السر مخزّنة مشفّرة،
            وبيانات الدفع ما بتلمسش سيرفراتنا أصلاً. التفاصيل في{' '}
            <Link href="/privacy" className="text-brand-600 underline hover:no-underline">
              سياسة الخصوصية
            </Link>
            .
          </>
        ),
      },
    ],
  },
  {
    section: 'الدعم الفني',
    items: [
      {
        q: 'إزاي أتواصل مع الدعم؟',
        a: (
          <>
            عبر الإيميل{' '}
            <a
              href="mailto:info@faahm.com"
              className="text-brand-600 underline hover:no-underline"
            >
              info@faahm.com
            </a>{' '}
            أو واتساب{' '}
            <a
              href="https://wa.me/201027555789"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 underline hover:no-underline"
              dir="ltr"
            >
              +20 102 755 5789
            </a>
            . الردّ خلال 24 ساعة عمل.
          </>
        ),
      },
      {
        q: 'الفيديو مش بيشتغل، أعمل إيه؟',
        a: 'أول حاجة: حدّث الصفحة (Ctrl/Cmd + R). لو لسه فيه مشكلة، جرّبها في متصفح تاني. لو المشكلة استمرّت، ابعتلنا إيميل بصورة من الشاشة ورابط الدرس.',
      },
    ],
  },
];
  return FAQS;
}

export default function FaqPage() {
  const FAQS = buildFaqs();
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href={ROUTES.home} className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center font-display font-extrabold text-white">
              ف
            </div>
            <span className="font-display font-extrabold text-xl">{APP_NAME}</span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link href="/help">تواصل معنا</Link>
          </Button>
        </div>
      </header>

      <section className="container mx-auto px-4 py-12 sm:py-16 max-w-3xl">
        <div className="text-center mb-12">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-brand-500/10 flex items-center justify-center">
            <HelpCircle className="w-7 h-7 text-brand-600" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mb-3">
            أسئلة شائعة
          </h1>
          <p className="text-gray-600 leading-relaxed">
            كل اللي عاوز تعرفه عن فاهم في مكان واحد. ما لقيتش سؤالك؟{' '}
            <Link href="/help" className="text-brand-600 underline hover:no-underline">
              ابعتلنا
            </Link>
            .
          </p>
        </div>

        <div className="space-y-10">
          {FAQS.map((section) => (
            <div key={section.section}>
              <h2 className="font-display text-xl font-bold mb-4 text-brand-700">
                {section.section}
              </h2>
              <div className="space-y-3">
                {section.items.map((item, i) => (
                  <details
                    key={i}
                    className="group rounded-xl border border-gray-200 bg-white p-5 open:border-brand-500/30 open:bg-brand-500/5 transition-colors"
                  >
                    <summary className="cursor-pointer font-bold list-none flex items-start justify-between gap-3">
                      <span>{item.q}</span>
                      <span className="text-brand-500 text-xl flex-shrink-0 transition-transform group-open:rotate-45 leading-none">
                        +
                      </span>
                    </summary>
                    <div className="mt-3 text-sm text-gray-600 leading-relaxed">
                      {item.a}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="text-center mt-14">
          <p className="text-sm text-gray-500 mb-4">
            عندك سؤال مش موجود هنا؟ فريق الدعم هيرد عليك خلال 24 ساعة.
          </p>
          <Button asChild>
            <Link href="/help">
              تواصل مع الدعم
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
