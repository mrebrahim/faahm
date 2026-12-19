# نقل التتبع من الكود إلى GTM

الحاوية: **GTM-5CKHWSS8** · الحساب `6439135396` · الكونتينر `328568342`

## ✅ اتبنى خلاص (١٩ ديسمبر ٢٠٢٦)

الـcontainer اتعمّر بالكامل عن طريق GTM API، من خلال الـrelay الموجود
في n8n (`المكتب · GTM relay (Claude)`، وهو متقفل تاني دلوقتي):

- **١٥ متغير** — ١٢ dataLayer + ٣ ثوابت للمعرّفات
- **٩ مشغّلات** — واحد لكل حدث
- **٢٠ تاج** — GA4 (config + ٩ أحداث) · Meta (base + PageView + ٣ أحداث) · TikTok (base + PageView + ٣ أحداث)

**واتنشر.** النسخة اللايف اسمها `GA4 + Meta + TikTok من dataLayer`
(نسخة ٢).

**والكود اتقفل كمان.** بدل ما نمسح المفاتيح من `faahm.env`، القفل
اتحط في `components/analytics.tsx` نفسه: طالما GTM محمّل، الكود مش
بيطلّق GA4 ولا Meta ولا TikTok. أأمن، لأن مفيش تعديل في ملف إعدادات
ممكن يرجّع الازدواج بالغلط.

**للرجوع:** `NEXT_PUBLIC_GTM_ID=off` + deploy → التلاتة يرجعوا للكود.

> المعرّفات اتقريت من كود صفحة faahm.com نفسها:
> GA4 `G-SHYMFWY90L` · Meta `1128516985868929` · TikTok `D2OVJSJC77UFEEV3GI9G`

---

## الباقي للمرجع

الجزء اللي تحت هو المواصفة الأصلية — سيبتها عشان تعرف منها كل تاج
بيعمل إيه ومربوط بإيه.

---

## ⚠️ الترتيب — اقرأه قبل أي حاجة

الموقع **دلوقتي** بيطلّع GA4 و Meta و TikTok من الكود مباشرة. لو عملت
التاجات في GTM وسبت الكود شغال، كل تحويل هيتحسب **مرتين**، و Meta و
Google بيظبطوا المزادات على الأرقام دي — يعني فلوس إعلانات حقيقية
بتتصرف على نسبة تحويل وهمية.

ولو عكست الترتيب وقفلت الكود الأول، هتفضل **من غير أي تتبع خالص** لحد
ما تخلّص التاجات.

**الترتيب الصح:**

1. ابني التاجات في GTM (مسوّدة، من غير نشر)
2. اتأكد منها بـ **Preview**
3. انشر (Publish)
4. **بعدها** امسح المفاتيح من `faahm.env` على السيرفر واعمل deploy
5. اتأكد تاني إن كل حدث بيوصل مرة واحدة بس

الخطوة ٤ هي اللي بتطفي الكود. قبلها بيبقى في ازدواج مؤقت لدقايق — وده
مقبول. العكس (تتبع صفر لساعات) مش مقبول.

---

## ١. المتغيرات — Data Layer Variables

من **Variables → User-Defined → New → Data Layer Variable**.
اسم المتغير = اسم الحقل بالظبط، النوع Data Layer Variable، الإصدار ٢.

| اسم المتغير | Data Layer Variable Name |
|---|---|
| `dlv_event_id` | `event_id` |
| `dlv_value` | `value` |
| `dlv_currency` | `currency` |
| `dlv_transaction_id` | `transaction_id` |
| `dlv_content_name` | `content_name` |
| `dlv_content_ids` | `content_ids` |
| `dlv_items` | `items` |
| `dlv_checkout_step` | `checkout_step` |
| `dlv_page_path` | `page_path` |
| `dlv_position` | `position` |
| `dlv_question` | `question` |
| `dlv_variant` | `variant` |

وكمان متغير ثابت واحد:

| النوع | الاسم | القيمة |
|---|---|---|
| Constant | `GA4_ID` | معرّف GA4 بتاعك (`G-XXXXXXXXXX`) |

---

## ٢. المشغّلات — Triggers

كلهم من نوع **Custom Event**، واسم الحدث مكتوب زي ما هو بالظبط
(حساس لحالة الحروف):

| اسم المشغّل | Event name |
|---|---|
| `CE - page_view` | `page_view` |
| `CE - lp_view` | `lp_view` |
| `CE - pricing_viewed` | `pricing_viewed` |
| `CE - scroll_pricing` | `scroll_pricing` |
| `CE - cta_click` | `cta_click` |
| `CE - faq_open` | `faq_open` |
| `CE - view_item` | `view_item` |
| `CE - begin_checkout` | `begin_checkout` |
| `CE - purchase` | `purchase` |

---

## ٣. التاجات

### GA4

**تاج الإعداد** — نوع Google Tag:
- Tag ID: `{{GA4_ID}}`
- Trigger: `Initialization - All Pages`

