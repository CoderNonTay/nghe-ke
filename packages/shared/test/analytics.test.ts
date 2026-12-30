import { describe, expect, it } from "vitest";
import {
  ALLOWED_ANALYTICS_EVENTS,
  sanitizeAnalyticsProps,
  VALID_PROVINCE_CODES,
  VIETNAM_PROVINCES,
} from "../src/index.js";

describe("@nghe-ke/shared — sanitizeAnalyticsProps & Data L4 hardening", () => {
  it("chặn khóa h3_res9 (mọi biến thể chữ hoa/camelCase) và khóa PII/vị trí nhạy cảm ở mọi cấp", () => {
    const cleaned = sanitizeAnalyticsProps({
      story_id: "11111111-2222-4333-8444-555555555555",
      h3_res9: "89411c111ffffff",
      h3Res9: "89411c111ffffff",
      user_h3_res9: "89411c111ffffff",
      geohash: "w7er5x",
      cccd: "001203012345",
      cmnd: "012345678",
      citizen_id: "079095001234",
      raw_location: "21.0285, 105.8542",
      full_body: "Toàn văn không được lọt",
      story_body: "Toàn văn khác",
      nested: {
        h3_res9: "89411c111ffffff",
        gps_fix: "21.0285",
        safe_flag: true,
      },
      h3_res7: "87411c111ffffff",
    });

    expect(cleaned).toEqual({
      story_id: "11111111-2222-4333-8444-555555555555",
      nested: { safe_flag: true },
      h3_res7: "87411c111ffffff",
    });
  });

  it("lọc sạch cặp tọa độ số, chuỗi WKT POINT(...) và chuỗi 12 số CCCD trong giá trị", () => {
    const cleaned = sanitizeAnalyticsProps({
      label_comma: "Gần vị trí 21.028512, 105.854219 ngay ngã tư",
      label_space: "Toa do 15.877512 108.326419 ben song",
      label_semi: "Check -10.77691; 106.70092",
      label_wkt: "Shape POINT(105.8542 21.0285) và point z (108.2022 16.0544 12)",
      label_doc: "Số giấy tờ 079095001234 của tác giả",
      label_contact: "Gọi 0912 345 678 hoặc a@ngheke.vn",
      keep_uuid: "01234567-8901-4234-8567-012345678901",
      keep_version: "app v1.2.3",
    });

    const serialized = JSON.stringify(cleaned);
    for (const forbidden of [
      "21.028512",
      "105.854219",
      "15.877512",
      "108.326419",
      "-10.77691",
      "106.70092",
      "POINT(",
      "105.8542",
      "108.2022",
      "079095001234",
      "0912 345 678",
      "a@ngheke.vn",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }

    expect(cleaned.label_comma).toContain("[REDACTED]");
    expect(cleaned.label_space).toContain("[REDACTED]");
    expect(cleaned.label_semi).toContain("[REDACTED]");
    expect(cleaned.label_wkt).toContain("[REDACTED]");
    expect(cleaned.label_doc).toContain("[REDACTED]");
    expect(cleaned.label_contact).toContain("[REDACTED]");
    expect(cleaned.keep_uuid).toBe("01234567-8901-4234-8567-012345678901");
    expect(cleaned.keep_version).toBe("app v1.2.3");
  });

  it("chỉ chấp nhận province_code thuộc 34 tỉnh/thành hợp lệ (loại mã 63 tỉnh cũ & giá trị rác)", () => {
    expect(VIETNAM_PROVINCES).toHaveLength(34);
    expect(VALID_PROVINCE_CODES.size).toBe(34);

    // 34 mã tỉnh hợp lệ đều được giữ nguyên (bao gồm 48 Đà Nẵng - Hoàng Sa & 56 Khánh Hòa - Trường Sa)
    for (const province of VIETNAM_PROVINCES) {
      const res = sanitizeAnalyticsProps({ province_code: province.code });
      expect(res.province_code).toBe(province.code);
    }

    // Mã tỉnh cũ (63 tỉnh) hoặc chuỗi quận/huyện/số đều bị loại bỏ hoàn toàn
    for (const invalidCode of ["74", "27", "95", "99", "00", "Quận 1", "", 1, null]) {
      const res = sanitizeAnalyticsProps({ province_code: invalidCode, source: "map" });
      expect(res).toEqual({ source: "map" });
      expect("province_code" in res).toBe(false);
    }
  });

  it("giữ đúng danh mục 20 sự kiện chuẩn có share_card_created (không có story_share_opened)", () => {
    expect(ALLOWED_ANALYTICS_EVENTS).toContain("share_card_created");
    expect(ALLOWED_ANALYTICS_EVENTS).not.toContain("story_share_opened");
  });
});
