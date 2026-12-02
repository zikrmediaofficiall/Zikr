import Link from "next/link";
import { Card } from "@/components/ui/card";

const RIGHTS_POINTS = [
  "المشاهد المرئية من إنتاج المنصة أو من أصول مجانية مرخّصة للاستخدام التجاري، ولا نستخدم مقاطع أو موسيقى من مصادر غير مرخّصة.",
  "التعليق الصوتي من تسجيلنا، والنص الديني يُقرأ من مصدر منشور على المنصة بعد مراجعته قبل الإنتاج.",
  "لا يظهر في الفيديوهات الأنبياء ولا الصحابة ولا الملائكة بأي صورة بشرية؛ يظهرون كأضواء أو رموز فقط.",
];

/**
 * Rights and AI disclosure shown under every public video.
 *
 * The statements here are deliberately narrow: they describe how ZIKR produces
 * its videos (own assets, own narration, source-locked religious text) and what
 * AI may touch, without claiming anything about a specific episode that the
 * platform cannot verify.
 */
export function VideoRightsDisclosure() {
  return (
    <Card className="p-6 space-y-4 bg-black/30 border-brand-gold/30" dir="rtl">
      <h2 className="text-lg font-bold text-brand-gold">الحقوق والإفصاح</h2>
      <ul className="space-y-2 text-sm leading-7 text-brand-cream/80">
        {RIGHTS_POINTS.map((point) => (
          <li key={point} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-1 text-brand-gold">◆</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-7 text-brand-cream/70">
        قد تُستخدم أدوات الذكاء الاصطناعي في توليد المشاهد المرئية والتعليق الصوتي. النص الديني مقفل من
        مصدر منشور، ولا يُنشئ الذكاء الاصطناعي آية ولا حديثًا ولا ينسب قولًا إلى عالم أو كتاب بغير أصله.
      </p>
      <p className="text-sm leading-7 text-brand-cream/60">
        التفاصيل في{" "}
        <Link href="/editorial-policy" className="text-brand-gold underline decoration-brand-gold/40 underline-offset-4 hover:decoration-brand-gold">
          سياسة التحرير وحقوق المحتوى
        </Link>
        .
      </p>
    </Card>
  );
}
