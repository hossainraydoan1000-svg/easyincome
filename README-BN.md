# EasyIncome — শুরু করার নির্দেশনা

এই প্যাকেজে Website/PWA-ধাঁচের frontend, Android Capacitor wrapper এবং Supabase database schema আছে।

## গুরুত্বপূর্ণ
- এটি একটি প্রাথমিক কার্যকর MVP scaffold; লাইভে টাকা নেওয়ার আগে আইন, পেমেন্ট পার্টনার, নিরাপত্তা ও হিসাবরক্ষণ যাচাই করুন।
- Supabase-এর `service_role` key কখনো `.env` বা browser/app code-এ দেবেন না।
- Referral bonus স্বয়ংক্রিয়ভাবে টাকা হিসেবে দেওয়া হচ্ছে না; যোগ্যতার নিয়ম/প্রমাণ যাচাই করে আলাদা নিরাপদ admin workflow যোগ করতে হবে।
- Admin অনুমোদনের আগে কোনো Deposit balance-এ যোগ হয় না। Withdraw approval-এর সময় balance কাটা হয়।

## ১) Supabase তৈরি
1. Supabase-এ নতুন project খুলুন।
2. SQL Editor-এ `supabase/schema.sql` ফাইলের সম্পূর্ণ SQL paste করে Run করুন।
3. Authentication > Providers > Email চালু রাখুন।
4. Authentication > Sign In / Providers (বা Auth settings) থেকে **Confirm email / Email confirmations OFF** করুন, যাতে Gmail confirmation ছাড়াই account তৈরি হয়।
5. এই সংস্করণে OTP নেই; Login/Registration ইমেইল ও পাসওয়ার্ড দিয়ে হবে।
6. Project Settings > API থেকে Project URL এবং `anon`/publishable key নিন।
7. নিজের account দিয়ে app-এ Register করুন। Authentication > Users থেকে user UUID কপি করুন।
8. SQL Editor-এ চালান:
   `update public.profiles set is_admin=true where id='আপনার-UUID';`
7. Admin account দিয়ে আবার Login করুন।

## ২) লোকালি চালানো
Node.js 20 বা তার পরের LTS ইনস্টল থাকা কম্পিউটারে:
1. এই ফোল্ডারের `.env.example` কপি করে `.env` নাম দিন।
2. `.env`-এ Supabase URL ও anon key বসান।
3. Terminal-এ:
   `npm install`
   `npm run dev`
4. দেখানো local URL খুলুন।

## ৩) Netlify-তে Website প্রকাশ
1. GitHub-এ এই project upload করুন।
2. Netlify-তে repository import করুন।
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Netlify Site settings > Environment variables-এ `VITE_SUPABASE_URL` ও `VITE_SUPABASE_ANON_KEY` যোগ করুন।
6. Deploy করুন।

## ৪) Android APK
Android APK build করতে কম্পিউটারে Android Studio, Android SDK এবং JDK 17 প্রয়োজন।
1. `npm install`
2. `npx cap add android`
3. `npm run android:sync`
4. `npm run android:open`
5. Android Studio-তে Build > Build Bundle(s) / APK(s) > Build APK(s)।

APK তৈরি হলে `android/app/build/outputs/apk/debug/app-debug.apk` পাওয়া যাবে। Release APK বিতরণের আগে নিজের signing key দিয়ে signed release build তৈরি করুন।

## ৫) Website-এর উপরের Download লিংক
Build করা APK-কে Netlify publish directory-র root-এ `app-release.apk` নামে রাখলে উপরের Download App লিংক কাজ করবে। প্রতিবার নতুন APK দিলে একই ফাইল replace করে redeploy করুন।

## বর্তমান MVP-তে আছে
- Email/password registration ও login
- Profile ও balance display
- Deposit/withdraw request
- Admin approve/reject
- Payment number setting
- Project list ও admin project add
- Referral code display
- Website top download link

## এখনো যোগ/পরীক্ষা প্রয়োজন
- মোবাইল নম্বর ও password দিয়ে login (এই সংস্করণে Email ও password login)
- Forgot password UI
- Referral bonus eligibility + ledger workflow
- Bonus-to-main transfer approval workflow
- Project purchase/join ledger
- User search/ban/account moderation
- File upload UI for project images (বর্তমানে image URL)
- Support/ticket system
- Audit log, rate limits, anti-fraud checks
- Production-grade admin management and full security review
