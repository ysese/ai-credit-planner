 "use client";

import { useMemo, useState } from "react";

type DegreeType = "bachelor" | "associate2" | "associate3";

const DEGREE_RULES: Record<
  DegreeType,
  { label: string; total: number; major: number; liberal: number }
> = {
  bachelor: {
    label: "학사",
    total: 140,
    major: 60,
    liberal: 30,
  },
  associate2: {
    label: "전문학사 2년제",
    total: 80,
    major: 45,
    liberal: 15,
  },
  associate3: {
    label: "전문학사 3년제",
    total: 120,
    major: 54,
    liberal: 15,
  },
};

function parseCredit(value: string): number {
  const n = Number(value.replace(/[^0-9.]/g, ""));
  if (Number.isNaN(n) || n < 0) return 0;
  return Math.floor(n * 2) / 2; // 0.5 단위 정리 (선택)
}

export default function CalculatorPage() {
  const [degreeType, setDegreeType] = useState<DegreeType>("bachelor");
  const [major, setMajor] = useState<string>("");
  const [liberal, setLiberal] = useState<string>("");
  const [general, setGeneral] = useState<string>("");

  const rule = DEGREE_RULES[degreeType];

  const {
    total,
    totalRequired,
    lacks,
    isEligible,
    message,
  } = useMemo(() => {
    const majorNum = parseCredit(major);
    const liberalNum = parseCredit(liberal);
    const generalNum = parseCredit(general);

    const totalNum = majorNum + liberalNum + generalNum;

    const lacksMajor = Math.max(0, rule.major - majorNum);
    const lacksLiberal = Math.max(0, rule.liberal - liberalNum);
    const lacksTotal = Math.max(0, rule.total - totalNum);

    const isOk =
      lacksMajor === 0 && lacksLiberal === 0 && lacksTotal === 0;

    let msg = "";

    if (isOk) {
      msg = `${rule.label} 학위 요건을 모두 충족하셨어요. 학습자등록 및 학위신청 일정을 꼭 확인하세요.`;
    } else {
      const needParts: string[] = [];
      if (lacksMajor > 0) needParts.push(`전공 ${lacksMajor.toFixed(1)}학점`);
      if (lacksLiberal > 0)
        needParts.push(`교양 ${lacksLiberal.toFixed(1)}학점`);
      if (lacksTotal > 0) needParts.push(`총학점 ${lacksTotal.toFixed(1)}학점`);

      msg = `아직 ${needParts.join(
        ", "
      )}이 부족해요. 필요한 영역의 과목을 추가로 이수해야 합니다.`;
    }

    const lacksList = [
      {
        label: "전공",
        value: lacksMajor,
      },
      {
        label: "교양",
        value: lacksLiberal,
      },
      {
        label: "총학점",
        value: lacksTotal,
      },
    ];

    return {
      total: totalNum,
      totalRequired: rule.total,
      lacks: lacksList,
      isEligible: isOk,
      message: msg,
    };
  }, [degreeType, general, liberal, major, rule]);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <section className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            AI 학점 계산기
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            학점은행제 학습자의 학위요건 충족 여부를
            <span className="font-semibold text-indigo-600">
              {" "}
              실시간으로 진단
            </span>
            합니다.
          </p>
        </section>

        <section className="grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {/* 입력 영역 */}
          <div className="space-y-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100 sm:p-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                학위 종류 선택
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                목표로 하는 학위 유형을 선택하세요.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ["bachelor", "학사"],
                    ["associate2", "전문학사 2년제"],
                    ["associate3", "전문학사 3년제"],
                  ] as [DegreeType, string][]
                ).map(([value, label]) => {
                  const selected = degreeType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDegreeType(value)}
                      className={[
                        "flex items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                        selected
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
                      ].join(" ")}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {rule.label} 요건: 전공 {rule.major}학점 이상, 교양{" "}
                {rule.liberal}학점 이상, 총 {rule.total}학점 이상
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <CreditInput
                label="전공 학점"
                value={major}
                onChange={setMajor}
                helper="전공필수 + 전공선택 합계"
              />
              <CreditInput
                label="교양 학점"
                value={liberal}
                onChange={setLiberal}
                helper="교양필수 + 교양선택 합계"
              />
              <CreditInput
                label="일반 학점"
                value={general}
                onChange={setGeneral}
                helper="일반선택, 자격증, 독학사 등"
              />
            </div>

            <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 sm:text-sm">
              <p className="font-semibold text-slate-700">입력 가이드</p>
              <ul className="mt-2 space-y-1 list-disc list-inside">
                <li>이미 취득한 학점만 기입해주세요.</li>
                <li>예정 학점은 별도로 시뮬레이션하는 편이 정확합니다.</li>
                <li>0.5학점 단위까지 입력할 수 있습니다.</li>
              </ul>
            </div>
          </div>

          {/* 진단 결과 영역 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-4 text-white sm:px-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                  학위 가능 여부
                </p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-bold sm:text-4xl">
                    {isEligible ? "O" : "X"}
                  </span>
                  <span className="text-xs text-slate-300 sm:text-sm">
                    {rule.label} 학위 신청 기준
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-300">현재 총 취득 학점</p>
                <p className="text-2xl font-semibold">
                  {total.toFixed(1)}
                  <span className="ml-1 text-xs font-normal text-slate-300">
                    / {totalRequired}학점
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                부족 학점 상세
              </h3>
              <div className="mt-3 space-y-3">
                {lacks.map((item) => {
                  const done = item.value === 0;
                  const percent =
                    item.label === "총학점"
                      ? Math.min(100, (total / totalRequired) * 100 || 0)
                      : item.label === "전공"
                      ? Math.min(100, (parseCredit(major) / rule.major) * 100 || 0)
                      : Math.min(
                          100,
                          (parseCredit(liberal) / rule.liberal) * 100 || 0
                        );

                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="font-medium">{item.label}</span>
                        <span>
                          {done ? (
                            <span className="text-emerald-600">충족</span>
                          ) : (
                            <>
                              부족{" "}
                              <span className="font-semibold text-rose-600">
                                {item.value.toFixed(1)}학점
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={[
                            "h-full rounded-full transition-all",
                            done ? "bg-emerald-500" : "bg-indigo-500",
                          ].join(" ")}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-900 sm:text-sm">
              <p className="font-semibold">다음 액션 안내</p>
              <p className="mt-1">{message}</p>
              {!isEligible && (
                <p className="mt-2 text-[11px] text-indigo-700 sm:text-xs">
                  부족한 영역의 세부 과목 추천, 자격증·독학사 활용 전략 등은
                  이후 단계의 &quot;AI 학점 설계&quot; 기능에서 자동으로
                  제안해드릴 예정입니다.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

type CreditInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helper?: string;
};

function CreditInput({ label, value, onChange, helper }: CreditInputProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700 sm:text-sm">
        {label}
      </label>
      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 shadow-xs focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-1 focus-within:ring-indigo-300">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="w-full bg-transparent text-right text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-300"
        />
        <span className="ml-1 text-xs text-slate-500">학점</span>
      </div>
      {helper && (
        <p className="text-[11px] text-slate-500 sm:text-xs">{helper}</p>
      )}
    </div>
  );
}

