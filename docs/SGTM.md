# Server-Side GTM على سيرفر فاهم

## ⚠️ اقرا ده الأول — السيرفر مش جاهز

الحِمل دلوقتي **٥٨** على **١٢ نواة**. ده خمس أضعاف الطاقة. (كان ٧٩
الصبح، ونزل بعد ما وسّعنا كاش قاعدة البيانات.)

sGTM مش خدمة بتشتغل على جنب: **كل طلب تتبع من كل زائر** هيعدي عليها.
على جهاز شغال بخمس أضعاف طاقته، الطلبات دي هتبقى بطيئة أو هتقع —
يعني **هتخسر تحويلات**، وده عكس السبب اللي عملناها عشانه بالظبط.

وكمان هتضيف ضغط على جهاز بيأذي فاهم أصلاً.

**الترتيب الصح:** ظبّط السيرفر الأول، وبعدين شغّل sGTM. الحاجات
الناقصة في السيرفر مكتوبة آخر الملف.

---

## اللي اتعمل خلاص

| | |
|---|---|
| حاوية GTM خلفية | **GTM-KGHSJ9R3** (`328628767`) ✅ |
| محتواها | GA4 client + مشغّل كل الأحداث + تاج توصيل لجوجل ✅ منشور |
| `sgtm.faahm.com` | ✅ سجل A → `77.237.245.254` (DNS only) |
| إعداد التشغيل | ✅ جاهز تحت |

> الساب-دومين من **نفس الدومين** عن قصد — ده اللي بيخلي الكوكيز
> first-party، وهي الفايدة الأساسية من sGTM.

## ✅ الكونتينر شغال

اتشغّل يوم ١٩ ديسمبر وردّ `200` على `/healthz`:

```
Your tagging server is running on the latest version.
***Listening on {"address":"::","family":"IPv6","port":8080}***
```

بالأمر اللي تحت — بسقف نواتين وجيجا رام، عشان ما يزاحمش باقي المواقع.

## ✅ شغال من الآخر للآخر

`https://sgtm.faahm.com/healthz` بيرد `200` بشهادة Let's Encrypt
صالحة لـ ١٩ مارس ٢٠٢٧، وأحداث GA4 بقت تعدي عليه:

```
/g/collect (lp_view)    200
/g/collect (view_item)  200
/g/collect (page_view)  200
مفيش حاجة رايحة لجوجل مباشرة
```

## ⬜ اللي لسه فاضل

### تاج Meta Conversions API — اتعمل، ناقصه التوكن بس

القالب اتضاف، والتاج `Meta - Conversions API` اتعمل في الحاوية
الخلفية ومربوط بمشغّل بيمسك `page_view` و `view_item` و
`begin_checkout` و `purchase` بس — مش كل حدث، عشان ما نزحمش Meta
بأحداث مالهاش معنى عندها.

حقل **API Access Token** مكتوب فيه `PASTE_FB_CONVERSIONS_API_TOKEN_HERE`.
سايبه كده عن قصد: التوكن سر، ومينفعش يعدي في محادثة. القيمة الحقيقية
في `faahm.env` تحت اسم `FB_CONVERSIONS_API_TOKEN`.

**ولسه مش منشور.** لازم الأول يتحط التوكن.

### وبعده بس: شيل CAPI من الكود

`/api/track/event` و `lib/client-tracking.ts`. **آخر خطوة خالص** —
قبل ما تاج Meta يشتغل في sGTM، شيلها معناه إنك تفضل من غير تتبع خلفي
لـ Meta خالص.

> Meta Pixel و TikTok في الحاوية الأمامية لسه بيطلّقوا من المتصفح
> مباشرة. دي مش مشكلة، بس يعني sGTM دلوقتي بيخدم GA4 بس.

## القديم (اتعمل خلاص) — محتاج كان root

حساب الـSSH المتاح (`office`) عنده docker بس من غير sudo، ومش بيقدر
يكتب في `/www/server/panel/vhost/nginx`. فالـvhost والشهادة لازم
يتعملوا من واجهة aaPanel أو من حساب root.

**في aaPanel:** موقع جديد `sgtm.faahm.com` ← Reverse Proxy على
`http://127.0.0.1:8080` ← SSL من Let's Encrypt. الـDNS متظبّط خلاص.

بعدها التأكيد:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://sgtm.faahm.com/healthz
```

### الأمر اللي اتشغّل بيه الكونتينر (للمرجع)

```bash
docker run -d --name sgtm --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  --cpus=2 --memory=1g \
  -e CONTAINER_CONFIG='aWQ9R1RNLUtHSFNKOVIzJmVudj0yJmF1dGg9UHdXLXRJTDJOejdjNTljeUJNZnhxdw==' \
  gcr.io/cloud-tagging-10302018/gtm-cloud-image:stable
```

`--cpus=2` مقصودة: من غير سقف، الكونتينر ده هيزاحم باقي المواقع زي
ما `wp-qudurat` عمل.

اتأكد إنه قام:

```bash
docker logs --tail 30 sgtm
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/healthz
```

لازم يقول `200`.

### ٣. nginx + شهادة

في aaPanel: موقع جديد `sgtm.faahm.com` → Reverse Proxy على
`http://127.0.0.1:8080` → وبعدها SSL من Let's Encrypt.

### ٣. تاج Meta Conversions API

ده الوحيد اللي محتاج واجهة GTM: التاج بتاعه قالب من المعرض
(Templates → Search Gallery → "Conversions API Tag")، والقوالب
مبتتضافش من الـAPI. بعد ما يتضاف، محتاج `FB_CONVERSIONS_API_TOKEN`
من `faahm.env`.

### ٤. توجيه الحاوية الأمامية (أنا أعملها)

تاج GA4 في الحاوية الأمامية يتضافله `server_container_url` =
`https://sgtm.faahm.com`.

### ٥. شيل تتبع السيرفر من الكود (أنا أعملها)

`/api/track/event` و `lib/client-tracking.ts` — **آخر خطوة خالص**،
وبعد ما نتأكد إن sGTM بيستقبل ويبعت فعلاً. لو اتعملت بدري، هتفضل من
غير تتبع خلفي في الفترة اللي بينهم.

---

## السيرفر — الناقص قبل أي ده

### ١. كاش قاعدة البيانات مؤقت

وسّعناه من ١ لـ ٦ جيجا وده اللي نزّل الحِمل. **بس هيرجع ١ جيجا أول ما
الكونتينر يعمل restart.** للتثبيت:

```bash
mkdir -p /www/wwwroot/mysql-conf
cat > /www/wwwroot/mysql-conf/innodb.cnf <<'EOF'
[mysqld]
innodb_buffer_pool_size = 6G
EOF
```

وبعدها الكونتينر لازم يتعاد إنشاؤه بالملف ده متركّب على
`/etc/mysql/conf.d/innodb.cnf` — خطوة محتاجة تتعمل بحرص لأنها بتوقف
كل مواقع ووردبريس لدقيقة.

### ٢. أغلب الكونتينرات لسه من غير سقف معالج

حطينا سقوف على ٥ بس. الباقي (`temporal`, `moodle-aletqan`,
`wp-moalm`, `wp-buildingstation`, `wp-perfecttex`, وكل كونتينرات n8n)
لسه `cpus=0` — يعني أي واحد فيهم يقدر ياخد الجهاز كله.

### ٣. السيرفر طالب إعادة تشغيل

شغال من ٦٢ يوم، وعليه ١٠١ تحديث منهم أمني.
