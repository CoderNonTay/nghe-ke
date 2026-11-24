export const dynamic = "force-dynamic";

const APPLE_TEAM_ID_PATTERN = /^[A-Z0-9]{10}$/;
const PLACEHOLDER_TEAM_ID = "TEAMID0000";

/**
 * Tệp Apple App Site Association (AASA) cho Universal Links iOS (docs/15 S6-02).
 * Phục vụ tại `/.well-known/apple-app-site-association` với `Content-Type: application/json`.
 */
export async function GET(): Promise<Response> {
  const rawTeamId = process.env.APPLE_TEAM_ID?.trim() ?? "";
  const isConfigured = APPLE_TEAM_ID_PATTERN.test(rawTeamId) && rawTeamId !== PLACEHOLDER_TEAM_ID;
  const teamId = isConfigured ? rawTeamId : PLACEHOLDER_TEAM_ID;
  const bundleId = process.env.IOS_BUNDLE_ID?.trim() || "vn.ngheke.app";
  const appId = `${teamId}.${bundleId}`;

  const payload = {
    applinks: {
      apps: [],
      details: [
        {
          appID: appId,
          appIDs: [appId],
          paths: ["NOT /truyen/*/opengraph-image", "/truyen/*"],
          components: [
            {
              "/": "/truyen/*/opengraph-image",
              exclude: true,
              comment: "Không chuyển hướng ảnh OpenGraph vào ứng dụng",
            },
            {
              "/": "/truyen/*",
              comment: "Mở trực tiếp câu chuyện trong ứng dụng Nghe Kể",
            },
          ],
        },
      ],
    },
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": isConfigured ? "public, max-age=3600" : "no-store",
    },
  });
}
