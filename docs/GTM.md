# Google Tag Manager — فاهم

الحاوية: **GTM-5CKHWSS8**

## اللي اتعمل في الكود

السنيبت بيتحمّل في أول `<body>` على كل صفحة في الموقع، ومعاه نسخة
`<noscript>` للزوار اللي الجافاسكريبت عندهم مقفول أو لسه بيحمّل على نت
بطيء — ودول شريحة حقيقية من جمهور فاهم.

وكل حدث الموقع بيسجّله أصلاً بقى بيتبعت كمان للـ **dataLayer**، يعني GTM
شايف كل حاجة من غير ما حد يلمس الكود تاني. إضافة تاج جديد بقت خطوة
واحدة جوه واجهة GTM.

## الأحداث المتاحة في GTM

دي الأسماء اللي تستخدمها لما تعمل Trigger من نوع **Custom Event**:

| اسم الحدث | بيحصل إمتى | البيانات اللي معاه |
|---|---|---|
| `page_view` | كل فتح صفحة، وكل تنقل جوه الموقع | `page_path`, `page_location`, `page_title` |
| `lp_view` | فتح صفحة هبوط | `page_path`, `event_id`, `variant`, `source` |
| `pricing_viewed` | وصل بالتمرير لقسم السعر في الصفحة الرئيسية | `event_id`, `page_path` |
| `scroll_pricing` | نفس اللحظة في صفحة AI Lab | `variant`, `page` |
| `cta_click` | ضغط على زرار من أزرار الشراء | `position`, `variant` |
| `faq_open` | فتح سؤال من الأسئلة الشائعة | `question`, `variant` |
| `view_item` | فتح صفحة كورس أو الباقة | `content_name`, `content_ids`, `value`, `event_id` |
| `begin_checkout` | ضغط زرار شراء، أو وصل لصفحة دفع | `value`, `currency`, `checkout_step`, `content_ids`, `event_id` |
| `purchase` | اتمّت عملية شراء | `value`, `currency`, `transaction_id`, `items`, `event_id` |

`event_id` مهم: هو نفس الرقم اللي بيتبعت للسيرفر (Meta CAPI)، فلو عملت
تاج Meta جوه GTM مرّرله `event_id` عشان الحدثين يتحسبوا واحد مش اتنين.

`checkout_step` بيفرّق بين ضغط زرار Stripe (`stripe`) وصفحة الاختيار
(`picker`) وصفحات الدفع اليدوي (`instapay` / `vodafone` / `egp` /
`barq`) — تقدر تبني بيه قمع يوريك الناس بتقع عند أنهي خطوة بالظبط.

## ⚠️ القاعدة الوحيدة اللي لازم تتحافظ عليها

كل منصة تتفعّل من **مكان واحد بس**:

| المنصة | يا إما من الكود | يا إما من GTM |
|---|---|---|
| GA4 | `NEXT_PUBLIC_GA_MEASUREMENT_ID` | تاج GA4 |
| Meta | `NEXT_PUBLIC_FB_PIXEL_ID` | تاج Meta |
| TikTok | `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | تاج TikTok |

لو حطيت المتغير **و** عملت التاج، كل عملية شراء هتتحسب **مرتين**.

ودي مش مشكلة شكلية: Meta و TikTok بيظبطوا المزادات على الأرقام دي، فلو
اتضاعفت، الإعلانات هتصرف فلوس حقيقية على نسبة تحويل مش حقيقية، وهتفضل
تبان ناجحة وهي مش كده.

**عشان تنقل منصة لـ GTM:** امسح المتغير بتاعها من `faahm.env` واعمل
deploy. الكود هيبطّل يبعتها، والـ dataLayer هيفضل شغال، والتاج في GTM
يبقى هو المصدر الوحيد.

## تغيير الحاوية أو إيقافها

الرقم `GTM-5CKHWSS8` مكتوب كقيمة افتراضية في الكود، فالموقع متتبّع حتى لو
محدش ظبط حاجة. لو حبيت تغيّره:

```
NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX     # حاوية تانية
NEXT_PUBLIC_GTM_ID=off             # إيقاف GTM خالص
```

تحطها في `/www/wwwroot/faahm/faahm.env` وتعمل deploy.

## التأكد إنه شغال

1. في GTM اضغط **Preview**، وحط `https://faahm.com`.
2. افتح الموقع، انزل لحد قسم السعر، وادوس زرار شراء.
3. في شاشة Tag Assistant المفروض تشوف بالترتيب:
   `gtm.js` ← `page_view` ← `lp_view` ← `pricing_viewed` ← `cta_click`.

لو ظهروا، الحاوية شايفة كل حاجة وتقدر تبني عليها أي تاج.
