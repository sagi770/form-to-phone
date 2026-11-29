# Prompt להרצה ב-Claude Code במחשב

להדביק את כל מה שמתחת לקו כהודעה ראשונה בסשן חדש של Claude Code במחשב (עם `gh` מחובר לחשבון GitHub).

---

אני {שם המשתמש}. בסשן ענן קודם נבנה {מה נבנה, במשפט: איזה טופס, של מי, ומה יוצא ממנו}. בענן לא היו הרשאות ליצור repo, ולכן הכול יושב כרגע בתיקייה אחת בתוך repo אחר. אני רוצה שתעביר אותה ל-repo משלה, תריץ ותוודא שהכול עובד, ותפרוס ל-Vercel דרך ה-CLI.

## איפה זה נמצא

- repo: `{owner}/{repo}`
- ענף: `{branch}` (לא מוזג ל-`main`, ואין צורך למזג)
- תיקייה: `{folder}/` — פרויקט עצמאי: `package.json`, README, CI, `vercel.json`, בדיקות, וה-skill ב-`.claude/skills/form-to-phone/`.
- commit אחרון: `{sha}`

מה נבדק בענן על הענף הזה: {typecheck; מספר בדיקות היחידה; build; בדיקות הדפדפן, עם המספרים שנראו בפועל}.

## כללי עבודה

- עבוד שלב אחרי שלב, והראה לי את הפלט של כל בדיקה. אם משהו נכשל, עצור והסבר; אל תעקוף בדיקה.
- עצור ושאל אותי לפני: שם ה-repo החדש אם אתה רוצה משהו אחר מ-`{new-repo}`, פריסה ל-production (כתובת פתוחה), הפיכת repo לציבורי, מחיקת הענף הישן, כל דבר בתשלום ב-Vercel, וכל מחיקה של קבצים.
- האפליקציה נושאת את השם ואת הטופס של {הארגון}. שום דבר לא הופך לציבורי בלי שאישרתי.
- אם פקודה של `vercel` או `gh` נדחית, קרא `vercel help <command>` או `gh help <command>` במקום לנחש.

## שלב 1: בדיקת הסביבה

```bash
gh auth status
node -v            # צריך 22 ומעלה
vercel --version   # אם חסר: npm i -g vercel@latest
vercel whoami      # אם לא מחובר: אני אריץ vercel login בעצמי
```

## שלב 2: repo חדש עם ההיסטוריה של התיקייה

```bash
git fetch origin {branch}
git checkout {branch}
git subtree split --prefix={folder} -b {folder}-only
gh repo create {owner}/{new-repo} --private --description "{תיאור}"
git push https://github.com/{owner}/{new-repo}.git {folder}-only:main
```

אחר כך שכפל את `{owner}/{new-repo}` לתיקייה משלו, ועבוד רק שם. אם `git push` מבקש שם משתמש וסיסמה, הרץ קודם `gh auth setup-git`.

## שלב 3: הרצה ובדיקה מקומית

```bash
npm ci
npm run typecheck
npm test                          # מצופה: {N} עוברות
npm run build
npx playwright install chromium   # פעם אחת
npm run test:e2e                  # מצופה: {N} עוברות
npm run dev                       # http://localhost:5175
```

קרא את `CLAUDE.md` ואת `README.md` שבשורש לפני שאתה נוגע בקוד.

## שלב 4: פריסה ל-Vercel דרך ה-CLI

אתר סטטי (Vite). `vercel.json` מגדיר build, תיקיית פלט ו-rewrite של כל כתובת ל-`index.html`; אין משתני סביבה ואין פונקציות; כל הדפים `noindex`.

```bash
vercel link          # אותו team של שאר הפרויקטים שלי; פרויקט חדש בשם {new-repo}
vercel deploy        # preview; להראות לי את הכתובת
```

לפני production שאל אותי (הכתובת פתוחה לכל מי שיש לו את הקישור). אם אישרתי:

```bash
vercel deploy --prod
vercel git connect   # אופציונלי: פריסה אוטומטית בכל push
```

בדוק על הכתובת הפרוסה: `/{form-id}` נפתח ישירות; ממלאים שני שלבים, מרעננים וממשיכים; מפיקים את הקובץ; ובקונסול של הדפדפן אין שגיאות Content-Security-Policy.

## שלב 5: ניקוי ב-repo הישן

רק אחרי שה-repo החדש עבר את הבדיקות ונפרס, ורק אחרי שאישרתי: מחיקת הענף `{branch}` (מרוחק ומקומי) והענף הזמני `{folder}-only`.

## שלב 6: מה נשאר

1. {מה שרק המשתמש יכול להחליט או לברר מול הארגון}
2. {מה שנשאר לבנות או לבדוק על טלפון אמיתי}
