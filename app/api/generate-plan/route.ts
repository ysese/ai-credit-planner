import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const jobNumberToCredits: Record<number, number> = {
  1: 3,
  2: 6,
  3: 9,
  4: 12,
  5: 14,
};

function lookupCertificateCredits(certNames: string[]) {
  try {
    const filePath = path.join(process.cwd(), "data", "certificate-credits.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    const json = JSON.parse(raw);
    const data = json.data || [];

    return certNames.map((certName) => {
      const match = data.find((item: Record<string, unknown>) =>
        String(item["자격증이름"] || "").includes(certName) ||
        certName.includes(String(item["자격증이름"] || ""))
      );
      if (match) {
        const credits = jobNumberToCredits[match["직무번호"] as number] || 3;
        return {
          name: certName,
          matched: match["자격증이름"],
          field: match["분야명"],
          category: match["중분류"],
          credits,
        };
      }
      return { name: certName, matched: null, credits: 3 };
    });
  } catch {
    return certNames.map((name) => ({ name, matched: null, credits: 3 }));
  }
}

function loadHunetCourses(): { name: string; category: string; hasCertificate: boolean }[] {
  try {
    const filePath = path.join(process.cwd(), "data", "hunet-courses.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    if (Array.isArray(data)) return data;
    const courses: { name: string; category: string; hasCertificate: boolean }[] = [];
    for (const [cat, items] of Object.entries(data)) {
      if (Array.isArray(items)) {
        for (const item of items as Record<string, unknown>[]) {
          courses.push({
            name: String(item.name || ""),
            category: cat,
            hasCertificate: Boolean(item.hasCertificate),
          });
        }
      }
    }
    return courses;
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { credits, certs, doksakItems, degree, major, targetDate } = body;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const currentSemester = month <= 8 ? `${year}년 2학기` : `${year + 1}년 1학기`;

    // 자격증 학점 조회
    const certCredits = certs && certs.filter((c: string) => c).length > 0
      ? lookupCertificateCredits(certs.filter((c: string) => c))
      : [];

    // 이미 보유한 항목 목록
    const ownedCertNames = certCredits.map((c: Record<string, unknown>) => String(c.name));
    const ownedSubjectNames = (credits || [])
      .filter((c: Record<string, unknown>) => c.subject)
      .map((c: Record<string, unknown>) => String(c.subject));
    const ownedDoksakNames = (doksakItems || []).filter((d: string) => d);

    const certInfo = certCredits.length > 0
      ? `\n[보유 자격증 - 학점 합산에만 사용, plan items에 절대 추가 금지]\n${certCredits.map((c: Record<string, unknown>) =>
          `- ${c.name}: ${c.credits}학점`
        ).join("\n")}`
      : "";

    const doksakInfo = ownedDoksakNames.length > 0
      ? `\n[보유 독학사 - 학점 합산에만 사용, plan items에 절대 추가 금지]\n${ownedDoksakNames.map((d: string) => `- ${d}`).join("\n")}`
      : "";

    const ownedSubjectInfo = ownedSubjectNames.length > 0
      ? `\n[이미 이수한 과목 - 학점 합산에만 사용, plan items에 절대 추가 금지]\n${ownedSubjectNames.map((s: string) => `- ${s}`).join("\n")}`
      : "";

    // 휴넷 과목 목록
    const hunetCourses = loadHunetCourses();
    const hunetCourseNames = hunetCourses.map((c) => c.name);
    const hunetWithCert = hunetCourses.filter((c) => c.hasCertificate).map((c) => c.name);

    const hunetInfo = hunetCourses.length > 0
      ? `\n[휴넷평생교육원 개설 과목 - 아래 과목을 최우선으로 배치]\n${hunetCourses.map((c) =>
          `- ${c.name} (${c.category}${c.hasCertificate ? ", 민간자격증발급가능" : ""})`
        ).join("\n")}`
      : "";

    const prompt = `당신은 학점은행제 전문 학습 설계 AI입니다.

[오늘 날짜]
- 오늘: ${year}년 ${month}월
- 플랜 시작 학기: ${currentSemester} (과거 학기 절대 금지)

[학습자 정보]
- 희망 학위: ${degree}
- 전공: ${major}
- 목표 완료 시기: ${targetDate}
- 현재 이수 학점:
${JSON.stringify(credits, null, 2)}${certInfo}${doksakInfo}${ownedSubjectInfo}

[학점은행제 규정]
- 학사: 총 140학점 (전공 60 이상, 교양 30 이상)
- 전문학사(2년): 총 80학점 (전공 45 이상, 교양 15 이상)
- 연간 최대 42학점, 학기당 최대 24학점
- 자격증·독학사 학점은 연간 제한 없이 인정
${hunetInfo}

[플랜 작성 절대 규칙]
★ plan의 items에는 오직 "앞으로 새로 취득해야 할 항목"만 포함할 것
★ 아래 항목들은 diagnosis의 학점 합산에만 반영하고, plan items에는 절대 포함하지 말 것:
  - 이미 이수한 과목: ${ownedSubjectNames.length > 0 ? ownedSubjectNames.join(", ") : "없음"}
  - 이미 보유한 자격증: ${ownedCertNames.length > 0 ? ownedCertNames.join(", ") : "없음"}
  - 이미 보유한 독학사: ${ownedDoksakNames.length > 0 ? ownedDoksakNames.join(", ") : "없음"}
★ 휴넷평생교육원 개설 과목을 최우선 배치
★ 각 items에 isHunet(휴넷과목여부), hasCertificate(민간자격증발급가능여부) 필드 포함
★ 학기당 최대 24학점 초과 금지

반드시 아래 JSON 형식으로만 응답하세요:

{
  "diagnosis": {
    "totalCurrent": 숫자,
    "totalRequired": 숫자,
    "majorCurrent": 숫자,
    "majorRequired": 숫자,
    "generalEdCurrent": 숫자,
    "generalEdRequired": 숫자,
    "isEligible": true또는false,
    "summary": "한 줄 진단 요약"
  },
  "plan": [
    {
      "semester": "학기명 (예: 2026년 2학기)",
      "items": [
        {
          "type": "과목또는자격증또는독학사",
          "name": "이름",
          "credits": 숫자,
          "tag": "전공필수또는전공선택또는교양또는자격증또는독학사",
          "isHunet": true또는false,
          "hasCertificate": true또는false
        }
      ],
      "total": 숫자,
      "note": "특이사항 (없으면 빈 문자열)"
    }
  ],
  "expectedGraduation": "예상 학위신청 시기",
  "advice": "핵심 조언 1~2문장"
}`;

    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4000,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const clean = text.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    // 서버에서 2중 안전장치: 보유 항목이 plan에 포함됐으면 강제 제거
    const allOwnedNames = [...ownedSubjectNames, ...ownedCertNames, ...ownedDoksakNames];

    if (result.plan) {
      result.plan = result.plan
        .map((semester: Record<string, unknown>) => ({
          ...semester,
          items: (semester.items as Record<string, unknown>[])
            .filter((item) => !allOwnedNames.includes(String(item.name)))
            .map((item) => ({
              ...item,
              isHunet: item.isHunet ?? hunetCourseNames.includes(String(item.name)),
              hasCertificate: item.hasCertificate ?? hunetWithCert.includes(String(item.name)),
            })),
        }))
        .filter((sem: Record<string, unknown>) =>
          (sem.items as unknown[]).length > 0
        );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json({ error: "플랜 생성 중 오류가 발생했습니다." }, { status: 500 });
  }
}
