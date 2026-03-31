"use client";
import { useState, useRef } from "react";

const steps = [
  { id: 1, label: "서류 선택" },
  { id: 2, label: "학점 입력" },
  { id: 3, label: "목표 설정" },
  { id: 4, label: "플랜 확인" },
];

const docTypes = [
  { id: "transcript", icon: "📄", title: "성적증명서", desc: "성적증명서 파일 등록, 직접 입력" },
  { id: "cert", icon: "🏅", title: "자격증", desc: "보유 자격증 입력" },
  { id: "doksak", icon: "📝", title: "독학사", desc: "독학학위제 시험 합격 내역 입력" },
  { id: "none", icon: "✏️", title: "아직 아무것도 없음", desc: "직접 입력하여 시작하기" },
];

type CreditRow = { subject: string; credits: string; category: string };
type PlanItem = { type: string; name: string; credits: number; tag: string; isHunet?: boolean; hasCertificate?: boolean };
type Semester = { semester: string; items: PlanItem[]; total: number; note: string };
type Diagnosis = {
  totalCurrent: number;
  totalRequired: number;
  majorCurrent: number;
  majorRequired: number;
  generalEdCurrent: number;
  generalEdRequired: number;
  isEligible: boolean;
  summary: string;
};
type PlanResult = {
  diagnosis: Diagnosis;
  plan: Semester[];
  expectedGraduation: string;
  advice: string;
};

