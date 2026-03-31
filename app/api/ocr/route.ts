import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    const mediaType = file.type as "image/jpeg" | "image/png" | "image/gif" | "image/webp";

    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data: base64,
              },
            },
            {
              type: "text",
              text: `이 이미지는 학점은행제 관련 서류입니다 (마이페이지 캡처, 성적증명서, 자격증 등).
이미지에서 이수한 과목 정보를 추출해주세요.

반드시 아래 JSON 형식으로만 응답하세요. 다른 텍스트는 절대 포함하지 마세요:

{
  "credits": [
    {
      "subject": "과목명",
      "credits": 학점수(숫자),
      "category": "전공필수 또는 전공선택 또는 교양 또는 일반"
    }
  ],
  "message": "인식 결과 한 줄 요약 (예: 총 5개 과목, 15학점 인식됨)"
}

과목 정보를 찾을 수 없으면 credits를 빈 배열로 반환하세요.
자격증인 경우 과목명에 자격증 이름을 넣고 category는 "일반"으로 설정하세요.`,
            },
          ],
        },
      ],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const clean = text.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    return NextResponse.json(result);
  } catch (error) {
    console.error("OCR Error:", error);
    return NextResponse.json({ error: "이미지 인식 중 오류가 발생했습니다." }, { status: 500 });
  }
}
