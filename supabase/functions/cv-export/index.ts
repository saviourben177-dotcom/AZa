// Supabase Edge Function: cv-export
//
// Deno port of src/app/api/cv/export/route.ts. This route doesn't actually
// need the service-role key — it only ever reads the CALLING user's own
// rows (cv_profiles / cv_tailorings), scoped by RLS exactly like the
// original Next.js route was scoped by the user's session cookie. It's
// moved here purely because there's no Next.js server left to host an API
// route in the static-export build; the auth model is unchanged.
//
// Request contract:
//   GET /functions/v1/cv-export?opportunityId=<uuid>   -> tailored CV .docx
//   GET /functions/v1/cv-export                        -> base CV .docx
//   Headers: Authorization: Bearer <user JWT> (sent automatically by
//            supabase.functions.invoke(), or attach manually for a plain
//            fetch so the download works from an <a href> / window.open)
//
// No secrets required beyond the auto-provided SUPABASE_URL and the
// caller's own anon key (SUPABASE_ANON_KEY), which together scope the
// client to the caller's session, same as the original route's
// `createClient()` (cookie-based) did.

import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  LevelFormat,
} from "npm:docx@9";
import { handleCorsPreflight, withCors } from "../_shared/cors.ts";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCors({ "Content-Type": "application/json" }),
  });
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== "GET") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) {
    return json({ error: "Server misconfigured" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? req.headers.get("authorization");
  if (!authHeader) return json({ error: "Not authenticated" }, 401);

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ error: "Not authenticated" }, 401);

  const url = new URL(req.url);
  const opportunityId = url.searchParams.get("opportunityId");

  let markdown: string | null = null;
  let filenameBase = "Aza-CV";

  if (opportunityId) {
    const { data: tailoring } = await supabase
      .from("cv_tailorings")
      .select("content")
      .eq("user_id", user.id)
      .eq("opportunity_id", opportunityId)
      .maybeSingle();
    if (!tailoring) {
      return json({ error: "No tailored CV found for this opportunity" }, 404);
    }
    markdown = tailoring.content;
    filenameBase = "Aza-CV-Tailored";
  } else {
    const { data: cv } = await supabase
      .from("cv_profiles")
      .select("generated_content")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!cv?.generated_content) {
      return json({ error: "No generated CV found — generate your base CV first" }, 404);
    }
    markdown = cv.generated_content;
  }

  const doc = buildDocxFromMarkdown(markdown!);
  const buffer = await Packer.toBuffer(doc);

  return new Response(new Uint8Array(buffer), {
    headers: withCors(
      {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filenameBase}.docx"`,
      },
      { "Access-Control-Expose-Headers": "Content-Disposition" }
    ),
  });
});

function buildDocxFromMarkdown(markdown: string): Document {
  const lines = markdown.split("\n");
  const children: Paragraph[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("# ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          children: [new TextRun(stripMarkdownEmphasis(line.slice(2)))],
        })
      );
    } else if (line.startsWith("## ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new TextRun(stripMarkdownEmphasis(line.slice(3)))],
        })
      );
    } else if (line.startsWith("### ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          children: [new TextRun(stripMarkdownEmphasis(line.slice(4)))],
        })
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      children.push(
        new Paragraph({
          numbering: { reference: "cv-bullets", level: 0 },
          children: [new TextRun(stripMarkdownEmphasis(line.slice(2)))],
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: [new TextRun(stripMarkdownEmphasis(line))],
          spacing: { after: 120 },
        })
      );
    }
  }

  return new Document({
    numbering: {
      config: [
        {
          reference: "cv-bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: "left",
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    styles: {
      default: { document: { run: { font: "Arial", size: 22 } } },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 32, bold: true, font: "Arial" },
          paragraph: { spacing: { before: 200, after: 160 }, outlineLevel: 0 },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 26, bold: true, font: "Arial" },
          paragraph: { spacing: { before: 220, after: 100 }, outlineLevel: 1 },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 23, bold: true, italics: true, font: "Arial" },
          paragraph: { spacing: { before: 140, after: 80 }, outlineLevel: 2 },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
          },
        },
        children,
      },
    ],
  });
}

// Strips basic bold/italic markdown markers since we render plain runs for v1.
function stripMarkdownEmphasis(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");
}
