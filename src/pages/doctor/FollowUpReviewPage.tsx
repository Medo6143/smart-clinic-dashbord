import { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseFollowUpRepository } from "@/data/repositories/FirebaseFollowUpRepository";
import { analyzeFollowUp } from "@/ai/analyzeFollowUp";
import type { FollowUp } from "@/domain/entities/FollowUp";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

const followUpRepo = new FirebaseFollowUpRepository();

const ASSESSMENT_COLORS = {
  improved:  "bg-green-50 text-green-700 border-green-200",
  stable:    "bg-blue-50 text-blue-700 border-blue-200",
  worsening: "bg-amber-50 text-amber-700 border-amber-200",
  critical:  "bg-red-50 text-red-700 border-red-200",
};
const URGENCY_COLORS = {
  routine:   "bg-gray-100 text-gray-600",
  soon:      "bg-yellow-50 text-yellow-700",
  urgent:    "bg-orange-50 text-orange-700",
  emergency: "bg-red-600 text-white animate-pulse",
};

export default function FollowUpReviewPage() {
  const { user } = useAuth();
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [selected, setSelected] = useState<FollowUp | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [markingReviewed, setMarkingReviewed] = useState(false);
  const [showClosed, setShowClosed] = useState(false);

  // Real-time listener
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = followUpRepo.subscribeByDoctor(user.uid, (data) => {
      setFollowUps(data);
      setIsLoading(false);
      // Keep selected in sync
      setSelected((prev) => prev ? (data.find((f) => f.id === prev.id) ?? prev) : null);
    });
    return unsub;
  }, [user?.uid]);

  // Auto-analyze any "responded" follow-ups that don't have an AI report yet
  useEffect(() => {
    const pending = followUps.filter(
      (fu) => fu.status === "responded" && !fu.aiReport && analyzing !== fu.id
    );
    if (pending.length === 0) return;
    const fu = pending[0];
    setAnalyzing(fu.id);
    analyzeFollowUp(fu)
      .then((report) => followUpRepo.updateAIReport(fu.id, report))
      .catch((err) => console.error("Auto-analysis failed:", err))
      .finally(() => setAnalyzing(null));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUps]);

  // Cases that are fully improved (assessed as improved with score >= 80 AND reviewed)
  const isFullyResolved = (fu: FollowUp) =>
    fu.doctorReviewed &&
    fu.aiReport?.overallAssessment === "improved" &&
    (fu.aiReport?.improvementScore ?? 0) >= 80;

  const activeFollowUps = followUps.filter((fu) => !isFullyResolved(fu));
  const closedFollowUps = followUps.filter((fu) => isFullyResolved(fu));
  const displayList = showClosed ? closedFollowUps : activeFollowUps;

  const handleAnalyze = async (fu: FollowUp) => {
    if (!fu.patientResponse) return;
    setAnalyzing(fu.id);
    try {
      const report = await analyzeFollowUp(fu);
      await followUpRepo.updateAIReport(fu.id, report);
      const updated = await followUpRepo.getById(fu.id);
      if (updated) {
        setFollowUps((prev) => prev.map((f) => (f.id === fu.id ? updated : f)));
        setSelected(updated);
      }
    } catch (err) {
      console.error("AI analysis failed:", err);
    } finally {
      setAnalyzing(null);
    }
  };

  const handleMarkReviewed = async () => {
    if (!selected) return;
    setMarkingReviewed(true);
    try {
      await followUpRepo.markDoctorReviewed(selected.id, doctorNotes || undefined);
      const updated = await followUpRepo.getById(selected.id);
      if (updated) {
        setFollowUps((prev) => prev.map((f) => (f.id === selected.id ? updated : f)));
        setSelected(updated);
      }
    } finally {
      setMarkingReviewed(false);
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center h-96">
      <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-black text-on-surface">متابعة المرضى</h1>
          <p className="text-sm text-on-surface-variant mt-1">تقارير المتابعة المُحللة بالذكاء الاصطناعي</p>
        </div>
        <div className="flex items-center bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => { setShowClosed(false); setSelected(null); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${!showClosed ? "bg-white shadow text-primary" : "text-gray-500 hover:text-gray-700"}`}
          >
            نشطة ({activeFollowUps.length})
          </button>
          <button
            onClick={() => { setShowClosed(true); setSelected(null); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${showClosed ? "bg-white shadow text-green-600" : "text-gray-500 hover:text-gray-700"}`}
          >
            تعافوا ✓ ({closedFollowUps.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px,1fr] gap-6">
        {/* List */}
        <div className="space-y-2">
          {displayList.length === 0 && (
            <div className="text-center py-16 text-on-surface/30 text-sm font-medium">
              {showClosed ? "لا توجد حالات متعافية بعد" : "لا توجد متابعات نشطة"}
            </div>
          )}
          {displayList.map((fu) => (
            <button
              key={fu.id}
              onClick={() => { setSelected(fu); setDoctorNotes(fu.doctorNotes ?? ""); }}
              className={cn(
                "w-full text-right p-4 rounded-xl border transition-all",
                selected?.id === fu.id
                  ? "bg-primary/5 border-primary/30"
                  : "bg-white border-gray-100 hover:border-gray-200"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  fu.status === "analyzed" || fu.status === "reviewed" ? "bg-green-50 text-green-700" :
                  fu.status === "responded" ? "bg-amber-50 text-amber-700" :
                  "bg-gray-100 text-gray-500"
                }`}>
                  {analyzing === fu.id ? (
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 border border-purple-400 border-t-transparent rounded-full animate-spin inline-block" />
                      يُحلَّل الآن...
                    </span>
                  ) : fu.status === "pending" ? "في الانتظار" :
                   fu.status === "responded" ? "بانتظار التحليل" :
                   fu.status === "analyzed" ? "تحليل جاهز ✓" :
                   fu.status === "reviewed" ? "تمت المراجعة" : fu.status}
                </span>
                {fu.aiReport?.urgencyLevel && fu.aiReport.urgencyLevel !== "routine" && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${URGENCY_COLORS[fu.aiReport.urgencyLevel]}`}>
                    {fu.aiReport.urgencyLevel === "urgent" ? "عاجل" :
                     fu.aiReport.urgencyLevel === "emergency" ? "طارئ" : "قريب"}
                  </span>
                )}
              </div>
              <p className="font-bold text-sm text-on-surface">{fu.patientName}</p>
              <p className="text-xs text-on-surface-variant">{fu.specialty} · {fu.patientAge} سنة</p>
              <p className="text-[10px] text-on-surface/30 mt-1">
                {(fu.sentAt instanceof Date ? fu.sentAt : new Date(fu.sentAt)).toLocaleDateString("ar-EG")}
              </p>
            </button>
          ))}
        </div>

        {/* Detail */}
        <div>
          {!selected ? (
            <div className="flex items-center justify-center h-full min-h-[300px] bg-white rounded-2xl border border-dashed border-gray-200">
              <p className="text-sm text-on-surface/30">اختر متابعة من القائمة</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Patient response */}
              {selected.patientResponse ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-5">
                  <h3 className="font-black text-sm text-on-surface mb-4">إجابة المريض</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-surface-container-low rounded-xl">
                      <p className="text-3xl font-black text-primary">{selected.patientResponse.improvementPercent}%</p>
                      <p className="text-xs text-on-surface/50 mt-1">نسبة التحسن</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs text-on-surface/50">التزام بالدواء</p>
                      <p className="font-bold text-sm">
                        {selected.patientResponse.medicationAdherence === "full" ? "✅ كامل" :
                         selected.patientResponse.medicationAdherence === "partial" ? "⚠️ جزئي" :
                         selected.patientResponse.medicationAdherence === "stopped" ? "❌ توقف" : "—"}
                      </p>
                      {selected.patientResponse.sideEffects?.length > 0 && (
                        <>
                          <p className="text-xs text-on-surface/50">أعراض جانبية</p>
                          <p className="text-sm font-medium text-amber-700">{selected.patientResponse.sideEffects.join("، ")}</p>
                        </>
                      )}
                      {selected.patientResponse.newSymptoms?.length > 0 && (
                        <>
                          <p className="text-xs text-on-surface/50">أعراض جديدة</p>
                          <p className="text-sm font-medium text-red-700">{selected.patientResponse.newSymptoms.join("، ")}</p>
                        </>
                      )}
                    </div>
                  </div>
                  {selected.patientResponse.freeText && (
                    <div className="mt-4 p-3 bg-surface-container-low rounded-xl">
                      <p className="text-xs text-on-surface/50 mb-1">ملاحظات المريض</p>
                      <p className="text-sm text-on-surface">{selected.patientResponse.freeText}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5 text-center">
                  <p className="text-sm font-bold text-amber-700">في انتظار رد المريض</p>
                </div>
              )}

              {/* AI Report */}
              {selected.aiReport ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
                  <h3 className="font-black text-sm text-on-surface">تقرير الذكاء الاصطناعي</h3>

                  <div className={`p-3 rounded-xl border font-bold text-sm ${ASSESSMENT_COLORS[selected.aiReport.overallAssessment]}`}>
                    التقييم الشامل: {
                      selected.aiReport.overallAssessment === "improved" ? "تحسن ✓" :
                      selected.aiReport.overallAssessment === "stable" ? "مستقر" :
                      selected.aiReport.overallAssessment === "worsening" ? "تراجع ⚠️" : "حرج 🚨"
                    }
                    <span className="font-normal ml-2">({selected.aiReport.improvementScore}%)</span>
                  </div>

                  {selected.aiReport.redFlagsDetected?.length > 0 && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                      <p className="text-xs font-black text-red-700 mb-2">⚠️ تحذيرات تستدعي الانتباه</p>
                      <ul className="space-y-1">
                        {selected.aiReport.redFlagsDetected.map((f, i) => (
                          <li key={i} className="text-xs text-red-600">• {f}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selected.aiReport.recommendations?.length > 0 && (
                    <div>
                      <p className="text-xs font-black text-on-surface/50 mb-2">التوصيات الطبية</p>
                      <ul className="space-y-1.5">
                        {selected.aiReport.recommendations.map((r, i) => (
                          <li key={i} className="text-sm text-on-surface flex gap-2">
                            <span className="text-primary shrink-0">→</span> {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selected.aiReport.treatmentPlanAr && selected.aiReport.treatmentPlanAr.length > 0 && (
                    <div className="p-4 bg-green-50 rounded-xl border border-green-200">
                      <p className="text-xs font-black text-green-700 mb-3 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-base">medical_services</span>
                        خطة العلاج المقترحة
                      </p>
                      <ol className="space-y-2">
                        {selected.aiReport.treatmentPlanAr.map((step, i) => (
                          <li key={i} className="flex gap-2.5 text-sm text-green-900">
                            <span className="w-5 h-5 rounded-full bg-green-200 text-green-800 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                    <p className="text-xs font-black text-blue-700 mb-1">ملخص بالعربية</p>
                    <p className="text-xs text-blue-600 leading-relaxed">{selected.aiReport.summaryAr}</p>
                  </div>

                  <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${URGENCY_COLORS[selected.aiReport.urgencyLevel]}`}>
                    الأولوية: {
                      selected.aiReport.urgencyLevel === "routine" ? "روتيني" :
                      selected.aiReport.urgencyLevel === "soon" ? "قريباً" :
                      selected.aiReport.urgencyLevel === "urgent" ? "عاجل" : "طارئ"
                    }
                  </div>
                </div>
              ) : selected.patientResponse && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 text-center">
                  <p className="text-sm text-on-surface/50 mb-4">لم يتم تحليل هذه المتابعة بعد</p>
                  <button
                    onClick={() => handleAnalyze(selected)}
                    disabled={!!analyzing}
                    className="px-6 py-3 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2 mx-auto"
                  >
                    {analyzing === selected.id ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        جاري التحليل...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-lg">psychology</span>
                        تحليل بالذكاء الاصطناعي
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Doctor review */}
              {selected.aiReport && !selected.doctorReviewed && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
                  <h3 className="font-black text-sm text-on-surface">ملاحظاتك الطبية</h3>
                  <textarea
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    rows={3}
                    placeholder="اكتب ملاحظاتك أو قرارك الطبي..."
                    className="w-full px-4 py-3 bg-surface-container-low rounded-xl border border-outline-variant/20 text-sm focus:ring-2 focus:ring-primary/20 outline-none resize-none"
                  />
                  <button
                    onClick={handleMarkReviewed}
                    disabled={markingReviewed}
                    className="w-full py-3 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700 transition-all disabled:opacity-50"
                  >
                    {markingReviewed ? "جاري الحفظ..." : "✓ تأكيد المراجعة وإغلاق الملف"}
                  </button>
                </div>
              )}

              {selected.doctorReviewed && (
                <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                  <p className="text-sm font-bold text-green-700">✓ تمت مراجعة هذا الملف</p>
                  {selected.doctorNotes && (
                    <p className="text-xs text-green-600 mt-1">{selected.doctorNotes}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
