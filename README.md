# SUDAN LIGHT

واجهة أولية عملية لتطبيق تواصل اجتماعي عربي مرتبطة بـ SUDAN DATABASE SDK المرفق.

## التشغيل
1. ثبّت Node.js 20 أو أحدث.
2. انسخ `.env.example` إلى `.env.local`.
3. املأ متغيرات الاتصال:
   - `VITE_SUDAN_DB_URL`
   - `VITE_SUDAN_DB_PROJECT_ID`
   - `VITE_SUDAN_DB_API_KEY`
4. نفّذ:
   ```bash
   npm install
   npm run dev
   ```
5. للبناء:
   ```bash
   npm run build
   ```

## مجموعات البيانات المستخدمة
- `posts`: المنشورات.
- `profiles`: الملفات الشخصية.

يستخدم التطبيق مسارات المصادقة والمحادثات والتخزين وRealtime المعرّفة في SDK المرفق.

## نقاط يجب اختبارها مع خادم SUDAN DATABASE
- شكل الاستجابة الفعلي من `auth.register` و`auth.login` و`auth.me`.
- شكل عناصر الاستجابة من `collection().list()` و`collection().add()`.
- قواعد الأمان على مجموعتي `posts` و`profiles` بحيث لا يستطيع المستخدم تعديل بيانات غيره.
- تنسيق نتيجة `storage.upload`، وهل ترجع `url` مباشرة أم `fileId` يحتاج إلى `getSignedUrl`.
- حقول المحادثات التي يعيدها `/chat/conversations`، ومخطط الرسائل.
- دعم الفرز `orderBy: createdAt:desc` وصيغة البحث في محرك قاعدة البيانات.

## الأمان
لا تضع Service Role Key أو أي مفتاح إداري في متغيرات `VITE_` أو في كود المتصفح. استخدم مفتاح المشروع العام فقط مع قواعد أمان صحيحة على الخادم. لا تضع مفاتيح سرية في Git.