**تاجات الأحداث** — نوع GA4 Event، كلها بتشاور على تاج الإعداد:

| اسم التاج | Event Name | Parameters | Trigger |
|---|---|---|---|
| `GA4 - view_item` | `view_item` | `value`={{dlv_value}} · `currency`={{dlv_currency}} · `items`={{dlv_items}} | `CE - view_item` |
| `GA4 - begin_checkout` | `begin_checkout` | `value` · `currency` · `items` · `checkout_step`={{dlv_checkout_step}} | `CE - begin_checkout` |
| `GA4 - purchase` | `purchase` | `transaction_id`={{dlv_transaction_id}} · `value` · `currency` · `items` | `CE - purchase` |
| `GA4 - lp_view` | `lp_view` | `page_path`={{dlv_page_path}} | `CE - lp_view` |
| `GA4 - pricing_viewed` | `pricing_viewed` | `page_path` | `CE - pricing_viewed` |
| `GA4 - cta_click` | `cta_click` | `position`={{dlv_position}} · `variant`={{dlv_variant}} | `CE - cta_click` |
| `GA4 - faq_open` | `faq_open` | `question`={{dlv_question}} · `variant` | `CE - faq_open` |

> `page_view` ليه تاج GA4 خاص — تاج الإعداد بيبعت مشاهدة الصفحة لوحده.
> لو عملتله تاج كمان، هتتحسب مرتين.

### Meta Pixel

التاج الأساسي: Custom HTML، Trigger `All Pages`، وفيه كود الـ pixel
المعتاد بـ `fbq('init', '<رقم البيكسل>')` و `fbq('track','PageView')`.

تاجات الأحداث: Custom HTML على كل مشغّل:

| الحدث عندنا | حدث Meta |
|---|---|
| `view_item` | `ViewContent` |
| `begin_checkout` | `InitiateCheckout` |
| `purchase` | `Purchase` |

**مهم جدًا:** كل نداء لازم يمرّر `{eventID: '{{dlv_event_id}}'}`.
السيرفر بيبعت نفس الحدث لـ Meta CAPI بنفس الرقم ده، و Meta بتدمجهم في
واحد. من غيره كل تحويل هيتعدّ مرتين — مرة من المتصفح ومرة من السيرفر.

### TikTok

نفس الفكرة: تاج أساسي على `All Pages`، وتاجات أحداث
(`ViewContent` / `InitiateCheckout` / `CompletePayment`) وكلها بتمرّر
`event_id: '{{dlv_event_id}}'` لنفس السبب.

### Google Ads — ده الناقص فعلاً

مفيش أي تتبع لإعلانات جوجل في الكود خالص، فده **آمن تمامًا** ومحتاجينه:

| التاج | النوع | Trigger |
|---|---|---|
| `Ads - Conversion Linker` | Conversion Linker | `All Pages` |
| `Ads - Purchase` | Google Ads Conversion Tracking — `value`={{dlv_value}} · `currency`={{dlv_currency}} · `transaction_id`={{dlv_transaction_id}} | `CE - purchase` |

محتاج Conversion ID و Conversion Label من حساب Google Ads.

---

## ٤. التأكيد قبل النشر

**Preview** → افتح `faahm.com` → انزل لقسم السعر → ادوس زرار شراء.

لازم تشوف بالترتيب:
`gtm.js` ← `page_view` ← `lp_view` ← `view_item` ← `pricing_viewed` ← `begin_checkout`

وكل تاج يشتغل **مرة واحدة** لكل حدث. اتنين = في تاج مكرر.

## ٥. إطفاء الكود (بعد النشر)

في `/www/wwwroot/faahm/faahm.env` سيب المفاتيح دي فاضية:

```
NEXT_PUBLIC_GA_MEASUREMENT_ID=
NEXT_PUBLIC_FB_PIXEL_ID=
NEXT_PUBLIC_TIKTOK_PIXEL_ID=
```

وبعدين:

```bash
PORT=3001 IN_PLACE=1 bash /www/wwwroot/faahm/src/deploy-aapanel.sh
```

**سيب `NEXT_PUBLIC_GTM_ID` زي ما هي** — دي اللي بتحمّل الحاوية.

وما تلمسش `NEXT_PUBLIC_CLARITY_ID` إلا لو عملت Clarity في GTM برضه.

والمهم: **دفعات الـ dataLayer مش بتتأثر بالخطوة دي**. الكود هيفضل
يبعت كل الأحداث لـ GTM زي ما هو — اللي هيتوقف هو بس إطلاق البيكسلات
من الكود مباشرة.

## ٦. اللي مش بيتنقل لـ GTM

التتبع من ناحية السيرفر (Meta CAPI و TikTok Events API عن طريق
`/api/track/event`) **بيفضل في الكود** ومالوش علاقة بـ GTM. ده اللي
بينقذ التحويلات اللي بتضيع من مانعات الإعلانات و iOS. متقفلوش.