export default function App() {
  const [step, setStep] = useState(1);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [degree, setDegree] = useState("학사");
  const [major, setMajor] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMessage, setOcrMessage] = useState("");
  const [result, setResult] = useState<PlanResult | null>(null);
  const [error, setError] = useState("");
  const [credits, setCredits] = useState<CreditRow[]>([
    { subject: "", credits: "", category: "전공필수" },
  ]);
  const [certs, setCerts] = useState<string[]>([""]);
  const [doksakItems, setDoksakItems] = useState<string[]>([""]);
  const [showHistory, setShowHistory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleDoc = (id: string) => {
    if (id === "none") {
      setSelectedDocs(["none"]);
      return;
    }
    setSelectedDocs((prev) => {
      const without = prev.filter((d) => d !== "none");
      return without.includes(id) ? without.filter((d) => d !== id) : [...without, id];
    });
  };

  const addCreditRow = () =>
    setCredits((prev) => [...prev, { subject: "", credits: "", category: "전공필수" }]);

  const updateCredit = (i: number, field: keyof CreditRow, value: string) => {
    setCredits((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  };

  const removeCredit = (i: number) => setCredits((prev) => prev.filter((_, idx) => idx !== i));

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setOcrMessage("");
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/ocr", { method: "POST", body: formData });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      if (data.credits && data.credits.length > 0) {
        setCredits(data.credits.map((c: { subject: string; credits: number; category: string }) => ({
          subject: c.subject,
          credits: String(c.credits),
          category: c.category,
        })));
        setOcrMessage(`✅ ${data.message}`);
      } else {
        setOcrMessage("인식된 과목이 없어요. 직접 입력해주세요.");
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "이미지 인식 중 오류가 발생했어요.");
    } finally {
      setOcrLoading(false);
    }
  };

  const generatePlan = async () => {
    setLoading(true);
    setError("");
    setStep(4);
    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credits, certs, doksakItems, degree, major, targetDate }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류가 발생했어요.");
    } finally {
      setLoading(false);
    }
  };

  const tagColor = (tag: string) => {
    if (tag === "자격증") return { bg: "rgba(245,158,11,0.2)", color: "#fbbf24" };
    if (tag === "독학사") return { bg: "rgba(139,92,246,0.2)", color: "#a78bfa" };
    if (tag === "교양") return { bg: "rgba(16,185,129,0.2)", color: "#6ee7b7" };
    return { bg: "rgba(59,130,246,0.2)", color: "#93c5fd" };
  };

  const cardStyle = {
    width: "100%",
    maxWidth: 480,
    background: "rgba(255,255,255,0.04)",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 20,
    padding: "28px 24px",
    minHeight: 380,
  } as React.CSSProperties;

  const inputStyle = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 10,
    boxSizing: "border-box" as const,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.12)",
    color: "#fff",
    fontSize: 13,
    outline: "none",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0c29 0%, #1a1a4e 50%, #0f0c29 100%)",
      fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "24px 16px",
      color: "#fff",
    }}>
      {/* Header */}
      <div style={{ width: "100%", maxWidth: 480, marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ fontSize: 22 }}>🎓</span>
          <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.5px", color: "#c4b5fd" }}>AI 학점설계</span>
        </div>
        <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>학점은행제 맞춤 학습 플랜 자동 설계</p>
      </div>

      {/* Step Indicator */}
      <div style={{ width: "100%", maxWidth: 480, marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", position: "relative" }}>
          <div style={{ position: "absolute", top: 14, left: "5%", right: "5%", height: 2, background: "rgba(255,255,255,0.08)", zIndex: 0 }} />
          <div style={{
            position: "absolute", top: 14, left: "5%", height: 2,
            width: `${Math.min(((step - 1) / 3) * 90, 90)}%`,
            background: "linear-gradient(90deg, #7c3aed, #a78bfa)",
            transition: "width 0.4s ease", zIndex: 1,
          }} />
          {steps.map((s) => (
            <div key={s.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", zIndex: 2, flex: 1 }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                background: step >= s.id ? "linear-gradient(135deg, #7c3aed, #a78bfa)" : "rgba(255,255,255,0.08)",
                border: step === s.id ? "2px solid #c4b5fd" : "2px solid transparent",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 700,
                color: step >= s.id ? "#fff" : "#64748b",
                transition: "all 0.3s",
                boxShadow: step === s.id ? "0 0 12px rgba(167,139,250,0.6)" : "none",
              }}>
                {step > s.id ? "✓" : s.id}
              </div>
              <span style={{ fontSize: 9, color: step >= s.id ? "#c4b5fd" : "#475569", marginTop: 4, whiteSpace: "nowrap" }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Card */}
      <div style={cardStyle}>

        {/* STEP 1 */}
        {step === 1 && (
          <div>
            <p style={{ fontSize: 12, color: "#a78bfa", fontWeight: 600, marginBottom: 6, letterSpacing: 1 }}>STEP 1</p>
            <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 700 }}>어떤 서류를 갖고 계세요?</h2>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "#94a3b8" }}>복수 선택 가능 · 없으면 직접 입력해요</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {docTypes.map((doc) => {
                const selected = selectedDocs.includes(doc.id);
                return (
                  <div key={doc.id} onClick={() => toggleDoc(doc.id)} style={{
                    padding: "14px 16px", borderRadius: 12,
                    border: `1.5px solid ${selected ? "#7c3aed" : "rgba(255,255,255,0.08)"}`,
                    background: selected ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.03)",
                    cursor: "pointer", display: "flex", alignItems: "center", gap: 14,
                    transition: "all 0.2s",
                    boxShadow: selected ? "0 0 16px rgba(124,58,237,0.3)" : "none",
                  }}>
                    <span style={{ fontSize: 24 }}>{doc.icon}</span>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>{doc.title}</div>
                      <div style={{ fontSize: 12, color: "#94a3b8" }}>{doc.desc}</div>
                    </div>
                    {selected && <span style={{ marginLeft: "auto", fontSize: 16 }}>✓</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div>
            <p style={{ fontSize: 12, color: "#a78bfa", fontWeight: 600, marginBottom: 6, letterSpacing: 1 }}>STEP 2</p>
            <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700 }}>학점 정보를 입력해주세요</h2>
            <style>{`
              .credits-scroll::-webkit-scrollbar { width: 3px; }
              .credits-scroll::-webkit-scrollbar-track { background: transparent; }
              .credits-scroll::-webkit-scrollbar-thumb { background: rgba(167,139,250,0.35); border-radius: 10px; }
              .credits-scroll::-webkit-scrollbar-thumb:hover { background: rgba(167,139,250,0.65); }
              @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
            <div className="credits-scroll" style={{ display: "flex", flexDirection: "column", gap: 20, maxHeight: 420, overflowY: "auto", paddingRight: 4 }}>
              {(selectedDocs.includes("transcript") || selectedDocs.includes("none")) && (
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#c4b5fd", marginBottom: 10 }}>📄 보유 학점을 입력해주세요</p>
                  {selectedDocs.includes("transcript") && (
                    <div style={{ marginBottom: 12 }}>
                      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={handleOcrUpload} style={{ display: "none" }} />
                      <button onClick={() => fileInputRef.current?.click()} disabled={ocrLoading} style={{
                        width: "100%", padding: "12px", borderRadius: 10,
                        background: ocrLoading ? "rgba(124,58,237,0.2)" : "rgba(124,58,237,0.15)",
                        border: "1.5px dashed rgba(124,58,237,0.5)",
                        color: "#a78bfa", fontSize: 13, cursor: ocrLoading ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                      }}>
                        {ocrLoading ? (<><div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid rgba(167,139,250,0.3)", borderTop: "2px solid #a78bfa", animation: "spin 1s linear infinite" }} />AI가 이미지 읽는 중...</>) : <>📸 사진 업로드해서 자동 인식</>}
                      </button>
                      {ocrMessage && <p style={{ margin: "6px 0 0", fontSize: 12, color: ocrMessage.startsWith("✅") ? "#6ee7b7" : "#f87171" }}>{ocrMessage}</p>}
                      {error && <p style={{ margin: "6px 0 0", fontSize: 12, color: "#f87171" }}>{error}</p>}
                      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "10px 0" }}>
                        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
                        <span style={{ fontSize: 11, color: "#475569" }}>또는 직접 입력</span>
                        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {credits.map((row, i) => (
                      <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input placeholder="과목명" value={row.subject} onChange={(e) => updateCredit(i, "subject", e.target.value)} style={{ ...inputStyle, flex: 2 }} />
                        <input placeholder="학점" value={row.credits} onChange={(e) => updateCredit(i, "credits", e.target.value)} style={{ ...inputStyle, flex: "0 0 52px", textAlign: "center" }} type="number" />
                        <select value={row.category} onChange={(e) => updateCredit(i, "category", e.target.value)} style={{ ...inputStyle, flex: 1 }}>
                          <option value="전공필수">전공필수</option>
                          <option value="전공선택">전공선택</option>
                          <option value="교양">교양</option>
                          <option value="일반">일반</option>
                        </select>
                        <button onClick={() => removeCredit(i)} style={{ background: "rgba(239,68,68,0.15)", border: "none", color: "#f87171", borderRadius: 8, width: 28, height: 28, cursor: "pointer", fontSize: 14, flexShrink: 0 }}>✕</button>
                      </div>
                    ))}
                  </div>
                  <button onClick={addCreditRow} style={{ marginTop: 8, width: "100%", padding: "9px", borderRadius: 10, background: "rgba(124,58,237,0.15)", border: "1px dashed rgba(124,58,237,0.4)", color: "#a78bfa", fontSize: 13, cursor: "pointer" }}>+ 과목 추가</button>
                </div>
              )}
              {selectedDocs.includes("transcript") && selectedDocs.includes("cert") && (
                <div style={{ height: 1, background: "rgba(255,255,255,0.06)" }} />
              )}
              {selectedDocs.includes("cert") && (
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#c4b5fd", marginBottom: 10 }}>🏅 자격증을 입력해주세요</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {certs.map((cert, i) => (
                      <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input placeholder="자격증명" value={cert} onChange={(e) => setCerts((prev) => prev.map((c, idx) => idx === i ? e.target.value : c))} style={{ ...inputStyle, flex: 1 }} />
                        <button onClick={() => setCerts((prev) => prev.filter((_, idx) => idx !== i))} style={{ background: "rgba(239,68,68,0.15)", border: "none", color: "#f87171", borderRadius: 8, width: 28, height: 28, cursor: "pointer", fontSize: 14, flexShrink: 0 }}>✕</button>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => setCerts((prev) => [...prev, ""])} style={{ marginTop: 8, width: "100%", padding: "9px", borderRadius: 10, background: "rgba(124,58,237,0.15)", border: "1px dashed rgba(124,58,237,0.4)", color: "#a78bfa", fontSize: 13, cursor: "pointer" }}>+ 자격증 추가</button>
                </div>
              )}
              {(selectedDocs.includes("cert") || selectedDocs.includes("transcript")) && selectedDocs.includes("doksak") && (
                <div style={{ height: 1, background: "rgba(255,255,255,0.06)" }} />
              )}
              {selectedDocs.includes("doksak") && (
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#c4b5fd", marginBottom: 10 }}>📝 독학사 취득 내역을 입력해주세요</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {doksakItems.map((item, i) => (
                      <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input placeholder="독학사 과목명" value={item} onChange={(e) => setDoksakItems((prev) => prev.map((d, idx) => idx === i ? e.target.value : d))} style={{ ...inputStyle, flex: 1 }} />
                        <button onClick={() => setDoksakItems((prev) => prev.filter((_, idx) => idx !== i))} style={{ background: "rgba(239,68,68,0.15)", border: "none", color: "#f87171", borderRadius: 8, width: 28, height: 28, cursor: "pointer", fontSize: 14, flexShrink: 0 }}>✕</button>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => setDoksakItems((prev) => [...prev, ""])} style={{ marginTop: 8, width: "100%", padding: "9px", borderRadius: 10, background: "rgba(124,58,237,0.15)", border: "1px dashed rgba(124,58,237,0.4)", color: "#a78bfa", fontSize: 13, cursor: "pointer" }}>+ 독학사 추가</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div>
            <p style={{ fontSize: 12, color: "#a78bfa", fontWeight: 600, marginBottom: 6, letterSpacing: 1 }}>STEP 3</p>
            <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 700 }}>목표를 설정해요</h2>
            <p style={{ margin: "0 0 24px", fontSize: 13, color: "#94a3b8" }}>AI가 맞춤 플랜을 설계할 기준이에요</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 8 }}>희망 학위</label>
                <div style={{ display: "flex", gap: 8 }}>
                  {["학사", "전문학사(2년)", "전문학사(3년)"].map((d) => (
                    <div key={d} onClick={() => setDegree(d)} style={{
                      flex: 1, padding: "10px 4px", textAlign: "center", borderRadius: 10,
                      border: `1.5px solid ${degree === d ? "#7c3aed" : "rgba(255,255,255,0.08)"}`,
                      background: degree === d ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.03)",
                      cursor: "pointer", fontSize: 12,
                      color: degree === d ? "#c4b5fd" : "#94a3b8", transition: "all 0.2s",
                    }}>{d}</div>
                  ))}
                </div>
                <p style={{ fontSize: 11, color: "#64748b", marginTop: 8 }}>
                  {degree === "학사" ? "총 140학점 · 전공 60 이상 · 교양 30 이상" :
                   degree === "전문학사(2년)" ? "총 80학점 · 전공 45 이상 · 교양 15 이상" :
                   "총 120학점 · 전공 54 이상 · 교양 15 이상"}
                </p>
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 8 }}>전공</label>
                <input value={major} onChange={(e) => setMajor(e.target.value)} placeholder="예: 심리학, 사회복지학, 경영학..." style={inputStyle} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 8 }}>목표 완료 시기</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    {["26년 8월", "27년 2월", "27년 8월"].map((t) => (
                      <div key={t} onClick={() => setTargetDate(t)} style={{
                        flex: 1, padding: "10px 4px", textAlign: "center", borderRadius: 8,
                        border: `1.5px solid ${targetDate === t ? "#7c3aed" : "rgba(255,255,255,0.08)"}`,
                        background: targetDate === t ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.03)",
                        cursor: "pointer", fontSize: 12,
                        color: targetDate === t ? "#c4b5fd" : "#94a3b8", transition: "all 0.2s",
                      }}>{t}</div>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {["28년 2월", "28년 8월", "29년 2월"].map((t) => (
                      <div key={t} onClick={() => setTargetDate(t)} style={{
                        flex: 1, padding: "10px 4px", textAlign: "center", borderRadius: 8,
                        border: `1.5px solid ${targetDate === t ? "#7c3aed" : "rgba(255,255,255,0.08)"}`,
                        background: targetDate === t ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.03)",
                        cursor: "pointer", fontSize: 12,
                        color: targetDate === t ? "#c4b5fd" : "#94a3b8", transition: "all 0.2s",
                      }}>{t}</div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 - 로딩 중 */}
        {step === 4 && loading && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <p style={{ fontSize: 12, color: "#a78bfa", fontWeight: 600, marginBottom: 20, letterSpacing: 1 }}>STEP 4</p>
            <div style={{ width: 64, height: 64, borderRadius: "50%", border: "3px solid rgba(167,139,250,0.15)", borderTop: "3px solid #a78bfa", animation: "spin 1s linear infinite", margin: "0 auto 24px" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700 }}>AI가 플랜을 설계 중이에요</h2>
            <p style={{ color: "#64748b", fontSize: 13, lineHeight: 1.8 }}>학점 규정 검토 중...<br />최적 조합 계산 중...<br />학기별 일정 배치 중...</p>
          </div>
        )}

        {/* STEP 4 - 오류 */}
        {step === 4 && !loading && error && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700 }}>오류가 발생했어요</h2>
            <p style={{ color: "#f87171", fontSize: 13 }}>{error}</p>
          </div>
        )}

        {/* STEP 4 - 결과 */}
        {step === 4 && !loading && result && (
          <div>
            <p style={{ fontSize: 12, color: "#a78bfa", fontWeight: 600, marginBottom: 6, letterSpacing: 1 }}>STEP 4</p>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🎉</div>
              <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700 }}>플랜이 완성됐어요!</h2>
              <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>
                목표 완료: <strong style={{ color: "#c4b5fd" }}>{result.expectedGraduation}</strong>
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <button onClick={() => window.print()} style={{ flex: 1, padding: "12px", borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13, cursor: "pointer" }}>📥 플랜 저장</button>
              <a href="tel:1600-9500" style={{ flex: 1, textDecoration: "none" }}>
                <button style={{ width: "100%", padding: "12px", borderRadius: 10, background: "linear-gradient(135deg, #7c3aed, #a78bfa)", border: "none", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>📞 상담 연결</button>
              </a>
            </div>
            <div style={{ marginBottom: 16 }}>
              <button onClick={() => setShowHistory((v) => !v)} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#94a3b8", fontSize: 12, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>📋 입력한 내 이력 보기</span>
                <span>{showHistory ? "▲" : "▼"}</span>
              </button>
              {showHistory && (
                <div style={{ marginTop: 8, padding: "12px 14px", background: "rgba(255,255,255,0.03)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.06)" }}>
                  {credits.filter(c => c.subject).length === 0 && certs.filter(c => c).length === 0 && doksakItems.filter(d => d).length === 0 ? (
                    <p style={{ margin: 0, fontSize: 12, color: "#475569", textAlign: "center" }}>입력 이력 없음</p>
                  ) : (
                    <>
                      {credits.filter(c => c.subject).length > 0 && (
                        <div style={{ marginBottom: 10 }}>
                          <p style={{ fontSize: 11, color: "#a78bfa", fontWeight: 600, marginBottom: 6 }}>📄 성적증명서</p>
                          {credits.filter(c => c.subject).map((c, i) => (
                            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                              <span style={{ color: "#e2e8f0" }}>{c.subject}</span>
                              <span style={{ color: "#64748b" }}>{c.credits}학점 · {c.category}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {certs.filter(c => c).length > 0 && (
                        <div style={{ marginBottom: 10 }}>
                          <p style={{ fontSize: 11, color: "#fbbf24", fontWeight: 600, marginBottom: 6 }}>🏅 자격증</p>
                          {certs.filter(c => c).map((c, i) => (
                            <div key={i} style={{ fontSize: 12, color: "#e2e8f0", marginBottom: 4 }}>{c}</div>
                          ))}
                        </div>
                      )}
                      {doksakItems.filter(d => d).length > 0 && (
                        <div>
                          <p style={{ fontSize: 11, color: "#6ee7b7", fontWeight: 600, marginBottom: 6 }}>📝 독학사</p>
                          {doksakItems.filter(d => d).map((d, i) => (
                            <div key={i} style={{ fontSize: 12, color: "#e2e8f0", marginBottom: 4 }}>{d}</div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
            <div style={{ marginBottom: 8 }}>
              {[
                { label: "전공", current: result.diagnosis.majorCurrent, required: result.diagnosis.majorRequired, color: "#3b82f6" },
                { label: "교양", current: result.diagnosis.generalEdCurrent, required: result.diagnosis.generalEdRequired, color: "#10b981" },
                { label: "총 학점", current: result.diagnosis.totalCurrent, required: result.diagnosis.totalRequired, color: "#a78bfa" },
              ].map((g, i) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }}>
                    <span style={{ color: "#94a3b8" }}>{g.label}</span>
                    <span style={{ color: g.current >= g.required ? "#10b981" : "#f59e0b" }}>
                      {g.current} / {g.required}학점{g.current >= g.required ? " ✓" : ` (${g.required - g.current}학점 부족)`}
                    </span>
                  </div>
                  <div style={{ height: 5, borderRadius: 4, background: "rgba(255,255,255,0.08)" }}>
                    <div style={{ height: "100%", borderRadius: 4, width: `${Math.min((g.current / g.required) * 100, 100)}%`, background: g.current >= g.required ? "#10b981" : g.color, transition: "width 0.8s ease" }} />
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginBottom: 16, padding: "12px 14px", background: "rgba(124,58,237,0.1)", borderRadius: 10, border: "1px solid rgba(124,58,237,0.2)" }}>
              <p style={{ margin: 0, fontSize: 12, color: "#c4b5fd", lineHeight: 1.6 }}>💡 {result.advice}</p>
            </div>
            <div style={{ marginBottom: 6, fontSize: 11, color: "#a78bfa" }}>
              🟣 휴넷평생교육원 개설 과목 · 수강신청 바로 가능
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {result.plan.map((sem, i) => (
                <div key={i} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "12px 14px", border: sem.note ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{sem.semester}</span>
                    <span style={{ fontSize: 11, color: "#a78bfa" }}>{sem.total}학점</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {sem.items.map((item, j) => {
                      const tc = tagColor(item.tag);
                      return (
                        <div key={j} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, flexWrap: "wrap" }}>
                          <span style={{ padding: "2px 7px", borderRadius: 4, fontSize: 10, background: tc.bg, color: tc.color, whiteSpace: "nowrap" }}>{item.tag}</span>
                          {item.isHunet && <span style={{ fontSize: 13 }}>🟣</span>}
                          <span style={{ color: "#e2e8f0" }}>{item.name}</span>
                          {item.hasCertificate && (
                            <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 4, background: "rgba(167,139,250,0.15)", color: "#c4b5fd", border: "1px solid rgba(167,139,250,0.3)", whiteSpace: "nowrap" }}>민간자격증 발급 가능</span>
                          )}
                          <span style={{ marginLeft: "auto", color: "#64748b", fontSize: 11 }}>{item.credits}학점</span>
                        </div>
                      );
                    })}
                  </div>
                  {sem.note && <div style={{ marginTop: 8, fontSize: 11, color: "#6ee7b7" }}>🎓 {sem.note}</div>}
                </div>
              ))}
            </div>

            {/* 휴넷 수강신청 배너 - Step 4 결과 안에만 표시 */}
            <a href="https://edubank.hunet.co.kr/course/active/apply/list.do" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "block", marginTop: 16 }}>
              <div style={{ background: "linear-gradient(135deg, #7c3aed, #a78bfa)", borderRadius: 14, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)", marginBottom: 2 }}>휴넷 개설 과목</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>📚 지금 바로 수강신청 →</div>
                </div>
                <div style={{ fontSize: 28 }}>🎓</div>
              </div>
            </a>

            {/* 면책 문구 */}
            <div style={{ marginTop: 12, background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.2)", borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#fbbf24", marginBottom: 4 }}>⚠️ 플랜 검증 안내</div>
              <p style={{ margin: 0, fontSize: 12, color: "#d1d5db", lineHeight: 1.6 }}>
                이 플랜은 <strong>참고용</strong>입니다. 최종 확인은 <strong style={{ color: "#fbbf24" }}>휴넷평생교육원 학습 설계 상담(무료)</strong>을 권장합니다.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div style={{ width: "100%", maxWidth: 480, marginTop: 16, display: "flex", gap: 10 }}>
        {step > 1 && step < 4 && (
          <button onClick={() => setStep((s) => s === 3 && selectedDocs.includes("none") ? 1 : Math.max(s - 1, 1))} style={{ padding: "14px 20px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 14, cursor: "pointer" }}>← 이전</button>
        )}
        {step < 3 && (
          <button onClick={() => setStep((s) => s === 1 && selectedDocs.includes("none") ? 3 : Math.min(s + 1, 5))} disabled={step === 1 && selectedDocs.length === 0} style={{ flex: 1, padding: "14px", borderRadius: 12, background: (step === 1 && selectedDocs.length === 0) ? "rgba(124,58,237,0.3)" : "linear-gradient(135deg, #7c3aed, #a78bfa)", border: "none", color: "#fff", fontSize: 14, fontWeight: 700, cursor: (step === 1 && selectedDocs.length === 0) ? "not-allowed" : "pointer", opacity: (step === 1 && selectedDocs.length === 0) ? 0.5 : 1, transition: "all 0.2s" }}>
            다음 →
          </button>
        )}
        {step === 3 && (
          <button onClick={generatePlan} disabled={loading} style={{ flex: 1, padding: "14px", borderRadius: 12, background: loading ? "rgba(124,58,237,0.4)" : "linear-gradient(135deg, #7c3aed, #a78bfa)", border: "none", color: "#fff", fontSize: 14, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", transition: "all 0.2s" }}>
            {loading ? "✨ AI 플랜 생성 중..." : "✨ AI 플랜 생성하기"}
          </button>
        )}
      </div>

      <p style={{ marginTop: 20, fontSize: 10, color: "#334155", textAlign: "center" }}>
        학점은행제 공식 서비스가 아닙니다 · 참고용으로만 활용해주세요
      </p>
    </div>
  );
}
