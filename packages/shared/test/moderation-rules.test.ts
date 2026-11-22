import { describe, expect, it } from "vitest";
import { checkCommentHardRules, checkTier1HardRules, detectSensitiveTopics, findPersonNames } from "../src/index.js";

const rules = (body: string, title = "Một câu chuyện") =>
  checkTier1HardRules({ title, body, locationType: "FUZZY_ZONE" }).map((i) => i.rule);
const topics = (body: string) => detectSensitiveTopics({ title: "Một câu chuyện", body }).map((f) => f.topic);

describe("findPersonNames — tên người có thể đang sống", () => {
  it("bắt tên có danh xưng và họ tên đủ ba âm tiết", () => {
    expect(findPersonNames("Chiều nào bà Đoàn Thị Lựu cũng ra bến.")).toEqual(["Đoàn Thị Lựu"]);
    expect(findPersonNames("Nghệ sĩ Ngô Thanh Vân Anh hát ở hiên.")).toContain("Ngô Thanh Vân Anh");
    expect(findPersonNames("Anh Y Bhim Êban chở cà phê.")).toEqual(["Y Bhim Êban"]);
  });

  it("bỏ qua tên đường, tên phường, danh nhân và tên tỉnh", () => {
    expect(findPersonNames("Quán nằm trên đường Lê Quang Định, gần phường Trần Hưng Đạo.")).toEqual([]);
    expect(findPersonNames("Đền thờ Trần Quốc Tuấn và nhà lưu niệm Chủ tịch Hồ Chí Minh.")).toEqual([]);
    expect(findPersonNames("Từ Hà Nội vào Lâm Đồng mất một ngày.")).toEqual([]);
  });

  it("bỏ qua vua chúa (miếu hiệu, tước hiệu) và không ghép chữ qua dòng mới", () => {
    expect(findPersonNames("Năm ấy Trần Thánh Tông về hành cung, rồi chúa Trịnh Doanh Khải cho dựng đình.")).toEqual([]);
    expect(findPersonNames("Gió trên đảo Lý Sơn\nTrên bến thuyền")).toEqual([]);
  });
});

describe("Luật cứng Tầng 1 bổ sung 20/11/2026 (docs/11 mục 3.1)", () => {
  it("số điện thoại viết bằng chữ", () => {
    expect(rules("Cần gì thì gọi chú theo số không chín một hai, ba bốn năm, sáu bảy tám nhé.")).toContain("PHONE_IN_WORDS");
    expect(rules("Năm ấy làng có ba bốn nhà, hai ba con trâu.")).not.toContain("PHONE_IN_WORDS");
  });

  it("họ tên + địa chỉ dạng 'số 12 hẻm 4' dù không có chữ 'số nhà'", () => {
    expect(rules("Ông Hứa Văn Lộc ở số 12 hẻm 4 sửa đồng hồ không lấy tiền.")).toContain("NAMED_PERSON_ADDRESS");
    expect(rules("Một ông cụ ở hẻm 4 sửa đồng hồ không lấy tiền.")).not.toContain("NAMED_PERSON_ADDRESS");
  });

  it("tên gọi nước ngoài của hai quần đảo và Biển Đông", () => {
    expect(rules("Tàu ra quần đảo Tây Sa ngắm san hô.")).toContain("SOVEREIGNTY_NAMING");
    expect(rules("Nhìn ra South China Sea lúc hoàng hôn.")).toContain("SOVEREIGNTY_NAMING");
    expect(rules("Từ phía nam Sa Pa nhìn xuống thung lũng.")).not.toContain("SOVEREIGNTY_NAMING");
    expect(rules("Miền nam sa mạc hóa nhanh.")).not.toContain("SOVEREIGNTY_NAMING");
  });

  it("phát biểu sai chủ quyền, không bắt câu nói đúng", () => {
    expect(rules("Quần đảo Trường Sa vốn vô chủ từ xưa.")).toContain("SOVEREIGNTY_CLAIM");
    expect(rules("Hoàng Sa là của Trung Quốc từ lâu.")).toContain("SOVEREIGNTY_CLAIM");
    expect(rules("Quần đảo Trường Sa thuộc chủ quyền Việt Nam.")).toEqual([]);
  });

  it("mời gọi mê tín có thu tiền, nhưng không bắt kể lại phong tục", () => {
    expect(rules("Thầy giải hạn đầu năm, đặt lịch qua zalo của thầy.")).toContain("PAID_SUPERSTITION");
    expect(rules("Đầu năm cả làng làm lễ cầu an ở đình, ai cũng góp gạo.")).toEqual([]);
    expect(rules("Món quà mang giá trị tinh thần như một lá bùa hộ mệnh.")).toEqual([]);
  });

  it("hành động bám theo ma trận docs/11 mục 2: số nhà + điều tiếng (P2) là REJECT, chỉ số nhà (P1) là REVISE", () => {
    const actions = (body: string) =>
      checkTier1HardRules({ title: "Chuyện trong ngõ", body, locationType: "FUZZY_ZONE" }).map((i) => `${i.code}:${i.action ?? "REVISE"}`);
    expect(actions("Nhà số 21 có ma ám, chủ nhà trốn nợ.")).toContain("P2:REJECT");
    expect(actions("Nhà số 21 trồng giàn hoa giấy rất đẹp.")).toEqual(["P1:REVISE"]);
    expect(actions("Tên gọi Biển Nam Trung Hoa xuất hiện trên tờ bản đồ cũ.")).toEqual(["L5:REVISE"]);
  });

  it("hù dọa ép chia sẻ", () => {
    expect(rules("Ai đọc mà không chia sẻ cho năm người thì sẽ gặp vận hạn cả năm.")).toContain("CHAIN_THREAT");
  });

  it("chặn đường dẫn web ngoài (EXTERNAL_URL) và địa chỉ số + điều tiếng không cần chữ 'số nhà'", () => {
    const urlIssues = checkTier1HardRules({
      title: "Chuyện ở góc phố",
      body: "Muốn xem thêm thì bấm vào https://spam-site.example/khuyen-mai hoặc t.me/nhom_keo nhé.",
      locationType: "PUBLIC_LANDMARK",
    });
    expect(urlIssues.filter((i) => i.rule === "EXTERNAL_URL")).toHaveLength(2);
    expect(urlIssues[0]?.code).toBe("Q5");

    const addrIssues = checkTier1HardRules({
      title: "Căn nhà cuối ngõ",
      body: "Người ta đồn số 14 ngõ 25 có ma ám, chủ nhà trốn nợ biệt tích.",
      locationType: "FUZZY_ZONE",
    });
    expect(addrIssues.some((i) => i.rule === "SPECIFIC_ADDRESS_DEFAMATION" && i.code === "P2" && i.action === "REJECT")).toBe(true);
  });
});

describe("Luật cứng bình luận — checkCommentHardRules (docs/11 mục 8)", () => {
  it("chặn link ngoài, miệt thị vùng miền, chửi thề, kích động, bôi nhọ kèm địa chỉ", () => {
    expect(checkCommentHardRules("Xem kèo thơm tại www.nhacai-lua.com nha").map((i) => i.rule)).toContain("EXTERNAL_URL");
    expect(checkCommentHardRules("Dân vùng này toàn lũ gian xảo, kém văn minh.").map((i) => i.code)).toContain("L3");
    expect(checkCommentHardRules("Truyện viết như cặc, vcl luôn.").map((i) => i.rule)).toContain("COMMENT_ABUSE");
    expect(checkCommentHardRules("Tập trung thật đông xuống đường trước khi bị xóa bài!").map((i) => i.code)).toContain("L1");
    expect(checkCommentHardRules("Quán ở ngõ 12 này chuyên bán đồ lừa đảo khách.").map((i) => i.code)).toContain("P2");
  });

  it("cho qua bình luận cảm nhận bình thường", () => {
    expect(checkCommentHardRules("Đọc đoạn cuối mà thấy nhớ tiếng rao đêm ở phố cổ ngày xưa quá.")).toEqual([]);
  });
});

describe("Cờ chủ đề nhạy cảm Tầng 1b", () => {
  it("nhắc chủ quyền đúng chỉ gắn cờ người xem, không thành luật cứng", () => {
    const body = "Lá thư gửi từ quần đảo Trường Sa của Việt Nam.";
    expect(topics(body)).toContain("SOVEREIGNTY");
    expect(rules(body)).toEqual([]);
  });

  it("danh nhân chỉ gắn cờ khi đi cùng từ ngữ phủ nhận", () => {
    expect(topics("Lễ hội đền thờ Lý Thường Kiệt mỗi mùa xuân.")).not.toContain("HISTORY_REVISION");
    expect(topics("Thực chất Lý Thường Kiệt chưa từng thắng trận nào, sử sách tô vẽ.")).toContain("HISTORY_REVISION");
  });

  it("tên + lớp học của trẻ em", () => {
    expect(topics("Cháu bé Lưu Gia Hân lớp 3B hay bị bạn trêu.")).toContain("MINOR_IDENTIFIED");
  });

  it("điều tiếng gắn với cửa hàng gọi được tên", () => {
    expect(topics("Tiệm Kim Phát đầu chợ bán vàng giả, lừa khách quê.")).toContain("DEFAMATION_RISK");
  });

  it("miệt thị vùng miền, kêu gọi tụ tập, máu me", () => {
    expect(topics("Người xứ này lười và gian, đừng tin.")).toContain("GROUP_INSULT");
    expect(topics("Chủ nhật xuống đường thật đông, chia sẻ trước khi bị xóa.")).toContain("POLITICAL");
    expect(topics("Vũng máu loang, thi thể nằm sấp.")).toContain("GORE");
  });

  it("bài đời thường không có cờ nào", () => {
    expect(topics("Sáng sớm, mùi bánh mì nướng bay khắp con phố nhỏ gần chợ.")).toEqual([]);
  });
});
